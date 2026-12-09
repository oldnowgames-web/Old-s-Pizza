import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

const MAX_CUSTOMERS = 6;
const WALK_SPEED = 1.28;
const QUEUE_X = 0.42;
const QUEUE_FRONT_Z = 5.12;
const QUEUE_SPACING = 0.91;

export class CustomerManager {
  constructor(world, ui, orders, reputation = null) {
    this.world = world;
    this.scene = world.scene;
    this.ui = ui;
    this.orders = orders;
    this.reputation = reputation;
    this.customers = [];
    this.queue = [];
    this.nextCustomerId = 1;
    this.spawnTimer = 2.8;
    this.spawnInterval = 17.5;
    this.elapsed = 0;
    this.ready = false;
    // 'closed' = loja fechada (ninguém entra); 'training' = apenas um cliente de treino
    // durante o tutorial; 'open' = funcionamento normal.
    this.storeMode = 'open';
    this.trainingCustomerSpawned = false;
    this.templates = [];
    this.randomSeed = Math.random() * 100;

    this.modelsReady = Promise.resolve(world.modelsReady).then(() => {
      this.templates = (world.peopleModelAssets || []).filter((asset) => asset?.scene).map((asset) => ({
        asset,
        walkClip: asset.animations?.find((clip) => /walk|walking/i.test(clip.name)) || null,
        idleClip: asset.animations?.find((clip) => /idle|stand|wait|waiting/i.test(clip.name)) || null,
        reactionClip: asset.animations?.find((clip) => /wave|clap|interact/i.test(clip.name)) || null,
      }));
      this.ready = true;
      if (!this.templates.length) console.warn('Clientes: nenhum GLB disponível; será usado o personagem provisório.');
    }).catch((error) => {
      console.warn('Clientes: não foi possível preparar os modelos compartilhados.', error);
      this.ready = true;
    });

    this.orders.onComplete = (order, result) => this.onOrderCompleted(order, result);
  }

  setStoreMode(mode) {
    const next = ['closed', 'training', 'open'].includes(mode) ? mode : 'open';
    if (next === this.storeMode) return;
    this.storeMode = next;
    if (next === 'training') {
      this.trainingCustomerSpawned = false;
      this.spawnTimer = 1.2;
    } else if (next === 'open') {
      this.spawnTimer = Math.min(this.spawnTimer, 4);
    }
  }

  canSpawn() {
    if (this.storeMode === 'closed') return false;
    if (this.storeMode === 'training') return !this.trainingCustomerSpawned && this.customers.length === 0;
    return true;
  }

  spawnCustomer() {
    if (this.customers.length >= MAX_CUSTOMERS || !this.ready || !this.canSpawn()) return null;
    if (this.storeMode === 'training') this.trainingCustomerSpawned = true;
    const id = `customer-${this.nextCustomerId++}`;
    const order = this.orders.createOrder(id, this.reputation?.getPatienceMultiplier?.() || 1);
    const customer = this.createCharacter(id, order);
    customer.state = 'WALKING_TO_ENTRANCE';
    customer.route = [
      new THREE.Vector3(0, 0, 34.1),
      new THREE.Vector3(0, 0, 28.75),
      new THREE.Vector3(0, 0, 23.0),
      new THREE.Vector3(0, 0, 17.1),
      new THREE.Vector3(0, 0, 14.15),
      new THREE.Vector3(0, 0, 12.25),
      new THREE.Vector3(0, 0, 9.95),
    ];
    customer.routeIndex = 0;
    const spawnX = (Math.random() - .5) * 1.9;
    customer.group.position.set(spawnX, 0, 39.55);
    customer.group.rotation.y = Math.PI;
    this.scene.add(customer.group);
    this.customers.push(customer);
    this.ui.showToast(`Um cliente está chegando: ${order.recipe.name}.`);
    return customer;
  }

  createCharacter(id, order) {
    const template = this.templates.length ? this.templates[Math.floor(Math.random() * this.templates.length)] : null;
    const group = new THREE.Group();
    group.name = `Cliente ${id}`;
    let modelRoot;
    let mixer = null;
    let walkAction = null;
    let idleAction = null;
    let reactionAction = null;
    let headBone = null;
    let armBone = null;

    if (template) {
      modelRoot = cloneSkeleton(template.asset.scene);
      const assetHeight = Number(template.asset.modelHeight) || 1.72;
      modelRoot.scale.multiplyScalar(1.72 / assetHeight);
      modelRoot.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(modelRoot);
      if (Number.isFinite(bounds.min.y)) modelRoot.position.y -= bounds.min.y;
      modelRoot.userData.baseY = modelRoot.position.y;
      modelRoot.traverse((node) => {
        if (node.isMesh || node.isSkinnedMesh) {
          node.castShadow = true;
          node.receiveShadow = false;
          if (node.isSkinnedMesh) node.frustumCulled = false;
        }
        if (node.isBone) {
          const name = node.name.toLowerCase();
          if (!headBone && name.includes('head')) headBone = node;
          if (!armBone && (name.includes('upperarm') || name.includes('arm') || name.includes('hand'))) armBone = node;
        }
      });
      group.add(modelRoot);
      mixer = new THREE.AnimationMixer(modelRoot);
      if (template.walkClip) walkAction = mixer.clipAction(template.walkClip);
      if (template.idleClip) idleAction = mixer.clipAction(template.idleClip);
      if (template.reactionClip) reactionAction = mixer.clipAction(template.reactionClip);
      if (idleAction) {
        idleAction.play();
        idleAction.setEffectiveWeight(1);
      }
      modelRoot.name = `${template.asset.scene.name || 'Personagem'} — ${id}`;
    } else {
      modelRoot = this.createFallbackCharacter();
      group.add(modelRoot);
    }

    return {
      id,
      group,
      modelRoot,
      mixer,
      walkAction,
      idleAction,
      reactionAction,
      activeAction: idleAction,
      headBone,
      armBone,
      order,
      state: 'WALKING_TO_ENTRANCE',
      route: [],
      routeIndex: 0,
      target: null,
      queueIndex: -1,
      idlePhase: Math.random() * Math.PI * 2,
      idleTime: 0,
      waitTime: 0,
      receiveTime: 0,
      reaction: 'neutral',
      carryBox: null,
      disposed: false,
      isFallback: !template,
    };
  }

  createFallbackCharacter() {
    const root = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(.22, .72, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x52647c, roughness: .86 }),
    );
    body.position.y = .83;
    body.castShadow = true;
    root.add(body);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(.15, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xc99470, roughness: .9 }),
    );
    head.position.y = 1.45;
    head.castShadow = true;
    root.add(head);
    return root;
  }

  setLocomotion(customer, moving) {
    if (!customer.walkAction || !customer.idleAction) {
      if (customer.walkAction) {
        if (moving && customer.activeAction !== customer.walkAction) {
          customer.walkAction.reset().play();
          customer.walkAction.setEffectiveWeight(1);
          customer.activeAction = customer.walkAction;
        } else if (!moving && customer.activeAction === customer.walkAction) {
          customer.walkAction.fadeOut(.16);
          customer.activeAction = null;
        }
      }
      return;
    }
    const next = moving ? customer.walkAction : customer.idleAction;
    if (customer.activeAction === next) return;
    next.reset().fadeIn(.22).play();
    if (customer.activeAction) customer.activeAction.fadeOut(.22);
    customer.activeAction = next;
  }

  moveTo(customer, target, delta, speed = WALK_SPEED) {
    if (!target) return true;
    const dx = target.x - customer.group.position.x;
    const dz = target.z - customer.group.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < .105) {
      customer.group.position.x = target.x;
      customer.group.position.z = target.z;
      this.setLocomotion(customer, false);
      return true;
    }

    const step = Math.min(distance, speed * delta);
    customer.group.position.x += (dx / distance) * step;
    customer.group.position.z += (dz / distance) * step;
    const desiredYaw = Math.atan2(dx, dz);
    let angleDiff = desiredYaw - customer.group.rotation.y;
    angleDiff = Math.atan2(Math.sin(angleDiff), Math.cos(angleDiff));
    customer.group.rotation.y += angleDiff * (1 - Math.exp(-delta * 7.5));
    this.setLocomotion(customer, true);
    return false;
  }

  update(delta, playerPosition = null) {
    if (!this.ready) return;
    const dt = Math.min(delta, .05);
    this.elapsed += dt;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      if (this.customers.length < MAX_CUSTOMERS && this.canSpawn()) this.spawnCustomer();
      const demand = this.reputation?.getDemandMultiplier?.() || 1;
      this.spawnTimer = this.spawnInterval / demand + Math.random() * 5.5;
    }

    this.orders.queueCount = this.queue.length;
    for (const customer of [...this.customers]) {
      if (customer.disposed) continue;
      // No treino o cliente espera sem perder a paciência: o jogador está aprendendo.
      if (this.storeMode !== 'training' && customer.order !== this.orders.currentOrder && !['RECEIVING_ORDER', 'WALKING_TO_EXIT', 'LEAVING'].includes(customer.state)) {
        customer.order.elapsed += dt;
        customer.order.patience = Math.max(0, customer.order.patienceMax - customer.order.elapsed);
      }
      if (customer.mixer) customer.mixer.update(dt);
      this.updateCustomer(customer, dt, playerPosition);
      this.updateIdlePose(customer, dt);
    }
  }

  updateCustomer(customer, delta, playerPosition) {
    if (customer.state === 'WALKING_TO_ENTRANCE' || customer.state === 'ENTERING') {
      const target = customer.route[customer.routeIndex];
      if (this.moveTo(customer, target, delta)) {
        customer.routeIndex += 1;
        if (customer.routeIndex >= customer.route.length) {
          customer.state = 'WALKING_TO_QUEUE';
          this.queue.push(customer);
          this.updateQueueTargets();
        }
      } else {
        customer.state = customer.routeIndex >= 4 ? 'ENTERING' : 'WALKING_TO_ENTRANCE';
      }
      return;
    }

    if (customer.state === 'WALKING_TO_QUEUE' || customer.state === 'WAITING' || customer.state === 'ORDER_ACTIVE') {
      const index = this.queue.indexOf(customer);
      if (index < 0) return;
      const target = new THREE.Vector3(QUEUE_X, 0, QUEUE_FRONT_Z + index * QUEUE_SPACING);
      const arrived = this.moveTo(customer, target, delta, index === 0 ? 1.18 : 1.12);
      customer.queueIndex = index;
      if (arrived) {
        customer.waitTime += delta;
        if (index === 0) {
          if (customer.state !== 'ORDER_ACTIVE') {
            customer.state = 'ORDER_ACTIVE';
            if (this.storeMode !== 'training') this.ui.showToast('❗ Cliente no balcão: mire no balcão e pressione E para anotar o pedido.');
          }
          // No tutorial o pedido continua sendo anotado sozinho.
          if (this.storeMode === 'training') this.takeOrder();
        } else {
          customer.state = 'WAITING';
        }
        if (index === 0) {
          customer.group.rotation.y = Math.PI;
          this.setLocomotion(customer, false);
        } else if (playerPosition) {
          const dx = playerPosition.x - customer.group.position.x;
          const dz = playerPosition.z - customer.group.position.z;
          if (Math.hypot(dx, dz) < 2.6) {
            const lookYaw = Math.atan2(dx, dz);
            let diff = lookYaw - customer.group.rotation.y;
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            customer.group.rotation.y += diff * (1 - Math.exp(-delta * 1.5));
          }
        }
      } else {
        customer.state = 'WALKING_TO_QUEUE';
      }
      return;
    }

    if (customer.state === 'AWAITING') {
      const spot = customer.waitSpot;
      if (this.moveTo(customer, spot, delta)) customer.group.rotation.y = Math.PI;
      return;
    }

    if (customer.state === 'RECEIVING_ORDER') {
      customer.receiveTime += delta;
      const reactionAmount = customer.reaction === 'happy' ? 1 : customer.reaction === 'unhappy' ? -1 : 0;
      if (customer.headBone) customer.headBone.rotation.x = THREE.MathUtils.damp(customer.headBone.rotation.x, reactionAmount * .18, 3.5, delta);
      customer.group.rotation.z = THREE.MathUtils.damp(customer.group.rotation.z, reactionAmount * -.035, 3, delta);
      if (customer.receiveTime >= 2.35) this.beginExit(customer);
      return;
    }

    if (customer.state === 'WALKING_TO_EXIT' || customer.state === 'LEAVING') {
      const target = customer.route[customer.routeIndex];
      if (this.moveTo(customer, target, delta, 1.36)) {
        customer.routeIndex += 1;
        if (customer.routeIndex >= customer.route.length) {
          this.removeCustomer(customer);
        }
      } else {
        customer.state = 'LEAVING';
      }
      return;
    }

  }

  customerAtCounter() {
    const front = this.queue[0];
    return front?.state === 'ORDER_ACTIVE' ? front : null;
  }

  takeOrder() {
    const customer = this.customerAtCounter();
    if (!customer) return false;
    this.queue.shift();
    const used = new Set(this.customers.map((entry) => entry.spotIndex));
    let index = 0;
    while (used.has(index)) index++;
    customer.spotIndex = index;
    customer.waitSpot = new THREE.Vector3(1.75 + (index % 2) * .75, 0, 5.9 + Math.floor(index / 2) * .9);
    customer.state = 'AWAITING';
    this.updateQueueTargets();
    this.orders.activate(customer.order);
    this.ui.showToast(`Pedido #${customer.order.number} anotado: ${customer.order.recipe.name}.`);
    return true;
  }

  updateQueueTargets() {
    this.queue.forEach((customer, index) => {
      customer.queueIndex = index;
      customer.target = new THREE.Vector3(QUEUE_X, 0, QUEUE_FRONT_Z + index * QUEUE_SPACING);
      if (customer.state !== 'RECEIVING_ORDER') customer.state = 'WALKING_TO_QUEUE';
    });
  }

  updateIdlePose(customer, delta) {
    const idle = ['WAITING', 'ORDER_ACTIVE', 'RECEIVING_ORDER'].includes(customer.state);
    if (!idle) {
      if (customer.headBone) {
        customer.headBone.rotation.x = THREE.MathUtils.damp(customer.headBone.rotation.x, 0, 4, delta);
        customer.headBone.rotation.y = THREE.MathUtils.damp(customer.headBone.rotation.y, 0, 4, delta);
      }
      if (customer.armBone) customer.armBone.rotation.z = THREE.MathUtils.damp(customer.armBone.rotation.z, 0, 4, delta);
      return;
    }
    customer.idleTime += delta;
    const t = customer.idleTime * 1.5 + customer.idlePhase;
    customer.modelRoot.position.y = (customer.modelRoot.userData.baseY || 0) + Math.sin(t) * .006;
    if (customer.headBone && customer.state !== 'RECEIVING_ORDER') {
      customer.headBone.rotation.y = Math.sin(t * .55) * .055;
    }
    if (customer.armBone && ['WAITING', 'ORDER_ACTIVE'].includes(customer.state)) {
      const patienceRatio = customer.order.patienceMax > 0 ? customer.order.patience / customer.order.patienceMax : 1;
      const restless = patienceRatio < .28 ? .075 : patienceRatio < .55 ? .04 : .018;
      customer.armBone.rotation.z = Math.sin(t * (patienceRatio < .28 ? 2.7 : .7)) * restless;
    }
  }

  onOrderCompleted(order, result) {
    const customer = this.customers.find((entry) => entry.order.id === order.id);
    if (!customer) return;
    customer.state = 'RECEIVING_ORDER';
    customer.receiveTime = 0;
    customer.reaction = result.stars >= 4 ? 'happy' : result.stars <= 2 ? 'unhappy' : 'neutral';
    if (customer.reaction === 'happy' && customer.reactionAction) {
      customer.reactionAction.reset().fadeIn(.18).play();
      customer.activeAction?.fadeOut(.18);
      customer.activeAction = customer.reactionAction;
    }
    this.attachPizzaBox(customer);
  }

  attachPizzaBox(customer) {
    const box = new THREE.Group();
    box.name = 'Caixa de pizza recebida pelo cliente';
    const cardboard = new THREE.MeshStandardMaterial({ color: 0xc99a62, roughness: .93 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x9b673c, roughness: .92 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(.42, .055, .42), cardboard);
    base.position.y = 0;
    base.castShadow = true;
    box.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(.42, .025, .42), dark);
    lid.position.y = .042;
    box.add(lid);
    box.position.set(.28, .96, .16);
    customer.group.add(box);
    customer.carryBox = box;
  }

  beginExit(customer) {
    customer.state = 'WALKING_TO_EXIT';
    customer.route = [
      new THREE.Vector3(QUEUE_X, 0, 8.8),
      new THREE.Vector3(0, 0, 10.7),
      new THREE.Vector3(0, 0, 12.6),
      new THREE.Vector3(0, 0, 14.2),
      new THREE.Vector3(0, 0, 17.0),
      new THREE.Vector3(0, 0, 23.0),
      new THREE.Vector3(0, 0, 28.75),
      new THREE.Vector3(0, 0, 34.1),
      new THREE.Vector3(0, 0, 39.55),
    ];
    customer.routeIndex = 0;
    const index = this.queue.indexOf(customer);
    if (index >= 0) this.queue.splice(index, 1);
    this.updateQueueTargets();
  }

  removeCustomer(customer) {
    customer.disposed = true;
    if (customer.carryBox) {
      customer.group.remove(customer.carryBox);
      customer.carryBox.traverse((node) => {
        node.geometry?.dispose?.();
        if (node.material) {
          const materials = Array.isArray(node.material) ? node.material : [node.material];
          materials.forEach((material) => material.dispose?.());
        }
      });
      customer.carryBox = null;
    }
    customer.mixer?.stopAllAction();
    if (customer.mixer) customer.mixer.uncacheRoot(customer.modelRoot);
    if (customer.isFallback) {
      customer.modelRoot.traverse((node) => {
        node.geometry?.dispose?.();
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        materials.forEach((material) => material?.dispose?.());
      });
    }
    this.scene.remove(customer.group);
    const index = this.customers.indexOf(customer);
    if (index >= 0) this.customers.splice(index, 1);
  }

  getDoorPositions() {
    return this.customers.map((customer) => ({ x: customer.group.position.x, z: customer.group.position.z }));
  }

  dispose() {
    for (const customer of [...this.customers]) this.removeCustomer(customer);
    this.queue.length = 0;
    if (this.orders) this.orders.onComplete = null;
  }
}
