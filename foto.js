// Recorte del fondo y preparación de la foto. Todo ocurre en este equipo.

const MOST = 1024;

export function canvas(width, height) {
  const made = new OffscreenCanvas(width, height), pen = made.getContext('2d', { willReadFrequently: true });
  pen.imageSmoothingQuality = 'high';
  return [made, pen];
}
export async function open(file) {
  let bitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('bad_photo'); }
  const scale = Math.min(1, MOST / Math.max(bitmap.width, bitmap.height));
  const [, pen] = canvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
  pen.drawImage(bitmap, 0, 0, pen.canvas.width, pen.canvas.height);
  bitmap.close();
  return pen.getImageData(0, 0, pen.canvas.width, pen.canvas.height);
}
function toCanvas(image) {
  if (!(image instanceof ImageData)) image = new ImageData(image.data, image.width, image.height);
  const [made, pen] = canvas(image.width, image.height);
  pen.putImageData(image, 0, 0);
  return made;
}

/** Conserva solo las zonas con al menos esa parte del tamaño de la mayor. */
export function keepLarge(mask, width, height, share) {
  const label = new Int32Array(mask.length), sizes = [0], stack = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start]) continue;
    const id = sizes.push(0) - 1;
    label[start] = id;
    stack.push(start);
    while (stack.length) {
      const at = stack.pop(), x = at % width;
      sizes[id]++;
      for (const next of [x ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
        if (next >= 0 && next < mask.length && mask[next] && !label[next]) { label[next] = id; stack.push(next); }
      }
    }
  }
  const least = Math.max(...sizes) * share;
  return mask.map((m, i) => (m && sizes[label[i]] >= least ? 1 : 0));
}

/** Lo que se distingue de un fondo liso, o null si no lo es. La red confunde paredes claras con fondo blanco. */
export function plainBackground({ data, width, height }) {
  const border = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y++) border.push(y * width, y * width + width - 1);
  const middle = [0, 1, 2].map((c) => border.map((i) => data[i * 4 + c]).sort((a, b) => a - b)[border.length >> 1]);
  const far = (i) => Math.hypot(data[i * 4] - middle[0], data[i * 4 + 1] - middle[1], data[i * 4 + 2] - middle[2]);
  if (border.map(far).sort((a, b) => a - b)[Math.floor(border.length * 0.95)] > 8) return null;
  const power = Math.max(1, middle[0] ** 2 + middle[1] ** 2 + middle[2] ** 2), mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) {
    const rgb = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    const light = (rgb[0] * middle[0] + rgb[1] * middle[1] + rgb[2] * middle[2]) / power;
    const tint = Math.hypot(...rgb.map((v, c) => v - light * middle[c]));
    mask[i] = far(i) > 24 && !(tint < 12 && light > 0.55 && light < 1) ? 1 : 0; // sin la sombra
  }
  const cross = (source, all) => source.map((_, i) => {
    const x = i % width, near = [source[i], x ? source[i - 1] : 0, x < width - 1 ? source[i + 1] : 0, source[i - width] ?? 0, source[i + width] ?? 0];
    return all ? near.every(Boolean) : near.some(Boolean);
  });
  return keepLarge(cross(cross(mask, true), false), width, height, 0.01);
}

/** Una foto de un solo color no tiene objeto, pero la red encontraría uno igualmente. */
export function isBlank(data) {
  const low = [255, 255, 255], high = [0, 0, 0];
  for (let i = 0; i < data.length; i++) if (i % 4 < 3) { low[i % 4] = Math.min(low[i % 4], data[i]); high[i % 4] = Math.max(high[i % 4], data[i]); }
  return high.every((v, c) => v - low[c] < 12);
}

/** Foto RGBA ajustada al objeto. `network` recibe 1 x 3 x 1024 x 1024 y da la máscara. */
export async function cutOut(image, network) {
  const { width, height, data } = image;
  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) clear++;
  if (clear <= data.length / 4 * 0.01) {
    if (isBlank(data)) throw new Error('no_object');
    const side = 1024, [, pen] = canvas(side, side);
    pen.drawImage(toCanvas(image), 0, 0, side, side);
    const small = pen.getImageData(0, 0, side, side), input = new Float32Array(3 * side * side);
    let peak = 1;
    for (let i = 0; i < small.data.length; i++) if (i % 4 < 3) peak = Math.max(peak, small.data[i]);
    for (let i = 0; i < side * side; i++) for (let c = 0; c < 3; c++) input[c * side * side + i] = small.data[i * 4 + c] / peak - 0.5;
    const found = await network(input);
    let low = Infinity, high = -Infinity;
    for (const v of found) { if (v < low) low = v; if (v > high) high = v; }
    for (let i = 0; i < found.length; i++) small.data.set([0, 0, 0, (found[i] - low) / Math.max(high - low, 1e-6) * 255], i * 4);
    const [, back] = canvas(width, height);
    back.drawImage(toCanvas(small), 0, 0, width, height);
    const alpha = back.getImageData(0, 0, width, height).data, solid = new Uint8Array(width * height);
    for (let i = 0; i < solid.length; i++) solid[i] = alpha[i * 4 + 3] >= 128 ? 1 : 0;
    const kept = keepLarge(solid, width, height, 0.1), plain = plainBackground(image);
    for (let i = 0; i < solid.length; i++) data[i * 4 + 3] = plain?.[i] ? 255 : (solid[i] && !kept[i] ? 0 : alpha[i * 4 + 3]);
  }
  let [left, top, right, bottom, count] = [width, height, -1, -1, 0];
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] < 128) continue;
    const x = i % width, y = i / width | 0;
    count++;
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  const share = count / (width * height);
  if (share < 0.005 || (share > 0.98 && clear === 0)) throw new Error('no_object');
  const [, pen] = canvas(right - left + 1, bottom - top + 1);
  pen.putImageData(image, -left, -top);
  return pen.getImageData(0, 0, pen.canvas.width, pen.canvas.height);
}

/** Centrada, al 85 % del cuadro y sobre gris medio, como se entrenó TripoSR. 1 x 3 x 512 x 512. */
export function forModel(photo) {
  const side = 512, [, pen] = canvas(side, side), scale = side * 0.85 / Math.max(photo.width, photo.height);
  pen.fillStyle = 'rgb(128 128 128)';
  pen.fillRect(0, 0, side, side);
  const w = photo.width * scale, h = photo.height * scale;
  pen.drawImage(toCanvas(photo), (side - w) / 2, (side - h) / 2, w, h);
  const { data } = pen.getImageData(0, 0, side, side), out = new Float32Array(3 * side * side);
  for (let i = 0; i < side * side; i++) for (let c = 0; c < 3; c++) out[c * side * side + i] = data[i * 4 + c] / 255;
  return out;
}
/** La foto sin bigotes ni hilos sueltos: la red los convierte en ramas. Null si no hay nada que quitar. */
export function trim({ data, width, height }) {
  const r = Math.max(2, Math.round(Math.max(width, height) * 0.012)), solid = new Uint8Array(width * height);
  for (let i = 0; i < solid.length; i++) solid[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
  // Encoger y volver a crecer: lo más fino que 2r desaparece. Cada pasada recorre filas o columnas.
  const pass = (source, reach, all) => [[1, width, height], [width, height, width]].reduce((from, [step, length, lines], turn) => {
    const to = new Uint8Array(from.length);
    for (let line = 0; line < lines; line++) {
      const start = turn ? line : line * width;
      let sum = 0;
      for (let k = -reach; k < length; k++) {
        if (k + reach < length) sum += from[start + (k + reach) * step];
        if (k - reach - 1 >= 0) sum -= from[start + (k - reach - 1) * step];
        if (k >= 0) to[start + k * step] = (all ? sum === 2 * reach + 1 : sum > 0) ? 1 : 0;
      }
    }
    return to;
  }, source);
  const kept = pass(pass(solid, r, true), r + 1, false), out = new Uint8ClampedArray(data);
  let before = 0, gone = 0;
  for (let i = 0; i < solid.length; i++) { before += solid[i]; if (!kept[i]) { gone += solid[i]; out[i * 4 + 3] = 0; } }
  // Si se va mucho, lo fino era el objeto: una bicicleta, una planta.
  return gone < before * 0.002 || gone > before * 0.12 ? null : { data: out, width, height };
}

/** Sobre blanco y con un margen del 10 %, como se entrenó TripoSG. 1 x 3 x 224 x 224. */
export function forShape(photo) {
  const side = 256, cut = 16, out = new Float32Array(3 * 224 * 224), scale = side / (Math.max(photo.width, photo.height) * 1.2), [, pen] = canvas(side, side);
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, side, side);
  const w = photo.width * scale, h = photo.height * scale;
  pen.drawImage(toCanvas(photo), (side - w) / 2, (side - h) / 2, w, h);
  const { data } = pen.getImageData(cut, cut, 224, 224);
  for (let i = 0; i < 224 * 224; i++) for (let c = 0; c < 3; c++) out[c * 224 * 224 + i] = data[i * 4 + c] / 255;
  return out;
}
export async function encode(image, type = 'image/png', quality = 0.92) {
  return new Uint8Array(await (await toCanvas(image).convertToBlob({ type, quality })).arrayBuffer());
}
