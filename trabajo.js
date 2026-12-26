// Proceso aparte: aquí corren las redes, para que la página no se congele. Nada sale del equipo.
import { clean, field, glb, normals, paint, query, smooth, surface } from './malla.js';
import { cutOut, encode, forModel, open } from './foto.js';

const STORE = 'neuralforge-modelos-2'; // subir el número al cambiar cualquier archivo de modelos/
// celdas gruesas, detalle por celda y lado máximo de la textura
const QUALITIES = { low: [49, 3, 1536], balanced: [65, 3, 2048], high: [65, 4, 4096] };
const say = (message, transfer = []) => self.postMessage(message, transfer);
let ort = null, gpu = false, cutter = null, sculptor = null, decoder = null, photo = null;

async function prepare(force = {}) {
  if (ort) return;
  for (const old of await caches.keys().catch(() => [])) if (old.startsWith('neuralforge-modelos-') && old !== STORE) await caches.delete(old);
  const adapter = force.cpu ? null : await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null);
  gpu = !!adapter && !adapter.info?.isFallbackAdapter;
  ort = await import(gpu ? './vendor/ort.webgpu.min.mjs' : './vendor/ort.wasm.min.mjs');
  ort.env.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href;
  // Sin aislamiento de origen no hay memoria compartida, y sin ella solo un hilo.
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(8, Math.ceil(navigator.hardwareConcurrency / 2))) : 1;
  ort.env.logLevel = 'error';
  say({ type: 'device', gpu, threads: ort.env.wasm.numThreads });
}

/** Lee un archivo del modelo: del navegador si ya se bajó, y si no de la página. */
async function piece(name, sha, tell) {
  const url = new URL(`./modelos/${name}`, import.meta.url).href, store = await caches.open(STORE).catch(() => null);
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

async function receive(file) {
  await prepare();
  photo = null;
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

async function create(quality) {
  await prepare();
  const started = performance.now(), times = {}, [coarse, detail, limit] = QUALITIES[quality];
  await cutter?.release(); // en equipos modestos no caben las dos redes a la vez
  cutter = null;
  sculptor ??= await load('triplane', providers(), (progress, size) => say({ type: 'step', stage: 'getting', progress, size }));
  decoder ??= await load('decoder', ['wasm']);
  times.load = performance.now() - started;
  say({ type: 'step', stage: 'imagining' });
  const image = new ort.Tensor('float32', forModel(photo), [1, 3, 512, 512]);
  const planes = new Float32Array((await sculptor.run({ image })).triplane.data);
  times.network = performance.now() - started - times.load;
  say({ type: 'step', stage: 'sculpting', progress: 0 });
  const decode = async (features, n) => {
    const out = await decoder.run({ features: new ort.Tensor('float32', features, [n, 120]) });
    return { density: out.log_density.data, color: out.color.data };
  };
  const volume = await field(planes, decode, coarse, detail, (progress) => say({ type: 'step', stage: 'sculpting', progress }));
  const mesh = clean(surface(volume));
  if (!mesh.quads.length) throw new Error('empty');
  smooth(mesh, 4);
  say({ type: 'step', stage: 'painting' });
  const normal = normals(mesh), colours = await query(planes, mesh.positions, decode, 'color');
  const { pixels, size, uv, match } = paint(mesh, normal, colours, photo, limit);
  const texture = await encode(new ImageData(pixels, size, size));
  const file = glb(mesh, normal, uv, texture, 'image/png'); // el JPEG mezclaría azulejos vecinos
  times.total = performance.now() - started;
  say({ type: 'model', file, triangles: mesh.quads.length / 2, match, gpu, times }, [file.buffer]);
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
