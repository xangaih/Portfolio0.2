"use client";

import { useEffect, useRef, useState } from "react";
import { container, display, label } from "@/components/ui";
import { NOISE_GLSL, TRAIL_GLSL, createQuadProgram, now, subscribeTrail, trail } from "@/lib/trail";

const WORDS = ["KHANGAI", "ENKHBAT"];

// The name is drawn as live grain: the letter shapes are only a mask. Grains
// flicker at the edges, scatter around the cursor and along its trail, then
// grow back.
const FRAGMENT = `
precision highp float;
uniform sampler2D uMask;
uniform vec2 uRes;
uniform float uScale;
uniform vec2 uOrigin;
uniform vec3 uMouse;
uniform float uIntro;
${NOISE_GLSL}
${TRAIL_GLSL}

void main() {
  vec2 css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;
  vec2 uv = css * uScale / uRes;
  vec2 px = uScale / uRes;

  // Soft-edged letter shape
  float soft = texture2D(uMask, uv).a * 0.28;
  soft += texture2D(uMask, uv + vec2(2.2, 0.0) * px).a * 0.18;
  soft += texture2D(uMask, uv - vec2(2.2, 0.0) * px).a * 0.18;
  soft += texture2D(uMask, uv + vec2(0.0, 2.2) * px).a * 0.18;
  soft += texture2D(uMask, uv - vec2(0.0, 2.2) * px).a * 0.18;
  if (soft < 0.01) discard;

  // How strongly this spot is being swept away
  vec2 view = css + uOrigin;
  float erode = trailAt(view, 66.0, 3.2) * 1.25;
  vec2 dm = view - uMouse.xy;
  erode = max(erode, uMouse.z * exp(-dot(dm, dm) / (95.0 * 95.0)));
  erode = max(erode, 1.0 - uIntro);

  vec2 cell = floor(css / 1.4);
  float tick = floor(uNow * 11.0);
  float g = hash(cell + tick * 7.13);
  float g2 = hash(cell * 1.7 + floor(uNow * 5.0) * 3.71);
  float lump = noise(css * 0.045 + vec2(uNow * 0.35, -uNow * 0.25));

  float a = step(0.5 + (g - 0.5) * 0.75, soft); // flickering, grainy edge
  a *= step(g2, 0.988); // the odd missing grain inside
  a *= step(erode * 1.12, 0.12 + 0.88 * mix(g, lump, 0.45)); // scatter and regrow

  gl_FragColor = vec4(vec3(0.945, 0.929, 0.902) * a, a);
}
`;

export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const letters = useRef<(HTMLSpanElement | null)[]>([]);
  // Until the grain canvas is running, the plain text stays hidden; if WebGL
  // is unavailable the text itself is shown instead.
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: true });
    const program = gl && createQuadProgram(gl, FRAGMENT);
    if (!gl || !program) {
      setFallback(true);
      return;
    }

    const uRes = gl.getUniformLocation(program, "uRes");
    const uScale = gl.getUniformLocation(program, "uScale");
    const uOrigin = gl.getUniformLocation(program, "uOrigin");
    const uMouse = gl.getUniformLocation(program, "uMouse");
    const uIntro = gl.getUniformLocation(program, "uIntro");
    const uNow = gl.getUniformLocation(program, "uNow");
    const uTrail = gl.getUniformLocation(program, "uTrail");

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.clearColor(0, 0, 0, 0);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const unsubscribe = subscribeTrail();
    const mask = document.createElement("canvas");
    const ctx = mask.getContext("2d")!;
    const started = now();
    let scale = 1;
    let frame = 0;
    let inView = true;

    // Paint the letters where the (invisible) text sits, and use that as the mask
    const rasterize = () => {
      const box = canvas.getBoundingClientRect();
      scale = Math.min(window.devicePixelRatio || 1, 2, 4096 / Math.max(box.width, 1));
      canvas.width = mask.width = Math.round(box.width * scale);
      canvas.height = mask.height = Math.round(box.height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, box.width, box.height);
      ctx.fillStyle = "#fff";
      ctx.textBaseline = "alphabetic";
      for (const el of letters.current) {
        if (!el) continue;
        const style = getComputedStyle(el);
        ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const rect = el.getBoundingClientRect();
        const m = ctx.measureText(el.textContent ?? "");
        const ascent = m.fontBoundingBoxAscent;
        const baseline = rect.top - box.top + (rect.height - (ascent + m.fontBoundingBoxDescent)) / 2 + ascent;
        ctx.fillText(el.textContent ?? "", rect.left - box.left, baseline);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    };

    const draw = () => {
      const box = canvas.getBoundingClientRect();
      const t = now();
      const intro = reduceMotion ? 1 : Math.min((t - started) / 1.8, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uScale, scale);
      gl.uniform2f(uOrigin, box.left, box.top);
      gl.uniform3f(uMouse, trail.mouse.x, trail.mouse.y, trail.mouse.active ? 1 : 0);
      gl.uniform1f(uIntro, intro * intro * (3 - 2 * intro));
      gl.uniform1f(uNow, reduceMotion ? 0 : t);
      gl.uniform3fv(uTrail, trail.data);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reduceMotion && inView && !document.hidden) frame = requestAnimationFrame(draw);
      else frame = 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const refresh = () => {
      rasterize();
      wake();
    };

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) wake();
    });
    observer.observe(section);

    refresh();
    document.fonts?.ready.then(refresh);
    window.addEventListener("resize", refresh);
    document.addEventListener("visibilitychange", wake);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      unsubscribe();
      window.removeEventListener("resize", refresh);
      document.removeEventListener("visibilitychange", wake);
    };
  }, []);

  let index = 0;

  return (
    <section
      id="hero"
      ref={sectionRef}
      className={`${container} relative flex min-h-svh flex-col justify-center overflow-hidden`}
    >
      {/* Rough printed-ink edge, used only by the no-WebGL fallback */}
      <svg aria-hidden="true" className="absolute size-0">
        <filter id="ink" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="4" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>

      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />

      <h1
        aria-label="Khangai Enkhbat"
        className={`${display} flex select-none flex-col text-[18.6vw] lg:flex-row lg:justify-between lg:gap-[0.34em] lg:text-[10.1vw] ${
          fallback ? "ink text-fg" : "text-transparent"
        }`}
      >
        {WORDS.map((word) => (
          <span key={word} aria-hidden="true" className="flex justify-between lg:flex-1">
            {word.split("").map((letter) => {
              const i = index++;
              return (
                <span
                  key={i}
                  ref={(el) => {
                    letters.current[i] = el;
                  }}
                  className="inline-block"
                >
                  {letter}
                </span>
              );
            })}
          </span>
        ))}
      </h1>

      <div className={`${label} absolute inset-x-4 bottom-4 flex justify-between text-fg sm:inset-x-6`}>
        <span>(Scroll)</span>
      </div>
    </section>
  );
}
