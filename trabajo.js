// Proceso aparte: aquí corren las redes, para que la página no se congele. Nada sale del equipo.
import { clean, field, glb, normals, paint, projector, query, smooth, surface } from './malla.js';
import { cutOut, encode, forModel, forShape, open, trim } from './foto.js';
import { LEVELS, NEAR, colour, evaluator, fill, findCameras, settled, imagine, likeness, portrait, solidity } from './forma.js';

const STORE = 'neuralforge-modelos-3'; // subir el número al cambiar cualquier archivo de modelos/
// La red grande no cabe en el mismo sitio de GitHub Pages: va en un repositorio hermano.
const FAR = self.location.hostname.endsWith('.github.io') ? '/neuralforge3d-forma/' : './modelos/';
const say = (message, transfer = []) => self.postMessage(message, transfer);
let adapterHalf = false, listing = null, reader = null, shaper = null, refiner = null, meter = null, view = null; // TripoSG
let ort = null, gpu = false, cutter = null, sculptor = null, decoder = null, photo = null;

let ready = null;
/** Manda la primera petición: si se pide el procesador, lo que llegue después no puede cambiarlo. */
const prepare = (force) => (ready ??= start(force));
async function start(force = {}) {
  for (const old of await caches.keys().catch(() => [])) if (old.startsWith('neuralforge-modelos-') && old !== STORE) await caches.delete(old);
  const adapter = force.cpu ? null : await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null);
  gpu = !!adapter && !adapter.info?.isFallbackAdapter;
  adapterHalf = !!adapter?.features.has('shader-f16');
  ort = await import(gpu ? './vendor/ort.webgpu.min.mjs' : './vendor/ort.wasm.min.mjs');
  ort.env.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href;
  // Sin aislamiento de origen no hay memoria compartida, y sin ella solo un hilo.
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(8, Math.ceil(navigator.hardwareConcurrency / 2))) : 1;
  ort.env.logLevel = 'error';
  say({ type: 'device', gpu, threads: ort.env.wasm.numThreads });
}

/** Lee un archivo del modelo: del navegador si ya se bajó, y si no de la página. */
async function piece(name, sha, tell) {
  const url = new URL((name.startsWith('forma-') ? FAR : './modelos/') + name, import.meta.url).href, store = await caches.open(STORE).catch(() => null);
  const saved = await store?.match(url);
  if (saved) return new Uint8Array(await saved.arrayBuffer());
  let answer;
  for (let attempt = 0; ; attempt++) {
    try {
      answer = await fetch(url, { cache: 'no-store' });
      if (!answer.ok) throw new Error(answer.status);
      const parts = [], reader = answer.body.getReader();
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        tell?.(got);
      }
      answer = new Uint8Array(await new Blob(parts).arrayBuffer());
      break;
    } catch {
      if (attempt === 4) throw new Error('offline');
      await new Promise((done) => setTimeout(done, 1000 * 2 ** attempt));
    }
  }
  if (sha) {
    const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', answer))].map((b) => b.toString(16).padStart(2, '0')).join('');
    if (digest !== sha) throw new Error('offline');
  }
  await store?.put(url, new Response(answer)).catch(() => {}); // sin sitio: se vuelve a bajar otro día
  return answer;
}
async function load(name, providers, tell) {
  const graph = await piece(`${name}.onnx`), options = { executionProviders: providers, graphOptimizationLevel: 'all', enableMemPattern: false };
  if (name !== 'decoder') {
    const { size, pieces } = JSON.parse(new TextDecoder().decode(await piece(`${name}.json`))), data = new Uint8Array(size);
    let done = 0;
    for (const { file, sha256, size: length } of pieces) {
      data.set(await piece(file, sha256, (got) => tell?.((done + got) / size, size)), done);
      done += length;
      tell?.(done / size, size);
    }
    options.externalData = [{ path: `${name}.data`, data }];
  }
  return ort.InferenceSession.create(graph, options);
}
const providers = () => (gpu ? ['webgpu', 'wasm'] : ['wasm']);

/** Redes de TripoSG. Cada una son varios archivos que ONNX Runtime lee por su nombre. */
async function network(name, listing, tell) {
  const half = gpu && adapterHalf && name !== 'puntos', // con media precisión la superficie sale a escalones
    externalData = [], size = listing[name].reduce((a, p) => a + p.size, 0);
  let done = 0;
  for (const { file, sha256, size: length } of listing[name]) {
    externalData.push({ path: file, data: await piece(file, sha256, (got) => tell?.(done + got)) });
    tell?.(done += length);
  }
  const session = await ort.InferenceSession.create(await piece(`${name}-${half ? 16 : 32}.onnx`), { executionProviders: providers(), graphOptimizationLevel: 'all', enableMemPattern: false, externalData });
  return Object.assign(session, { bytes: size });
}
const tensor = (data, ...shape) => new ort.Tensor('float32', data, shape);

async function receive(file) {
  await prepare();
  photo = view = null;
  const image = await open(file);
  photo = await cutOut(image, async (input) => {
    cutter ??= await load('recorte', providers(), (progress, size) => say({ type: 'step', stage: 'getting_cutter', progress, size }));
    say({ type: 'step', stage: 'cutting' });
    const name = cutter.outputNames[0];
    const result = await cutter.run({ [cutter.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, 1024, 1024]) }, [name]);
    return result[name].data;
  });
  const picture = await encode(photo);
  say({ type: 'photo', picture }, [picture.buffer]);
}

/** Rápida: TripoSR, de una sola pasada. Forma sencilla y sin inventar la parte de atrás. */
async function sketch(times) {
  sculptor ??= await load('triplane', providers(), (progress, size) => say({ type: 'step', stage: 'getting', progress, size }));
  decoder ??= await load('decoder', ['wasm']);
  times.load = performance.now() - times.started;
  say({ type: 'step', stage: 'imagining' });
  const planes = new Float32Array((await sculptor.run({ image: tensor(forModel(photo), 1, 3, 512, 512) })).triplane.data);
  times.network = performance.now() - times.started - times.load;
  say({ type: 'step', stage: 'sculpting', progress: 0 });
  const decode = async (features, n) => {
    const out = await decoder.run({ features: tensor(features, n, 120) });
    return { density: out.log_density.data, color: out.color.data };
  };
  const volume = await field((points, tell) => query(planes, points, decode, 'density', tell), 49, 3, (progress) => say({ type: 'step', stage: 'sculpting', progress }));
  const mesh = clean(surface(volume));
  if (!mesh.quads.length) throw new Error('empty');
  smooth(mesh, 4);
  say({ type: 'step', stage: 'painting' });
  const normal = normals(mesh), seen = projector(mesh, photo);
  return { mesh, normal, seen, colours: await query(planes, mesh.positions, decode, 'color'), limit: 1536, checks: { solidity: solidity(mesh), match: seen.match } };
}

/** Normal y Alta: TripoSG. Entiende el objeto entero; si un intento sale mal, prueba otro. */
async function sculpt(quality, times) {
  const level = { ...LEVELS[quality] };
  if (gpu && !adapterHalf) level.tokens = LEVELS.balanced.tokens; // sin media precisión ocupa el doble
  listing ??= JSON.parse(new TextDecoder().decode(await piece('triposg.json')));
  if (!reader || !shaper || !refiner || !meter) {
    const size = Object.values(listing).flat().reduce((a, p) => a + p.size, 0);
    let before = 0;
    const get = async (name) => { const made = await network(name, listing, (got) => say({ type: 'step', stage: 'getting', progress: (before + got) / size, size })); before += made.bytes; return made; };
    reader ??= await get('imagen'); refiner ??= await get('latentes'); meter ??= await get('puntos'); shaper ??= await get('forma');
  }
  times.load = performance.now() - times.started;
  say({ type: 'step', stage: 'imagining', progress: 0 });
  const look = async (picture) => (await reader.run({ image: tensor(forShape(picture), 1, 3, 224, 224) })).embeds.data;
  let subject = photo;
  view = await look(subject);
  const nothing = new Float32Array(view.length);
  let best = null;
  const tries = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt && best && best.like < 0.45 && subject === photo) { subject = trim(photo) ?? photo; if (subject !== photo) view = await look(subject); }
    const seed = Math.random() * 1e9 | 0, start = performance.now();
    const latents = await imagine(async (x, time, guided) => (await shaper.run({
      latents: tensor(x, 1, level.tokens, 64), timestep: tensor(new Float32Array([time]), 1, 1, 1), embeds: tensor(guided ? view : nothing, 1, 257, 1024),
    })).velocity.data, level, seed, (progress) => say({ type: 'step', stage: attempt ? 'retrying' : 'imagining', progress }));
    times.network = (times.network ?? 0) + performance.now() - start;
    say({ type: 'step', stage: 'sculpting', progress: 0 });
    const { keys, values } = await refiner.run({ latents: tensor(latents, 1, level.tokens, 64) });
    const distance = async (points, n) => (await meter.run({ points: tensor(points, 1, n, 3), keys, values })).distance.data;
    const volume = await field(evaluator(distance, level.skin), level.coarse, level.detail, (progress) => say({ type: 'step', stage: 'sculpting', progress }), NEAR);
    fill(volume);
    fill(volume, 8);
    times.volume = performance.now() - start;
    const mesh = clean(surface(volume));
    if (!mesh.quads.length) continue;
    smooth(mesh, level.smooth);
    // Entre las cámaras que calcan el contorno, la que la propia red ve más parecida a la foto.
    let camera = null;
    for (const option of findCameras(mesh, subject).slice(0, 5)) {
      option.like = likeness(view, (await reader.run({ image: tensor(portrait(mesh, option), 1, 3, 224, 224) })).embeds.data);
      option.total = option.score + 1.5 * option.like;
      if (!camera || option.total > camera.total) camera = option;
    }
    const normal = normals(mesh), match = projector(mesh, subject, camera).match, body = solidity(mesh);
    const grade = match * Math.min(1, body / 0.4) + camera.like; // una lámina calca el contorno y aun así está mal
    tries.push([match, body, camera.like, camera.azimuth * 57.3].map((v) => +v.toFixed(2)));
    if (!best || grade > best.grade) best = { subject, body, like: camera.like, mesh, normal, camera, volume, match, seed, grade };
    // Lo fino (ruedas, plumas) nunca calca bien el contorno: ahí decide el parecido.
    if (settled(best, attempt)) break;
  }
  if (!best) throw new Error('empty');
  say({ type: 'step', stage: 'painting' });
  const { mesh, normal, camera, volume, match } = best, { colours, seen, mirror, known } = colour(mesh, normal, best.subject, camera, volume);
  const degrees = (v) => Math.round(v * 180 / Math.PI);
  return { mesh, normal, seen, colours, limit: level.texture, checks: { like: camera.like, tries, solidity: solidity(mesh), match, mirror, known, azimuth: degrees(camera.azimuth), elevation: degrees(camera.elevation), distance: camera.distance } };
}

async function create(quality) {
  await prepare();
  const times = { started: performance.now() };
  await cutter?.release(); // en equipos modestos no caben las dos redes a la vez
  cutter = null;
  const { mesh, normal, seen, colours, limit, checks } = await (quality === 'low' ? sketch(times) : sculpt(quality, times));
  const { pixels, size, uv, match } = paint(mesh, normal, colours, seen, limit);
  const texture = await encode(new ImageData(pixels, size, size));
  const file = glb(mesh, normal, uv, texture, 'image/png'); // el JPEG mezclaría azulejos vecinos
  times.total = performance.now() - times.started;
  const weak = quality === 'low' || checks.solidity < 0.3 || (match < 0.6 && checks.like < 0.5);
  say({ type: 'model', file, weak, triangles: mesh.quads.length / 2, match, checks, gpu, times }, [file.buffer]);
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'photo') await receive(data.file);
    if (data.type === 'create') await create(data.quality);
    if (data.type === 'cpu') await prepare({ cpu: true });
  } catch (error) {
    console.error(error);
    const known = ['bad_photo', 'no_object', 'offline', 'empty'].includes(error.message);
    // Si falla la tarjeta gráfica, la página vuelve a empezar con el procesador.
    say({ type: 'problem', reason: known ? error.message : gpu ? 'gpu' : 'failed', during: data.type });
  }
};
