/**
 * Shared cursor trail. The background and the hero wordmark both read it, so
 * the smoke wake and the dissolving letters follow the same path.
 *
 * `data` holds TRAIL_N points as (x, y, birthTime) in viewport CSS pixels.
 * Index 0 is the eased head; a negative time marks a gap in the path.
 */
export const TRAIL_N = 40;
const SPACING = 22; // px the cursor travels before a new point is dropped
const STALE = 3; // seconds after which a point no longer shows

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

function push(x: number, y: number, t: number) {
  const d = trail.data;
  d.copyWithin(3, 0, d.length - 3);
  d[0] = x;
  d[1] = y;
  d[2] = t;
}

let entering = true;
let lastTick = -1;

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
      head.x = mouse.x;
      head.y = mouse.y;
      push(0, 0, -1); // gap: do not connect to where the cursor left
      push(head.x, head.y, t);
      push(head.x, head.y, t);
    } else {
      const k = 1 - Math.exp(-dt * 11);
      head.x += (mouse.x - head.x) * k;
      head.y += (mouse.y - head.y) * k;
    }
    // The head is always fresh, so pausing and moving again never pops
    data[0] = head.x;
    data[1] = head.y;
    data[2] = t;
    if (Math.hypot(head.x - data[3], head.y - data[4]) > SPACING) {
      // After a long pause the old point has faded out: start a new stroke from here
      if (t - data[5] > STALE) data[5] = -1;
      push(head.x, head.y, t);
    }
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

/** GLSL: trailAt(px) is 0..1, strongest on the fresh part of the path. */
export const TRAIL_GLSL = `
uniform vec3 uTrail[${TRAIL_N}];
uniform float uNow;
uniform float uPresence;
float trailAt(vec2 px, float radius, float life) {
  float v = 0.0;
  for (int i = 0; i < ${TRAIL_N - 1}; i++) {
    vec3 a = uTrail[i];
    vec3 b = uTrail[i + 1];
    if (a.z < 0.0 || b.z < 0.0) continue;
    float ageA = uNow - a.z;
    float ageB = uNow - b.z;
    float sa = max(0.0, 1.0 - ageA / life) * min(1.0, float(${TRAIL_N - 1} - i) / 8.0);
    float sb = max(0.0, 1.0 - ageB / life) * min(1.0, float(${TRAIL_N - 2} - i) / 8.0);
    if (sa <= 0.0 && sb <= 0.0) continue;
    vec2 pa = px - a.xy;
    vec2 ba = b.xy - a.xy;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
    float d = length(pa - ba * h);
    float s = mix(sa, sb, h);
    v = max(v, s * (2.0 - s) * exp(-d * d / (radius * radius)));
  }
  // A full round glow under the ball itself, so a resting cursor never shows the
  // cut-off end of its last segment
  vec3 head = uTrail[0];
  if (head.z >= 0.0) {
    vec2 dh = px - head.xy;
    float sh = max(0.0, 1.0 - (uNow - head.z) / life);
    v = max(v, sh * (2.0 - sh) * exp(-dot(dh, dh) / (radius * radius)));
  }
  return v * uPresence;
}
`;

export const VERTEX_GLSL = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

/** Compiles a full-screen-quad program; returns null if anything fails. */
export function createQuadProgram(gl: WebGLRenderingContext, fragment: string) {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX_GLSL));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  return program;
}
