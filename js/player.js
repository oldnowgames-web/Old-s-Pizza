import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export class PlayerController {
  constructor(camera, domElement, colliders) {
    this.camera = camera;
    this.controls = new PointerLockControls(camera, domElement);
    this.colliders = colliders;
    this.keys = new Set();
    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.radius = .28;
    this.walkSpeed = 3.2;
    this.runSpeed = 5.1;
    this.eyeHeight = 1.66;
    this.distanceTravelled = 0;
    // Nas coordenadas antigas, o jogador surgia dentro da zona de colisão do balcão de atendimento.
    // Mantemos a entrada livre e alinhada com o corredor central da cozinha.
    this.spawn = new THREE.Vector3(0, this.eyeHeight, 1.45);
    this.camera.position.copy(this.spawn);
    this.controls.minPolarAngle = .22;
    this.controls.maxPolarAngle = Math.PI - .22;

    this.onKeyDown = (event) => {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
        this.keys.add(event.code);
        if (event.code.startsWith('Key')) event.preventDefault();
      }
    };
    this.onKeyUp = (event) => this.keys.delete(event.code);
    this.onBlur = () => this.keys.clear();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  get isLocked() { return this.controls.isLocked; }
  lock() { this.controls.lock(); }
  unlock() { this.controls.unlock(); }

  isBlocked(x, z) {
    // Mantém os limites internos e do pátio. Depois do acesso externo,
    // libera apenas a extensão lateral da rua frontal, sem ruas perpendiculares.
    const outside = z > 13.55;
    const city = z > 28.7;
    const minX = city ? -76 : outside ? -6.25 : -4.55;
    const maxX = city ? 76 : outside ? 6.25 : 4.55;
    // A exploração termina no passeio do outro lado da rua; não há continuação
    // para quarteirões ou vias laterais nesta versão.
    const maxZ = city ? 53.2 : outside ? 52.6 : 14.55;
    if (x < minX || x > maxX || z < -3.55 || z > maxZ) return true;
    // A divisória interna bloqueia a passagem pelo balcão; o acesso ao salão é pela portinhola.
    for (const box of this.colliders) {
      if (box.heldOnly || box.active === false) continue;
      const closestX = THREE.MathUtils.clamp(x, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(z, box.minZ, box.maxZ);
      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < this.radius * this.radius) return true;
    }
    return false;
  }

  update(delta) {
    if (!this.isLocked) return;
    const dt = Math.min(delta, .05);
    let forwardInput = 0;
    let rightInput = 0;
    if (this.keys.has('KeyW')) forwardInput += 1;
    if (this.keys.has('KeyS')) forwardInput -= 1;
    if (this.keys.has('KeyD')) rightInput += 1;
    if (this.keys.has('KeyA')) rightInput -= 1;
    if (!forwardInput && !rightInput) return;

    this.camera.getWorldDirection(this.forward);
    this.forward.y = 0;
    this.forward.normalize();
    this.right.crossVectors(this.forward, new THREE.Vector3(0, 1, 0)).normalize();

    this.direction.set(0, 0, 0)
      .addScaledVector(this.forward, forwardInput)
      .addScaledVector(this.right, rightInput);
    if (this.direction.lengthSq() > 1) this.direction.normalize();

    const speed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) ? this.runSpeed : this.walkSpeed;
    const moveX = this.direction.x * speed * dt;
    const moveZ = this.direction.z * speed * dt;
    const nextX = this.camera.position.x + moveX;
    const nextZ = this.camera.position.z + moveZ;

    // Resolução por eixo para permitir deslizar pelas quinas dos móveis.
    if (!this.isBlocked(nextX, this.camera.position.z)) this.camera.position.x = nextX;
    if (!this.isBlocked(this.camera.position.x, nextZ)) this.camera.position.z = nextZ;
    this.distanceTravelled += Math.hypot(this.camera.position.x - (nextX - moveX), this.camera.position.z - (nextZ - moveZ));
    this.camera.position.y = this.eyeHeight;
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.controls.dispose();
  }
}
