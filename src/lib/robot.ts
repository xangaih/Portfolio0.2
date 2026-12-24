import * as CANNON from "cannon-es";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { BLOCK, createThings, type Thing } from "@/lib/things";

/**
 * The robot arm in the hero, drawn in the same grain as the name.
 *
 * It reaches for the cursor, and holding the mouse button picks up whatever is
 * under it: two blocks, a running shoe or a dumbbell (lib/things.ts). They are
 * rigid bodies in a physics world, and so is the arm, so everything knocks
 * into everything else. Left alone (and always on touch screens) the arm
 * stacks the blocks, puts the shoe on top and does a set of curls.
 *
 * Units: the floor is y = 0. The cursor moves in the plane z = 0; the arm
 * stands behind that plane and reaches forward, which is what makes it swing
 * in depth as the cursor moves.
 */

// Arm dimensions
const SHOULDER = 1.05;
const UPPER = 2.35;
const FORE = 2.05;
const HAND = 0.98; // wrist to the point between the fingertips
const BASE_Z = -1.75;

const GRAVITY = 15;
const MAX_REACH = 4.9; // furthest a thing may lie from the arm and still be picked up
const FRONT = 1.05; // things stay between these two depths
const BACK = -0.85;
const LOWEST = 0.24; // the fingertips would touch the floor below this
const IDLE_AFTER = 4; // seconds without the mouse before it goes back to work

// Grain colours are written straight to the screen, so they stay in screen space
const screenColor = (hex: number) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
const PAPER = screenColor(0x83745f); // lit grain; dimmer than the name so the name stays on top
const BLUE = screenColor(0x83a3c2);
const LIGHT = screenColor(0xc6beb0);
const INK = screenColor(0x0d0b0a);

/** Turns a lit material into grain: ink in shadow, then two or three tones as it catches the light. */
function grain(material: THREE.MeshStandardMaterial, tint: THREE.Color, shared: Record<string, THREE.IUniform>) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, { uTint: { value: tint }, uInk: { value: INK } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorld;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uTint, uInk;
        uniform float uTick, uGrow;
        varying vec3 vWorld;
        float grainHash(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }`,
      )
      .replace(
        "#include <dithering_fragment>",
        `float g = grainHash(floor(gl_FragCoord.xy) + uTick * 7.13);
        // Grows out of the floor on load
        if (vWorld.y + g * 1.4 > uGrow) discard;
        float lit = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 tone = mix(uInk, uTint * 0.62, step(0.02 + g * 0.5, lit));
        tone = mix(tone, uTint, step(0.36 + g * 0.42, lit));
        tone = mix(tone, uTint * 1.22, step(0.72 + g * 0.3, lit));
        gl_FragColor = vec4(tone, 1.0);`,
      );
  };
  return material;
}

/** Side profile of an arm link: two circles joined by their tangents, extruded with a soft edge. */
function linkGeometry(length: number, r0: number, r1: number, width: number) {
  const lean = Math.asin((r0 - r1) / length);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r0, Math.PI - lean, Math.PI * 2 + lean, false);
  shape.absarc(0, length, r1, lean, Math.PI - lean, false);
  const bevel = 0.055;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 4,
    curveSegments: 28,
  });
  geometry.translate(0, 0, -(width - bevel * 2) / 2);
  return geometry.rotateY(Math.PI / 2);
}

/** A round-edged drum lying along x (joints) or standing along y (base). */
function drumGeometry(radius: number, width: number, axis: "x" | "y") {
  const e = Math.min(0.06, width / 4);
  const h = width / 2;
  const points = [
    [0, -h],
    [radius - e, -h],
    [radius - e * 0.3, -h + e * 0.3],
    [radius, -h + e],
    [radius, h - e],
    [radius - e * 0.3, h - e * 0.3],
    [radius - e, h],
    [0, h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(points, 48);
  return axis === "x" ? geometry.rotateZ(Math.PI / 2) : geometry;
}

export type Robot = {
  resize: () => void;
  /** Pointer in CSS px relative to the host's top-left. */
  point: (x: number, y: number) => void;
  leave: () => void;
  press: (down: boolean) => void;
  tap: (x: number, y: number) => void;
  setRunning: (on: boolean) => void;
  dispose: () => void;
};

/** Mounts the arm inside `host`. Throws if WebGL is unavailable. */
export function createRobot(host: HTMLElement, { still }: { still: boolean }): Robot {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;image-rendering:pixelated";
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 60);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.42;

  const key = new THREE.DirectionalLight(0xffffff, 3.4);
  key.position.set(-5, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  const rim = new THREE.DirectionalLight(0xffffff, 2.2);
  rim.position.set(6, 5, -7);
  scene.add(key, rim);

  // ---- Materials ----------------------------------------------------------
  const shared = { uTick: { value: 0 }, uGrow: { value: still ? 99 : 0 } };
  const shell = grain(new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.42, metalness: 0.15 }), PAPER, shared);
  const metal = grain(new THREE.MeshStandardMaterial({ color: 0x4a4642, roughness: 0.35, metalness: 0.7 }), PAPER, shared);
  const blue = grain(new THREE.MeshStandardMaterial({ color: 0xa8b4be, roughness: 0.7, metalness: 0 }), BLUE, shared);
  const light = grain(
    new THREE.MeshStandardMaterial({ color: 0xe6e0d6, roughness: 0.8, metalness: 0, side: THREE.DoubleSide }),
    LIGHT,
    shared,
  );
  const ink = grain(new THREE.MeshStandardMaterial({ color: 0x080706, roughness: 1, metalness: 0 }), INK, shared);
  const shade = new THREE.ShadowMaterial({ opacity: 0.75 });
  shade.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uTick;").replace(
      /\}\s*$/,
      `vec3 s3 = fract(vec3((floor(gl_FragCoord.xy) + uTick * 3.7).xyx) * 0.1031);
        s3 += dot(s3, s3.yzx + 33.33);
        if (gl_FragColor.a < 0.02 + fract((s3.x + s3.y) * s3.z)) discard;
        gl_FragColor = vec4(0.04, 0.035, 0.03, 1.0);
      }`,
    );
  };

  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const floor = add(scene, new THREE.PlaneGeometry(40, 16).rotateX(-Math.PI / 2), shade);
  floor.castShadow = false;

  // ---- The arm ------------------------------------------------------------
  const base = new THREE.Group();
  scene.add(base);
  add(base, drumGeometry(0.78, 0.2, "y"), metal, 0, 0.1);
  add(base, drumGeometry(0.6, 0.34, "y"), shell, 0, 0.36);
  add(base, new THREE.TorusGeometry(0.605, 0.022, 10, 60).rotateX(Math.PI / 2), blue, 0, 0.42);

  const yaw = new THREE.Group();
  base.add(yaw);
  add(yaw, drumGeometry(0.5, 0.3, "y"), metal, 0, 0.62);
  // Fork that carries the shoulder
  for (const side of [-1, 1]) add(yaw, linkGeometry(0.42, 0.36, 0.34, 0.15), shell, side * 0.36, SHOULDER - 0.42);

  const joint = (parent: THREE.Object3D, radius: number, width: number) => {
    add(parent, drumGeometry(radius, width, "x"), metal);
    for (const side of [-1, 1]) {
      add(parent, new THREE.TorusGeometry(radius * 0.62, 0.02, 8, 40).rotateY(Math.PI / 2), blue, (side * width) / 2);
    }
  };

  const shoulder = new THREE.Group();
  shoulder.position.y = SHOULDER;
  yaw.add(shoulder);
  joint(shoulder, 0.29, 0.98);
  add(shoulder, linkGeometry(UPPER, 0.37, 0.27, 0.46), shell);
  add(shoulder, linkGeometry(UPPER * 0.5, 0.13, 0.1, 0.5), metal, 0, UPPER * 0.26);

  const elbow = new THREE.Group();
  elbow.position.y = UPPER;
  shoulder.add(elbow);
  joint(elbow, 0.25, 0.78);
  for (const side of [-1, 1]) add(elbow, linkGeometry(0.6, 0.27, 0.2, 0.12), shell, side * 0.3);
  add(elbow, new THREE.CylinderGeometry(0.17, 0.21, FORE - 0.5, 40), shell, 0, 0.3 + (FORE - 0.5) / 2);
  add(elbow, drumGeometry(0.235, 0.2, "y"), metal, 0, 0.62);
  add(elbow, new THREE.TorusGeometry(0.19, 0.018, 8, 40).rotateX(Math.PI / 2), blue, 0, FORE - 0.42);
  // Cable loop along the forearm
  const cable = new THREE.CatmullRomCurve3(
    [
      [0.1, 0.02, -0.2],
      [0.12, 0.22, -0.4],
      [0.12, 0.55, -0.46],
      [0.08, 0.95, -0.36],
      [0.03, 1.2, -0.14],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  add(elbow, new THREE.TubeGeometry(cable, 40, 0.045, 10), metal);

  const wrist = new THREE.Group();
  wrist.position.y = FORE;
  elbow.add(wrist);
  joint(wrist, 0.18, 0.5);
  add(wrist, drumGeometry(0.19, 0.3, "y"), shell, 0, 0.26);
  const gripper = new THREE.Group(); // rolls about the hand's own axis
  wrist.add(gripper);
  add(gripper, new RoundedBoxGeometry(1.0, 0.17, 0.32, 4, 0.05), metal, 0, 0.47);
  const fingers = [-1, 1].map((side) => {
    const finger = new THREE.Group();
    finger.position.y = 0.55;
    gripper.add(finger);
    add(finger, new RoundedBoxGeometry(0.13, 0.3, 0.26, 3, 0.035), shell, side * 0.1, 0.13);
    add(finger, new RoundedBoxGeometry(0.09, 0.44, 0.24, 3, 0.03), shell, side * 0.05, 0.42);
    add(finger, new RoundedBoxGeometry(0.03, 0.24, 0.2, 2, 0.012), blue, side * 0.005, 0.5);
    return { finger, side };
  });
  const tip = new THREE.Object3D();
  tip.position.y = HAND;
  gripper.add(tip);

  // ---- Physics world --------------------------------------------------------
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -GRAVITY, 0), allowSleep: true });
  const solver = world.solver as CANNON.GSSolver;
  solver.iterations = 30;
  solver.tolerance = 0.0001;
  Object.assign(world.defaultContactMaterial, {
    friction: 0.55,
    restitution: 0.12,
    contactEquationStiffness: 2e7,
    contactEquationRelaxation: 4,
    frictionEquationStiffness: 2e7,
  });

  const { plain, claude, shoe, dumbbell } = createThings({ blue, dark: metal, light, ink });
  const things = [plain, claude, shoe, dumbbell];
  const SCENERY = 1 << 8;
  const ARM = 1 << 9;
  things.forEach((t, i) => {
    scene.add(t.mesh);
    t.body.collisionFilterGroup = 1 << i;
    t.body.collisionFilterMask = -1;
    world.addBody(t.body);
  });

  const wall = (x: number, y: number, z: number, turnX: number, turnY: number) => {
    const body = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane(), collisionFilterGroup: SCENERY });
    body.quaternion.setFromEuler(turnX, turnY, 0);
    body.position.set(x, y, z);
    world.addBody(body);
    return body;
  };
  wall(0, 0, 0, -Math.PI / 2, 0);
  wall(0, 0, BACK, 0, 0);
  wall(0, 0, FRONT, 0, Math.PI);
  const leftWall = wall(-9, 0, 0, 0, Math.PI / 2);
  const rightWall = wall(9, 0, 0, 0, -Math.PI / 2);

  // The arm is solid too: each part of it carries a box that follows it around
  const solid = (part: THREE.Object3D, w: number, h: number, d: number, x: number, y: number) => {
    const body = new CANNON.Body({ type: CANNON.Body.KINEMATIC, allowSleep: false, collisionFilterGroup: ARM });
    body.addShape(new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)));
    world.addBody(body);
    return { part, body, middle: new THREE.Vector3(x, y, 0), fresh: true };
  };
  const armParts = [
    solid(base, 1.3, 1, 1.3, 0, 0.5),
    solid(shoulder, 0.5, UPPER, 0.5, 0, UPPER / 2),
    solid(elbow, 0.42, FORE - 0.2, 0.42, 0, FORE / 2),
    solid(gripper, 0.98, 0.17, 0.3, 0, 0.47),
    ...fingers.map(({ finger, side }) => solid(finger, 0.09, 0.5, 0.22, side * 0.05, 0.39)),
  ];

  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const placeOf = (t: Thing, out: THREE.Vector3) => out.copy(t.body.position as unknown as THREE.Vector3);
  const turnOf = (t: Thing, out: THREE.Quaternion) => out.copy(t.body.quaternion as unknown as THREE.Quaternion);
  /** World position of the point the fingers go for. */
  const graspOf = (t: Thing, out = new THREE.Vector3()) => {
    out.copy(t.grasp).applyQuaternion(turnOf(t, q));
    return out.add(t.body.position as unknown as THREE.Vector3);
  };
  const boxOf = (t: Thing) => {
    const bounds = new THREE.Box3();
    turnOf(t, q);
    for (const corner of t.corners) bounds.expandByPoint(v.copy(corner).applyQuaternion(q));
    return bounds.translate(v.copy(t.body.position as unknown as THREE.Vector3));
  };
  const calm = (t: Thing) => t !== held && t.body.velocity.lengthSquared() < 0.02 && t.body.angularVelocity.lengthSquared() < 0.05;

  // ---- State --------------------------------------------------------------
  let width = 1;
  let height = 1;
  let halfWidth = 4; // visible half-width of the z = 0 plane
  let limits = [-4, 4]; // how far left and right things can go
  let spots = [-1, 1]; // where towers get built
  let homes: [number, number][] = []; // where the shoe and the dumbbell like to be (x, z)
  let placed = false;

  const goal = new THREE.Vector3(0, 3, 0); // where the gripper should be
  const chase = new THREE.Vector3(0, 3, 0); // goal, rate-limited
  const hand = new THREE.Vector3(0, 3, 0); // springy follower of chase
  const handV = new THREE.Vector3();
  const reached = new THREE.Vector3(0, 3, 0); // where the arm actually got to
  let closed = false;
  let grip = 0; // 0 open .. 1 closed
  let pitch = 0;
  let roll = 0;

  let target: Thing | null = null; // what the hand is going for
  let held: Thing | null = null;
  let letGo: Thing | null = null; // just released, still between the fingers
  const heldTurn = new THREE.Quaternion(); // its orientation in the gripper
  const heldTurnTo = new THREE.Quaternion();
  const heldOffset = new THREE.Vector3(); // from the fingertips to its grasp point, in the gripper
  let below = 0; // from the fingertips down to its underside

  let time = 0;
  let userUntil = -1; // the visitor is in charge until this time
  let pressed = false;
  const pointer = new THREE.Vector3(0, 3, 0);

  // ---- Autopilot ----------------------------------------------------------
  type Job = { thing: Thing; x: number; z: number; curl: boolean };
  let site = 0;
  let job: Job | null = null;
  let stage = 0;
  let stageTime = 0;
  let curled = false;

  const overlaps = (a: THREE.Box3, x: number, z: number, w: number, d: number) =>
    a.max.x > x - w && a.min.x < x + w && a.max.z > z - d && a.min.z < z + d;
  /** Height of whatever stands at (x, z). */
  const topAt = (x: number, z: number, w: number, d: number, ignore: Thing | null) => {
    let top = 0;
    for (const t of things) {
      if (t === ignore || t === held) continue;
      const bounds = boxOf(t);
      if (overlaps(bounds, x, z, w, d)) top = Math.max(top, bounds.max.y);
    }
    return top;
  };
  const onTopOf = (t: Thing) => {
    const under = boxOf(t);
    const x = (under.min.x + under.max.x) / 2;
    const z = (under.min.z + under.max.z) / 2;
    return things.find((o) => {
      if (o === t) return false;
      const bounds = boxOf(o);
      return bounds.min.y > under.max.y - 0.12 && overlaps(bounds, x, z, 0.24, 0.24);
    });
  };
  const inTower = (t: Thing) => Math.abs(t.body.position.x - spots[site]) < 0.17 && Math.abs(t.body.position.z) < 0.17;

  /** A clear place on the floor, as close as possible to where the thing likes to be. */
  function clearing(t: Thing): [number, number] {
    const [hx, hz] = t === shoe ? homes[0] : t === dumbbell ? homes[1] : [0, 0.5];
    const others = things.filter((o) => o !== t).map(boxOf);
    const w = t === shoe || t === dumbbell ? 0.6 : 0.38;
    let best: [number, number] = [hx, hz];
    let cost = Infinity;
    for (let x = limits[0] + w; x <= limits[1] - w + 0.001; x += 0.12) {
      for (const z of [hz, 0, 0.68]) {
        const blocked = others.some((o) => overlaps(o, x, z, w, 0.3));
        const onSite = spots.some((s) => Math.abs(s - x) < w + 0.3 && Math.abs(z) < 0.55);
        const c = Math.abs(x - hx) + Math.abs(z - hz) * 0.7 + (blocked ? 50 : 0) + (onSite ? 6 : 0);
        if (c < cost) [cost, best] = [c, [x, z]];
      }
    }
    return best;
  }

  /** What to do next: clear the site, stack the blocks, put the shoe on top, do a set of curls. */
  function plan(): Job | null {
    const x = spots[site];
    const blocks = [plain, claude];
    const move = (thing: Thing, [px, pz]: [number, number]): Job => ({ thing, x: px, z: pz, curl: false });
    const free = (job: Job): Job => {
      const above = onTopOf(job.thing);
      return above ? free(move(above, clearing(above))) : job;
    };
    const built = blocks.every(inTower);
    if (overlaps(boxOf(dumbbell), x, 0, 0.55, 0.32)) return free(move(dumbbell, clearing(dumbbell)));
    const crowned = inTower(shoe) && shoe.body.position.y > 1.1;
    if (!(built && crowned) && overlaps(boxOf(shoe), x, 0, 0.32, 0.3)) return free(move(shoe, clearing(shoe)));
    const waiting = blocks.filter((b) => !inTower(b));
    if (waiting.length) {
      // Whatever is in the way of the site goes first, then the highest, then the nearest
      const inWay = (b: Thing) => Number(overlaps(boxOf(b), x, 0, 0.34, 0.34));
      const next = waiting.sort(
        (a, b) =>
          inWay(b) - inWay(a) ||
          b.body.position.y - a.body.position.y ||
          Math.abs(a.body.position.x - hand.x) - Math.abs(b.body.position.x - hand.x),
      );
      return free(move(next.find((b) => time > b.skipUntil) ?? next[0], [x, 0]));
    }
    if (!crowned) return free(move(shoe, [x, 0]));
    if (!curled) return free({ thing: dumbbell, x: dumbbell.body.position.x, z: dumbbell.body.position.z, curl: true });
    return null;
  }

  function autopilot(dt: number) {
    stageTime += dt;
    const next = (s: number) => {
      stage = s;
      stageTime = 0;
    };
    const near = (d: number, patience = 3.5) => reached.distanceTo(goal) < d || stageTime > patience;
    const drop = () => {
      job = null;
      next(0);
    };

    if (!job) {
      closed = false;
      target = null;
      goal.set(spots[site] * 0.35, 3.3 + Math.sin(time * 0.9) * 0.18, 0);
      if (!things.every(calm)) return;
      job = plan();
      if (job && time > job.thing.skipUntil) next(0);
      else {
        // All done: admire it, then build it on the other side
        const done = !job;
        job = null;
        if (done && stageTime > 3) {
          site = 1 - site;
          curled = false;
        }
        return;
      }
    }

    const { thing } = job;
    const at = graspOf(thing);
    const road = () => {
      // Highest thing between here and there
      let top = 0;
      for (const t of things) {
        const bounds = t === thing ? null : boxOf(t);
        if (bounds && bounds.max.x > Math.min(hand.x, job!.x) - 0.6 && bounds.min.x < Math.max(hand.x, job!.x) + 0.6)
          top = Math.max(top, bounds.max.y);
      }
      return top;
    };
    const lost = stage > 2 && stage < 6 && held !== thing;
    if (lost) return drop();
    const floor = () => topAt(job!.x, job!.z, 0.24, 0.24, thing) + below;

    switch (stage) {
      case 0: // above it
        closed = false;
        target = thing;
        goal.set(at.x, Math.max(at.y + 1, reached.distanceTo(at) > 1.6 ? topAt(at.x, at.z, 0.7, 0.6, thing) + 0.5 : 0), at.z);
        if (near(0.16)) next(1);
        break;
      case 1: // down onto it
        goal.copy(at);
        if (near(0.05, 2)) next(2);
        break;
      case 2:
        closed = true;
        if (held === thing && stageTime > 0.3) next(3);
        else if (stageTime > 1.3) {
          thing.skipUntil = time + 5;
          drop();
        }
        break;
      case 3: // lift, clear of everything on the way
        goal.set(reached.x, Math.max(road() + below + 0.3, 1.5), at.z);
        if (stageTime < dt * 1.5) heldFrom.copy(reached);
        goal.x = heldFrom.x;
        goal.z = heldFrom.z;
        if (near(0.25)) next(job.curl ? 8 : 4);
        break;
      case 4: // carry
        goal.set(job.x, Math.max(road() + below + 0.3, 1.5), job.z);
        if (near(0.07)) next(5);
        break;
      case 5: // lower until it touches
        goal.set(job.x, floor() + 0.01, job.z);
        if (near(0.03, 1.8)) next(6);
        break;
      case 6:
        closed = false;
        if (stageTime > 0.3) next(7);
        break;
      case 7: // back away upwards
        goal.set(job.x, Math.max(at.y + 0.9, 1.3), job.z);
        if (near(0.3)) drop();
        break;
      default: {
        // Curls: down, up, squeeze
        const rep = 1.5;
        const n = stageTime / rep;
        const up = (1 - Math.cos(Math.min(n, 3) * Math.PI * 2)) / 2;
        const away = site ? -1 : 1; // on the side without the tower
        goal.set(base.position.x + away * (1.4 - up * 0.7), 1.25 + up * 2, 0.35);
        if (n > 3.1) {
          curled = true;
          job.curl = false;
          [job.x, job.z] = clearing(thing);
          next(4);
        }
      }
    }
  }
  const heldFrom = new THREE.Vector3();

  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  /** The thing under the pointer, as the visitor sees it. */
  const nearest = (within: number) => {
    let best: Thing | null = null;
    let least = within;
    for (const t of things) {
      const d = ray.ray.distanceToPoint(graspOf(t, v2));
      if (d < least) [best, least] = [t, d];
    }
    return best;
  };

  // ---- Arm ----------------------------------------------------------------
  const down = new THREE.Vector3();
  /** Point the joints so the fingertips land on `hand` (or as close as the arm can get). */
  function solve() {
    const dx = hand.x - base.position.x;
    const dz = hand.z - base.position.z;
    yaw.rotation.y = Math.atan2(dx, dz);
    const r = Math.hypot(dx, dz);
    // Hand points straight down near the floor and reaches outward higher up
    const lift = THREE.MathUtils.smoothstep(hand.y, 2.2, 4.6);
    pitch = THREE.MathUtils.lerp(-Math.PI / 2, 0.15, held ? lift * 0.55 : lift);
    let wr = 0;
    let wy = 0;
    let d = 0;
    // Too far to come straight down: tilt the hand outward until it reaches
    for (; ; pitch += 0.04) {
      wr = r - HAND * Math.cos(pitch);
      wy = hand.y - HAND * Math.sin(pitch) - SHOULDER;
      d = Math.hypot(wr, wy);
      if (d < UPPER + FORE - 0.05 || pitch > 0.15) break;
    }
    const dc = THREE.MathUtils.clamp(d, 0.95, UPPER + FORE - 0.03);
    wr *= dc / d;
    wy *= dc / d;
    const bend = Math.acos(THREE.MathUtils.clamp((UPPER ** 2 + dc ** 2 - FORE ** 2) / (2 * UPPER * dc), -1, 1));
    const a1 = Math.atan2(wr, wy) - bend;
    const a2 = Math.atan2(wr - UPPER * Math.sin(a1), wy - UPPER * Math.cos(a1));
    shoulder.rotation.x = a1;
    elbow.rotation.x = a2 - a1;
    wrist.rotation.x = Math.PI / 2 - pitch - a2;
    gripper.rotation.y = roll;
    base.updateMatrixWorld(true);
    tip.getWorldPosition(reached);
  }

  const across = new THREE.Vector3(); // direction the fingers close in
  /** Turn the gripper so its fingers line up with what it holds or is about to hold. */
  function aim(dt: number) {
    wrist.getWorldQuaternion(q2);
    let half = Math.PI; // turning by this much changes nothing
    if (held) {
      // Carry long things side-on to the visitor
      const flat = held === shoe || held === dumbbell;
      if (flat) across.set(0.16, 0, 1);
      else {
        across.set(1, 0, 0.3);
        half = Math.PI / 2;
      }
    } else if (target) bestTurn(target, across);
    else across.set(1, 0, 0).applyQuaternion(yaw.quaternion);
    across.applyQuaternion(q2.invert());
    if (Math.hypot(across.x, across.z) < 0.35) return;
    let to = Math.atan2(-across.z, across.x);
    to -= Math.round((to - roll) / half) * half;
    roll += (to - roll) * (1 - Math.exp(-dt * (held ? 7 : 12)));
  }

  // Held square: long side along the gripper's z, top towards the palm
  const square = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0)),
  );
  /** Of all equivalent ways to hold a thing, the one nearest to how it lies now. Sets heldTurnTo. */
  function bestTurn(t: Thing, closing: THREE.Vector3) {
    let best = -Infinity;
    const lies = turnOf(t, new THREE.Quaternion());
    const now = gripper.getWorldQuaternion(new THREE.Quaternion());
    for (const same of t.same) {
      // Gripper orientation that would hold it this way
      q.copy(square).multiply(same).invert().premultiply(lies);
      down.set(0, 1, 0).applyQuaternion(q);
      const score = -down.y * 4 + Math.abs(q.dot(now));
      if (score > best) {
        best = score;
        heldTurnTo.copy(square).multiply(same);
        closing.set(1, 0, 0).applyQuaternion(q).setY(0);
      }
    }
  }

  function grab(t: Thing) {
    held = t;
    letGo = null;
    bestTurn(t, across);
    gripper.getWorldQuaternion(q2).invert();
    heldTurn.copy(q2).multiply(turnOf(t, q));
    heldOffset.copy(graspOf(t, v2)).sub(reached).applyQuaternion(q2);
    below = 0.3;
    t.body.wakeUp();
  }

  function release() {
    if (!held) return;
    const { velocity, angularVelocity } = held.body;
    const speed = velocity.length();
    if (speed > 10) velocity.scale(10 / speed, velocity);
    if (angularVelocity.length() > 6) angularVelocity.scale(6 / angularVelocity.length(), angularVelocity);
    letGo = held;
    held = null;
  }

  /** Drives the held body towards the gripper by its velocity, so it still collides on the way. */
  function carry(dt: number) {
    if (!held) return;
    const { body } = held;
    heldOffset.multiplyScalar(Math.exp(-dt * 14));
    heldTurn.slerp(heldTurnTo, 1 - Math.exp(-dt * 9));
    gripper.getWorldQuaternion(q2);
    const gain = 0.45 / dt;
    body.wakeUp();
    // Bring the held point to the fingertips, whichever way round the thing still is
    graspOf(held, v2);
    v.copy(heldOffset).applyQuaternion(q2).add(reached).sub(v2).multiplyScalar(gain).clampLength(0, 15);
    body.velocity.set(v.x, v.y, v.z);
    q.copy(q2).multiply(heldTurn).multiply(turnOf(held, q2).invert()); // turn left to make
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    const angle = 2 * Math.acos(Math.min(1, q.w));
    v.set(q.x, q.y, q.z);
    if (angle > 0.0005) v.normalize().multiplyScalar(Math.min(angle * gain, 14));
    body.angularVelocity.set(v.x, v.y, v.z);
    body.force.y += body.mass * GRAVITY; // the arm carries its weight
  }

  /** Moves the arm's own solids along, with the speed they need to push things. */
  function moveArm(dt: number) {
    let mask = SCENERY;
    things.forEach((t, i) => {
      if (t !== held && t !== letGo && t !== target) mask |= 1 << i;
    });
    for (const a of armParts) {
      a.part.getWorldQuaternion(q);
      v.copy(a.middle).applyMatrix4(a.part.matrixWorld);
      const { body } = a;
      if (a.fresh) {
        a.fresh = false;
        body.position.set(v.x, v.y, v.z);
      }
      const speed = v2
        .copy(v)
        .sub(body.position as unknown as THREE.Vector3)
        .divideScalar(dt)
        .clampLength(0, 9);
      body.velocity.set(speed.x, speed.y, speed.z);
      body.quaternion.set(q.x, q.y, q.z, q.w);
      // The world step moves it by its velocity; the rest is made up here
      body.position.set(v.x - speed.x * dt, v.y - speed.y * dt, v.z - speed.z * dt);
      body.collisionFilterMask = mask;
    }
  }

  const start = new Map<Thing, [number, number, number]>();
  function step(dt: number) {
    time += dt;
    const user = time < userUntil || pressed;
    if (user) {
      job = null;
      stage = 0;
      stageTime = 0;
      closed = pressed;
      goal.copy(pointer);
      if (held) goal.y = Math.max(goal.y, below);
      else if (pressed) {
        // Go for whatever is within reach of the closing hand
        if (!target) target = things.find((t) => graspOf(t, v2).distanceTo(reached) < 0.5) ?? null;
        if (target) graspOf(target, goal);
        closed = !target || goal.distanceTo(reached) < 0.13;
      } else {
        // Hover above things, ready to go down on them
        target = nearest(0.75);
        const clear = topAt(goal.x, 0, 0.3, 0.5, null);
        if (clear > 0) goal.y = Math.max(goal.y, clear + 0.4);
      }
      goal.y = Math.max(goal.y, LOWEST);
    } else autopilot(dt);

    // Autopilot moves at a steady working pace; the visitor gets full speed. Weight slows both.
    const heavy = held === dumbbell ? 0.6 : 1;
    v.copy(goal).sub(chase);
    chase.add(v.clampLength(0, (user ? 24 : 4.4) * heavy * dt));
    v.copy(chase)
      .sub(hand)
      .multiplyScalar(user ? 95 : 130)
      .addScaledVector(handV, user ? -15 : -22);
    handV.addScaledVector(v, dt);
    hand.addScaledVector(handV, dt);
    if (hand.y < LOWEST) {
      hand.y = LOWEST;
      handV.y = Math.max(handV.y, 0);
    }
    aim(dt);
    solve();

    grip += ((closed ? 1 : 0) - grip) * (1 - Math.exp(-dt * 16));
    if (!closed) release();
    if (closed && !held && target && grip > 0.35 && graspOf(target, v2).distanceTo(reached) < 0.26) grab(target);
    if (letGo && graspOf(letGo, v2).distanceTo(reached) > 0.7) letGo = null;
    const spread = THREE.MathUtils.lerp(0.42, held ? held.spread + 0.012 : 0.03, grip);
    for (const { finger, side } of fingers) finger.position.x = side * spread;

    carry(dt);
    moveArm(dt);
    world.step(dt);

    if (held) {
      // Blocked by something? The arm feels it and gives way
      gripper.getWorldQuaternion(q2);
      v.copy(heldOffset).applyQuaternion(q2).add(reached);
      const gap = graspOf(held, v2).sub(v);
      if (gap.length() > 0.05) {
        hand.addScaledVector(gap, 0.3);
        handV.multiplyScalar(0.85);
      }
      below = Math.max(0.05, reached.y - boxOf(held).min.y);
      if (gap.length() > 0.9) {
        release();
        target = null;
      }
    }
    for (const t of things) {
      const { position } = t.body;
      if (!(position.y > -1 && position.y < 14 && Math.abs(position.x) < 14 && Math.abs(position.z) < 3)) reset(t);
      placeOf(t, t.mesh.position);
      turnOf(t, t.mesh.quaternion);
    }
  }

  /** Puts a thing back where it started (used once at the start, and if it ever escapes). */
  function reset(t: Thing) {
    const [x, y, z] = start.get(t) ?? [0, 1, 0];
    t.body.position.set(x, y, z);
    t.body.velocity.setZero();
    t.body.angularVelocity.setZero();
    t.body.quaternion.setFromEuler(0, { block: 0.3, claude: -0.32, shoe: -0.14, dumbbell: 0.28 }[t.name], 0);
    t.body.wakeUp();
    if (held === t) held = null;
  }

  // ---- Drawing ------------------------------------------------------------
  const started = performance.now();
  let previous = started;
  let frame = 0;
  let running = false;

  function render() {
    const t = (performance.now() - started) / 1000;
    if (!still) {
      shared.uTick.value = Math.floor(t * 11);
      shared.uGrow.value = Math.min(t * 4.2, 99);
    }
    renderer.render(scene, camera);
  }
  function loop(at: number) {
    frame = requestAnimationFrame(loop);
    // Small equal steps keep the physics steady on slow machines
    const dt = Math.min((at - previous) / 1000, 0.1);
    previous = at;
    const steps = Math.ceil(dt * 110);
    for (let i = 0; i < steps; i++) step(dt / steps);
    render();
  }

  function resize() {
    const box = host.getBoundingClientRect();
    width = Math.max(box.width, 1);
    height = Math.max(box.height, 1);
    // One canvas pixel is one grain, and lands on whole screen pixels
    const dpr = window.devicePixelRatio || 1;
    const cell = Math.max(1, Math.round(1.4 * dpr)) / dpr;
    const w = Math.ceil(width / cell);
    const h = Math.ceil(height / cell);
    renderer.setSize(w, h, false);
    canvas.style.width = `${w * cell}px`;
    canvas.style.height = `${h * cell}px`;

    const aspect = width / height;
    const wide = aspect > 1;
    const view = wide ? 6.4 : 8.2; // visible height at z = 0
    halfWidth = (view * aspect) / 2;
    const distance = view / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const middle = view * (wide ? 0.41 : 0.36);
    camera.aspect = aspect;
    camera.position.set(0, middle + distance * 0.13, distance);
    camera.lookAt(0, middle, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    base.position.set(wide ? Math.min(halfWidth * 0.24, 1.3) : 0.1, 0, BASE_Z);
    // Keep things on screen and within the arm's reach
    const span = Math.sqrt(MAX_REACH ** 2 - BASE_Z ** 2);
    limits = [Math.max(-halfWidth + 0.05, base.position.x - span), Math.min(halfWidth - 0.05, base.position.x + span)];
    leftWall.position.x = limits[0];
    rightWall.position.x = limits[1];
    for (const { body } of things) body.position.x = THREE.MathUtils.clamp(body.position.x, limits[0] + 0.3, limits[1] - 0.3);

    if (wide) {
      // Towers go up at the far ends, so the arm never has to reach over one
      spots = [Math.max(limits[0] + 0.75, base.position.x - 3.3), Math.min(limits[1] - 0.6, base.position.x + 1.7)];
      const room = base.position.x - spots[0];
      homes = [
        [spots[0] + room * 0.38, 0.3],
        [spots[0] + room * 0.72, 0.5],
      ];
    } else {
      spots = [limits[0] + 0.62, limits[1] - 0.62];
      homes = [
        [0.05, 0.1],
        [0, 0.72],
      ];
    }
    if (!placed) {
      placed = true;
      const half = BLOCK / 2;
      const [towerX, otherX] = spots;
      start.set(plain, [still ? towerX : wide ? towerX + 0.35 : towerX - 0.1, half, still ? 0 : -0.2]);
      start.set(claude, [still ? towerX : otherX, half + (still ? BLOCK : 0), 0]);
      // A phone has no room to lay everything side by side, so the shoe starts on the Claude block
      const shoeAt: [number, number, number] = wide ? [homes[0][0], 0.23, homes[0][1]] : [otherX - 0.06, 0.24 + BLOCK, 0];
      start.set(shoe, still ? [towerX, 0.22 + BLOCK * 2, 0] : shoeAt);
      start.set(dumbbell, [homes[1][0], 0.26, homes[1][1]]);
      things.forEach(reset);
      pointer.set(base.position.x - 0.8, still ? 3.2 : 3.6, 0);
      goal.copy(pointer);
      chase.copy(goal);
      hand.copy(goal);
    }
    if (still) step(1 / 90);
    render();
  }

  const locate = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    if (ray.ray.intersectPlane(plane, v)) pointer.set(v.x, v.y, 0);
  };

  resize();

  return {
    resize,
    point(x, y) {
      locate(x, y);
      userUntil = time + IDLE_AFTER;
    },
    leave() {
      userUntil = pressed ? userUntil : time;
    },
    press(down) {
      pressed = down;
      userUntil = time + IDLE_AFTER;
      if (!down) return;
      target = nearest(0.62);
    },
    tap(x, y) {
      locate(x, y);
      userUntil = time + 2.2;
    },
    setRunning(on) {
      if (still || on === running) return;
      running = on;
      cancelAnimationFrame(frame);
      if (on) {
        previous = performance.now();
        frame = requestAnimationFrame(loop);
      }
    },
    dispose() {
      cancelAnimationFrame(frame);
      scene.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
      [shell, metal, blue, light, ink, shade].forEach((m) => m.dispose());
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
