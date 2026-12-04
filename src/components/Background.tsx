"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue } from "framer-motion";
import { createFluid } from "@/lib/fluid";
import { NOISE_GLSL, createQuadProgram, now, subscribeTrail, tickTrail, trail } from "@/lib/trail";

// Slow, grainy smoke. A fluid simulation (lib/fluid.ts) says how far the cursor
// has pushed the smoke at each point and how much extra smoke it left there.
const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uDim;
uniform float uScale;
uniform sampler2D uFluid;
uniform vec2 uCell; // one fluid grid cell, in screen fractions
${NOISE_GLSL}

const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = ROT * p * 2.03 + vec2(13.1, 7.7); a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  float t = uTime * 0.04;

  // Look up the smoke where it was before the cursor carried it here
  vec3 fluid = texture2D(uFluid, uv).xyz;
  vec2 from = uv - fluid.xy * uCell;
  vec2 p = vec2(from.x * aspect, from.y);

  vec2 q = vec2(fbm(p * 1.3 + t), fbm(p * 1.3 + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p * 1.1 + q * 2.2 + vec2(1.7, 9.2) + t * 0.7), fbm(p * 1.1 + q * 2.2 + vec2(8.3, 2.8) - t * 0.6));
  float n = fbm(p * 0.9 + r * 2.0);
  n = smoothstep(0.25, 0.75, n);

  // Smoke stirred up by the cursor thickens what is already there
  float extra = 1.0 - exp(-fluid.z * 1.6);
  extra *= 0.35 + 0.65 * r.x; // wispy, with the smoke's own texture
  n = n + (1.0 - n) * extra * 0.7;

  vec3 dark = vec3(0.043, 0.039, 0.035);
  vec3 mid = vec3(0.19, 0.115, 0.07);
  vec3 light = vec3(0.52, 0.43, 0.33);
  vec3 col = mix(dark, mid, smoothstep(0.0, 0.55, n));
  col = mix(col, light, smoothstep(0.45, 1.0, n));
  col = mix(col, vec3(0.30, 0.15, 0.07), 0.35 * smoothstep(0.3, 0.9, length(q - 0.5) * 2.0) * (1.0 - n));
  col = mix(col, vec3(0.72, 0.61, 0.48), extra * 0.2);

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
    if (!canvas) return;
    const options = { antialias: false, alpha: false };
    const gl2 = canvas.getContext("webgl2", options) as WebGL2RenderingContext | null;
    const gl = (gl2 ?? canvas.getContext("webgl", options)) as WebGLRenderingContext | WebGL2RenderingContext | null;
    if (!gl) return;
    const program = createQuadProgram(gl, FRAGMENT);
    if (!program) return;
    const loc = (name: string) => gl.getUniformLocation(program, name);
    const uRes = loc("uRes");
    const uTime = loc("uTime");
    const uDim = loc("uDim");
    const uScale = loc("uScale");
    const uFluid = loc("uFluid");
    const uCell = loc("uCell");

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Without WebGL2 float targets, or with reduced motion, the smoke simply is not stirred
    const fluid = gl2 && !reduceMotion ? createFluid(gl2) : null;
    const still = gl.createTexture(); // all-zero stand-in for the fluid
    gl.bindTexture(gl.TEXTURE_2D, still);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

    const unsubscribe = subscribeTrail();
    let frame = 0;
    let scale = 1;
    let previous = now();

    const resize = () => {
      // Sharper than CSS resolution on retina screens, capped to stay smooth
      scale = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(window.innerWidth * scale);
      canvas.height = Math.round(window.innerHeight * scale);
      fluid?.resize(window.innerWidth, window.innerHeight);
    };

    const draw = () => {
      tickTrail();
      const t = now();
      const dt = Math.min(Math.max(t - previous, 1 / 240), 1 / 30);
      previous = t;
      fluid?.step(dt, trail.mouse.active ? trail.mouse : null, window.innerWidth, window.innerHeight);

      // Bright in the hero, close to black once the visitor scrolls into the text
      const dim = 1 - 0.72 * Math.min(window.scrollY / (window.innerHeight * 0.9), 1);
      gl.useProgram(program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fluid ? fluid.texture() : still);
      gl.uniform1i(uFluid, 0);
      gl.uniform2f(uCell, fluid ? 1 / fluid.size.w : 0, fluid ? 1 / fluid.size.h : 0);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uDim, dim);
      gl.uniform1f(uScale, scale);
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
