// De los planos de TripoSR a una malla con textura. Sin dependencias: corre igual en Node.
// Ejes del modelo: +X hacia la cámara, +Z arriba. Al exportar: +Y arriba y el frente en +Z.

export const RADIUS = 0.87;
export const LEVEL = Math.log(25); // umbral de densidad, en logaritmo
const CHANNELS = 40, PLANE = 64, FEATURES = 3 * CHANNELS;
const BATCH = 32768;

// Pesos de la interpolación bilineal de grid_sample (align_corners = false, ceros fuera).
function taps(coordinate) {
  const at = ((coordinate / RADIUS + 1) * PLANE - 1) / 2, low = Math.floor(at);
  return [low, at - low];
}
function addPlane(planes, plane, u, v, out, offset) {
  const [x, fx] = taps(u), [y, fy] = taps(v), size = PLANE * PLANE;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const column = x + i, row = y + j;
    if (column < 0 || row < 0 || column >= PLANE || row >= PLANE) continue;
    const weight = (i ? fx : 1 - fx) * (j ? fy : 1 - fy);
    let at = plane * CHANNELS * size + row * PLANE + column;
    for (let c = 0; c < CHANNELS; c++, at += size) out[offset + c] += weight * planes[at];
  }
}

/** Evalúa el campo en puntos sueltos. `decode` recibe N x 120 y da { density, color }. */
export async function query(planes, points, decode, wanted, progress = () => {}) {
  const count = points.length / 3, out = new Float32Array(count * (wanted === 'color' ? 3 : 1));
  for (let start = 0; start < count; start += BATCH) {
    const n = Math.min(BATCH, count - start), features = new Float32Array(n * FEATURES);
    for (let i = 0; i < n; i++) {
      const p = (start + i) * 3, x = points[p], y = points[p + 1], z = points[p + 2], o = i * FEATURES;
      addPlane(planes, 0, x, y, features, o);
      addPlane(planes, 1, x, z, features, o + CHANNELS);
      addPlane(planes, 2, y, z, features, o + 2 * CHANNELS);
    }
    const result = await decode(features, n);
    out.set(result[wanted], start * (wanted === 'color' ? 3 : 1));
    progress((start + n) / count);
  }
  return out;
}

const axis = (i, n) => (i / (n - 1) * 2 - 1) * RADIUS;

/** Campo de lado (coarse - 1) * factor + 1: grueso en todo el cubo, fino solo cerca de la superficie. */
export async function field(evaluate, coarse, factor, progress = () => {}, close = (low, high) => high > LEVEL - 2.5 && low < LEVEL) {
  const points = new Float32Array(coarse ** 3 * 3);
  for (let i = 0, p = 0; i < coarse; i++) for (let j = 0; j < coarse; j++) for (let k = 0; k < coarse; k++) {
    points[p++] = axis(i, coarse); points[p++] = axis(j, coarse); points[p++] = axis(k, coarse);
  }
  const rough = await evaluate(points, (f) => progress(f * 0.4));
  const n = (coarse - 1) * factor + 1, cells = coarse - 1;
  const near = new Uint8Array(cells ** 3), cell = (i, j, k) => (i * cells + j) * cells + k;
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) for (let k = 0; k < cells; k++) {
    let low = Infinity, high = -Infinity;
    for (let c = 0; c < 8; c++) {
      const v = rough[((i + (c >> 2)) * coarse + j + ((c >> 1) & 1)) * coarse + k + (c & 1)];
      if (v < low) low = v;
      if (v > high) high = v;
    }
    // Además de los cruces, lo que casi llega al umbral: así no se pierden piezas finas.
    if (close(low, high)) near[cell(i, j, k)] = 1;
  }
  const values = new Float32Array(n ** 3), wanted = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    const a = Math.min(i / factor | 0, cells - 1), b = Math.min(j / factor | 0, cells - 1), c = Math.min(k / factor | 0, cells - 1);
    const at = (i * n + j) * n + k;
    let use = near[cell(a, b, c)];
    // Los puntos de la frontera pertenecen a varias celdas.
    if (!use && (i % factor === 0 || j % factor === 0 || k % factor === 0)) {
      for (let x = i % factor === 0 && a ? 1 : 0; x >= 0 && !use; x--)
        for (let y = j % factor === 0 && b ? 1 : 0; y >= 0 && !use; y--)
          for (let z = k % factor === 0 && c ? 1 : 0; z >= 0 && !use; z--) use = near[cell(a - x, b - y, c - z)];
    }
    if (use) wanted.push(at);
    else { const v = rough[(a * coarse + b) * coarse + c]; values[at] = v > LEVEL ? Math.max(LEVEL + 1, v) : Math.min(LEVEL - 1, v); }
  }
  const fine = new Float32Array(wanted.length * 3);
  wanted.forEach((at, i) => {
    fine[i * 3] = axis(at / (n * n) | 0, n); fine[i * 3 + 1] = axis((at / n | 0) % n, n); fine[i * 3 + 2] = axis(at % n, n);
  });
  const exact = await evaluate(fine, (f) => progress(0.4 + f * 0.6));
  wanted.forEach((at, i) => { values[at] = exact[i]; });
  return { values, size: n };
}

/** Surface nets: un vértice por celda que cruza el umbral y un cuadrilátero por arista cruzada. */
export function surface({ values, size: n }) {
  const positions = [], quads = [], index = new Int32Array(n ** 3).fill(-1), step = [n * n, n, 1];
  // El borde del cubo cuenta como vacío: la malla queda cerrada aunque el objeto lo toque.
  const get = (i, j, k) => (i <= 0 || j <= 0 || k <= 0 || i >= n - 1 || j >= n - 1 || k >= n - 1
    ? -1 : values[(i * n + j) * n + k] - LEVEL);
  const corner = new Float64Array(8);
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) for (let k = 0; k < n - 1; k++) {
    let inside = 0;
    for (let c = 0; c < 8; c++) { corner[c] = get(i + (c >> 2), j + ((c >> 1) & 1), k + (c & 1)); if (corner[c] > 0) inside++; }
    if (!inside || inside === 8) continue;
    let x = 0, y = 0, z = 0, crossings = 0;
    for (let a = 0; a < 8; a++) for (const bit of [4, 2, 1]) {
      const b = a | bit;
      if (b === a || (corner[a] > 0) === (corner[b] > 0)) continue;
      const t = Math.min(0.95, Math.max(0.05, corner[a] / (corner[a] - corner[b])));
      x += (a >> 2) + (bit === 4 ? t : 0); y += ((a >> 1) & 1) + (bit === 2 ? t : 0); z += (a & 1) + (bit === 1 ? t : 0);
      crossings++;
    }
    index[(i * n + j) * n + k] = positions.length / 3;
    positions.push(axis(i + x / crossings, n), axis(j + y / crossings, n), axis(k + z / crossings, n));
  }
  for (let i = 1; i < n - 1; i++) for (let j = 1; j < n - 1; j++) for (let k = 1; k < n - 1; k++) {
    const here = get(i, j, k) > 0, at = (i * n + j) * n + k, next = [get(i + 1, j, k), get(i, j + 1, k), get(i, j, k + 1)];
    for (let d = 0; d < 3; d++) {
      if (here === next[d] > 0) continue;
      const u = step[(d + 1) % 3], v = step[(d + 2) % 3], ring = [at - u - v, at - v, at, at - u].map((c) => index[c]);
      quads.push(...(here ? ring : ring.reverse()));
    }
  }
  // El borde vacío genera aristas en la primera capa que el bucle anterior no visita.
  for (let a = 1; a < n - 1; a++) for (let b = 1; b < n - 1; b++) for (let d = 0; d < 3; d++) {
    const u = step[(d + 1) % 3], v = step[(d + 2) % 3], at = a * u + b * v, inner = at + step[d];
    const where = [inner / (n * n) | 0, (inner / n | 0) % n, inner % n];
    if (get(...where) > 0) quads.push(...[at - u - v, at - v, at, at - u].map((c) => index[c]).reverse());
  }
  return { positions: new Float32Array(positions), quads: new Uint32Array(quads) };
}

/** Quita las motas sueltas: piezas con menos del 1 % de los vértices de la mayor. */
export function clean({ positions, quads }) {
  const parent = Uint32Array.from({ length: positions.length / 3 }, (_, i) => i);
  const root = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let q = 0; q < quads.length; q += 4) for (let c = 1; c < 4; c++) parent[root(quads[q + c])] = root(quads[q]);
  const size = new Uint32Array(parent.length);
  let most = 0;
  for (let i = 0; i < parent.length; i++) most = Math.max(most, ++size[root(i)]);
  const remap = new Int32Array(parent.length).fill(-1), kept = [];
  for (let i = 0; i < parent.length; i++) if (size[root(i)] >= most * 0.01) { remap[i] = kept.length / 3; kept.push(...positions.subarray(i * 3, i * 3 + 3)); }
  const left = [];
  for (let q = 0; q < quads.length; q += 4) if (remap[quads[q]] >= 0) left.push(...[0, 1, 2, 3].map((c) => remap[quads[q + c]]));
  return { positions: new Float32Array(kept), quads: new Uint32Array(left) };
}

/** Suavizado de Taubin: quita los escalones de la rejilla sin encoger el objeto. */
export function smooth({ positions, quads }, rounds) {
  const count = positions.length / 3, degree = new Uint8Array(count), sum = new Float32Array(positions.length);
  for (let q = 0; q < quads.length; q++) degree[quads[q]] += 2;
  for (let round = 0; round < rounds * 2; round++) {
    sum.fill(0);
    for (let q = 0; q < quads.length; q += 4) for (let c = 0; c < 4; c++) {
      const a = quads[q + c] * 3, b = quads[q + (c + 1) % 4] * 3;
      for (let d = 0; d < 3; d++) { sum[a + d] += positions[b + d]; sum[b + d] += positions[a + d]; }
    }
    const strength = round % 2 ? -0.53 : 0.5;
    for (let i = 0; i < count; i++) for (let d = 0; d < 3; d++) {
      const at = i * 3 + d;
      if (degree[i]) positions[at] += strength * (sum[at] / degree[i] - positions[at]);
    }
  }
}

export function normals({ positions, quads }) {
  const out = new Float32Array(positions.length);
  for (let q = 0; q < quads.length; q += 4) {
    const [a, b, c, d] = [0, 1, 2, 3].map((i) => quads[q + i] * 3);
    const u = [0, 1, 2].map((i) => positions[c + i] - positions[a + i]), v = [0, 1, 2].map((i) => positions[d + i] - positions[b + i]);
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const at of [a, b, c, d]) for (let i = 0; i < 3; i++) out[at + i] += normal[i];
  }
  for (let i = 0; i < out.length; i += 3) {
    const length = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
    out[i] /= length; out[i + 1] /= length; out[i + 2] /= length;
  }
  return out;
}

// --- La foto sobre la malla
const DISTANCE = 1.9; // cámara de TripoSR
export const FRONT = { distance: DISTANCE, matrix: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
const camera = ({ distance, matrix: m }, zoom = 1) => (x, y, z) => {
  const near = m[0] * x + m[1] * y + m[2] * z, scale = zoom / (distance - near);
  return [(m[3] * x + m[4] * y + m[5] * z) * scale, -(m[6] * x + m[7] * y + m[8] * z) * scale, near];
};

/** Profundidad vista desde la cámara de la foto, para no pintar lo que queda tapado. */
export function depthMap({ positions, quads }, size, project) {
  const depth = new Float32Array(size * size).fill(-Infinity);
  const flat = new Float32Array(positions.length);
  let box = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    const [u, v, near] = project(positions[i], positions[i + 1], positions[i + 2]);
    flat[i] = (u + 1) * size / 2; flat[i + 1] = (v + 1) * size / 2; flat[i + 2] = near;
    box = [Math.min(box[0], u), Math.min(box[1], v), Math.max(box[2], u), Math.max(box[3], v)];
  }
  for (let q = 0; q < quads.length; q += 4) for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) {
    const a = quads[q + i] * 3, b = quads[q + j] * 3, c = quads[q + k] * 3;
    const ax = flat[a], ay = flat[a + 1], bx = flat[b] - ax, by = flat[b + 1] - ay, cx = flat[c] - ax, cy = flat[c + 1] - ay;
    const area = bx * cy - by * cx;
    if (Math.abs(area) < 1e-9) continue;
    const left = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx) - 0.5)), right = Math.min(size - 1, Math.floor(ax + Math.max(0, bx, cx) - 0.5));
    const top = Math.max(0, Math.ceil(ay + Math.min(0, by, cy) - 0.5)), bottom = Math.min(size - 1, Math.floor(ay + Math.max(0, by, cy) - 0.5));
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
      const px = x + 0.5 - ax, py = y + 0.5 - ay, s = (px * cy - py * cx) / area, t = (bx * py - by * px) / area;
      if (s < -1e-4 || t < -1e-4 || s + t > 1.0002) continue;
      const near = flat[a + 2] + s * (flat[b + 2] - flat[a + 2]) + t * (flat[c + 2] - flat[a + 2]);
      if (near > depth[y * size + x]) depth[y * size + x] = near;
    }
  }
  return { depth, size, box };
}

/** Prepara la proyección de la foto. `photo`: { data RGBA, width, height } recortada al objeto. */
export function projector(mesh, photo, view = FRONT) {
  const free = camera(view);
  let reach = 0;
  for (let i = 0; i < mesh.positions.length; i += 3) { const [u, v] = free(mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]); reach = Math.max(reach, Math.abs(u), Math.abs(v)); }
  const project = camera(view, 0.98 / reach), m = view.matrix, eye = [0, 1, 2].map((d) => m[d] * view.distance);
  const map = depthMap(mesh, 640, project), [left, top, right, bottom] = map.box;
  // La cámara real no se conoce: se ajusta el contorno de la malla al del objeto en la foto.
  const toPhoto = (u, v) => [(u - left) / (right - left) * photo.width, (v - top) / (bottom - top) * photo.height];
  const alphaAt = (x, y) => (x < 0 || y < 0 || x >= photo.width || y >= photo.height ? 0 : photo.data[((y | 0) * photo.width + (x | 0)) * 4 + 3]);
  let both = 0, either = 0;
  for (let y = 0; y < map.size; y++) for (let x = 0; x < map.size; x++) {
    const a = map.depth[y * map.size + x] > -Infinity;
    const b = alphaAt(...toPhoto((x + 0.5) * 2 / map.size - 1, (y + 0.5) * 2 / map.size - 1)) >= 128;
    if (a && b) both++;
    if (a || b) either++;
  }
  const inset = Math.max(2, Math.max(photo.width, photo.height) * 0.012);
  return {
    map, match: both / Math.max(either, 1),
    /** Peso (0 a 1) de la foto en ese punto; el color queda en `out`. */
    sample(x, y, z, nx, ny, nz, out) {
      const ex = eye[0] - x, ey = eye[1] - y, ez = eye[2] - z, facing = (nx * ex + ny * ey + nz * ez) / Math.hypot(ex, ey, ez);
      if (facing < 0.25) return 0;
      const [u, v, near] = project(x, y, z), column = (u + 1) * map.size / 2 | 0, row = (v + 1) * map.size / 2 | 0;
      if (column < 0 || row < 0 || column >= map.size || row >= map.size) return 0;
      // Tapado. De canto, un píxel abarca mucha profundidad: con margen fijo salen rayas.
      if (map.depth[row * map.size + column] - near > 0.015 + 0.012 / facing) return 0;
      const [px, py] = toPhoto(u, v);
      // Lejos del borde del recorte, donde se cuela el color del fondo.
      for (const [dx, dy] of [[inset, 0], [-inset, 0], [0, inset], [0, -inset]]) if (alphaAt(px + dx, py + dy) < 200) return 0;
      const sx = Math.min(photo.width - 1.001, Math.max(0, px - 0.5)), sy = Math.min(photo.height - 1.001, Math.max(0, py - 0.5));
      const ix = sx | 0, iy = sy | 0, fx = sx - ix, fy = sy - iy, at = (iy * photo.width + ix) * 4, down = photo.width * 4;
      for (let c = 0; c < 3; c++) {
        out[c] = (photo.data[at + c] * (1 - fx) + photo.data[at + 4 + c] * fx) * (1 - fy)
          + (photo.data[at + down + c] * (1 - fx) + photo.data[at + down + 4 + c] * fx) * fy;
      }
      const t = Math.min(1, (facing - 0.25) / 0.35);
      return t * t * (3 - 2 * t);
    },
  };
}

/** Orientación media de la zona: con la exacta, el peso de la foto oscila y deja rayas. */
export function soften({ quads }, normal, rounds) {
  let from = normal;
  for (let round = 0; round < rounds; round++) {
    const to = new Float32Array(from.length);
    for (let q = 0; q < quads.length; q += 4) for (let d = 0; d < 3; d++) {
      const total = from[quads[q] * 3 + d] + from[quads[q + 1] * 3 + d] + from[quads[q + 2] * 3 + d] + from[quads[q + 3] * 3 + d];
      for (let c = 0; c < 4; c++) to[quads[q + c] * 3 + d] += total;
    }
    for (let i = 0; i < to.length; i += 3) {
      const length = Math.hypot(to[i], to[i + 1], to[i + 2]) || 1;
      to[i] /= length; to[i + 1] /= length; to[i + 2] /= length;
    }
    from = to;
  }
  return from;
}

/**
 * Un azulejo de textura por cuadrilátero: no hay costuras que calcular ni se deforma nada.
 * Cada uno repite su borde en un píxel de margen: sin él, el visor mezcla azulejos sin relación y salen motas.
 */
export function paint(mesh, normal, colours, seen, limit = 4096) {
  const { positions, quads } = mesh, count = quads.length / 4;
  let tile = 8;
  while (tile > 4 && Math.ceil(Math.sqrt(count)) * tile > limit) tile--;
  const across = Math.ceil(Math.sqrt(count)), size = across * tile, pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  const uv = new Float32Array(quads.length * 2), out = [0, 0, 0];
  const useful = seen && seen.match > 0.7, broad = useful ? soften(mesh, normal, 6) : normal;
  const mix = (source, q, s, t, d) => (source[quads[q] * 3 + d] * (1 - s) + source[quads[q + 1] * 3 + d] * s) * (1 - t)
    + (source[quads[q + 3] * 3 + d] * (1 - s) + source[quads[q + 2] * 3 + d] * s) * t;
  const inside = (pixel) => Math.min(1, Math.max(0, (pixel - 1) / (tile - 3)));
  for (let i = 0; i < count; i++) {
    const q = i * 4, left = (i % across) * tile, top = (i / across | 0) * tile;
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([s, t], c) => {
      uv[(q + c) * 2] = (left + 1.5 + s * (tile - 3)) / size; uv[(q + c) * 2 + 1] = (top + 1.5 + t * (tile - 3)) / size;
    });
    for (let y = 0; y < tile; y++) for (let x = 0; x < tile; x++) {
      const s = inside(x), t = inside(y), at = ((top + y) * size + left + x) * 4;
      let weight = 0;
      if (useful) {
        weight = seen.sample(mix(positions, q, s, t, 0), mix(positions, q, s, t, 1), mix(positions, q, s, t, 2),
          mix(broad, q, s, t, 0), mix(broad, q, s, t, 1), mix(broad, q, s, t, 2), out, seen.reflected?.[i]);
      }
      for (let d = 0; d < 3; d++) pixels[at + d] = weight * out[d] + (1 - weight) * 255 * mix(colours, q, s, t, d);
    }
  }
  return { pixels, size, uv, match: seen?.match ?? null };
}

/** GLB con un solo material. `image`: bytes de la textura en PNG o JPEG. */
export function glb({ positions, quads }, normal, uv, image, mime) {
  const corners = quads.length, place = new Float32Array(corners * 3), facing = new Float32Array(corners * 3);
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < corners; i++) for (let d = 0; d < 3; d++) {
    const from = quads[i] * 3 + (d + 1) % 3; // (y, z, x)
    place[i * 3 + d] = positions[from]; facing[i * 3 + d] = normal[from];
    low[d] = Math.min(low[d], place[i * 3 + d]); high[d] = Math.max(high[d], place[i * 3 + d]);
  }
  const triangles = new Uint32Array(corners / 4 * 6);
  for (let q = 0, t = 0; q < corners; q += 4) for (const c of [0, 1, 2, 0, 2, 3]) triangles[t++] = q + c;
  const parts = [place, facing, uv, triangles, image].map((a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
  const views = [];
  let offset = 0;
  for (const part of parts) { views.push({ buffer: 0, byteOffset: offset, byteLength: part.length }); offset += part.length + 3 & ~3; }
  const accessor = (bufferView, count, type, componentType = 5126, extra = {}) => ({ bufferView, componentType, count, type, ...extra });
  const text = new TextEncoder().encode(JSON.stringify({
    asset: { version: '2.0', generator: 'NeuralForge 3D' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'objeto' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.85 } }],
    textures: [{ source: 0, sampler: 0 }], samplers: [{ magFilter: 9729, minFilter: 9729, wrapS: 33071, wrapT: 33071 }],
    images: [{ bufferView: 4, mimeType: mime }], buffers: [{ byteLength: offset }], bufferViews: views,
    accessors: [accessor(0, corners, 'VEC3', 5126, { min: low, max: high }), accessor(1, corners, 'VEC3'), accessor(2, corners, 'VEC2'), accessor(3, triangles.length, 'SCALAR', 5125)],
  }));
  const padded = text.length + 3 & ~3, file = new Uint8Array(28 + padded + offset).fill(32, 20, 20 + padded), header = new DataView(file.buffer);
  [0x46546c67, 2, file.length, padded, 0x4e4f534a].forEach((value, i) => header.setUint32(i * 4, value, true));
  file.set(text, 20);
  header.setUint32(20 + padded, offset, true);
  header.setUint32(24 + padded, 0x004e4942, true);
  parts.forEach((part, i) => file.set(part, 28 + padded + views[i].byteOffset));
  return file;
}
