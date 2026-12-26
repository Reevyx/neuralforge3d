// De la foto a la forma con TripoSG, y de la foto al color. Sin dependencias: corre igual en Node.
// Ejes de la malla, como en malla.js: +X es el frente y +Z arriba.
import { LEVEL, RADIUS, projector, soften } from './malla.js';

const EDGE = 1.005; // TripoSG trabaja en un cubo de medio lado 1,005
// Trozos internos, pasos y rejilla. 2047 y no 2048: con uno más, la atención pasa de los 128 MB que admiten muchas tarjetas.
export const LEVELS = { balanced: { tokens: 1023, steps: 10, coarse: 43, detail: 3, skin: 2.4, smooth: 7, texture: 2048 }, high: { tokens: 2047, steps: 14, coarse: 49, detail: 4, skin: 1.6, smooth: 14, texture: 4096 } };
const SHIFT = 2, GUIDE = 7, GUIDED = 0.55; // la guía duplica el trabajo y solo hace falta al principio

export function noise(count, seed) {
  let state = seed * 2654435761 + 1 >>> 0;
  const random = () => {
    state = state + 0x6d2b79f5 >>> 0;
    let t = Math.imul(state ^ state >>> 15, 1 | state);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  return Float32Array.from({ length: count }, () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()));
}

/** De ruido a forma. `step(latents, time, guided)` da la velocidad con la foto o sin ella. */
export async function imagine(step, { tokens, steps }, seed, progress = () => {}) {
  const x = noise(tokens * 64, seed), sigma = (i) => { const s = 1 - i / steps; return SHIFT * s / (1 + (SHIFT - 1) * s); };
  const total = Array.from({ length: steps }, (_, i) => (sigma(i) > GUIDED ? 2 : 1)).reduce((a, b) => a + b);
  let done = 0;
  for (let i = 0; i < steps; i++) {
    const now = sigma(i), change = now - sigma(i + 1), seen = await step(x, now * 1000, true);
    progress(++done / total);
    let blind = null;
    if (now > GUIDED) { blind = await step(x, now * 1000, false); progress(++done / total); }
    for (let k = 0; k < x.length; k++) x[k] += change * (blind ? blind[k] + GUIDE * (seen[k] - blind[k]) : seen[k]);
  }
  return x;
}

/** Adapta la distancia de TripoSG (negativa dentro) a la densidad que espera malla.js. */
export function evaluator(distance, skin = 0, batch = 4096) {
  return async (points, progress = () => {}) => {
    const count = points.length / 3, out = new Float32Array(count), scale = EDGE / RADIUS;
    for (let start = 0; start < count; start += batch) {
      const n = Math.min(batch, count - start), at = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const p = (start + i) * 3; at[i * 3] = points[p + 1] * scale; at[i * 3 + 1] = points[p + 2] * scale; at[i * 3 + 2] = points[p] * scale; }
      const found = await distance(at, n);
      for (let i = 0; i < n; i++) out[start + i] = LEVEL + skin - found[i]; // `skin` engorda una celda: una piel más fina saldría agujereada
      progress((start + n) / count);
    }
    return out;
  };
}
/** Qué celdas gruesas hay que mirar de cerca: la distancia se satura a 12 lejos de la superficie. */
export const NEAR = (low, high) => high > LEVEL - 5 && low < LEVEL + 3;

/**
 * Rellena los huecos a los que no se llega desde fuera: la red a veces hace el objeto hueco.
 * Con `reach` tampoco se cuela por agujeros pequeños de la piel, que así quedan tapados.
 */
export function fill({ values, size: n }, reach = 0) {
  const outside = new Uint8Array(values.length), stack = [0], n2 = n * n;
  outside[0] = 1;
  const visit = (at) => { if (!outside[at] && values[at] <= LEVEL - reach) { outside[at] = 1; stack.push(at); } };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const at of [i * n + j, (n - 1) * n2 + i * n + j, i * n2 + j, i * n2 + (n - 1) * n + j, (i * n + j) * n, (i * n + j) * n + n - 1]) visit(at);
  while (stack.length) {
    const at = stack.pop(), i = at / n2 | 0, j = (at / n | 0) % n, k = at % n;
    if (i) visit(at - n2); if (i < n - 1) visit(at + n2);
    if (j) visit(at - n); if (j < n - 1) visit(at + n);
    if (k) visit(at - 1); if (k < n - 1) visit(at + 1);
  }
  const seen = new Uint8Array(values.length), steps = [-n2, n2, -n, n, -1, 1], unit = 165 * 2 * RADIUS / (n - 1);
  let filled = 0;
  for (let start = 0; start < values.length; start++) {
    if (seen[start] || outside[start] || values[start] > LEVEL - reach) continue;
    let room = [start];
    seen[start] = 1;
    for (let q = 0; q < room.length; q++) for (const step of steps) {
      const at = room[q] + step;
      if (!seen[at] && !outside[at] && values[at] <= LEVEL - reach) { seen[at] = 1; room.push(at); }
    }
    if (reach && room.length < 400) continue; // un hueco pequeño entre dos partes no es el interior
    // Con tolerancia, lo encontrado queda separado de la pared: crece hasta tocarla y no más.
    for (let ring = 0; ring <= Math.ceil(reach / unit); ring++) {
      const next = [];
      for (const at of room) { if (values[at] <= LEVEL) { values[at] = LEVEL + 12; filled++; } }
      for (const at of room) for (const step of steps) if (values[at + step] <= LEVEL && !seen[at + step]) { seen[at + step] = 1; next.push(at + step); }
      room = next;
    }
  }
  return filled;
}

// --- Desde dónde se hizo la foto
const turn = (azimuth, elevation) => {
  const ca = Math.cos(azimuth), sa = Math.sin(azimuth), ce = Math.cos(elevation), se = Math.sin(elevation);
  return [ce * ca, ce * sa, se, -sa, ca, 0, -se * ca, -se * sa, ce];
};
export const rotate = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];

/** Posiciones de cámara que calcan el contorno de la foto, de mejor a peor. */
export function findCameras({ positions }, photo) {
  const N = 72, total = positions.length / 3, stride = Math.max(1, Math.round(total / 24000)), target = new Uint8Array(N * N), want = Math.log(photo.width / photo.height);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) target[y * N + x] = photo.data[((((y + 0.5) / N * photo.height) | 0) * photo.width + (((x + 0.5) / N * photo.width) | 0)) * 4 + 3] >= 128 ? 1 : 0;
  const us = new Float32Array(Math.ceil(total / stride)), vs = new Float32Array(us.length), grid = new Uint8Array(N * N);
  const score = (azimuth, elevation, distance) => {
    const m = turn(azimuth, elevation);
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, n = 0;
    for (let i = 0; i < total; i += stride, n++) {
      const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2], away = distance - (m[0] * x + m[1] * y + m[2] * z);
      const u = (m[3] * x + m[4] * y) / away, v = -(m[6] * x + m[7] * y + m[8] * z) / away;
      us[n] = u; vs[n] = v;
      if (u < left) left = u; if (u > right) right = u; if (v < top) top = v; if (v > bottom) bottom = v;
    }
    grid.fill(0);
    const w = (N - 0.01) / (right - left), h = (N - 0.01) / (bottom - top);
    for (let i = 0; i < n; i++) grid[((vs[i] - top) * h | 0) * N + ((us[i] - left) * w | 0)] = 1;
    let both = 0, either = 0;
    for (let i = 0; i < grid.length; i++) { both += grid[i] & target[i]; either += grid[i] | target[i]; }
    // Estirar el contorno para que encaje cuesta; y ante la duda, de frente.
    return both / either * Math.exp(-1.2 * Math.abs(Math.log((right - left) / (bottom - top)) - want)) - 0.0006 * Math.abs(azimuth) * 57 / 4 - 0.0003 * Math.abs(elevation) * 57 / 4;
  };
  const degree = Math.PI / 180;
  const starts = [];
  for (let a = -90; a <= 90; a += 10) for (let e = -10; e <= 50; e += 10) starts.push([a * degree, e * degree, 3.2]);
  // La mejor de cada sector: el contorno casi no distingue un lado del otro.
  const sectors = new Map();
  for (const c of starts) { const now = [score(...c), ...c], key = Math.round(c[0] / degree / 30); if (!(sectors.get(key)?.[0] >= now[0])) sectors.set(key, now); }
  const found = [...sectors.values()].map((best) => {
    for (let size = 5; size > 0.6; size /= 2) for (let moved = true, k = 0; moved && k < 6; k++) {
      moved = false;
      for (const [da, de, dd] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [0, 0, 1.25], [0, 0, 0.8]]) {
        const next = [best[1] + da * size * degree, Math.max(-15 * degree, Math.min(65 * degree, best[2] + de * size * degree)), Math.min(8, Math.max(1.9, best[3] * dd))], value = score(...next);
        if (value > best[0] + 1e-5) { best = [value, ...next]; moved = true; }
      }
    }
    return best;
  }).sort((a, b) => b[0] - a[0]);
  return found.map(([value, azimuth, elevation, distance]) => ({ score: value, azimuth, elevation, distance, matrix: turn(azimuth, elevation) }));
}
/** La malla vista desde esa cámara, en gris sobre blanco, encuadrada como la foto que lee la red. */
export function portrait(mesh, camera) {
  const S = 640, N = 224, { depth, box } = projector(mesh, { width: 1, height: 1, data: [0, 0, 0, 0] }, camera).map, out = new Float32Array(3 * N * N).fill(1);
  const [l, t, r, b] = box, span = Math.max(r - l, b - t) * 1.2 * 224 / 256, at = (x, y) => (x < 0 || y < 0 || x >= S || y >= S ? -Infinity : depth[y * S + x]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (((l + r) / 2 + ((i + 0.5) / N - 0.5) * span + 1) * S / 2) | 0, y = (((t + b) / 2 + ((j + 0.5) / N - 0.5) * span + 1) * S / 2) | 0, d = at(x, y);
    if (d === -Infinity) continue;
    const k = 3, slope = (p, q) => (p === -Infinity || q === -Infinity ? 0 : (p - q) * S / (4 * k)), dx = slope(at(x + k, y), at(x - k, y)), dy = slope(at(x, y + k), at(x, y - k));
    const light = 0.25 + 0.65 * Math.max(0, (0.8 - 0.3 * dx + 0.5 * dy) / Math.hypot(1, dx, dy));
    for (let c = 0; c < 3; c++) out[(c * N + j) * N + i] = light;
  }
  return out;
}
/** Parecido entre dos lecturas de la red, trozo a trozo de la imagen. */
export function likeness(a, b) {
  let total = 0;
  for (let p = 1; p < 257; p++) { let ab = 0, aa = 0, bb = 0; for (let k = p * 1024; k < p * 1024 + 1024; k++) { ab += a[k] * b[k]; aa += a[k] * a[k]; bb += b[k] * b[k]; } total += ab / Math.sqrt(aa * bb); }
  return total / 256;
}

// --- Lo que la foto no ve
/** El plano vertical que mejor parte el objeto en dos mitades iguales, o null si no lo hay. */
export function findMirror({ positions }, { values, size }, view) {
  const count = positions.length / 3, stride = Math.max(1, Math.round(count / 3000)), low = [Infinity, Infinity], high = [-Infinity, -Infinity];
  for (let i = 0; i < count; i++) for (let d = 0; d < 2; d++) { low[d] = Math.min(low[d], positions[i * 3 + d]); high[d] = Math.max(high[d], positions[i * 3 + d]); }
  const middle = [0, 1].map((d) => (low[d] + high[d]) / 2), index = (v) => Math.min(size - 1, Math.max(0, Math.round((v / RADIUS + 1) / 2 * (size - 1))));
  const off = (x, y, z) => Math.abs(values[(index(x) * size + index(y)) * size + index(z)] - LEVEL);
  const score = (angle, shift) => {
    const nx = Math.cos(angle), ny = Math.sin(angle), at = middle[0] * nx + middle[1] * ny + shift;
    let good = 0, all = 0;
    for (let i = 0; i < count; i += stride, all++) { const p = i * 3, d = 2 * (positions[p] * nx + positions[p + 1] * ny - at); if (off(positions[p] - d * nx, positions[p + 1] - d * ny, positions[p + 2]) < 6) good++; }
    // Partir por delante y por detrás pondría la cara en la nuca: solo si es claramente mejor.
    const facing = (nx * view[0] + ny * view[1]) ** 2;
    return [good / all - 0.15 * facing, nx, ny, at];
  };
  let best = [0];
  for (let a = 0; a < 180; a += 5) for (let s = -3; s <= 3; s++) { const now = score(a * Math.PI / 180, s * 0.02); if (now[0] > best[0]) best = [...now, a]; }
  for (let a = best[4] - 4; a <= best[4] + 4; a++) for (let s = -8; s <= 8; s++) { const now = score(a * Math.PI / 180, s * 0.01); if (now[0] > best[0]) best = [...now, best[4]]; }
  if (best[0] < 0.6) return null;
  const [, nx, ny, at] = best;
  return { score: best[0], point: (x, y, z) => { const d = 2 * (x * nx + y * ny - at); return [x - d * nx, y - d * ny, z]; }, way: (x, y, z) => { const d = 2 * (x * nx + y * ny); return [x - d * nx, y - d * ny, z]; }, near: (x, y, z) => off(x, y, z) < 9 };
}

/** Color por vértice: el de la foto, el de su reflejo o el de lo más cercano, por ese orden. */
export function colour(mesh, normal, photo, camera, volume) {
  const { positions, quads } = mesh, count = positions.length / 3, seen = projector(mesh, photo, camera), mirror = findMirror(mesh, volume, camera.matrix);
  const reflect = (x, y, z, nx, ny, nz, out) => {
    const p = mirror.point(x, y, z);
    return mirror.near(...p) ? seen.sample(...p, ...mirror.way(nx, ny, nz), out) : 0;
  };
  normal = soften(mesh, normal, 6);
  const colours = new Float32Array(count * 3), known = new Uint8Array(count), out = [0, 0, 0];
  let front = [];
  const take = (i, sample) => {
    const p = i * 3;
    if (sample(positions[p], positions[p + 1], positions[p + 2], normal[p], normal[p + 1], normal[p + 2], out) < 0.6) return false;
    for (let c = 0; c < 3; c++) colours[p + c] = out[c] / 255;
    known[i] = 1;
    front.push(i);
    return true;
  };
  for (let i = 0; i < count; i++) take(i, seen.sample);
  const start = new Uint32Array(count + 1), edges = quads.length * 2;
  for (let q = 0; q < quads.length; q++) start[quads[q] + 1] += 2;
  for (let i = 0; i < count; i++) start[i + 1] += start[i];
  const at = start.slice(), beside = new Uint32Array(edges);
  for (let q = 0; q < quads.length; q += 4) for (let c = 0; c < 4; c++) { const v = quads[q + c]; beside[at[v]++] = quads[q + (c + 1) % 4]; beside[at[v]++] = quads[q + (c + 3) % 4]; }
  const mean = (i, wanted) => {
    let n = 0, r = 0, g = 0, b = 0;
    for (let k = start[i]; k < start[i + 1]; k++) { const o = beside[k]; if (wanted[o]) { n++; r += colours[o * 3]; g += colours[o * 3 + 1]; b += colours[o * 3 + 2]; } }
    if (n) { colours[i * 3] = r / n; colours[i * 3 + 1] = g / n; colours[i * 3 + 2] = b / n; }
  };
  // El reflejo solo vale lejos de lo que se ve: en un hueco del frente pondría motas de otro sitio.
  const reflected = new Uint8Array(quads.length / 4);
  if (mirror) {
    const close = known.slice(), other = new Uint8Array(count);
    for (let ring = 0, edge = front; ring < 6; ring++) {
      const next = [];
      for (const i of edge) for (let k = start[i]; k < start[i + 1]; k++) if (!close[beside[k]]) { close[beside[k]] = 1; next.push(beside[k]); }
      edge = next;
    }
    for (let i = 0; i < count; i++) if (!close[i] && take(i, reflect)) other[i] = 1;
    for (let q = 0; q < quads.length; q += 4) reflected[q / 4] = other[quads[q]] & other[quads[q + 1]] & other[quads[q + 2]] & other[quads[q + 3]];
  }
  const both = { match: seen.match, reflected, sample: (x, y, z, nx, ny, nz, to, mirrored) => (mirrored ? reflect : seen.sample)(x, y, z, nx, ny, nz, to) };
  const seenShare = front.length / count, filled = known.slice(), order = [];
  while (front.length) {
    const next = [];
    for (const i of front) for (let k = start[i]; k < start[i + 1]; k++) if (!filled[beside[k]]) { filled[beside[k]] = 2; next.push(beside[k]); }
    for (const i of next) filled[i] = 0;
    for (const i of next) mean(i, filled);
    for (const i of next) { filled[i] = 1; order.push(i); }
    front = next;
  }
  const average = [0, 0, 0]; // piezas sueltas que la foto no toca
  for (let i = 0; i < count; i++) if (known[i]) for (let c = 0; c < 3; c++) average[c] += colours[i * 3 + c] / (seenShare * count);
  for (let i = 0; i < count; i++) if (!filled[i]) colours.set(average, i * 3);
  for (let round = 0; round < 60; round++) { if (round % 2) order.reverse(); for (const i of order) mean(i, filled); }
  return { colours, seen: both, mirror: mirror?.score ?? 0, known: seenShare };
}

/** ¿Tiene cuerpo? Compara el fondo con el ancho y el alto: una careta o una lámina no pasan. */
export function solidity({ positions }) {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) { low[i % 3] = Math.min(low[i % 3], positions[i]); high[i % 3] = Math.max(high[i % 3], positions[i]); }
  const side = high.map((h, d) => h - low[d]);
  return side[0] / Math.max(1e-6, Math.min(side[1], side[2]));
}

/** ¿Basta con el mejor intento? A la primera se exige que la red reconozca la foto en el modelo. */
export function settled({ body, match, like }, attempt) {
  const passable = body > 0.35 && (match > 0.75 || (match > 0.45 && like > 0.55));
  return passable && (attempt > 0 || (like >= 0.5 && body > 0.5) || like > 0.6);
}
