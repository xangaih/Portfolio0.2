import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Materials } from "@/lib/surfaces";

/**
 * The robot itself: a six-axis arm on a small wheeled cart, with a parallel
 * gripper. This file only builds it; lib/robot.ts moves it.
 *
 * Every joint turns about its own x axis and the arm points up (+y) at rest.
 * The upper arm runs beside the joints and the forearm between them, as on
 * real collaborative robots, so the arm can fold without hitting itself.
 */

export const SHOULDER = 1.28;
export const UPPER = 2.3;
export const FORE = 2.0;
export const HAND = 1.02; // wrist to the point between the fingertips
export const SIDE = 0.43; // how far the upper arm sits beside the forearm
export const CART = { w: 1.66, d: 1.16, top: 0.46 };
const WHEEL = 0.17;

/** Collects shapes for one moving part and joins those that share a material. */
function builder(parent: THREE.Object3D) {
  const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (material: THREE.Material, geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const name of Object.keys(flat.attributes)) if (name !== "position" && name !== "normal") flat.deleteAttribute(name);
    flat.translate(x, y, z);
    byMaterial.set(material, [...(byMaterial.get(material) ?? []), flat]);
  };
  const done = () => {
    for (const [material, list] of byMaterial) {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      list.forEach((g) => g.dispose());
    }
  };
  return { add, done };
}

type Axis = "x" | "y" | "z";
const lay = (geometry: THREE.BufferGeometry, axis: Axis) =>
  axis === "x" ? geometry.rotateZ(-Math.PI / 2) : axis === "z" ? geometry.rotateX(Math.PI / 2) : geometry;

/** A solid turned on a lathe from (radius, height) points; corners are eased by `soft`. */
function turned(points: [number, number][], soft: number, axis: Axis = "y", around = 56) {
  const eased: THREE.Vector2[] = [];
  points.forEach(([r, y], i) => {
    const p = new THREE.Vector2(r, y);
    const before = points[i - 1];
    const after = points[i + 1];
    if (!before || !after) return void eased.push(p);
    const a = new THREE.Vector2(...before).sub(p);
    const b = new THREE.Vector2(...after).sub(p);
    const cut = Math.min(soft, a.length() * 0.48, b.length() * 0.48);
    a.setLength(cut).add(p);
    b.setLength(cut).add(p);
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      eased.push(
        new THREE.Vector2(
          a.x * (1 - t) ** 2 + 2 * p.x * t * (1 - t) + b.x * t * t,
          a.y * (1 - t) ** 2 + 2 * p.y * t * (1 - t) + b.y * t * t,
        ),
      );
    }
  });
  return lay(new THREE.LatheGeometry(eased, around), axis);
}

const drum = (radius: number, length: number, axis: Axis, soft = 0.035) =>
  turned(
    [
      [0, -length / 2],
      [radius, -length / 2],
      [radius, length / 2],
      [0, length / 2],
    ],
    soft,
    axis,
  );

/** Rounded rectangle seen from above, given height and a softened rim. */
function slab(w: number, d: number, h: number, corner: number, bevel: number) {
  const x = w / 2 - bevel;
  const y = d / 2 - bevel;
  const r = corner - bevel;
  const s = new THREE.Shape();
  s.moveTo(-x + r, -y)
    .lineTo(x - r, -y)
    .absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: h - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 14,
  });
  return g.translate(0, 0, -(h - bevel * 2) / 2).rotateX(-Math.PI / 2);
}

export type Arm = ReturnType<typeof createArm>;

export function createArm(m: Materials) {
  const root = new THREE.Group(); // moves along the floor
  const group = (parent: THREE.Object3D, y = 0, x = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    parent.add(g);
    return g;
  };
  /** Ring of cap screws on a face that looks along `axis`. */
  const screws = (b: ReturnType<typeof builder>, axis: "x" | "y", radius: number, count: number, at: number, x = 0, y = 0) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.5) / count) * Math.PI * 2;
      const [p, q] = [Math.cos(a) * radius, Math.sin(a) * radius];
      const head = drum(0.021, 0.024, axis, 0.005);
      if (axis === "x") b.add(m.steel, head, x + at, y + p, q);
      else b.add(m.steel, head, p, y + at, q);
    }
  };
  /** Joint housing along x with a coloured cover on the outer end. */
  const housing = (b: ReturnType<typeof builder>, radius: number, from: number, to: number, covers: number[], y = 0) => {
    const middle = (from + to) / 2;
    b.add(m.paint, drum(radius, Math.abs(to - from), "x", 0.05), middle, y);
    b.add(m.rubber, drum(radius + 0.004, 0.018, "x", 0.004), from + (to - from) * 0.24, y);
    for (const side of covers) {
      const x = side > 0 ? Math.max(from, to) : Math.min(from, to);
      const cover = turned(
        [
          [radius * 0.9, -0.02],
          [radius * 0.9, 0.004],
          [radius * 0.84, 0.03],
          [radius * 0.5, 0.05],
          [0, 0.056],
        ],
        0.03,
        "x",
      );
      if (side < 0) cover.rotateY(Math.PI);
      b.add(m.cap, cover, x, y);
      b.add(m.graphite, drum(radius * 0.95, 0.02, "x", 0.006), x, y);
    }
  };

  // ---- Cart -----------------------------------------------------------------
  const cart = builder(root);
  cart.add(m.graphite, slab(CART.w, CART.d, 0.13, 0.2, 0.03), 0, 0.155);
  cart.add(m.paint, slab(CART.w - 0.04, CART.d - 0.04, 0.23, 0.19, 0.05), 0, 0.325);
  cart.add(m.graphite, slab(CART.w - 0.24, CART.d - 0.24, 0.03, 0.12, 0.008), 0, CART.top - 0.008);
  const front = CART.d / 2 - 0.02;
  // Front: vents, an inspection plate and its screws
  for (let i = 0; i < 6; i++) cart.add(m.rubber, new RoundedBoxGeometry(0.018, 0.1, 0.014, 2, 0.006), -0.62 + i * 0.045, 0.325, front);
  cart.add(m.paint, new RoundedBoxGeometry(0.52, 0.13, 0.016, 3, 0.007), 0.02, 0.325, front);
  for (const x of [-0.215, 0.255]) for (const y of [0.283, 0.367]) cart.add(m.steel, drum(0.013, 0.014, "z", 0.003), x, y, front + 0.008);
  // Bumper lip
  cart.add(m.rubber, new RoundedBoxGeometry(CART.w - 0.42, 0.045, 0.05, 3, 0.02), 0, 0.15, front + 0.012);
  // Mast the arm stands on
  cart.add(
    m.graphite,
    turned(
      [
        [0, 0],
        [0.47, 0],
        [0.47, 0.07],
        [0.36, 0.1],
        [0.36, 0.14],
        [0, 0.14],
      ],
      0.02,
    ),
    0,
    CART.top,
  );
  screws(cart, "y", 0.415, 10, CART.top + 0.078);
  cart.done();

  const wheels = [-1, 1].flatMap((sx) =>
    [-1, 1].map((sz) => {
      const wheel = new THREE.Group();
      wheel.position.set(sx * 0.53, WHEEL, sz * (CART.d / 2 - 0.1));
      root.add(wheel);
      const w = builder(wheel);
      w.add(m.rubber, drum(WHEEL, 0.13, "z", 0.035));
      w.add(m.steel, drum(WHEEL * 0.58, 0.14, "z", 0.012));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        w.add(m.graphite, drum(0.022, 0.146, "z", 0.004), Math.cos(a) * 0.058, Math.sin(a) * 0.058);
      }
      w.done();
      return wheel;
    }),
  );

  // Looks like one more fitting on the cart. It is a button.
  const button = new THREE.Group();
  button.position.set(0.6, 0.335, front);
  root.add(button);
  const socket = builder(root);
  socket.add(m.graphite, new THREE.TorusGeometry(0.027, 0.005, 10, 32), 0.6, 0.335, front + 0.002);
  socket.done();
  const cap = builder(button);
  cap.add(m.steel, drum(0.023, 0.026, "z", 0.005), 0, 0, 0.004);
  cap.done();

  // ---- Arm ------------------------------------------------------------------
  const yaw = group(root);
  const column = builder(yaw);
  const foot = CART.top + 0.14;
  column.add(
    m.paint,
    turned(
      [
        [0, 0],
        [0.33, 0],
        [0.33, 0.1],
        [0.285, 0.2],
        [0.285, SHOULDER - foot],
        [0, SHOULDER - foot],
      ],
      0.05,
    ),
    0,
    foot,
  );
  column.add(m.rubber, drum(0.337, 0.02, "y", 0.004), 0, foot + 0.012);
  column.add(m.glow, drum(0.336, 0.016, "y", 0.004), 0, foot + 0.06);
  housing(column, 0.3, -0.34, 0.17, [-1], SHOULDER);
  column.done();

  const shoulder = group(yaw, SHOULDER);
  const upper = builder(shoulder);
  housing(upper, 0.3, 0.185, 0.67, [1]);
  upper.add(
    m.paint,
    turned(
      [
        [0, 0.1],
        [0.215, 0.1],
        [0.215, 0.34],
        [0.19, 0.44],
        [0.176, UPPER - 0.42],
        [0.208, UPPER - 0.32],
        [0.208, UPPER - 0.1],
        [0, UPPER - 0.1],
      ],
      0.06,
    ),
    SIDE,
  );
  for (const y of [0.4, UPPER - 0.36]) upper.add(m.graphite, drum(0.217, 0.03, "y", 0.008), SIDE, y);
  upper.done();
  // The elbow end of the upper arm has its own housing
  const elbowEnd = group(shoulder, UPPER);
  const end = builder(elbowEnd);
  housing(end, 0.272, 0.19, 0.66, [1]);
  end.done();

  const elbow = group(shoulder, UPPER);
  const fore = builder(elbow);
  housing(fore, 0.255, -0.25, 0.175, [-1]);
  fore.add(
    m.paint,
    turned(
      [
        [0, 0.08],
        [0.196, 0.08],
        [0.196, 0.3],
        [0.158, 0.42],
        [0.134, FORE - 0.44],
        [0.17, FORE - 0.34],
        [0.17, FORE - 0.05],
        [0, FORE - 0.05],
      ],
      0.05,
    ),
  );
  for (const y of [0.37, FORE - 0.39]) fore.add(m.graphite, drum(0.176, 0.026, "y", 0.008), 0, y);
  housing(fore, 0.19, -0.2, 0.17, []);
  fore.done();

  const wrist = group(elbow, FORE);
  const joint = builder(wrist);
  housing(joint, 0.186, -0.2, 0.22, [-1, 1]);
  joint.add(m.paint, drum(0.15, 0.3, "y", 0.03), 0, 0.17);
  joint.add(m.graphite, drum(0.155, 0.022, "y", 0.006), 0, 0.29);
  joint.done();

  // ---- Gripper ----------------------------------------------------------------
  const gripper = group(wrist); // rolls about the hand's own axis
  const palm = builder(gripper);
  palm.add(m.steel, drum(0.14, 0.05, "y", 0.008), 0, 0.33);
  screws(palm, "y", 0.115, 6, 0.362);
  palm.add(m.graphite, new RoundedBoxGeometry(0.56, 0.17, 0.29, 5, 0.045), 0, 0.435);
  palm.add(m.paint, new RoundedBoxGeometry(0.3, 0.085, 0.304, 4, 0.02), 0, 0.44);
  for (const z of [-0.07, 0.07]) palm.add(m.steel, drum(0.021, 1.02, "x", 0.004), 0, 0.532, z);
  palm.add(m.graphite, new RoundedBoxGeometry(0.98, 0.028, 0.06, 2, 0.01), 0, 0.532);
  for (const x of [-0.5, 0.5]) palm.add(m.graphite, new RoundedBoxGeometry(0.035, 0.075, 0.24, 3, 0.012), x, 0.532);
  palm.done();

  const fingers = [-1, 1].map((side) => {
    const finger = group(gripper);
    const f = builder(finger);
    // Carriage on the rails, then a machined finger tapering to a rubber pad
    f.add(m.steel, new RoundedBoxGeometry(0.15, 0.09, 0.235, 3, 0.014), side * 0.085, 0.545);
    const profile = new THREE.Shape(
      [
        [0.022, 1.07],
        [0.062, 1.07],
        [0.09, 0.86],
        [0.155, 0.7],
        [0.155, 0.575],
        [0.03, 0.575],
        [0.03, 0.72],
        [0.022, 0.78],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    );
    const plate = new THREE.ExtrudeGeometry(profile, { depth: 0.15, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3 });
    plate.translate(0, 0, -0.075);
    if (side < 0) plate.rotateY(Math.PI);
    f.add(m.graphite, plate);
    for (const z of [-0.045, 0.045]) f.add(m.steel, drum(0.017, 0.02, "x", 0.004), side * 0.166, 0.635, z);
    f.add(m.rubber, new RoundedBoxGeometry(0.026, 0.27, 0.19, 3, 0.01), side * 0.012, 0.94);
    for (let i = 0; i < 6; i++) f.add(m.rubber, new RoundedBoxGeometry(0.012, 0.016, 0.186, 1, 0.004), side * 0.001, 0.835 + i * 0.042);
    f.done();
    return { finger, side };
  });
  const tip = group(gripper, HAND);

  // ---- Hose -------------------------------------------------------------------
  // Hangs between a clamp on the upper arm and one on the forearm, and swings
  const clamps = [
    { on: shoulder, at: new THREE.Vector3(SIDE, UPPER * 0.6, -0.21), out: new THREE.Vector3(-0.1, 0.55, -0.62) },
    { on: elbow, at: new THREE.Vector3(0, FORE * 0.62, -0.17), out: new THREE.Vector3(0.1, -0.55, -0.55) },
  ];
  for (const { on, at } of clamps) {
    const b = builder(on);
    b.add(m.graphite, new RoundedBoxGeometry(0.1, 0.12, 0.1, 3, 0.02), at.x, at.y, at.z);
    b.done();
  }
  const RINGS = 40;
  const AROUND = 9;
  const hose = new THREE.Mesh(new THREE.BufferGeometry(), m.rubber);
  const points = new THREE.BufferAttribute(new Float32Array((RINGS + 1) * AROUND * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const normals = new THREE.BufferAttribute(new Float32Array((RINGS + 1) * AROUND * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const index: number[] = [];
  for (let i = 0; i < RINGS; i++)
    for (let j = 0; j < AROUND; j++) {
      const [a, b] = [i * AROUND + j, i * AROUND + ((j + 1) % AROUND)];
      index.push(a, b, a + AROUND, b, b + AROUND, a + AROUND);
    }
  hose.geometry.setAttribute("position", points);
  hose.geometry.setAttribute("normal", normals);
  hose.geometry.setIndex(index);
  hose.frustumCulled = false;
  hose.castShadow = hose.receiveShadow = true;

  const ends = clamps.map(() => ({ p: new THREE.Vector3(), out: new THREE.Vector3() }));
  const sag = new THREE.Vector3();
  const sagV = new THREE.Vector3();
  let hung = false;
  const [p, t, n, b, want] = [0, 1, 2, 3, 4].map(() => new THREE.Vector3());
  const up = new THREE.Vector3();
  /** Call once per frame after the joints have moved. */
  function hang(dt: number) {
    clamps.forEach(({ on, at, out }, i) => {
      ends[i].p.copy(at).applyMatrix4(on.matrixWorld);
      ends[i].out.copy(out).transformDirection(on.matrixWorld).multiplyScalar(0.62);
    });
    // The slack in the middle lags behind and settles
    want.copy(ends[0].out).add(ends[1].out).multiplyScalar(0.36);
    want.y -= 0.2;
    if (!hung) sag.copy(want);
    hung = true;
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      sagV.addScaledVector(p.copy(want).sub(sag), 120 * h).multiplyScalar(Math.exp(-7 * h));
      sag.addScaledVector(sagV, h);
    }
    const [A, B] = ends;
    for (let i = 0; i <= RINGS; i++) {
      const u = i / RINGS;
      const w = 1 - u;
      const [c0, c1, c2, c3] = [w * w * w, 3 * w * w * u, 3 * w * u * u, u * u * u];
      const [d0, d1, d2] = [3 * w * w, 6 * w * u, 3 * u * u];
      const bulge = 16 * w * w * u * u;
      const slope = 32 * w * u * (w - u);
      for (const k of ["x", "y", "z"] as const) {
        const [p0, p3] = [A.p[k], B.p[k]];
        const [p1, p2] = [p0 + A.out[k], p3 + B.out[k]];
        p[k] = c0 * p0 + c1 * p1 + c2 * p2 + c3 * p3 + bulge * sag[k] * 0.4;
        t[k] = d0 * (p1 - p0) + d1 * (p2 - p1) + d2 * (p3 - p2) + slope * sag[k] * 0.4;
      }
      t.normalize();
      if (i === 0) up.set(1, 0, 0);
      n.copy(up).addScaledVector(t, -up.dot(t)).normalize();
      up.copy(n);
      b.crossVectors(t, n);
      const r = 0.036 + 0.004 * (i % 2); // ribbed
      for (let j = 0; j < AROUND; j++) {
        const a = (j / AROUND) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [nx, ny, nz] = [n.x * c + b.x * s, n.y * c + b.y * s, n.z * c + b.z * s];
        normals.setXYZ(i * AROUND + j, nx, ny, nz);
        points.setXYZ(i * AROUND + j, p.x + nx * r, p.y + ny * r, p.z + nz * r);
      }
    }
    points.needsUpdate = normals.needsUpdate = true;
  }

  /** Rolls the wheels to match how far the cart has moved. */
  const drive = (distance: number) => wheels.forEach((w) => (w.rotation.z -= distance / WHEEL));

  return { root, yaw, shoulder, elbow, wrist, gripper, fingers, tip, button, hose, hang, drive };
}
