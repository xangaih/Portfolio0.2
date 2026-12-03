"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

// Slow, grainy, domain-warped gradient that bulges around the cursor.
const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform float uDim;
uniform float uScale;

// Sine-free hashes: no visible weave or banding in the grain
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
// Gradient noise with quintic interpolation: smooth, no grid artefacts
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(hash2(i), f);
  float b = dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 0.5 + 0.5;
}
const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = ROT * p * 2.03 + vec2(13.1, 7.7); a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 m = vec2(uMouse.x * aspect, uMouse.y);

  // Soft lens around the cursor
  vec2 d = p - m;
  float lens = exp(-dot(d, d) * 4.0);
  p += d * 0.5 * lens;

  float t = uTime * 0.04;
  vec2 q = vec2(fbm(p * 1.3 + t), fbm(p * 1.3 + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p * 1.1 + q * 2.2 + vec2(1.7, 9.2) + t * 0.7), fbm(p * 1.1 + q * 2.2 + vec2(8.3, 2.8) - t * 0.6));
  float n = fbm(p * 0.9 + r * 2.0);
  n = smoothstep(0.25, 0.75, n);

  vec3 dark = vec3(0.043, 0.039, 0.035);
  vec3 mid = vec3(0.19, 0.115, 0.07);
  vec3 light = vec3(0.52, 0.43, 0.33);
  vec3 col = mix(dark, mid, smoothstep(0.0, 0.55, n));
  col = mix(col, light, smoothstep(0.45, 1.0, n) * (0.85 + 0.25 * lens));
  col = mix(col, vec3(0.30, 0.15, 0.07), 0.35 * smoothstep(0.3, 0.9, length(q - 0.5) * 2.0) * (1.0 - n));

  // Vignette, then fade towards the page colour while scrolling
  col *= 1.0 - 0.35 * dot(uv - 0.5, uv - 0.5) * 2.0;
  col = mix(dark, col, uDim);

  // Film grain sized in CSS pixels so it looks the same on every screen
  vec2 g = floor(gl_FragCoord.xy / uScale);
  float grain = hash(g + floor(uTime * 24.0) * 17.31) - 0.5;
  col += grain * (0.045 + 0.10 * n * uDim);

  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * Full-page animated background plus the small dot that trails the cursor.
 * Falls back to a flat page if WebGL is unavailable; draws a single still
 * frame for visitors who ask for reduced motion.
 */
export default function Background() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [hovering, setHovering] = useState(false);

  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 380, damping: 32, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 380, damping: 32, mass: 0.6 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { antialias: false, alpha: false });
    if (!canvas || !gl) return;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, "uRes");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uMouse = gl.getUniformLocation(program, "uMouse");
    const uDim = gl.getUniformLocation(program, "uDim");
    const uScale = gl.getUniformLocation(program, "uScale");

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = { x: 0.5, y: 0.5 };
    const mouse = { x: 0.5, y: 0.5 };
    let frame = 0;
    let scale = 1;
    const start = performance.now();

    const resize = () => {
      // Render at device resolution (capped) so the gradient stays sharp on retina screens
      scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * scale);
      canvas.height = Math.round(window.innerHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = () => {
      mouse.x += (target.x - mouse.x) * 0.045;
      mouse.y += (target.y - mouse.y) * 0.045;
      // Bright in the hero, close to black once the visitor scrolls into the text
      const dim = 1 - 0.72 * Math.min(window.scrollY / (window.innerHeight * 0.9), 1);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (performance.now() - start) / 1000);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uDim, dim);
      gl.uniform1f(uScale, scale);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reduceMotion && !document.hidden) frame = requestAnimationFrame(draw);
      else frame = 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x.set(e.clientX);
      y.set(e.clientY);
      setVisible(true);
      setHovering(!!(e.target as Element | null)?.closest?.("a, button, [data-cursor]"));
      target.x = e.clientX / window.innerWidth;
      target.y = 1 - e.clientY / window.innerHeight;
    };
    const onLeave = () => setVisible(false);
    const onResize = () => {
      resize();
      wake();
    };

    resize();
    wake();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", wake, { passive: true });
    document.addEventListener("visibilitychange", wake);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", wake);
      document.removeEventListener("visibilitychange", wake);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [x, y]);

  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 size-full" />
      <motion.div
        aria-hidden="true"
        style={{ x: sx, y: sy }}
        className="pointer-events-none fixed left-0 top-0 z-[70] mix-blend-difference"
      >
        <motion.div
          animate={{ scale: visible ? (hovering ? 2.5 : 1) : 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className="-ml-2 -mt-2 size-4 rounded-full bg-white"
        />
      </motion.div>
    </>
  );
}
