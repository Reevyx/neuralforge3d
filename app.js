const TEXT = {
  es: {
    title: '¿Qué objeto convertimos en 3D?', subtitle: 'Con una sola foto. Todo ocurre en tu navegador.', code: 'Código',
    choose: 'Elige una foto', choose_hint: 'o arrástrala aquí, o pégala con Ctrl+V', change: 'Cambiar foto',
    tip: 'Sale mejor con un solo objeto, entero, sobre fondo liso y con buena luz.',
    lineup: 'Hechos con esta página, cada uno a partir de una foto. Toca uno para girarlo.', shelf: 'Tus modelos', opens: 'Se abre en Blender, Unity, Godot y más.',
    robot: 'Robot', silla: 'Silla', zorro: 'Zorro', hamburguesa: 'Hamburguesa', unicornio: 'Unicornio', caballo: 'Caballo',
    example: 'Creado a partir de esta foto', opening: 'Abriendo el modelo…', centre: 'Centrar', source: 'Foto de partida',
    step_ready: 'Preparar', step_imagine: 'Imaginar', step_sculpt: 'Esculpir', step_paint: 'Pintar',
    quality: 'Detalle', low: 'Borrador', balanced: 'Equilibrado', high: 'Alto',
    low_hint: 'Rápido y ligero, para equipos modestos. La parte de atrás sale simple y a veces plana.', balanced_hint: 'Entiende el objeto entero, también por detrás. Pide una tarjeta gráfica.', high_hint: 'Más detalle fino. Tarda unas tres veces más que Equilibrado.', create: 'Generar en 3D', creating: 'Creando…',
    privacy: 'Gratis y sin registro. Tu foto no sale de este equipo.',
    first: 'La primera vez se descargan unos {size} de IA. Después funciona incluso sin internet.',
    empty: 'Tu modelo aparecerá aquí', cancel: 'Cancelar', look: 'Aspecto', colour: 'Color', clay: 'Sin color', wire: 'Malla', spin: 'Girar',
    caution: 'La IA imagina la parte que no se ve en la foto. Gíralo para comprobarlo.', download: 'Descargar GLB', credits: 'Hecho con', licences: 'Licencias',
    cutout: 'Tu objeto, sin el fondo', canvas: 'Vista del modelo. Arrastra para girar, usa la rueda para acercar.',
    waking: 'Abriendo la foto', getting_cutter: 'Descargando el recorte de fondo', cutting: 'Quitando el fondo',
    getting: 'Descargando la IA', imagining: 'Imaginando la forma completa', retrying: 'No quedó bien: probando otra forma', sculpting: 'Esculpiendo la superficie', painting: 'Pintando el modelo',
    slow: 'Este equipo no puede usar la tarjeta gráfica, así que lo hace el procesador: con el detalle Equilibrado tarda unos 10 minutos.',
    weak: 'Es un borrador: gíralo, porque por detrás puede salir plano o inventado. Con Equilibrado la IA entiende el objeto entero.', weak_best: 'Ningún intento convenció del todo; este es el mejor. Suele ayudar una foto con el objeto entero, solo y girado de medio lado.',
    made: (n, s, gpu) => `${n.toLocaleString('es')} triángulos en ${s} s, con ${gpu ? 'la tarjeta gráfica' : 'el procesador'}`,
    bad_photo: 'El archivo está dañado o no es una foto (PNG, JPG, WEBP, BMP o AVIF).', no_object: 'No se distingue ningún objeto en la foto. Prueba con otra.',
    offline: 'No se pudo descargar la IA. Comprueba tu conexión y vuelve a intentarlo: seguirá por donde iba.', empty_model: 'La IA no encontró ninguna forma en esa foto. Prueba con otra.',
    failed: 'No se pudo crear el modelo, casi siempre por falta de memoria. Cierra otras pestañas y prueba con el detalle Borrador.',
    lost: 'No se pudo abrir el ejemplo. Comprueba tu conexión y vuelve a intentarlo.', unseen: 'El modelo está listo para descargar, pero este navegador no puede mostrarlo.', old: 'Este navegador es demasiado antiguo. Actualízalo o usa Chrome, Edge, Firefox o Safari recientes.',
  },
  en: {
    title: 'What object shall we turn into 3D?', subtitle: 'From a single photo. It all happens in your browser.', code: 'Code',
    choose: 'Choose a photo', choose_hint: 'or drop it here, or paste it with Ctrl+V', change: 'Change photo',
    tip: 'Works best with one whole object, a plain background and good light.',
    lineup: 'Made with this page, each from one photo. Tap one to turn it.', shelf: 'Your models', opens: 'Opens in Blender, Unity, Godot and more.',
    robot: 'Robot', silla: 'Chair', zorro: 'Fox', hamburguesa: 'Burger', unicornio: 'Unicorn', caballo: 'Horse',
    example: 'Made from this photo', opening: 'Opening the model…', centre: 'Centre', source: 'Source photo',
    step_ready: 'Prepare', step_imagine: 'Imagine', step_sculpt: 'Sculpt', step_paint: 'Paint',
    quality: 'Detail', low: 'Draft', balanced: 'Balanced', high: 'High',
    low_hint: 'Fast and light, for modest devices. The back comes out simple and sometimes flat.', balanced_hint: 'Understands the whole object, back included. Needs a graphics card.', high_hint: 'More fine detail. Takes about three times as long as Balanced.', create: 'Generate 3D', creating: 'Creating…',
    privacy: 'Free, no sign-up. Your photo never leaves this device.',
    first: 'The first time, about {size} of AI is downloaded. After that it works even without internet.',
    empty: 'Your model will appear here', cancel: 'Cancel', look: 'Look', colour: 'Colour', clay: 'No colour', wire: 'Mesh', spin: 'Spin',
    caution: 'The AI imagines the side the photo does not show. Turn the model to check it.', download: 'Download GLB', credits: 'Made with', licences: 'Licences',
    cutout: 'Your object without the background', canvas: 'Model view. Drag to turn, scroll to zoom.',
    waking: 'Opening the photo', getting_cutter: 'Downloading the background remover', cutting: 'Removing the background',
    getting: 'Downloading the AI', imagining: 'Imagining the whole shape', retrying: 'That one was poor: trying another shape', sculpting: 'Sculpting the surface', painting: 'Painting the model',
    slow: 'This device cannot use its graphics card, so the processor does the work: Balanced detail takes about 10 minutes.',
    weak: 'This is a draft: turn it, as the back may be flat or made up. With Balanced the AI understands the whole object.', weak_best: 'No attempt was fully convincing; this is the best one. A photo of the whole object, alone and slightly turned, usually helps.',
    made: (n, s, gpu) => `${n.toLocaleString('en')} triangles in ${s} s, using the ${gpu ? 'graphics card' : 'processor'}`,
    bad_photo: 'The file is damaged or is not a photo (PNG, JPG, WEBP, BMP or AVIF).', no_object: 'No object can be made out in the photo. Try another one.',
    offline: 'The AI could not be downloaded. Check your connection and try again: it will pick up where it left off.', empty_model: 'The AI found no shape in that photo. Try another one.',
    failed: 'The model could not be created, usually for lack of memory. Close other tabs and try the Draft detail.',
    lost: 'The example could not be opened. Check your connection and try again.', unseen: 'The model is ready to download, but this browser cannot show it.', old: 'This browser is too old. Update it, or use a recent Chrome, Edge, Firefox or Safari.',
  },
};
const DOWNLOAD = { low: ['410 MB', '410 MB'], balanced: ['1,3 GB', '1.3 GB'], high: ['1,3 GB', '1.3 GB'] };
const quality = () => document.querySelector('[name=quality]:checked').value;
const EXAMPLES = ['robot', 'silla', 'zorro', 'hamburguesa', 'unicornio', 'caballo'];
const STEPS = { imagining: 1, retrying: 1, sculpting: 2, painting: 3 };
const $ = (id) => document.getElementById(id);
let language = navigator.language?.startsWith('es') ? 'es' : 'en';
const shelf = []; // modelos de esta visita
let worker = null, viewer = null, file = null, ready = false, job = null, cpuOnly = new URLSearchParams(location.search).has('cpu');
let step = null, problem = null, made = null, clock = 0, picture = null, device = null;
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
function go(view) {
  if (document.body.dataset.view === view) return;
  const change = () => { document.body.dataset.view = view; scrollTo(0, 0); };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(change); else change();
}
function reveal(id) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $(id).scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
}
function refresh() {
  $('create').disabled = !!job || !ready;
  $('create').textContent = t(job ? 'creating' : 'create');
  $('home').disabled = !!job;
  if (made) {
    $('result-name').textContent = made.example ? t(made.example) : made.name;
    $('facts').textContent = made.example ? t(made.opening ? 'opening' : 'example') : t('made')(made.triangles, made.seconds, made.gpu);
  }
  const text = step ? t(step.stage) : '', amount = step?.size ? `${Math.round(step.progress * step.size / 1e6)} / ${Math.round(step.size / 1e6)} MB` : '';
  $('busy').hidden = !step || !!job;
  $('busy').textContent = amount ? `${text}: ${amount}` : `${text}…`;
  if (!job || !step) return;
  $('stage-name').textContent = text;
  [...$('steps').children].forEach((item, i) => {
    const now = STEPS[step.stage] ?? 0;
    item.className = i < now ? 'done' : '';
    if (i === now) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current');
  });
  if (step.progress == null) $('bar').removeAttribute('value'); else $('bar').value = step.progress;
  const slow = device && !device.gpu && job.quality !== 'low' && STEPS[step.stage] === 1 ? `. ${t('slow')}` : '';
  $('elapsed').textContent = `${amount ? `${amount} · ` : ''}${Math.round((Date.now() - job.started) / 1000)} s${slow}`;
}
function translate() {
  document.documentElement.lang = language;
  for (const item of document.querySelectorAll('[data-t]')) item.textContent = t(item.dataset.t).replace?.('{size}', DOWNLOAD[quality()][language === 'es' ? 0 : 1]);
  $('hint').textContent = t(`${quality()}_hint`);
  for (const item of document.querySelectorAll('[data-label]')) item.setAttribute('aria-label', t(item.dataset.label));
  $('language').textContent = language === 'es' ? 'English' : 'Español';
  $('language').lang = language === 'es' ? 'en' : 'es';
  $('canvas').setAttribute('aria-label', t('canvas'));
  $('cutout').alt = t('cutout');
  $('source').alt = t('source');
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
  if (message.type === 'device') { device = message; if (!device.gpu) lighten(); }
  if (message.type === 'step') step = message;
  if (message.type === 'photo') {
    step = null;
    ready = true;
    if (picture && !shelf.some((m) => m.photo === picture)) URL.revokeObjectURL(picture);
    picture = URL.createObjectURL(new Blob([message.picture], { type: 'image/png' }));
    $('cutout').src = $('ghost').src = $('hot').src = picture;
    $('cutout').hidden = $('change').hidden = false;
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
/** En equipos modestos la red grande no cabe o tarda demasiado: se propone la ligera, sin imponerla. */
let chosen = false;
function lighten() {
  if (chosen || job) return;
  document.querySelector('[name=quality][value=low]').checked = true;
  translate();
}
for (const option of document.querySelectorAll('[name=quality]')) option.addEventListener('change', () => { chosen = true; translate(); });
function forget() {
  ready = false;
  $('cutout').hidden = $('change').hidden = true;
  $('invite').hidden = false;
  $('drop').classList.remove('filled');
}
function stop() {
  step = null;
  if (job) scene(made ? 'result' : 'empty');
  if (job && !made) go('home');
  job = null;
  clearInterval(clock);
}
async function finish({ file: bytes, triangles, gpu, match, times, checks, weak }) {
  console.info('NeuralForge', { triangles, gpu, match, times, checks });
  const name = (file?.name ?? '').replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} _-]/gu, '') || 'modelo';
  made = { name, triangles, gpu, weak: weak && (job.quality === 'low' ? 'weak' : 'weak_best'), seconds: Math.round((Date.now() - job.started) / 1000), photo: picture,
    url: URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' })) };
  shelf.unshift(made);
  if (shelf.length > 8) { const old = shelf.pop(); URL.revokeObjectURL(old.url); }
  stop();
  if (await display(made)) {
    made.thumb = viewer.snapshot();
    viewer.reveal();
    stock();
  }
}
/** Enseña un modelo: el recién creado, uno anterior o un ejemplo. */
async function display(model) {
  made = model;
  $('download').href = model.url;
  $('download').download = `${model.example ? t(model.example) : model.name}.glb`;
  $('source').src = model.photo;
  complain();
  $('caution').dataset.t = model.weak || 'caution';
  $('caution').textContent = t($('caution').dataset.t);
  $('caution').classList.toggle('problem', model.weak === 'weak_best');
  scene('result');
  go('studio');
  stock();
  refresh();
  try {
    await showroom();
    viewer.clear();
    return await viewer.show(model.url);
  } catch {
    if (made === model) complain(model.example ? 'lost' : 'unseen');
    return false;
  }
}
function stock() {
  $('shelf').hidden = !shelf.length || (shelf.length === 1 && made === shelf[0]);
  $('history').replaceChildren(...shelf.filter((m) => m.thumb).map((model) => {
    const item = document.createElement('li'), button = document.createElement('button'), image = new Image();
    button.type = 'button';
    button.setAttribute('aria-current', model === made);
    image.src = model.thumb;
    image.alt = model.name;
    button.append(image);
    button.addEventListener('click', () => { if (!job) display(model); });
    item.append(button);
    return item;
  }));
}

// --- Los ejemplos: tiras de 16 giros que se mueven con el puntero
function examples() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('examples').replaceChildren(...EXAMPLES.map((name) => {
    const item = document.createElement('li'), button = document.createElement('button'), turn = document.createElement('span'), label = document.createElement('span');
    const stand = document.createElement('span'), shade = document.createElement('span');
    const pose = (frame) => turn.style.setProperty('--frame', ((frame % 16) + 16) % 16);
    button.type = 'button';
    turn.className = 'turn';
    stand.className = 'stand';
    shade.className = 'shade';
    stand.append(shade, turn);
    turn.style.backgroundImage = `url(ejemplos/${name}.webp)`;
    label.className = 'label';
    label.dataset.t = name;
    button.append(stand, label);
    button.addEventListener('pointermove', (event) => {
      const box = button.getBoundingClientRect();
      if (event.pointerType === 'mouse') pose(Math.round(((event.clientX - box.left) / box.width - 0.5) * 16));
    });
    button.addEventListener('pointerleave', () => pose(0));
    button.addEventListener('click', async () => {
      if (job) return;
      const model = { example: name, url: `ejemplos/${name}.glb`, photo: `ejemplos/${name}-foto.webp`, opening: true };
      await display(model);
      model.opening = false;
      refresh();
    });
    if (!still) { // una vuelta al llegar: se ve que son 3D y no fotos
      const strip = new Image();
      strip.onload = () => { let frame = 0; const timer = setInterval(() => { pose(++frame); if (frame === 16) clearInterval(timer); }, 85); };
      strip.src = `ejemplos/${name}.webp`;
    }
    item.append(button);
    return item;
  }));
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
  job = { started: Date.now(), quality: quality() };
  step = { stage: 'imagining' };
  complain();
  scene('working');
  go('studio');
  clock = setInterval(refresh, 1000);
  refresh();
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
$('centre').addEventListener('click', () => { spin(false); viewer?.face(20, 12); });
$('home').addEventListener('click', () => go('home'));
function spin(on) { viewer?.spin(on); $('spin').setAttribute('aria-pressed', on); }
$('spin').addEventListener('click', () => spin($('spin').getAttribute('aria-pressed') !== 'true'));

// --- Arranque
async function showroom() {
  if (viewer) return;
  const { Viewer } = await import('./visor.js').catch(() => import(`./visor.js?${Date.now()}`));
  viewer = new Viewer($('canvas'));
  viewer.onTouch = () => spin(false);
}
examples();
translate();
if (!navigator.gpu || navigator.deviceMemory < 8 || navigator.userAgentData?.mobile || /Android|iPhone|iPad|Mobile/.test(navigator.userAgent)) lighten();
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
