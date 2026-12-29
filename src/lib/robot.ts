import * as CANNON from "cannon-es";
import * as THREE from "three";
import { FORE, HAND, SHOULDER, SIDE, UPPER, CART, createArm } from "@/lib/arm";
import { loadShoe } from "@/lib/shoe";
import { createMaterials, shoeMaterials, studio } from "@/lib/surfaces";
import { BLOCK, SHOE_LOW, createThings, type Thing } from "@/lib/things";

/**
 * The robot arm in the hero.
 *
 * It reaches for the cursor, driving its cart along when that is too far, and
 * holding the mouse button picks up whatever is under it: two blocks, a
 * running shoe or a dumbbell (lib/things.ts). They are rigid bodies in a
 * physics world, and so is the arm, so everything knocks into everything else.
 * The floor has no walls: a thing thrown out of the picture stays out, until
 * someone finds the button on the cart that brings everything back.
 *
 * Left alone (and always on touch screens) the arm stacks the blocks, puts the
 * shoe on top and does a set of curls.
 *
 * Units: the floor is y = 0. The cursor moves in the plane z = 0; the arm
 * stands behind that plane and reaches forward, which is what makes it swing
 * in depth as the cursor moves.
 */

const BASE_Z = -1.75;
const GRAVITY = 30; // a block here is about 25 cm across, so this is what falling really looks like
const STEP = 1 / 200; // longest physics step
const REACH = 3.2; // how far to the side the arm works comfortably; beyond this the cart drives
const LOWEST = 0.24; // the fingertips would touch the floor below this
const IDLE_AFTER = 4; // seconds without the mouse before it goes back to work

export type Robot = {
  resize: () => void;
  /** Pointer in CSS px relative to the host's top-left. */
  point: (x: number, y: number) => void;
  leave: () => void;
  press: (down: boolean) => void;
  tap: (x: number, y: number) => void;
  /** Presses the button on the cart if that is what is at (x, y). */
  poke: (x: number, y: number, slack: number) => boolean;
  setRunning: (on: boolean) => void;
  dispose: () => void;
};

/** Mounts the arm inside `host`. Fails if WebGL is unavailable. */
export async function createRobot(host: HTMLElement, { still }: { still: boolean }): Promise<Robot> {
  const model = await loadShoe();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%";
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 80);
  const environment = studio(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.55;

  const key = new THREE.DirectionalLight(0xfff1e0, 2.5);
  key.position.set(-5, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 3.5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  const rim = new THREE.DirectionalLight(0xdfe9ff, 1.5);
  rim.position.set(7, 5, -7);
  scene.add(key, rim);

  const shared = { uTick: { value: 0 }, uGrow: { value: still ? 99 : 0 } };
  const materials = { ...createMaterials(shared), ...shoeMaterials(shared, model.art, SHOE_LOW) };
  const shade = new THREE.ShadowMaterial({ color: 0x060403, opacity: 0.5 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 40).rotateX(-Math.PI / 2), shade);
  floor.receiveShadow = true;
  scene.add(floor);

  const arm = createArm(materials);
  const { root: base, yaw, shoulder, elbow, wrist, gripper, fingers, tip, button } = arm;
  scene.add(base, arm.hose);

  // Soft dark patch where something touches the floor, which is what makes it look like it has weight
  const patch = document.createElement("canvas");
  patch.width = patch.height = 128;
  const ink = patch.getContext("2d")!;
  const fade = ink.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [
    [0, 1],
    [0.45, 0.82],
    [0.7, 0.36],
    [0.88, 0.08],
    [1, 0],
  ])
    fade.addColorStop(at, `rgba(255,255,255,${a})`);
  ink.fillStyle = fade;
  ink.fillRect(0, 0, 128, 128);
  const patchMap = new THREE.CanvasTexture(patch);
  const patchShape = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const contact = () => {
    const material = new THREE.MeshBasicMaterial({ color: 0x040302, map: patchMap, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(patchShape, material);
    mesh.position.y = 0.003;
    scene.add(mesh);
    return mesh;
  };
  const underCart = contact();
  underCart.scale.set(CART.w * 1.35, 1, CART.d * 1.45);

  // ---- Physics world --------------------------------------------------------
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -GRAVITY, 0), allowSleep: true });
  world.frictionGravity = new CANNON.Vec3();
  const solver = world.solver as CANNON.GSSolver;
  solver.iterations = 30;
  solver.tolerance = 0.0001;
  Object.assign(world.defaultContactMaterial, {
    friction: 0.5,
    restitution: 0.18,
    contactEquationStiffness: 2e7,
    contactEquationRelaxation: 4,
    frictionEquationStiffness: 2e7,
  });

  const { plain, claude, shoe, dumbbell } = createThings(materials, model, materials);
  const things = [plain, claude, shoe, dumbbell];
  const patches = things.map(contact);
  const SCENERY = 1 << 8;
  const ARM = 1 << 9;
  things.forEach((t, i) => {
    scene.add(t.mesh);
    t.body.collisionFilterGroup = 1 << i;
    t.body.collisionFilterMask = -1;
    world.addBody(t.body);
  });

  const ground = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane(), collisionFilterGroup: SCENERY });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(ground);

  // The arm is solid too: each part of it carries a box that follows it around
  const solid = (part: THREE.Object3D, w: number, h: number, d: number, x: number, y: number) => {
    const body = new CANNON.Body({ type: CANNON.Body.KINEMATIC, allowSleep: false, collisionFilterGroup: ARM });
    body.addShape(new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)));
    world.addBody(body);
    return { part, body, middle: new THREE.Vector3(x, y, 0), fresh: true };
  };
  const armParts = [
    solid(base, CART.w, CART.top, CART.d, 0, CART.top / 2),
    solid(yaw, 0.6, 1.1, 0.6, 0, 1.0),
    solid(shoulder, 0.42, UPPER, 0.42, SIDE, UPPER / 2),
    solid(elbow, 0.36, FORE - 0.2, 0.36, 0, FORE / 2),
    solid(gripper, 1.0, 0.24, 0.29, 0, 0.44),
    ...fingers.map(({ finger, side }) => solid(finger, 0.09, 0.5, 0.18, side * 0.05, 0.83)),
  ];

  const armBodies = new Set(armParts.map((a) => a.body));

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
  /** In the picture and where the arm can get at it. */
  const within = ({ body: { position } }: Thing) =>
    Math.abs(position.x) < halfWidth - 0.2 && position.z > -0.9 && position.z < 2 && position.y > -0.5;
  const calm = (t: Thing) => t !== held && t.body.velocity.lengthSquared() < 0.02 && t.body.angularVelocity.lengthSquared() < 0.05;

  // ---- State --------------------------------------------------------------
  let width = 1;
  let height = 1;
  let halfWidth = 4; // visible half-width of the z = 0 plane
  let limits = [-4, 4]; // the stretch of floor the autopilot tidies things into
  let spots = [-1, 1]; // where towers get built
  let homes: [number, number][] = []; // where the shoe and the dumbbell like to be (x, z)
  let baseHome = 0;
  let baseV = 0;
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

  type Flight = { thing: Thing; at: number };
  let flights: Flight[] = []; // things on their way back in
  const airborne = new Map<Thing, number>(); // passes in front of the arm until then
  const landing = new Map<Thing, [number, number]>();
  let recalling = 0; // until then, whatever bounces out again is thrown back in
  let pushed = 0; // how far in the button is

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
    // Things still in the air count where they are going to land
    const others = things
      .filter((o) => o !== t)
      .map((o) => {
        const at = airborne.has(o) && landing.get(o);
        if (!at) return boxOf(o);
        const size = o === shoe || o === dumbbell ? 0.6 : 0.38;
        return new THREE.Box3(new THREE.Vector3(at[0] - size, 0, at[1] - 0.35), new THREE.Vector3(at[0] + size, 0.6, at[1] + 0.35));
      });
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
    const move = (thing: Thing, [px, pz]: [number, number]): Job => ({ thing, x: px, z: pz, curl: false });
    const free = (job: Job): Job => {
      const above = onTopOf(job.thing);
      return above ? free(move(above, clearing(above))) : job;
    };
    // Whatever has been thrown out is out; carry on with the rest
    const blocks = [plain, claude].filter(within);
    const built = blocks.every(inTower);
    if (within(dumbbell) && overlaps(boxOf(dumbbell), x, 0, 0.55, 0.32)) return free(move(dumbbell, clearing(dumbbell)));
    const crowned = !within(shoe) || (inTower(shoe) && shoe.body.position.y > BLOCK * blocks.length);
    if (!(built && crowned) && within(shoe) && overlaps(boxOf(shoe), x, 0, 0.32, 0.3)) return free(move(shoe, clearing(shoe)));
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
    if (!curled && within(dumbbell)) return free({ thing: dumbbell, x: dumbbell.body.position.x, z: dumbbell.body.position.z, curl: true });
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
      if (flights.length || airborne.size || !things.filter(within).every(calm)) return;
      job = plan();
      if (job && time > job.thing.skipUntil) next(0);
      else {
        // All done: admire it, then build it on the other side
        const done = !job;
        job = null;
        if (done && stageTime > 3) {
          stageTime = 0;
          if (!things.some(within)) return; // everything is gone: wait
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
    if (lost || (held !== thing && !within(thing))) return drop();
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
        if (held === thing && stageTime > 0.22) {
          heldFrom.copy(reached);
          next(3);
        } else if (stageTime > 1.3) {
          thing.skipUntil = time + 5;
          drop();
        }
        break;
      case 3: // lift, clear of everything on the way
        goal.y = Math.max(road() + below + 0.3, 1.5);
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
    // It leaves with the speed of the hand, so it can be thrown
    v.copy(handV).clampLength(0, 20 / Math.sqrt(1 + held.body.mass * 0.12));
    velocity.set(v.x, v.y, v.z);
    const spin = angularVelocity.length();
    if (spin > 7) angularVelocity.scale(7 / spin, angularVelocity);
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
    v.copy(heldOffset).applyQuaternion(q2).add(reached).sub(v2).multiplyScalar(gain).clampLength(0, 26);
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
      if (t !== held && t !== letGo && t !== target && !airborne.has(t)) mask |= 1 << i;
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
        .clampLength(0, 14);
      body.velocity.set(speed.x, speed.y, speed.z);
      body.quaternion.set(q.x, q.y, q.z, q.w);
      // The world step moves it by its velocity; the rest is made up here
      body.position.set(v.x - speed.x * dt, v.y - speed.y * dt, v.z - speed.z * dt);
      body.collisionFilterMask = mask;
    }
  }

  /** Decides where the hand should go. Once per frame. */
  function think(dt: number) {
    launch();
    const user = time < userUntil || pressed;
    if (!user) return autopilot(dt);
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
      // Keeps out of the way of its own front panel
      if (Math.abs(goal.x - base.position.x - button.position.x) < 0.75 && goal.y < 1.3) goal.set(base.position.x - 0.7, 1.9, 0);
    }
    goal.y = Math.max(goal.y, LOWEST);
  }

  /** Moves the cart, the hand and the world on by one small step. */
  function step(dt: number) {
    time += dt;
    const user = time < userUntil || pressed;

    // Drive over when the goal is out of comfortable reach, and home again when it is not needed
    const edge = halfWidth + 0.5;
    const from = THREE.MathUtils.clamp(baseHome, goal.x - REACH, goal.x + REACH);
    const want = THREE.MathUtils.clamp(from, -edge, edge) - base.position.x;
    baseV += THREE.MathUtils.clamp(want * 26 - baseV * 10.5, -26, 26) * dt;
    base.position.x += baseV * dt;
    arm.drive(baseV * dt);

    if (user) {
      // Straight after the cursor, with only as much give as a strong motor has. Weight shows.
      const heavy = held === dumbbell ? 0.45 : 1;
      chase.copy(goal);
      pace = 0;
      v.copy(goal)
        .sub(hand)
        .multiplyScalar(420 * heavy)
        .addScaledVector(handV, -38 * Math.sqrt(heavy))
        .clampLength(0, 420);
    } else {
      // At work: speeds up and slows down evenly, like a machine that knows where it is going
      v.copy(goal).sub(chase);
      const left = v.length();
      const top = Math.min(held === dumbbell ? 4 : 6.5, Math.sqrt(2 * 13 * left));
      pace = Math.min(top, pace + 15 * dt);
      if (left > 1e-5) chase.addScaledVector(v, Math.min(1, (pace * dt) / left));
      v.copy(chase).sub(hand).multiplyScalar(520).addScaledVector(handV, -44);
    }
    handV.addScaledVector(v, dt);
    hand.addScaledVector(handV, dt);
    if (hand.y < LOWEST) {
      hand.y = LOWEST;
      handV.y = Math.max(handV.y, 0);
    }
    aim(dt);
    solve();

    grip += ((closed ? 1 : 0) - grip) * (1 - Math.exp(-dt * 20));
    if (!closed) release();
    if (closed && !held && target && grip > 0.35 && graspOf(target, v2).distanceTo(reached) < 0.26) grab(target);
    if (letGo && graspOf(letGo, v2).distanceTo(reached) > 0.7) letGo = null;
    const spread = THREE.MathUtils.lerp(0.42, held ? held.spread + 0.004 : 0.03, grip);
    for (const { finger, side } of fingers) finger.position.x = side * spread;

    carry(dt);
    moveArm(dt);
    // cannon-es limits friction by force where it means impulse, so without this the floor stops
    // things dead instead of letting them slide. Shared over the corners a thing rests on.
    world.frictionGravity?.set(0, -GRAVITY * dt * 0.45, 0);
    world.step(dt);
    // Motors are strong, not infinitely so: the arm shoves light things further than heavy ones
    for (const { bi, bj } of world.contacts) {
      const hit = armBodies.has(bi) || bi === held?.body ? bj : armBodies.has(bj) || bj === held?.body ? bi : null;
      if (!hit?.mass || hit === held?.body) continue;
      const most = (user ? 6.5 : 2) / (1 + hit.mass * 0.18); // working alone it is careful
      const speed = hit.velocity.length();
      if (speed > most) hit.velocity.scale(most / speed, hit.velocity);
    }

    if (held) {
      // Blocked by something? The arm feels it and gives way
      gripper.getWorldQuaternion(q2);
      v.copy(heldOffset).applyQuaternion(q2).add(reached);
      const gap = graspOf(held, v2).sub(v);
      if (gap.length() > 0.05) {
        hand.addScaledVector(gap, 0.3);
        handV.multiplyScalar(0.85);
      }
      if (gap.length() > 0.9) {
        release();
        target = null;
      }
    }
  }

  /** Everything that happens between two pictures. */
  function advance(dt: number) {
    think(dt);
    const steps = Math.max(1, Math.ceil(dt / STEP));
    for (let i = 0; i < steps; i++) step(dt / steps);
    if (held) below = Math.max(0.05, reached.y - boxOf(held).min.y);

    for (const [t, until] of airborne) {
      if (time < until) continue;
      airborne.delete(t);
      t.body.linearDamping = 0.04;
    }
    // Until it is all back in place, things that bump into each other lose their speed quickly
    for (const t of things) if (!airborne.has(t)) t.body.linearDamping = time < recalling ? 0.95 : 0.04;
    if (time < recalling)
      for (const t of things)
        if (t !== held && !within(t) && !airborne.has(t) && !flights.some((f) => f.thing === t)) flights.push({ thing: t, at: time });
    things.forEach((t, i) => {
      const { position, velocity, angularVelocity } = t.body;
      placeOf(t, t.mesh.position);
      turnOf(t, t.mesh.quaternion);
      // Out of sight: let it come to rest instead of rolling on for ever
      if (Math.abs(position.x) > halfWidth + 4 || Math.abs(position.z) > 9) {
        velocity.scale(Math.exp(-dt * 3), velocity);
        angularVelocity.scale(Math.exp(-dt * 3), angularVelocity);
      }
      if (position.y < -2) reset(t);
      const room = boxOf(t);
      const low = Math.max(0, room.min.y);
      const spread = 1.35 + low * 0.9;
      patches[i].position.set((room.min.x + room.max.x) / 2, 0.004 + i * 0.0005, (room.min.z + room.max.z) / 2);
      patches[i].scale.set((room.max.x - room.min.x) * spread, 1, (room.max.z - room.min.z) * spread);
      patches[i].material.opacity = 0.8 * Math.exp(-low * 4.5) * Math.min(1, shared.uGrow.value);
    });
    underCart.position.set(base.position.x, 0.0035, BASE_Z);
    underCart.material.opacity = 0.85 * Math.min(1, shared.uGrow.value);
    pushed *= Math.exp(-dt * 9);
    button.position.z = buttonZ - 0.014 * Math.min(1, pushed);
    arm.hang(dt);
  }
  const buttonZ = button.position.z;
  let pace = 0; // current speed of the autopilot's hand

  // ---- The button -----------------------------------------------------------
  /** Brings back everything that has left the picture. If nothing has, everything jumps. */
  function recall() {
    recalling = time + 7;
    pushed = 2;
    const gone = things.filter((t) => !within(t) && t !== held && !flights.some((f) => f.thing === t));
    if (gone.length) flights.push(...gone.map((thing, i) => ({ thing, at: time + 0.12 + i * 0.4 })));
    else if (!flights.length)
      for (const t of things) {
        if (t === held) continue;
        t.body.wakeUp();
        t.body.velocity.set((Math.random() - 0.5) * 1.2, 5 + Math.random() * 1.5, (Math.random() - 0.5) * 0.6);
        t.body.angularVelocity.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
      }
  }

  /** Throws the next returning thing in from the side it left by, to land near its place. */
  function launch() {
    for (const { thing } of flights.filter((f) => time >= f.at)) {
      const { body } = thing;
      const [x, z] = clearing(thing);
      const side = Math.sign(body.position.x) || 1;
      const air = 0.72; // seconds
      const from = new THREE.Vector3(side * (halfWidth + 0.9), 1.6, z + 0.5);
      body.position.set(from.x, from.y, from.z);
      body.quaternion.setFromEuler(0, 0, 0);
      body.velocity.set((x - from.x) / air, (0.3 - from.y) / air + (GRAVITY * air) / 2, (z - from.z) / air);
      body.angularVelocity.set(0, Math.random() - 0.5, -side * 2.2);
      body.linearDamping = 0.04;
      body.wakeUp();
      airborne.set(thing, time + air + 0.7);
      landing.set(thing, [x, z]);
    }
    flights = flights.filter((f) => time < f.at);
    // Once down it should stop near where it landed
    for (const [t, until] of airborne) if (time > until - 0.75) t.body.linearDamping = 0.9;
  }

  const start = new Map<Thing, [number, number, number]>();
  /** Puts a thing back where it started (used at the start, and if it ever falls through). */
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

  // Full sharpness, unless this computer cannot keep up
  let quality = 1;
  let measured = 0;
  let spent = 0;
  function watch(interval: number) {
    if (interval > 0.25) return; // was in the background
    if (++measured <= 20) return; // still loading
    spent += interval;
    if (measured < 65) return;
    const slow = spent / 45 > 1 / 46;
    measured = 20;
    spent = 0;
    if (!slow || quality < 0.5) return;
    quality *= 0.78;
    resize();
  }

  function render() {
    const t = (performance.now() - started) / 1000;
    if (!still) {
      shared.uTick.value = Math.floor(t * 24) % 512;
      shared.uGrow.value = Math.min(t * 4.2, 99);
      shade.opacity = 0.5 * Math.min(1, t);
    }
    renderer.render(scene, camera);
  }
  function loop(at: number) {
    frame = requestAnimationFrame(loop);
    const interval = (at - previous) / 1000;
    // The first frame can carry a time from before the start, and physics cannot divide by zero
    if (interval < 0.001) return;
    previous = at;
    watch(interval);
    advance(Math.min(interval, 0.08));
    render();
  }

  function resize() {
    const box = host.getBoundingClientRect();
    width = Math.max(box.width, 1);
    height = Math.max(box.height, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * quality);
    renderer.setSize(width, height, false);

    const inside = placed ? things.filter(within) : [];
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
    const lit = halfWidth + 1.5;
    Object.assign(key.shadow.camera, { left: -lit, right: lit, top: 6, bottom: -6, near: 1, far: 26 });
    key.shadow.camera.updateProjectionMatrix();

    baseHome = wide ? Math.min(halfWidth * 0.24, 1.3) : 0.1;
    limits = [Math.max(-halfWidth + 0.05, baseHome - 4.6), Math.min(halfWidth - 0.05, baseHome + 4.6)];
    if (wide) {
      // Towers go up at the far ends, so the arm never has to reach over one
      spots = [Math.max(limits[0] + 0.75, baseHome - 3.2), Math.min(limits[1] - 0.6, baseHome + 1.75)];
      const room = baseHome - spots[0];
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
      base.position.set(baseHome, 0, BASE_Z);
      const half = BLOCK / 2;
      const [towerX, otherX] = spots;
      start.set(plain, [still ? towerX : wide ? towerX + 0.35 : towerX - 0.1, half, still ? 0 : -0.2]);
      start.set(claude, [still ? towerX : otherX, half + (still ? BLOCK : 0), 0]);
      // A phone has no room to lay everything side by side, so the shoe starts on the Claude block
      const shoeAt: [number, number, number] = wide
        ? [homes[0][0], SHOE_LOW + 0.01, homes[0][1]]
        : [otherX - 0.06, SHOE_LOW + 0.01 + BLOCK, 0];
      start.set(shoe, still ? [towerX, SHOE_LOW + BLOCK * 2, 0] : shoeAt);
      start.set(dumbbell, [homes[1][0], 0.26, homes[1][1]]);
      things.forEach(reset);
      pointer.set(baseHome - 0.8, still ? 3.2 : 3.6, 0);
      goal.copy(pointer);
      chase.copy(goal);
      hand.copy(goal);
      advance(1 / 90);
    }
    // A smaller window should not lose anything that was in the picture
    for (const t of inside) if (!within(t) && t !== held) t.body.position.x = clearing(t)[0];
    if (still) advance(1 / 90);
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
      recalling = 0;
      target = nearest(0.62);
    },
    poke(x, y, slack) {
      const at = button.getWorldPosition(v).project(camera);
      if (Math.hypot(((at.x + 1) / 2) * width - x, ((1 - at.y) / 2) * height - y) > slack) return false;
      // Not through something that stands in front of it
      ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      if (things.some((t) => ray.ray.intersectsBox(boxOf(t)))) return false;
      recall();
      return true;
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
      [...Object.values(materials), shade, underCart.material, ...patches.map((p) => p.material)].forEach((m) => m.dispose());
      patchMap.dispose();
      model.art.dispose();
      environment.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
