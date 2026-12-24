import * as CANNON from "cannon-es";
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * The things the hero's robot arm plays with: two blocks (one carries the
 * Claude logo), a max-cushion running shoe and a dumbbell. Each one is a mesh
 * plus the solid shapes the physics uses for it.
 *
 * Every thing's origin is its centre of mass. Its long side lies along x, its
 * top is +y, and the gripper closes on it along z.
 */

export const BLOCK = 0.56;

// Claude logo outline (Simple Icons, 24 x 24)
const CLAUDE =
  "m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z";

export type Materials = Record<"blue" | "dark" | "light" | "ink", THREE.Material>;

export type Thing = {
  name: "block" | "claude" | "shoe" | "dumbbell";
  mesh: THREE.Group;
  body: CANNON.Body;
  /** Where the fingers take hold, and how far each one is from the middle when they do. */
  grasp: THREE.Vector3;
  spread: number;
  /** Turns that make no difference to the gripper. */
  same: THREE.Quaternion[];
  /** Corner points, for measuring how much room it takes up. */
  corners: THREE.Vector3[];
  /** Autopilot leaves it alone until this time after failing to pick it up. */
  skipUntil: number;
};

const turn = (x: number, y: number, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

type Solid = { shape: CANNON.Shape; at?: [number, number, number] };

function make(
  name: Thing["name"],
  mass: number,
  parts: [THREE.BufferGeometry, THREE.Material][],
  solids: Solid[],
  hold: { grasp: [number, number, number]; spread: number; same: THREE.Quaternion[] },
): Thing {
  const mesh = new THREE.Group();
  for (const [geometry, material] of parts) {
    const part = new THREE.Mesh(geometry, material);
    part.castShadow = part.receiveShadow = true;
    mesh.add(part);
  }
  const body = new CANNON.Body({ mass, linearDamping: 0.04, angularDamping: 0.12, sleepSpeedLimit: 0.14, sleepTimeLimit: 0.35 });
  const corners: THREE.Vector3[] = [];
  for (const { shape, at = [0, 0, 0] } of solids) {
    body.addShape(shape, new CANNON.Vec3(...at));
    const points =
      shape instanceof CANNON.Box ? shape.convexPolyhedronRepresentation.vertices : (shape as CANNON.ConvexPolyhedron).vertices;
    for (const p of points) corners.push(new THREE.Vector3(p.x + at[0], p.y + at[1], p.z + at[2]));
  }
  return { name, mesh, body, corners, skipUntil: 0, ...hold, grasp: new THREE.Vector3(...hold.grasp) };
}

const box = (x: number, y: number, z: number) => new CANNON.Box(new CANNON.Vec3(x / 2, y / 2, z / 2));

// ---- Blocks ---------------------------------------------------------------
function block(m: Materials, logo: boolean): Thing {
  const parts: [THREE.BufferGeometry, THREE.Material][] = [[new RoundedBoxGeometry(BLOCK, BLOCK, BLOCK, 4, 0.045), m.blue]];
  if (logo) {
    const svg = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${CLAUDE}"/></svg>`);
    const shapes = svg.paths.flatMap((path) => path.toShapes());
    const size = 0.43 / 24;
    const face = new THREE.ExtrudeGeometry(shapes, { depth: 0.02 / size, bevelEnabled: false, curveSegments: 4 });
    face.translate(-12, -12, 0).rotateX(Math.PI).scale(size, size, size);
    face.translate(0, 0, BLOCK / 2 + 0.014);
    const sides = [turn(0, 0), turn(0, Math.PI / 2), turn(0, Math.PI), turn(0, -Math.PI / 2), turn(-Math.PI / 2, 0), turn(Math.PI / 2, 0)];
    for (const side of sides) parts.push([face.clone().applyQuaternion(side), m.ink]);
    face.dispose();
  }
  const quarter = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2);
  return make(logo ? "claude" : "block", 1, parts, [{ shape: box(BLOCK, BLOCK, BLOCK) }], {
    grasp: [0, 0, 0],
    spread: BLOCK / 2,
    same: quarter.flatMap((x) => quarter.flatMap((y) => quarter.map((z) => turn(x, y, z)))),
  });
}

// ---- Dumbbell -------------------------------------------------------------
function dumbbell(m: Materials): Thing {
  const radius = 0.29;
  const headWidth = 0.27;
  const reach = 0.34; // middle to the centre of a head
  // Hexagon in the y-z plane, flat side down
  const hex = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = ((i + 0.5) * Math.PI) / 3 - Math.PI / 2;
    return [Math.sin(a) * radius, Math.cos(a) * radius] as const;
  });
  const bevel = 0.035;
  const outline = new THREE.Shape(hex.map(([y, z]) => new THREE.Vector2(z, y).multiplyScalar(1 - bevel / radius)));
  const parts: [THREE.BufferGeometry, THREE.Material][] = [];
  const solids: Solid[] = [];
  for (const side of [-1, 1]) {
    const head = new THREE.ExtrudeGeometry(outline, {
      depth: headWidth - bevel * 2,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    });
    head
      .translate(0, 0, -(headWidth - bevel * 2) / 2)
      .rotateY(Math.PI / 2)
      .translate(side * reach, 0, 0);
    parts.push([head, m.blue]);
    // Round plate set into the end
    const plate = new THREE.CylinderGeometry(0.15, 0.15, 0.02, 28)
      .rotateZ(Math.PI / 2)
      .translate(side * (reach + headWidth / 2 + 0.004), 0, 0);
    parts.push([plate, m.dark]);

    const vertices = [-1, 1].flatMap((end) => hex.map(([y, z]) => new CANNON.Vec3((end * headWidth) / 2, y, z)));
    const faces = [[0, 1, 2, 3, 4, 5], [11, 10, 9, 8, 7, 6], ...[0, 1, 2, 3, 4, 5].map((i) => [i, i + 6, ((i + 1) % 6) + 6, (i + 1) % 6])];
    solids.push({ shape: outward(new CANNON.ConvexPolyhedron({ vertices, faces })), at: [side * reach, 0, 0] });
  }
  const bar = [
    [-0.22, 0.05],
    [-0.1, 0.06],
    [0, 0.066],
    [0.1, 0.06],
    [0.22, 0.05],
  ].map(([x, r]) => new THREE.Vector2(r, x));
  parts.push([new THREE.LatheGeometry(bar, 20).rotateZ(Math.PI / 2), m.light]);
  solids.push({ shape: box(0.44, 0.1, 0.1) });
  const sixth = [0, 1, 2, 3, 4, 5].map((i) => (i * Math.PI) / 3);
  return make("dumbbell", 7, parts, solids, {
    grasp: [0, 0, 0],
    spread: 0.066,
    same: sixth.flatMap((x) => [turn(x, 0), turn(x, 0).multiply(turn(0, Math.PI))]),
  });
}

/** Makes sure every face of a convex solid winds outwards, as the physics expects. */
function outward(shape: CANNON.ConvexPolyhedron) {
  const faces = shape.faces.map((face) => {
    const [a, b, c] = face.map((i) => shape.vertices[i]);
    const normal = b.vsub(a).cross(c.vsub(b));
    return normal.dot(a) < 0 ? [...face].reverse() : face;
  });
  return new CANNON.ConvexPolyhedron({ vertices: shape.vertices, faces });
}

// ---- Running shoe ---------------------------------------------------------
// u runs 0 (heel) to 1 (toe)
const LENGTH = 1.1;
const line = (points: [number, number][]) => {
  const curve = new THREE.CatmullRomCurve3(points.map(([u, v]) => new THREE.Vector3(u, v, 0)));
  const table = curve.getPoints(240);
  return (u: number) => {
    const i = table.findIndex((p) => p.x >= u);
    if (i <= 0) return i < 0 ? table[table.length - 1].y : table[0].y;
    const [a, b] = [table[i - 1], table[i]];
    return a.y + ((b.y - a.y) * (u - a.x)) / Math.max(b.x - a.x, 1e-6);
  };
};
const round = (u: number, heel: number, toe: number) =>
  Math.sqrt(Math.max(0, 1 - (1 - THREE.MathUtils.clamp(u / heel, 0, 1)) ** 2)) *
  Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 1 + toe) / toe) ** 2));
const plan = line([
  [0, 0.15],
  [0.15, 0.165],
  [0.42, 0.15],
  [0.7, 0.2],
  [0.85, 0.195],
  [1, 0.16],
]);
const halfWidth = (u: number) => plan(u) * (0.12 + 0.88 * round(u, 0.13, 0.24));
const soleTop = line([
  [0, 0.31],
  [0.1, 0.27],
  [0.5, 0.235],
  [0.8, 0.215],
  [1, 0.2],
]);
const soleBottom = (u: number) => 0.09 * Math.max(0, (u - 0.7) / 0.3) ** 2 + 0.05 * Math.max(0, (0.14 - u) / 0.14) ** 2;
const crown = line([
  [0, 0.6],
  [0.07, 0.64],
  [0.2, 0.56],
  [0.34, 0.57],
  [0.42, 0.62],
  [0.5, 0.53],
  [0.66, 0.42],
  [0.85, 0.345],
  [1, 0.25],
]);
const along = (u: number) => (u - 0.5) * LENGTH;

function shoe(m: Materials): Thing {
  const parts: [THREE.BufferGeometry, THREE.Material][] = [];
  const low = 0.22; // centre of mass above the ground

  // Sole: a side profile with a row of big hollow pods, pulled to the shoe's outline
  const PODS = 6;
  const profile = new THREE.Shape();
  const steps = 96;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const pod = Math.abs(Math.sin(u * PODS * Math.PI)); // 0 between pods
    profile[i ? "lineTo" : "moveTo"](along(u), soleBottom(u) + 0.055 * (1 - pod) ** 2.2);
  }
  for (let i = steps; i >= 0; i--) profile.lineTo(along(i / steps), soleTop(i / steps));
  for (let i = 0; i < PODS; i++) {
    const u = (i + 0.5) / PODS;
    const toe = i === PODS - 1;
    const y = soleBottom(u) + (toe ? 0.078 : 0.105);
    const [rx, ry] = toe ? [0.05, 0.028] : [0.066, 0.052];
    const hole = new THREE.Path();
    hole.absellipse(along(u), y, rx, ry, 0, Math.PI * 2, true, 0);
    profile.holes.push(hole);
    // Seen from a distance the hollows read as dark
    const hollow = new THREE.CylinderGeometry(1, 1, halfWidth(u) * 1.66, 24).rotateX(Math.PI / 2).scale(rx * 1.02, ry * 1.02, 1);
    parts.push([hollow.translate(along(u), y, 0), m.ink]);
  }
  const sole = new THREE.ExtrudeGeometry(profile, { depth: 2, bevelEnabled: false, curveSegments: 18, steps: 6 });
  sole.translate(0, 0, -1);
  bend(sole, (p) => p.setZ(p.z * (halfWidth(p.x / LENGTH + 0.5) + 0.02) * (0.94 + 0.06 * Math.min(1, p.y / 0.12))));
  parts.push([sole, m.light]);

  // Upper: rings from the heel to the toe, dipping in where the foot goes
  const rows = 72;
  const around = 40;
  const positions: number[] = [];
  const index: number[] = [];
  const surface = (u: number, side: number) => {
    // side: -1 .. 1 across the shoe, over the top
    const a = ((1 - side) * Math.PI) / 2;
    const w = halfWidth(u) * (0.97 - 0.1 * Math.sin(a));
    const z = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.85 * w;
    const base = soleTop(u) - 0.004;
    const top = base + (crown(u) - base) * Math.min(1, round(u, 0.05, 0.16) + 0.15);
    let y = base + (top - base) * Math.sin(a) ** 0.62;
    const open = THREE.MathUtils.smoothstep(u, 0.055, 0.1) * (1 - THREE.MathUtils.smoothstep(u, 0.36, 0.41));
    y -= 0.27 * open * (1 - THREE.MathUtils.smoothstep(Math.abs(z), w * 0.5, w * 0.72));
    return new THREE.Vector3(along(u), y, z);
  };
  for (let i = 0; i <= rows; i++) {
    const u = 0.012 + (i / rows) * 0.972;
    for (let j = 0; j <= around; j++) positions.push(...surface(u, (j / around) * 2 - 1).toArray());
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j;
      const b = a + around + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const upper = new THREE.BufferGeometry();
  upper.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  upper.setIndex(index);
  upper.computeVertexNormals();
  parts.push([upper, m.blue]);

  // Dark lining, laces, heel tab
  parts.push([new THREE.SphereGeometry(1, 24, 12).scale(0.15, 0.03, 0.078).translate(along(0.235), 0.45, 0), m.ink]);
  for (const u of [0.45, 0.515, 0.58, 0.645]) {
    const points = [-0.62, -0.35, 0, 0.35, 0.62].map((s) =>
      surface(u + Math.abs(s) * 0.02, s * 0.8).add(new THREE.Vector3(0.004, 0.012, 0)),
    );
    parts.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, 0.017, 7), m.light]);
  }
  parts.push([new RoundedBoxGeometry(0.035, 0.13, 0.07, 2, 0.012).rotateZ(0.12).translate(along(0.012), 0.55, 0), m.light]);

  for (const [geometry] of parts) geometry.translate(0, -low, 0);
  return make(
    "shoe",
    0.7,
    parts,
    [
      { shape: box(0.92, 0.24, 0.34), at: [-0.03, 0.12 - low, 0] },
      { shape: box(0.46, 0.34, 0.27), at: [along(0.24), 0.41 - low, 0] },
      { shape: box(0.42, 0.18, 0.31), at: [along(0.68), 0.3 - low, 0] },
    ],
    { grasp: [along(0.44), 0.42 - low, 0], spread: 0.125, same: [turn(0, 0), turn(0, Math.PI)] },
  );
}

function bend(geometry: THREE.BufferGeometry, move: (p: THREE.Vector3) => void) {
  const position = geometry.getAttribute("position");
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    move(p.fromBufferAttribute(position, i));
    position.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
}

export const createThings = (m: Materials) => ({ plain: block(m, false), claude: block(m, true), shoe: shoe(m), dumbbell: dumbbell(m) });
