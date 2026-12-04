"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue } from "framer-motion";
import { NOISE_GLSL, TRAIL_GLSL, createQuadProgram, now, subscribeTrail, tickTrail, trail } from "@/lib/trail";

// Slow, grainy smoke. The cursor leaves a bright wake in it that fades out.
const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform float uDim;
uniform float uScale;
${NOISE_GLSL}
${TRAIL_GLSL}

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
  float t = uTime * 0.04;

  // Wake left behind the cursor, with a soft organic edge
  vec2 css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;
  float wake = trailAt(css, 58.0, 3.0);
  wake *= 0.7 + 0.7 * noise(css * 0.011 + vec2(t * 3.0, -t * 2.0));
  wake = clamp(wake, 0.0, 1.0);

  // Gentle lens around the dot
  vec2 d = p - m;
  float lens = exp(-dot(d, d) * 5.0) * uPresence;
  p += d * 0.22 * lens;

  vec2 q = vec2(fbm(p * 1.3 + t), fbm(p * 1.3 + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p * 1.1 + q * 2.2 + vec2(1.7, 9.2) + t * 0.7), fbm(p * 1.1 + q * 2.2 + vec2(8.3, 2.8) - t * 0.6));
  float n = fbm(p * 0.9 + r * 2.0);
  n = smoothstep(0.25, 0.75, n);

  vec3 dark = vec3(0.043, 0.039, 0.035);
  vec3 mid = vec3(0.19, 0.115, 0.07);
  vec3 light = vec3(0.52, 0.43, 0.33);
  vec3 col = mix(dark, mid, smoothstep(0.0, 0.55, n));
  col = mix(col, light, smoothstep(0.45, 1.0, n));
  col = mix(col, vec3(0.30, 0.15, 0.07), 0.35 * smoothstep(0.3, 0.9, length(q - 0.5) * 2.0) * (1.0 - n));
  col = mix(col, vec3(0.78, 0.67, 0.54), wake * wake * (3.0 - 2.0 * wake) * 0.6);

  // Vignette, then fade towards the page colour while scrolling
  col *= 1.0 - 0.35 * dot(uv - 0.5, uv - 0.5) * 2.0;
  col = mix(dark, col, uDim);

  // Film grain sized in CSS pixels so it looks the same on every screen
  vec2 g = floor(gl_FragCoord.xy / uScale);
  float grain = hash(g + floor(uTime * 24.0) * 17.31) - 0.5;
  col += grain * (0.045 + 0.10 * max(n, wake) * uDim);

  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * Full-page animated background plus the ball that replaces the cursor.
 * Falls back to a flat page if WebGL is unavailable; draws a single still
 * frame for visitors who ask for reduced motion.
 */
export default function Background() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [typing, setTyping] = useState(false); // over a text field: the normal caret takes over

  const x = useMotionValue(-100);
  const y = useMotionValue(-100);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      // The ball is the pointer, so it sticks to the cursor exactly; the trail eases behind it
      x.set(e.clientX);
      y.set(e.clientY);
      setVisible(true);
      document.documentElement.classList.add("ball-cursor");
      const target = e.target as Element | null;
      setTyping(!!target?.closest?.("input, textarea, select, [contenteditable]"));
      setHovering(!!(e.target as Element | null)?.closest?.("a, button, [data-cursor]"));
    };
    const onLeave = () => setVisible(false);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.documentElement.classList.remove("ball-cursor");
    };
  }, [x, y]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { antialias: false, alpha: false });
    if (!canvas || !gl) return;
    const program = createQuadProgram(gl, FRAGMENT);
    if (!program) return;

    const uRes = gl.getUniformLocation(program, "uRes");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uNow = gl.getUniformLocation(program, "uNow");
    const uMouse = gl.getUniformLocation(program, "uMouse");
    const uDim = gl.getUniformLocation(program, "uDim");
    const uScale = gl.getUniformLocation(program, "uScale");
    const uTrail = gl.getUniformLocation(program, "uTrail");
    const uPresence = gl.getUniformLocation(program, "uPresence");

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const unsubscribe = subscribeTrail();
    let frame = 0;
    let scale = 1;

    const resize = () => {
      // Sharper than CSS resolution on retina screens, capped to stay smooth
      scale = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(window.innerWidth * scale);
      canvas.height = Math.round(window.innerHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = () => {
      tickTrail();
      // Bright in the hero, close to black once the visitor scrolls into the text
      const dim = 1 - 0.72 * Math.min(window.scrollY / (window.innerHeight * 0.9), 1);
      const t = now();
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uNow, t);
      gl.uniform2f(uMouse, trail.head.x / window.innerWidth, 1 - trail.head.y / window.innerHeight);
      gl.uniform1f(uPresence, trail.presence);
      gl.uniform1f(uDim, dim);
      gl.uniform1f(uScale, scale);
      gl.uniform3fv(uTrail, trail.data);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reduceMotion && !document.hidden) frame = requestAnimationFrame(draw);
      else frame = 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const onResize = () => {
      resize();
      wake();
    };

    resize();
    wake();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", wake, { passive: true });
    document.addEventListener("visibilitychange", wake);
    return () => {
      cancelAnimationFrame(frame);
      unsubscribe();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 size-full" />
      <motion.div
        aria-hidden="true"
        style={{ x, y }}
        className="pointer-events-none fixed left-0 top-0 z-[70] mix-blend-difference"
      >
        <motion.div
          animate={{ scale: visible && !typing ? (hovering ? 3 : 1) : 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className="-ml-2 -mt-2 size-4 rounded-full bg-white"
        />
      </motion.div>
    </>
  );
}
