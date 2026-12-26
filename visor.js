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
    this.clay = new THREE.MeshStandardMaterial({ color: 0xb9c2bd, roughness: 0.85 });
    this.wire = new THREE.LineBasicMaterial({ color: 0x0a3f39, transparent: true, opacity: 0.35 });
    this.loader = new GLTFLoader();
    this.look = 'colour';
    this.request = 0;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    this.renderer.setAnimationLoop(() => {
      if (!this.model) return;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  makeShadow() {
    const size = 256, canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const pen = canvas.getContext('2d');
    const fade = pen.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    fade.addColorStop(0, 'rgba(8,24,20,.42)');
    fade.addColorStop(1, 'rgba(8,24,20,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, size, size);
    const material = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    plane.rotation.x = -Math.PI / 2;
    plane.visible = false;
    return plane;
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
    this.shadow.visible = false;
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
    this.shadow.visible = true;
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
}
