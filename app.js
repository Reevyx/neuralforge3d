const TEXT = {
  es: {
    photo: 'Foto del objeto', choose: 'Elige una foto', choose_hint: 'o arrástrala aquí. También puedes pegarla con Ctrl+V.',
    tip_one: 'Un solo objeto, entero y sin nada delante.', tip_plain: 'Mejor con el fondo liso y buena luz.', tip_angle: 'De frente o un poco girado, a la altura del objeto.',
    quality: 'Detalle', low: 'Rápido', balanced: 'Equilibrado', high: 'Alto', create: 'Crear modelo 3D', creating: 'Creando…',
    privacy: 'Gratis y sin registro. Todo se calcula en tu equipo: la foto no se envía a ningún sitio.',
    first: 'La primera vez se descargan unos {size} MB de la IA. Después funciona incluso sin internet.',
    empty: 'Tu modelo aparecerá aquí', empty_hint: 'Empieza eligiendo una foto.', cancel: 'Cancelar', look: 'Aspecto', colour: 'Color', clay: 'Sin color', wire: 'Malla', spin: 'Girar',
    caution: 'La IA imagina la parte que no se ve en la foto. Gíralo para comprobarlo.', download: 'Descargar GLB', credits: 'Hecho con', licences: 'Licencias',
    cutout: 'Tu objeto, sin el fondo', canvas: 'Vista del modelo. Arrastra para girar, usa la rueda para acercar.',
    waking: 'Abriendo la foto', getting_cutter: 'Descargando el recorte de fondo', cutting: 'Quitando el fondo',
    getting: 'Descargando la IA', imagining: 'Imaginando la forma completa', sculpting: 'Esculpiendo la superficie', painting: 'Pintando el modelo',
    slow: 'Este equipo no puede usar la tarjeta gráfica, así que lo hace el procesador: puede tardar varios minutos.',
    made: (n, s, gpu) => `${n.toLocaleString('es')} triángulos en ${s} s, con ${gpu ? 'la tarjeta gráfica' : 'el procesador'}`,
    bad_photo: 'El archivo está dañado o no es una foto (PNG, JPG, WEBP, BMP o AVIF).', no_object: 'No se distingue ningún objeto en la foto. Prueba con otra.',
    offline: 'No se pudo descargar la IA. Comprueba tu conexión y vuelve a intentarlo: seguirá por donde iba.', empty_model: 'La IA no encontró ninguna forma en esa foto. Prueba con otra.',
    failed: 'No se pudo crear el modelo, casi siempre por falta de memoria. Cierra otras pestañas y prueba con el detalle Rápido.',
    unseen: 'El modelo está listo para descargar, pero este navegador no puede mostrarlo.', old: 'Este navegador es demasiado antiguo. Actualízalo o usa Chrome, Edge, Firefox o Safari recientes.',
  },
  en: {
    photo: 'Photo of the object', choose: 'Choose a photo', choose_hint: 'or drop it here. You can also paste it with Ctrl+V.',
    tip_one: 'One object, whole and unobstructed.', tip_plain: 'Best with a plain background and good light.', tip_angle: 'From the front or slightly turned, at the height of the object.',
    quality: 'Detail', low: 'Fast', balanced: 'Balanced', high: 'High', create: 'Create 3D model', creating: 'Creating…',
    privacy: 'Free, no sign-up. Everything runs on your device: the photo is not sent anywhere.',
    first: 'The first time, about {size} MB of AI are downloaded. After that it works even without internet.',
    empty: 'Your model will appear here', empty_hint: 'Start by choosing a photo.', cancel: 'Cancel', look: 'Look', colour: 'Colour', clay: 'No colour', wire: 'Mesh', spin: 'Spin',
    caution: 'The AI imagines the side the photo does not show. Turn the model to check it.', download: 'Download GLB', credits: 'Made with', licences: 'Licences',
    cutout: 'Your object without the background', canvas: 'Model view. Drag to turn, scroll to zoom.',
    waking: 'Opening the photo', getting_cutter: 'Downloading the background remover', cutting: 'Removing the background',
    getting: 'Downloading the AI', imagining: 'Imagining the whole shape', sculpting: 'Sculpting the surface', painting: 'Painting the model',
    slow: 'This device cannot use its graphics card, so the processor does the work: it may take several minutes.',
    made: (n, s, gpu) => `${n.toLocaleString('en')} triangles in ${s} s, using the ${gpu ? 'graphics card' : 'processor'}`,
    bad_photo: 'The file is damaged or is not a photo (PNG, JPG, WEBP, BMP or AVIF).', no_object: 'No object can be made out in the photo. Try another one.',
    offline: 'The AI could not be downloaded. Check your connection and try again: it will pick up where it left off.', empty_model: 'The AI found no shape in that photo. Try another one.',
    failed: 'The model could not be created, usually for lack of memory. Close other tabs and try the Fast detail.',
    unseen: 'The model is ready to download, but this browser cannot show it.', old: 'This browser is too old. Update it, or use a recent Chrome, Edge, Firefox or Safari.',
  },
};
const DOWNLOAD = 410; // MB
const $ = (id) => document.getElementById(id);
let language = navigator.language?.startsWith('es') ? 'es' : 'en';
let worker = null, viewer = null, file = null, ready = false, job = null, cpuOnly = new URLSearchParams(location.search).has('cpu');
let step = null, problem = null, made = null, clock = 0, address = null, picture = null, device = null;
const t = (key) => TEXT[language][key];

// --- Lo que se ve
function complain(key = null) {
  problem = key;
  $('problem').textContent = key ? t(key) : '';
  $('problem').hidden = !key;
}
function scene(name) {
  $('empty').hidden = name !== 'empty';
  $('working').hidden = name !== 'working';
  $('result').hidden = $('tools').hidden = name !== 'result';
}
function reveal(id) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $(id).scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
}
function refresh() {
  $('create').disabled = !!job || !ready;
  $('create').textContent = t(job ? 'creating' : 'create');
  if (made) $('facts').textContent = t('made')(made.triangles, made.seconds, made.gpu);
  const text = step ? t(step.stage) : '', amount = step?.size ? `${Math.round(step.progress * step.size / 1e6)} / ${Math.round(step.size / 1e6)} MB` : '';
  $('busy').hidden = !step || !!job;
  $('busy').textContent = amount ? `${text}: ${amount}` : `${text}…`;
  if (!job || !step) return;
  $('stage-name').textContent = text;
  if (step.progress == null) $('bar').removeAttribute('value'); else $('bar').value = step.progress;
  const slow = device && !device.gpu && step.stage === 'imagining' ? `. ${t('slow')}` : '';
  $('elapsed').textContent = `${amount ? `${amount} · ` : ''}${Math.round((Date.now() - job.started) / 1000)} s${slow}`;
}
function translate() {
  document.documentElement.lang = language;
  for (const item of document.querySelectorAll('[data-t]')) item.textContent = t(item.dataset.t).replace?.('{size}', DOWNLOAD);
  for (const item of document.querySelectorAll('[data-label]')) item.setAttribute('aria-label', t(item.dataset.label));
  $('language').textContent = language === 'es' ? 'English' : 'Español';
  $('language').lang = language === 'es' ? 'en' : 'es';
  $('canvas').setAttribute('aria-label', t('canvas'));
  $('cutout').alt = t('cutout');
  complain(problem);
  refresh();
}
$('language').addEventListener('click', () => { language = language === 'es' ? 'en' : 'es'; translate(); });

// --- El proceso de trabajo
function start() {
  worker?.terminate();
  worker = new Worker('./trabajo.js', { type: 'module' });
  if (cpuOnly) worker.postMessage({ type: 'cpu' });
  worker.onmessage = ({ data }) => receive(data);
  worker.onerror = (event) => { event.preventDefault(); receive({ type: 'problem', reason: cpuOnly ? 'failed' : 'gpu' }); };
}
function receive(message) {
  if (message.type === 'device') device = message;
  if (message.type === 'step') step = message;
  if (message.type === 'photo') {
    step = null;
    ready = true;
    if (picture) URL.revokeObjectURL(picture);
    picture = URL.createObjectURL(new Blob([message.picture], { type: 'image/png' }));
    $('cutout').src = picture;
    $('cutout').hidden = false;
    $('invite').hidden = true;
    $('drop').classList.add('filled');
    if (job) worker.postMessage({ type: 'create', quality: job.quality }); // se repite con el procesador
  }
  if (message.type === 'model') finish(message);
  if (message.type === 'problem') {
    if (message.reason === 'gpu' && !cpuOnly) { // otra vez, sin la tarjeta gráfica
      cpuOnly = true;
      start();
      step = { stage: 'waking' };
      worker.postMessage({ type: 'photo', file });
    } else {
      const during = job;
      stop();
      if (!during) forget();
      complain(message.reason === 'empty' ? 'empty_model' : message.reason === 'gpu' ? 'failed' : message.reason);
      reveal('problem');
    }
  }
  refresh();
}
function forget() {
  ready = false;
  $('cutout').hidden = true;
  $('invite').hidden = false;
  $('drop').classList.remove('filled');
}
function stop() {
  step = null;
  if (job) scene(made ? 'result' : 'empty');
  job = null;
  clearInterval(clock);
}
async function finish({ file: bytes, triangles, gpu, match, times }) {
  console.info('NeuralForge', { triangles, gpu, match, times });
  made = { triangles, gpu, seconds: Math.round((Date.now() - job.started) / 1000) };
  if (address) URL.revokeObjectURL(address);
  address = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }));
  $('download').href = address;
  $('download').download = `${(file?.name ?? 'modelo').replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} _-]/gu, '') || 'modelo'}.glb`;
  stop();
  scene('result');
  try { await showroom(); await viewer.show(address); } catch { complain('unseen'); }
}

// --- Acciones
function choose(chosen) {
  if (!chosen || job) return;
  file = chosen;
  forget();
  complain();
  step = { stage: 'waking' };
  worker.postMessage({ type: 'photo', file });
  refresh();
}
$('file').addEventListener('change', () => { choose($('file').files[0]); $('file').value = ''; });
for (const kind of ['dragover', 'dragleave', 'drop']) {
  document.addEventListener(kind, (event) => {
    event.preventDefault();
    $('drop').classList.toggle('over', kind === 'dragover');
    if (kind === 'drop') choose(event.dataTransfer.files[0]);
  });
}
document.addEventListener('paste', (event) => choose([...event.clipboardData.files].find((f) => f.type.startsWith('image/'))));
$('panel').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!ready || job) return;
  job = { started: Date.now(), quality: document.querySelector('[name=quality]:checked').value };
  step = { stage: 'imagining' };
  complain();
  scene('working');
  clock = setInterval(refresh, 1000);
  refresh();
  reveal('stage');
  navigator.storage?.persist?.().catch(() => {}); // que el navegador no borre la IA descargada
  worker.postMessage({ type: 'create', quality: job.quality });
});
$('cancel').addEventListener('click', () => {
  stop();
  start(); // una red en marcha no se puede interrumpir de otro modo
  step = { stage: 'waking' };
  ready = false;
  worker.postMessage({ type: 'photo', file });
  refresh();
});
$('looks').addEventListener('click', ({ target }) => {
  if (!target.dataset.look) return;
  viewer?.setLook(target.dataset.look);
  for (const button of $('looks').children) button.setAttribute('aria-pressed', button === target);
});
function spin(on) { viewer?.spin(on); $('spin').setAttribute('aria-pressed', on); }
$('spin').addEventListener('click', () => spin($('spin').getAttribute('aria-pressed') !== 'true'));

// --- Arranque
async function showroom() {
  if (viewer) return;
  const { Viewer } = await import('./visor.js').catch(() => import(`./visor.js?${Date.now()}`));
  viewer = new Viewer($('canvas'));
  viewer.onTouch = () => spin(false);
}
translate();
if (navigator.serviceWorker) {
  await navigator.serviceWorker.register('./sw.js').catch(() => {});
  // La primera visita se recarga una vez para poder usar varios hilos del procesador.
  if (!self.crossOriginIsolated && !sessionStorage.getItem('recargada')) {
    sessionStorage.setItem('recargada', '1');
    await Promise.race([navigator.serviceWorker.ready, new Promise((done) => setTimeout(done, 3000))]);
    location.reload();
    await new Promise(() => {});
  }
}
if (typeof OffscreenCanvas === 'undefined' || typeof WebAssembly === 'undefined') complain('old');
else start();
await showroom().catch(() => {}); // sin visor aún se puede crear y descargar
document.body.dataset.ready = 'yes';
