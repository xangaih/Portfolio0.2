import { createQuadProgram } from "@/lib/trail";

/**
 * A small real-time fluid simulation (stable fluids on a coarse grid).
 *
 * The cursor pushes a velocity field. That field carries two things:
 *  - a displacement map, which the background uses to move its smoke, and
 *  - extra smoke ("dye") injected under the cursor, which is the trail.
 * Because both ride the same flow, the trail is part of the smoke rather than
 * a light drawn over it. Left alone, the flow dies down and the smoke settles
 * back to where it was.
 *
 * `field` texture: xy = how far the smoke here has been carried (grid cells),
 * z = extra smoke.
 */

const HEAD = "precision highp float; varying vec2 vUv; uniform vec2 uTexel;";

// Move a quantity along the flow, with a little loss each step
const ADVECT = `${HEAD}
uniform sampler2D uVel, uSrc; uniform float uDt, uKeep;
void main() {
  vec2 from = vUv - uDt * texture2D(uVel, vUv).xy * uTexel;
  gl_FragColor = uKeep * texture2D(uSrc, from);
}`;

// Carry the displacement map and the extra smoke; the flow adds to the displacement
const FIELD = `${HEAD}
uniform sampler2D uVel, uSrc; uniform float uDt, uRelax, uFade;
void main() {
  vec2 v = texture2D(uVel, vUv).xy;
  vec4 f = texture2D(uSrc, vUv - uDt * v * uTexel);
  f.xy = (f.xy + v * uDt) * uRelax;
  f.z *= uFade;
  gl_FragColor = f;
}`;

// Add a soft round dab of something at a point
const SPLAT = `${HEAD}
uniform sampler2D uSrc; uniform vec2 uPoint; uniform vec3 uValue; uniform float uRadius, uAspect;
void main() {
  vec2 d = vUv - uPoint; d.x *= uAspect;
  gl_FragColor = vec4(texture2D(uSrc, vUv).xyz + uValue * exp(-dot(d, d) / uRadius), 1.0);
}`;

const DIVERGENCE = `${HEAD}
uniform sampler2D uVel;
void main() {
  float l = texture2D(uVel, vUv - vec2(uTexel.x, 0.0)).x, r = texture2D(uVel, vUv + vec2(uTexel.x, 0.0)).x;
  float b = texture2D(uVel, vUv - vec2(0.0, uTexel.y)).y, t = texture2D(uVel, vUv + vec2(0.0, uTexel.y)).y;
  gl_FragColor = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
}`;

const PRESSURE = `${HEAD}
uniform sampler2D uPressure, uDivergence;
void main() {
  float l = texture2D(uPressure, vUv - vec2(uTexel.x, 0.0)).x, r = texture2D(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float b = texture2D(uPressure, vUv - vec2(0.0, uTexel.y)).x, t = texture2D(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  gl_FragColor = vec4((l + r + b + t - texture2D(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
}`;

// Remove the part of the flow that would pile smoke up; what remains swirls
const PROJECT = `${HEAD}
uniform sampler2D uPressure, uVel;
void main() {
  float l = texture2D(uPressure, vUv - vec2(uTexel.x, 0.0)).x, r = texture2D(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float b = texture2D(uPressure, vUv - vec2(0.0, uTexel.y)).x, t = texture2D(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  gl_FragColor = vec4(texture2D(uVel, vUv).xy - 0.5 * vec2(r - l, t - b), 0.0, 1.0);
}`;

type Target = { texture: WebGLTexture; fbo: WebGLFramebuffer };
type Pair = { read: Target; write: Target };
type Program = { program: WebGLProgram; loc: Record<string, WebGLUniformLocation | null> };

const GRID = 176; // cells across; the sim is coarse, the smoke detail comes from the shader
const PUSH = 0.55; // how much of the cursor's speed the smoke picks up
const MAX_SPEED = 520; // cells per second

export type Fluid = {
  texture: () => WebGLTexture;
  /** Grid size, for converting displacement to screen units. */
  size: { w: number; h: number };
  resize: (width: number, height: number) => void;
  /** Advance by dt seconds. Pointer is in CSS px from the top-left, or null when away. */
  step: (dt: number, pointer: { x: number; y: number } | null, width: number, height: number) => void;
};

/** Returns null when the browser cannot render to float textures. */
export function createFluid(gl: WebGL2RenderingContext): Fluid | null {
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;

  const make = (source: string): Program | null => {
    const program = createQuadProgram(gl, source);
    if (!program) return null;
    const loc: Program["loc"] = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(program, i)!.name;
      loc[name] = gl.getUniformLocation(program, name);
    }
    return { program, loc };
  };
  const advect = make(ADVECT);
  const field = make(FIELD);
  const splat = make(SPLAT);
  const divergence = make(DIVERGENCE);
  const pressure = make(PRESSURE);
  const project = make(PROJECT);
  if (!advect || !field || !splat || !divergence || !pressure || !project) return null;

  const size = { w: GRID, h: GRID };
  const target = (): Target => {
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, size.w, size.h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, fbo };
  };
  const pair = (): Pair => ({ read: target(), write: target() });
  const swap = (p: Pair) => {
    const t = p.read;
    p.read = p.write;
    p.write = t;
  };

  let velocity: Pair, smoke: Pair, press: Pair, div: Target;
  const build = () => {
    velocity = pair();
    smoke = pair();
    press = pair();
    div = target();
  };
  build();
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;

  // Run one program into one target, with textures bound in order
  const run = (p: Program, out: Target, textures: Record<string, WebGLTexture>, numbers: Record<string, number | number[]> = {}) => {
    gl.useProgram(p.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo);
    gl.viewport(0, 0, size.w, size.h);
    gl.uniform2f(p.loc.uTexel, 1 / size.w, 1 / size.h);
    let unit = 0;
    for (const name in textures) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[name]);
      gl.uniform1i(p.loc[name], unit++);
    }
    for (const name in numbers) {
      const v = numbers[name];
      if (typeof v === "number") gl.uniform1f(p.loc[name], v);
      else if (v.length === 2) gl.uniform2f(p.loc[name], v[0], v[1]);
      else gl.uniform3f(p.loc[name], v[0], v[1], v[2]);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  let last: { x: number; y: number } | null = null;

  return {
    texture: () => smoke.read.texture,
    size,
    resize(width, height) {
      const h = Math.max(32, Math.round((GRID * height) / Math.max(width, 1)));
      if (h === size.h) return;
      size.h = h;
      build();
      last = null;
    },
    step(dt, pointer, width, height) {
      // 1. The flow carries itself along and slowly dies down
      run(advect, velocity.write, { uVel: velocity.read.texture, uSrc: velocity.read.texture }, { uDt: dt, uKeep: Math.exp(-dt * 2.6) });
      swap(velocity);

      // 2. The cursor shoves the smoke and leaves some of its own behind
      if (pointer && last) {
        const dx = pointer.x - last.x;
        const dy = pointer.y - last.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.5) {
          const toCells = size.w / width;
          let vx = ((dx * toCells) / dt) * PUSH;
          let vy = ((-dy * toCells) / dt) * PUSH; // screen y runs down, the grid's runs up
          const speed = Math.hypot(vx, vy);
          if (speed > MAX_SPEED) {
            vx *= MAX_SPEED / speed;
            vy *= MAX_SPEED / speed;
          }
          const steps = Math.min(6, Math.max(1, Math.ceil(dist / 28)));
          // Scale by distance covered, so the result is the same at any frame rate
          const push = Math.min(1, dist / 36) / steps;
          const amount = (dist / steps) * 0.006 * Math.min(dist / dt / 500, 1);
          const radius = (54 / height) ** 2;
          const thin = (30 / height) ** 2;
          for (let i = 1; i <= steps; i++) {
            const point = [(last.x + (dx * i) / steps) / width, 1 - (last.y + (dy * i) / steps) / height];
            const common = { uPoint: point, uRadius: radius, uAspect: width / height };
            run(splat, velocity.write, { uSrc: velocity.read.texture }, { ...common, uValue: [vx * push, vy * push, 0] });
            swap(velocity);
            run(splat, smoke.write, { uSrc: smoke.read.texture }, { ...common, uRadius: thin, uValue: [0, 0, amount] });
            swap(smoke);
          }
        }
      }
      last = pointer ? { x: pointer.x, y: pointer.y } : null;

      // 3. Keep the flow from compressing, which is what makes it curl
      run(divergence, div, { uVel: velocity.read.texture });
      for (let i = 0; i < 14; i++) {
        run(pressure, press.write, { uPressure: press.read.texture, uDivergence: div.texture });
        swap(press);
      }
      run(project, velocity.write, { uPressure: press.read.texture, uVel: velocity.read.texture });
      swap(velocity);

      // 4. Carry the smoke; displaced smoke drifts home, the extra smoke thins out
      run(field, smoke.write, { uVel: velocity.read.texture, uSrc: smoke.read.texture }, { uDt: dt, uRelax: Math.exp(-dt * 0.55), uFade: Math.exp(-dt * 0.8) });
      swap(smoke);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
  };
}
