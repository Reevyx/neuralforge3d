import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

export class Viewer {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    // Sin efecto de película y con luz moderada: una superficie blanca no llega a quemarse.
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    const generator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = generator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    const sun = new THREE.DirectionalLight(0xffffff, 0.9);
    sun.position.set(1.5, 3, 2.5);
    this.scene.add(sun);
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.autoRotateSpeed = 1.6;
    this.controls.addEventListener('start', () => this.onTouch?.());
    this.shadow = this.makeShadow();
    this.scene.add(this.shadow);
    this.grid = this.makeGrid();
    this.scene.add(this.grid);
    this.renderer.localClippingEnabled = true;
    this.clay = new THREE.MeshStandardMaterial({ color: 0xbdb9b6, roughness: 0.85 });
    this.wire = new THREE.LineBasicMaterial({ color: 0x111114, transparent: true, opacity: 0.35 });
    this.loader = new GLTFLoader();
    this.look = 'colour';
    this.request = 0;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    this.renderer.setAnimationLoop(() => {
      if (!this.model) return;
      this.onFrame?.();
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  makeShadow() {
    const size = 256, canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const pen = canvas.getContext('2d');
    const fade = pen.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    fade.addColorStop(0, 'rgba(0,0,0,.6)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, size, size);
    const material = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    plane.rotation.x = -Math.PI / 2;
    plane.visible = false;
    return plane;
  }

  /** Suelo cuadriculado que se desvanece: da escala y sensación de espacio. */
  makeGrid() {
    const size = 1024, cells = 24, canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const pen = canvas.getContext('2d');
    pen.strokeStyle = 'rgba(255,255,255,.5)';
    pen.lineWidth = 1.5;
    for (let i = 0; i <= cells; i++) {
      const at = i / cells * size;
      pen.beginPath();
      pen.moveTo(at, 0); pen.lineTo(at, size); pen.moveTo(0, at); pen.lineTo(size, at);
      pen.stroke();
    }
    const fade = pen.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    pen.globalCompositeOperation = 'destination-in';
    pen.fillStyle = fade;
    pen.fillRect(0, 0, size, size);
    const map = new THREE.CanvasTexture(canvas);
    map.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const grid = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.3, depthWrite: false }));
    grid.rotation.x = -Math.PI / 2;
    grid.renderOrder = -1;
    grid.visible = false;
    return grid;
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement.parentElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  clear() {
    this.request++;
    if (!this.model) return;
    this.scene.remove(this.model);
    this.model.traverse((o) => {
      o.geometry?.dispose();
      const m = o.userData.original;
      m?.map?.dispose();
      m?.dispose();
    });
    this.model = null;
    this.shadow.visible = this.grid.visible = false;
    this.onFrame = null;
    this.renderer.clear();
  }

  async show(url) {
    this.clear();
    const request = this.request;
    const { scene: model } = await this.loader.loadAsync(url);
    if (request !== this.request) return false; // ya se pidió otro
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = 2 / size.length();
    model.scale.setScalar(scale);
    model.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
    model.traverse((o) => { if (o.isMesh) o.userData.original = o.material; });
    this.model = model;
    this.scene.add(model);
    this.shadow.position.y = -size.y * scale / 2 - 0.002;
    this.shadow.scale.set(size.x * scale * 1.9, size.z * scale * 1.9, 1);
    this.shadow.visible = this.grid.visible = true;
    this.grid.position.y = this.shadow.position.y - 0.002;
    this.setLook(this.look);
    this.face(20, 12);
    return true;
  }

  face(azimuth, elevation = 6) {
    const a = THREE.MathUtils.degToRad(azimuth), e = THREE.MathUtils.degToRad(elevation);
    const distance = 4.1 * Math.max(1, 1 / this.camera.aspect);
    this.controls.target.set(0, -0.06, 0);
    this.camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
      .multiplyScalar(distance);
    this.controls.update();
  }

  setLook(look) {
    this.look = look;
    this.model?.traverse((o) => {
      if (!o.isMesh) return;
      o.material = look === 'colour' ? o.userData.original : this.clay;
      if (look === 'wire' && !o.userData.lines) {
        // Las líneas se crean solo si se piden: en mallas densas ocupan memoria.
        o.userData.lines = new THREE.LineSegments(new THREE.WireframeGeometry(o.geometry), this.wire);
        o.add(o.userData.lines);
      }
      if (o.userData.lines) o.userData.lines.visible = look === 'wire';
    });
  }

  spin(on) { this.controls.autoRotate = on; }

  /** Imagen cuadrada del modelo, con el fondo transparente. */
  snapshot(azimuth = 20, side = 160) {
    const { renderer, camera } = this, before = [camera.position.clone(), camera.aspect];
    const hidden = [this.shadow, this.grid].map((o) => [o, o.visible]);
    for (const [o] of hidden) o.visible = false;
    const ratio = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(side, side, false);
    camera.aspect = 1;
    camera.updateProjectionMatrix();
    this.face(azimuth, 12);
    renderer.render(this.scene, camera);
    const picture = renderer.domElement.toDataURL('image/webp', 0.9);
    for (const [o, visible] of hidden) o.visible = visible;
    renderer.setPixelRatio(ratio);
    this.resize();
    camera.position.copy(before[0]);
    this.controls.update();
    renderer.render(this.scene, camera);
    return picture;
  }

  /** El modelo aparece en arcilla y el color sube desde el suelo. */
  reveal() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !this.model) return;
    const low = this.shadow.position.y, start = performance.now(), model = this.model;
    const above = new THREE.Plane(new THREE.Vector3(0, 1, 0)), below = new THREE.Plane(new THREE.Vector3(0, -1, 0));
    const clay = this.clay.clone(), copy = model.clone();
    clay.clippingPlanes = [above];
    copy.traverse((o) => { if (o.isMesh) o.material = clay; });
    model.traverse((o) => { if (o.isMesh) o.userData.original.clippingPlanes = [below]; });
    this.scene.add(copy);
    this.onFrame = () => {
      const t = Math.min(1, (performance.now() - start) / 1500), height = low + (1 - (1 - t) ** 3) * -2.05 * low;
      above.constant = -height;
      below.constant = height;
      if (t < 1 && this.model === model) return;
      this.scene.remove(copy);
      clay.dispose();
      model.traverse((o) => { if (o.isMesh) o.userData.original.clippingPlanes = null; });
      this.onFrame = null;
    };
    this.onFrame();
  }
}
