import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * The robot arm in the hero, drawn in the same grain as the name.
 *
 * It reaches for the cursor, and pressing the mouse closes the gripper so
 * visitors can pick blocks up and stack them. Left alone (and always on touch
 * screens) it stacks the blocks by itself.
 *
 * Units: the floor is y = 0. The blocks, the cursor and the gripper's target
 * all live in the plane z = 0; the arm stands behind that plane and reaches
 * forward, which is what makes it swing in depth as the cursor moves.
 */

// Arm dimensions
const SHOULDER = 1.05;
const UPPER = 2.35;
const FORE = 2.05;
const HAND = 0.98; // wrist to the point between the fingertips
const BASE_Z = -1.75;

const BLOCK = 0.56;
const HALF = BLOCK / 2;
const GRAVITY = 15;
const MAX_REACH = 4.9; // furthest a block may lie from the arm and still be picked up
const IDLE_AFTER = 4; // seconds without the mouse before it goes back to work

// Grain colours are written straight to the screen, so they stay in screen space
const screenColor = (hex: number) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
const PAPER = screenColor(0x83745f); // lit grain; dimmer than the name so the name stays on top
const BLUE = screenColor(0x83a3c2);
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
    [0, -h], [radius - e, -h], [radius - e * 0.3, -h + e * 0.3], [radius, -h + e],
    [radius, h - e], [radius - e * 0.3, h - e * 0.3], [radius - e, h], [0, h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(points, 48);
  return axis === "x" ? geometry.rotateZ(Math.PI / 2) : geometry;
}

type Block = {
  mesh: THREE.Mesh;
  p: THREE.Vector3;
  v: THREE.Vector3;
  resting: boolean;
  /** Autopilot leaves a block alone until this time after failing to pick it up. */
  skipUntil: number;
};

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
  const shade = new THREE.ShadowMaterial({ opacity: 0.75 });
  shade.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTick;")
      .replace(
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
    [[0.1, 0.02, -0.2], [0.12, 0.22, -0.4], [0.12, 0.55, -0.46], [0.08, 0.95, -0.36], [0.03, 1.2, -0.14]].map(
      ([x, y, z]) => new THREE.Vector3(x, y, z),
    ),
  );
  add(elbow, new THREE.TubeGeometry(cable, 40, 0.045, 10), metal);

  const wrist = new THREE.Group();
  wrist.position.y = FORE;
  elbow.add(wrist);
  joint(wrist, 0.18, 0.5);
  add(wrist, drumGeometry(0.19, 0.3, "y"), shell, 0, 0.26);
  add(wrist, new RoundedBoxGeometry(1.0, 0.17, 0.32, 4, 0.05), metal, 0, 0.47);
  const fingers = [-1, 1].map((side) => {
    const finger = new THREE.Group();
    finger.position.y = 0.55;
    wrist.add(finger);
    add(finger, new RoundedBoxGeometry(0.13, 0.3, 0.26, 3, 0.035), shell, side * 0.1, 0.13);
    add(finger, new RoundedBoxGeometry(0.09, 0.44, 0.24, 3, 0.03), shell, side * 0.05, 0.42);
    add(finger, new RoundedBoxGeometry(0.03, 0.24, 0.2, 2, 0.012), blue, side * 0.005, 0.5);
    return { finger, side };
  });
  const tip = new THREE.Object3D();
  tip.position.y = HAND;
  wrist.add(tip);

  // ---- Blocks -------------------------------------------------------------
  const blockGeometry = new RoundedBoxGeometry(BLOCK, BLOCK, BLOCK, 4, 0.05);
  const blocks: Block[] = [0, 1, 2].map(() => ({
    mesh: add(scene, blockGeometry, blue),
    p: new THREE.Vector3(0, HALF, 0),
    v: new THREE.Vector3(),
    resting: true,
    skipUntil: 0,
  }));

  // ---- State --------------------------------------------------------------
  let width = 1;
  let height = 1;
  let halfWidth = 4; // visible half-width of the z = 0 plane
  let spots = [-1, 1]; // where towers get built
  let placed = false;

  const goal = new THREE.Vector3(0, 3, 0); // where the gripper should be
  const chase = new THREE.Vector3(0, 3, 0); // goal, rate-limited
  const hand = new THREE.Vector3(0, 3, 0); // springy follower of chase
  const handV = new THREE.Vector3();
  const reached = new THREE.Vector3(0, 3, 0); // where the arm actually got to
  let closed = false;
  let grip = 0; // 0 open .. 1 closed
  let held: Block | null = null;
  const heldTurn = new THREE.Quaternion();
  const heldOffset = new THREE.Vector3();
  let pitch = 0;

  let time = 0;
  let userUntil = -1; // the visitor is in charge until this time
  let pressed = false;

  // Autopilot: pick up `job`, set it down on spots[site]
  let site = 0;
  let job: Block | null = null;
  let stage = 0;
  let stageTime = 0;

  const topAt = (x: number, ignore: Block | null) =>
    blocks.reduce((top, b) => (b !== ignore && b !== held && Math.abs(b.p.x - x) < BLOCK * 0.8 ? Math.max(top, b.p.y + HALF) : top), 0);
  const isStacked = (b: Block, s: number) => Math.abs(b.p.x - spots[s]) < 0.16;

  function autopilot(dt: number) {
    stageTime += dt;
    const next = (s: number) => {
      stage = s;
      stageTime = 0;
    };
    const near = (d = 0.09) => reached.distanceTo(goal) < d || stageTime > 3.5;

    if (!job) {
      closed = false;
      const waiting = blocks.filter((b) => !isStacked(b, site) && b.resting && time > b.skipUntil);
      if (!waiting.length) {
        // Tower done: admire it, then build it on the other side
        goal.set(spots[site] * 0.35, 3.3 + Math.sin(time * 0.9) * 0.18, 0);
        if (stageTime > 3.2 && blocks.every((b) => b.resting)) {
          site = 1 - site;
          next(0);
        }
        return;
      }
      // Highest first, so nothing is pulled out from under another block
      job = waiting.sort((a, b) => b.p.y - a.p.y || Math.abs(a.p.x - hand.x) - Math.abs(b.p.x - hand.x))[0];
      next(0);
    }

    const drop = topAt(spots[site], job) + HALF;
    switch (stage) {
      case 0: // above the block
        closed = false;
        goal.set(job.p.x, job.p.y + 1.15, 0);
        if (near(0.16)) next(1);
        break;
      case 1: // down onto it
        goal.set(job.p.x, job.p.y, 0);
        if (near(0.05)) next(2);
        break;
      case 2:
        closed = true;
        if (held === job && stageTime > 0.28) next(3);
        else if (stageTime > 1.2) {
          job.skipUntil = time + 12;
          job = null;
          next(0);
        }
        break;
      case 3: // lift, clear of any tower
        goal.set(job.p.x, Math.max(drop + 1.1, 1.9), 0);
        if (held !== job) job = null;
        if (near(0.25)) next(4);
        break;
      case 4: // carry
        goal.set(spots[site], Math.max(drop + 1.1, 1.9), 0);
        if (held !== job) job = null;
        if (near(0.1)) next(5);
        break;
      case 5: // lower
        goal.set(spots[site], drop + 0.015, 0);
        if (near(0.035)) next(6);
        break;
      case 6:
        closed = false;
        if (stageTime > 0.3) next(7);
        break;
      default: // back away upwards
        goal.set(spots[site], drop + 1.1, 0);
        if (near(0.3)) {
          job = null;
          next(0);
        }
    }
  }

  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const euler = new THREE.Euler();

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
    base.updateMatrixWorld(true);
    tip.getWorldPosition(reached);
  }

  function release() {
    if (!held) return;
    held.v.copy(handV).multiplyScalar(0.55).clampLength(0, 7);
    held.v.z = 0;
    held.resting = false;
    held = null;
  }

  function physics(dt: number) {
    for (const b of blocks) {
      if (b === held) {
        tip.getWorldQuaternion(q);
        b.p.copy(heldOffset).applyQuaternion(q).add(reached);
        heldOffset.multiplyScalar(Math.exp(-dt * 14)); // settles between the fingers
        b.mesh.quaternion.copy(q).multiply(heldTurn);
        b.resting = false;
        continue;
      }
      const before = b.p.y;
      b.v.y -= GRAVITY * dt;
      b.p.addScaledVector(b.v, dt);
      b.p.z *= Math.exp(-dt * 8);

      // What is underneath?
      let ground = 0;
      let under: Block | null = null;
      for (const o of blocks) {
        if (o === b || o === held) continue;
        const gap = Math.abs(o.p.x - b.p.x);
        if (gap >= BLOCK * 0.98) continue;
        if (before - o.p.y > BLOCK * 0.6) {
          if (o.p.y + HALF > ground) {
            ground = o.p.y + HALF;
            under = o;
          }
        } else if (Math.abs(before - o.p.y) <= BLOCK * 0.6) {
          // Side by side: push apart
          const push = ((BLOCK - gap) * (b.p.x >= o.p.x ? 1 : -1)) / 2;
          b.p.x += push;
          o.p.x -= push;
          const avg = (b.v.x + o.v.x) / 2;
          b.v.x = o.v.x = avg;
        }
      }
      if (b.p.y - HALF <= ground) {
        b.p.y = ground + HALF;
        b.v.y = b.v.y < -1.6 ? -b.v.y * 0.28 : 0;
        b.v.x *= Math.exp(-dt * 9);
        const lean = under ? b.p.x - under.p.x : 0;
        if (Math.abs(lean) > HALF) b.v.x += Math.sign(lean) * 7 * dt; // centre is past the edge: slides off
      }
      // Keep blocks on screen and within the arm's reach
      const span = Math.sqrt(MAX_REACH ** 2 - BASE_Z ** 2);
      const edge = halfWidth - HALF - 0.05;
      const x = THREE.MathUtils.clamp(b.p.x, Math.max(-edge, base.position.x - span), Math.min(edge, base.position.x + span));
      if (x !== b.p.x) {
        b.p.x = x;
        b.v.x *= -0.4;
      }
      b.resting = b.v.lengthSq() < 0.02 && b.p.y - HALF - ground < 0.01;

      // Come to rest flat, keeping the heading
      euler.setFromQuaternion(b.mesh.quaternion, "YXZ");
      const flat = (a: number) => Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
      euler.set(flat(euler.x), euler.y, flat(euler.z), "YXZ");
      b.mesh.quaternion.slerp(q.setFromEuler(euler), 1 - Math.exp(-dt * 12));
    }
  }

  function step(dt: number) {
    time += dt;
    const user = time < userUntil || pressed;
    if (user) {
      closed = pressed;
      job = null;
      stage = 0;
      stageTime = 0;
    } else autopilot(dt);

    // Autopilot moves at a steady working pace; the visitor gets full speed
    v.copy(goal).sub(chase);
    chase.add(v.clampLength(0, (user ? 26 : 4.2) * dt));
    v.copy(chase).sub(hand).multiplyScalar(user ? 95 : 130).addScaledVector(handV, user ? -15 : -22);
    handV.addScaledVector(v, dt);
    hand.addScaledVector(handV, dt);
    if (hand.y < HALF) {
      hand.y = HALF;
      handV.y = Math.max(handV.y, 0);
    }
    solve();

    const target = closed ? 1 : 0;
    grip += (target - grip) * (1 - Math.exp(-dt * 16));
    if (!closed) release();
    if (closed && !held && grip > 0.35) {
      const reach = user ? 0.42 : 0.2;
      const near = blocks
        .map((b) => ({ b, d: b.p.distanceTo(reached) }))
        .filter((o) => o.d < reach)
        .sort((a, b) => a.d - b.d)[0];
      if (near) {
        held = near.b;
        tip.getWorldQuaternion(q);
        heldOffset.copy(held.p).sub(reached).applyQuaternion(q.clone().invert());
        // Square the block up to the fingers
        heldTurn.copy(q).invert().multiply(held.mesh.quaternion);
        euler.setFromQuaternion(heldTurn, "XYZ");
        const sq = (a: number) => Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
        heldTurn.setFromEuler(euler.set(sq(euler.x), sq(euler.y), sq(euler.z)));
      }
    }
    const spread = THREE.MathUtils.lerp(0.42, held ? HALF + 0.012 : 0.03, grip);
    for (const { finger, side } of fingers) finger.position.x = side * spread;
    physics(dt);
    for (const b of blocks) b.mesh.position.copy(b.p);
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
    // Fixed small steps keep the physics steady on slow machines
    let dt = Math.min((at - previous) / 1000, 0.1);
    previous = at;
    for (; dt > 0; dt -= 1 / 90) step(Math.min(dt, 1 / 90));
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
    spots = wide ? [-Math.min(halfWidth * 0.3, 1.5), Math.min(halfWidth * 0.62, 3)] : [-halfWidth * 0.55, halfWidth * 0.42];
    if (!placed) {
      placed = true;
      const xs = wide ? [spots[0] - 1.3, spots[0] + 1.35, spots[1]] : [spots[0] - 0.1, 0.05, spots[1] + 0.05];
      blocks.forEach((b, i) => {
        if (still) b.p.set(spots[0], HALF + i * BLOCK, 0);
        else b.p.set(xs[i], HALF, 0);
        b.mesh.quaternion.setFromAxisAngle(up, [0.35, -0.5, 0.2][i]);
      });
      goal.set(base.position.x - 0.8, still ? 3.2 : 3.6, 0);
      chase.copy(goal);
      hand.copy(goal);
    }
    if (still) step(1 / 90);
    render();
  }

  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const locate = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    if (ray.ray.intersectPlane(plane, v)) goal.set(v.x, Math.max(v.y, HALF), 0);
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
      // A little help: pressing close to a block grabs that block
      const near = blocks.find((b) => b.p.distanceTo(goal) < 0.6);
      if (near) goal.copy(near.p);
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
      [shell, metal, blue, shade].forEach((m) => m.dispose());
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
