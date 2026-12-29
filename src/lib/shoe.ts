import * as THREE from "three";

/**
 * Loads the running shoe: a mesh sculpted offline (public/models/shoe.bin) and
 * its artwork (shoe.webp). The artwork is three flat drawings stacked in one
 * picture (outer side, inner side, top) that the shader projects onto the
 * shoe, in the pixel frame it was traced in.
 *
 * shoe.bin: vertex and index counts of the two meshes, then for each mesh its
 * positions (int16 / 0.8 units), normals with ambient light in w (int8), extra
 * data and indices (uint16). The extra data is what each point is made of for
 * the shoe itself, and texture coordinates for the laces.
 */

export type ShoeModel = { skin: THREE.BufferGeometry; laces: THREE.BufferGeometry; art: THREE.Texture };

/** Units per pixel of the drawings, and the pixel at the shoe's origin (x) and floor (y). */
export const SHOE_SCALE = 1.1 / 1405;

export async function loadShoe(): Promise<ShoeModel> {
  const [data, art] = await Promise.all([
    fetch("/models/shoe.bin").then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("shoe.bin " + r.status)))),
    new THREE.TextureLoader().loadAsync("/models/shoe.webp"),
  ]);
  art.colorSpace = THREE.SRGBColorSpace;
  art.anisotropy = 8;
  art.flipY = false;

  const counts = new Uint32Array(data, 0, 4);
  let at = 16;
  const take = (bytes: number) => {
    const from = at;
    at += Math.ceil(bytes / 4) * 4;
    return from;
  };
  const read = (vertices: number, indices: number, extra: "stuff" | "uv") => {
    const geometry = new THREE.BufferGeometry();
    const packed = new Int16Array(data, take(vertices * 6), vertices * 3);
    const positions = new Float32Array(packed.length);
    for (let i = 0; i < packed.length; i++) positions[i] = (packed[i] / 32767) * 0.8;
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const turned = new Int8Array(data, take(vertices * 4), vertices * 4);
    const normals = new Float32Array(vertices * 3);
    const open = new Float32Array(vertices);
    for (let i = 0; i < vertices; i++) {
      for (let k = 0; k < 3; k++) normals[i * 3 + k] = turned[i * 4 + k] / 127;
      open[i] = (turned[i * 4 + 3] / 127 + 1) / 2;
    }
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute("open", new THREE.BufferAttribute(open, 1));
    if (extra === "stuff")
      geometry.setAttribute("stuff", new THREE.BufferAttribute(new Uint8Array(data, take(vertices * 4), vertices * 4), 4, true));
    else geometry.setAttribute("along", new THREE.BufferAttribute(new Float32Array(data, take(vertices * 8), vertices * 2), 2));
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(data, take(indices * 2), indices), 1));
    return geometry;
  };
  return { skin: read(counts[0], counts[1], "stuff"), laces: read(counts[2], counts[3], "uv"), art };
}
