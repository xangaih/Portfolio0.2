/**
 * Shared cursor trail. The background and the hero wordmark both read it, so
 * the smoke wake and the dissolving letters follow the same path.
 *
 * `data` holds TRAIL_N points as (x, y, birthTime) in viewport CSS pixels.
 * Index 0 is the eased head; a negative time marks an unused slot.
 */
export const TRAIL_N = 40;
const SPACING = 20; // px between dropped points

export const trail = {
  data: new Float32Array(TRAIL_N * 3).fill(-1),
  /** Raw cursor position. */
  mouse: { x: 0, y: 0, active: false },
  /** Eased point that chases the cursor; the dot and the trail both sit on it. */
  head: { x: 0, y: 0 },
  /** 0..1, eases in when the cursor enters the page and out when it leaves. */
  presence: 0,
};

const t0 = typeof performance !== "undefined" ? performance.now() : 0;
/** Seconds since load; the clock both shaders share. */
export const now = () => (performance.now() - t0) / 1000;

/** Insert a dropped point just behind the head (index 0). */
function drop(x: number, y: number, t: number) {
  const d = trail.data;
  d.copyWithin(6, 3, d.length - 3);
  d[3] = x;
  d[4] = y;
  d[5] = t;
}

let entering = true;
let lastTick = -1;
const last = { x: 0, y: 0 }; // most recently dropped point

/** Advance the trail one animation frame. Safe to call from several loops. */
export function tickTrail() {
  const t = now();
  if (lastTick >= 0 && t - lastTick < 0.004) return;
  const dt = lastTick < 0 ? 0.016 : Math.min(t - lastTick, 0.1);
  lastTick = t;
  const { data, mouse, head } = trail;
  if (mouse.active) {
    if (entering) {
      entering = false;
      head.x = last.x = mouse.x;
      head.y = last.y = mouse.y;
    } else {
      const k = 1 - Math.exp(-dt * 11);
      head.x += (mouse.x - head.x) * k;
      head.y += (mouse.y - head.y) * k;
    }
    // Leave evenly spaced points behind the head, however far it moved this frame
    let dx = head.x - last.x;
    let dy = head.y - last.y;
    let dist = Math.hypot(dx, dy);
    for (let n = 0; dist > SPACING && n < TRAIL_N; n++) {
      last.x += (dx / dist) * SPACING;
      last.y += (dy / dist) * SPACING;
      drop(last.x, last.y, t);
      dx = head.x - last.x;
      dy = head.y - last.y;
      dist = Math.hypot(dx, dy);
    }
    // The head is always fresh, so pausing and moving again never pops
    data[0] = head.x;
    data[1] = head.y;
    data[2] = t;
  }
  trail.presence += ((mouse.active ? 1 : 0) - trail.presence) * (1 - Math.exp(-dt * 4));
}

function onMove(e: PointerEvent) {
  if (e.pointerType !== "mouse") return;
  trail.mouse.x = e.clientX;
  trail.mouse.y = e.clientY;
  trail.mouse.active = true;
}

function onLeave() {
  trail.mouse.active = false;
  entering = true;
}

let subscribers = 0;
export function subscribeTrail() {
  if (subscribers++ === 0) {
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
  }
  return () => {
    if (--subscribers === 0) {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    }
  };
}

/** GLSL: hashes and smooth gradient noise. */
export const NOISE_GLSL = `
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy) * 2.0 - 1.0;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(hash2(i), f);
  float b = dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 0.5 + 0.5;
}
`;

/**
 * GLSL: trailAt(px) is 0..1, strongest on the fresh part of the path.
 * Needs NOISE_GLSL before it.
 *
 * Every dropped point adds a soft round blob. As a blob ages it both fades and
 * shrinks, so the trail tapers to a point like a comet tail instead of sitting
 * behind the cursor as a straight-sided band. The lookup position is bent by
 * slow noise so the edges are wispy rather than ruler-straight. Blobs are
 * summed and blended with the glow under the head, which keeps it seamless.
 */
export const TRAIL_GLSL = `
uniform vec3 uTrail[${TRAIL_N}];
uniform float uNow;
uniform float uPresence;
float trailAt(vec2 px, float radius, float life) {
  vec2 wob = vec2(noise(px * 0.006 + vec2(uNow * 0.16, 3.1)), noise(px * 0.006 + vec2(7.3, -uNow * 0.16))) - 0.5;
  px += wob * radius * 1.1;
  float sum = 0.0;
  for (int i = 1; i < ${TRAIL_N}; i++) {
    vec3 pt = uTrail[i];
    if (pt.z < 0.0) continue;
    float s = max(0.0, 1.0 - (uNow - pt.z) / life) * min(1.0, float(${TRAIL_N} - i) / 8.0);
    float r = radius * (0.3 + 0.7 * s);
    vec2 d = px - pt.xy;
    // The weight keeps a straight, fresh stretch of points reading as one even band
    sum += s * exp(-dot(d, d) / (r * r)) * ${SPACING}.0 / (r * 1.7725);
  }
  float disc = 0.0;
  vec3 head = uTrail[0];
  if (head.z >= 0.0) {
    float sh = max(0.0, 1.0 - (uNow - head.z) / life);
    vec2 dh = px - head.xy;
    disc = sh * (2.0 - sh) * exp(-dot(dh, dh) / (radius * radius));
  }
  return (1.0 - (1.0 - disc) * exp(-2.3 * sum)) * uPresence;
}
`;

export const VERTEX_GLSL = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }
`;

type GL = WebGLRenderingContext | WebGL2RenderingContext;

/** Compiles a full-screen-quad program; returns null if anything fails. */
export function createQuadProgram(gl: GL, fragment: string) {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX_GLSL));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  gl.bindAttribLocation(program, 0, "aPos"); // same slot in every program, so one quad serves all
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return program;
}
