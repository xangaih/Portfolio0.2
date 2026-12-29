import * as THREE from "three";
import { SHOE_SCALE } from "@/lib/shoe";

/**
 * Materials for the hero's robot and its things. They are ordinary physically
 * based materials with fine detail (paint texture, wood grain, knit, knurling)
 * computed in the shader from each surface's own position, so nothing has to
 * be downloaded and nothing needs texture coordinates.
 */

export type Shared = { uTick: THREE.IUniform<number>; uGrow: THREE.IUniform<number> };

const NOISE = /* glsl */ `
  varying vec3 vObj;
  varying vec3 vWorld;
  uniform float uTick, uGrow;
  uniform mat3 normalMatrix;
  float hash1(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float vnoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash1(i), hash1(i + vec3(1, 0, 0)), f.x), mix(hash1(i + vec3(0, 1, 0)), hash1(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash1(i + vec3(0, 0, 1)), hash1(i + vec3(1, 0, 1)), f.x), mix(hash1(i + vec3(0, 1, 1)), hash1(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
`;

type Detail = {
  /** GLSL body of \`float height(vec3 p)\`: small bumps, in world units. */
  height?: string;
  /** Finest repeat in the bumps; they fade out before they would shimmer. */
  period?: number;
  /** GLSL that may change \`vec3 c\` (colour) and \`float r\` (roughness) at \`vec3 p\`. */
  tint?: string;
  /** Extra declarations for the vertex and fragment shaders, and code that fills them in. */
  vertex?: [declare: string, code: string];
  fragment?: string;
  uniforms?: Record<string, THREE.IUniform>;
};

function surface(
  material: THREE.MeshStandardMaterial,
  shared: Shared,
  { height = "return 0.0;", period = 0.02, tint = "", vertex = ["", ""], fragment = "", uniforms = {} }: Detail = {},
) {
  const bumpy = height !== "return 0.0;";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vObj;\nvarying vec3 vWorld;\n${vertex[0]}`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>\nvObj = position;\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\n${vertex[1]}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE}\n${fragment}\nfloat height(vec3 p) { ${height} }`)
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        {
          vec3 p = vObj;
          vec3 c = diffuseColor.rgb;
          float r = roughnessFactor;
          float fine = 1.0 - smoothstep(0.25, 0.8, length(fwidth(vObj)) / ${period.toFixed(4)});
          ${tint}
          diffuseColor.rgb = c;
          roughnessFactor = clamp(r, 0.04, 1.0);
        }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        ${
          bumpy
            ? `{
          float fade = 1.0 - smoothstep(0.25, 0.8, length(fwidth(vObj)) / ${period.toFixed(4)});
          if (fade > 0.0) {
            const float e = ${(period * 0.12).toFixed(5)};
            float h = height(vObj);
            vec3 slope = vec3(height(vObj + vec3(e, 0, 0)), height(vObj + vec3(0, e, 0)), height(vObj + vec3(0, 0, e))) - h;
            slope = normalMatrix * (slope / e) * fade;
            normal = normalize(normal - (slope - dot(slope, normal) * normal));
          }
        }`
            : ""
        }`,
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        // A touch of film grain, so it sits in the same picture as the background
        float grit = hash1(vec3(floor(gl_FragCoord.xy), uTick));
        gl_FragColor.rgb *= 0.95 + 0.1 * grit;
        // Rises out of the floor on load
        if (vWorld.y + grit * 0.5 > uGrow) discard;`,
      );
  };
  // Materials with different detail must not share a program
  material.customProgramCacheKey = () => height + period + tint;
  return material;
}

/** Soft boxes in a dark, warm room: what the shiny parts reflect. */
export function studio(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const glow = (color: number, power: number, side: THREE.Side = THREE.DoubleSide) => {
    const m = new THREE.MeshBasicMaterial({ color, side });
    m.color.multiplyScalar(power);
    return m;
  };
  const room = new THREE.Mesh(new THREE.BoxGeometry(30, 16, 30), glow(0x54463a, 0.55, THREE.BackSide));
  room.position.y = 6;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), glow(0x4a3626, 0.5));
  floor.position.y = -1.9;
  scene.add(room, floor);
  const panel = (w: number, h: number, at: [number, number, number], color: number, power: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(color, power));
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  panel(8, 5, [-7, 8, 6], 0xfff4e6, 9); // main, high on the left
  panel(2.2, 10, [11, 4, 1], 0xdbe8ff, 7); // cool strip on the right
  panel(12, 1.6, [0, 11, -7], 0xffffff, 6); // edge light from behind
  panel(1.2, 7, [-12, 3, -4], 0xffffff, 4);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.02);
  pmrem.dispose();
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    o.material.dispose();
  });
  return target;
}

export function createMaterials(shared: Shared) {
  const std = (o: THREE.MeshStandardMaterialParameters, d?: Detail) => surface(new THREE.MeshStandardMaterial(o), shared, d);
  const coat = (o: THREE.MeshPhysicalMaterialParameters, d?: Detail) => surface(new THREE.MeshPhysicalMaterial(o), shared, d);
  const speckle = "return 0.0005 * vnoise(p * 62.0);";
  return {
    // Robot
    paint: coat(
      { color: 0xb9b2a6, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.3 },
      { height: speckle, period: 0.016, tint: "r *= 0.86 + 0.3 * vnoise(p * 5.0); c *= 0.95 + 0.07 * vnoise(p * 2.3);" },
    ),
    graphite: std(
      { color: 0x24221f, roughness: 0.5, metalness: 0.35 },
      { height: speckle, period: 0.016, tint: "r *= 0.85 + 0.35 * vnoise(p * 6.0);" },
    ),
    rubber: std({ color: 0x121110, roughness: 0.88 }, { height: "return 0.0016 * vnoise(p * 70.0);", period: 0.014 }),
    steel: std(
      { color: 0xc4c1bc, roughness: 0.36, metalness: 1 },
      { tint: "r *= 0.75 + 0.6 * vnoise(vec3(p.x * 3.0, p.y * 60.0, p.z * 3.0));" },
    ),
    cap: coat(
      { color: 0x6f9cc6, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.18 },
      { tint: "r *= 0.9 + 0.25 * vnoise(p * 7.0);" },
    ),
    glow: surface(new THREE.MeshStandardMaterial({ color: 0x0a0f14, emissive: 0x7db8f0, emissiveIntensity: 1.5 }), shared),
    // Things
    wood: std(
      { color: 0xffffff, roughness: 0.58 },
      {
        height: "return 0.0009 * vnoise(p * vec3(6.0, 90.0, 90.0));",
        period: 0.016,
        // Growth rings around an axis well outside the block, cut lengthwise along x
        tint: `vec2 q = p.yz + vec2(0.62, 0.35) + 0.035 * vec2(vnoise(p * vec3(1.6, 3.0, 3.0)), vnoise(p.zxy * vec3(3.0, 1.6, 3.0) + 9.0));
          float ring = fract(length(q) * 19.0);
          float late = smoothstep(0.35, 0.92, ring) * (1.0 - smoothstep(0.92, 1.0, ring));
          float pores = vnoise(p * vec3(9.0, 120.0, 120.0));
          c = mix(vec3(0.62, 0.43, 0.26), vec3(0.42, 0.255, 0.135), late * 0.5);
          c *= 0.86 + 0.2 * mix(0.5, pores, fine) + 0.1 * vnoise(p * 4.0);
          r += 0.12 * late;`,
      },
    ),
    lacquer: coat(
      { color: 0x5d8dbb, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.28 },
      {
        height: "return 0.0008 * vnoise(p * vec3(8.0, 70.0, 70.0));",
        period: 0.018,
        tint: `// Paint worn thin along the edges, wood showing through
          vec3 a = abs(p) / 0.28;
          float edge = max(min(a.x, a.y), max(min(a.y, a.z), min(a.x, a.z)));
          float worn = smoothstep(0.93, 0.985, edge + 0.07 * (vnoise(p * 13.0) - 0.5));
          c = mix(c * (0.93 + 0.12 * vnoise(p * 5.0)), vec3(0.5, 0.36, 0.23), worn * 0.8);
          r = mix(r, 0.75, worn);`,
      },
    ),
    print: std({ color: 0xece6da, roughness: 0.6 }, { tint: "c *= 0.93 + 0.1 * vnoise(p * 30.0);" }),
    urethane: std(
      { color: 0x47739f, roughness: 0.6 },
      {
        height: "return 0.001 * vnoise(p * 55.0);",
        period: 0.018,
        tint: "c *= 0.9 + 0.16 * vnoise(p * 6.0); r *= 0.85 + 0.3 * vnoise(p * 9.0);",
      },
    ),
    knurl: std(
      { color: 0xc2c0bc, roughness: 0.3, metalness: 1 },
      {
        height: `if (abs(p.x) > 0.17) return 0.0;
          float a = atan(p.y, p.z) * 0.066;
          vec2 k = abs(fract(vec2(p.x + a, p.x - a) / 0.017) - 0.5);
          return 0.005 * min(k.x, k.y) * 2.0;`,
        period: 0.017,
        tint: "if (abs(p.x) < 0.17) { r += 0.16; c *= 0.8; }",
      },
    ),
  };
}

/** What the shoe is made of: knit, foam, rubber and padding in one material, plus the laces. */
export function shoeMaterials(shared: Shared, art: THREE.Texture, low: number) {
  const skin = surface(new THREE.MeshStandardMaterial({ roughness: 0.8 }), shared, {
    uniforms: { uArt: { value: art } },
    vertex: [
      "attribute vec4 stuff; attribute float open; varying vec4 vStuff; varying float vOpen; varying vec3 vFace;",
      "vStuff = stuff; vOpen = open; vFace = normal;",
    ],
    fragment: `uniform sampler2D uArt;
      varying vec4 vStuff;
      varying float vOpen;
      varying vec3 vFace;
      vec3 drawing(vec2 at, float sheet) {
        vec2 uv = (at - vec2(60.0, 0.0)) / vec2(1480.0, 740.0);
        uv.y = clamp(uv.y, 0.004, 0.996);
        return texture2D(uArt, vec2(uv.x, (uv.y + sheet) / 3.0)).rgb;
      }`,
    // Knit on the cloth, a fine diamond pattern moulded into the foam
    height: `if (vStuff.z > 0.5) return 0.0;
      vec3 a = abs(normalize(vFace));
      vec2 q = (a.z > a.x && a.z > a.y ? p.xy : a.x > a.y ? p.zy : p.xz) / 0.0085;
      if (vStuff.y > 0.5) return 0.0001 * (abs(fract(q.x + q.y) - 0.5) + abs(fract(q.x - q.y) - 0.5));
      return 0.0003 * smoothstep(-0.36, -0.3, p.x) * abs(sin(q.x * 3.14159) * sin(q.y * 3.14159 + floor(q.x) * 1.5708));`,
    period: 0.009,
    tint: `vec3 n = normalize(vFace);
      // Back to the pixels of the drawings
      vec3 px = vec3(p.x / ${SHOE_SCALE} + 799.5, 1200.0 - (p.y + ${low.toFixed(4)}) / ${SHOE_SCALE}, p.z / ${SHOE_SCALE});
      vec3 fromSide = drawing(vec2(px.x, px.y - 500.0), n.z > 0.0 ? 0.0 : 1.0);
      vec3 fromTop = drawing(vec2(px.x, px.z + 370.0), 2.0);
      // Crisp borders between the materials, whatever the size of the triangles
      float lining = smoothstep(0.72, 0.9, vStuff.w);
      float rubber = smoothstep(0.4, 0.6, vStuff.z);
      float rest = max(0.0, 1.0 - lining - rubber);
      float sole = step(0.001, vStuff.y);
      float tongue = step(vStuff.x + vStuff.y + vStuff.z, 0.001);
      float facing = smoothstep(0.62, 0.78, n.y) * smoothstep(1000.0, 1120.0, px.x);
      fromSide = mix(fromSide, drawing(vec2(px.z + 280.0, px.y - 560.0), 2.0), smoothstep(0.62, 0.8, -n.x) * step(px.x, 400.0));
      vec3 cloth = mix(fromSide, fromTop, max(facing, tongue));
      vec3 foam = mix(vec3(0.91, 0.91, 0.93), fromSide, smoothstep(0.3, 0.6, abs(n.z)));
      c = mix(cloth, foam, sole) * rest + vec3(0.032, 0.028, 0.032) * rubber + vec3(0.036, 0.029, 0.037) * lining;
      r = mix(0.9, 0.62, sole) * rest + 0.7 * rubber + 0.96 * lining;
      // Light that never reaches the creases and tunnels
      c *= mix(vec3(mix(0.2, 0.42, vStuff.y)), vec3(1.0), smoothstep(0.0, 0.7, vOpen));`,
  });
  const laces = surface(new THREE.MeshStandardMaterial({ roughness: 0.85 }), shared, {
    vertex: ["attribute vec2 along; attribute float open; varying vec2 vAlong; varying float vOpen;", "vAlong = along; vOpen = open;"],
    fragment: "varying vec2 vAlong; varying float vOpen;",
    tint: `if (vAlong.x < -0.1) c = vec3(0.56, 0.55, 0.54); // webbing loops
      else {
        // Black cord with pale flecks woven through
        vec2 q = vec2(vAlong.x / 0.0125, vAlong.y * 8.0);
        q.x += 0.5 * mod(floor(q.y), 2.0);
        vec2 f = fract(q) - 0.5;
        float fleck = 1.0 - smoothstep(0.7, 1.0, length(f / vec2(0.2, 0.34)));
        // From afar the flecks blend into an even dark grey
        fleck = mix(fleck, 0.2, smoothstep(0.35, 0.9, fwidth(vAlong.x) / 0.0125));
        c = mix(vec3(0.018), vec3(0.82, 0.82, 0.84), fleck);
      }
      c *= mix(0.3, 1.0, vOpen);`,
  });
  return { skin, laces };
}

export type Materials = ReturnType<typeof createMaterials>;
export type ShoeMaterials = ReturnType<typeof shoeMaterials>;
