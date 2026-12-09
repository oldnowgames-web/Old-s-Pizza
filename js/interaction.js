import * as THREE from 'three';

/** Sistema de mira, seleção, manipulação e uso de ferramentas. */
export class InteractionSystem {
  constructor(camera, world, ui, domElement, pizzaPreparation) {
    this.camera = camera;
    this.world = world;
    this.scene = world.scene;
    this.pickups = world.pickups;
    this.interactables = world.interactables;
    this.placementSurfaces = world.placementSurfaces;
    this.ui = ui;
    this.domElement = domElement;
    this.pizza = pizzaPreparation;
    this.managementActionHandler = null;

    this.raycaster = new THREE.Raycaster();
    this.dropRaycaster = new THREE.Raycaster();
    this.pickupReach = 4.2;
    this.raycaster.far = this.pickupReach;
    this.center = new THREE.Vector2(0, 0);
    this.down = new THREE.Vector3(0, -1, 0);
    this.forward = new THREE.Vector3();
    this.currentPickup = null;
    this.currentStation = null;
    this.highlighted = null;
    this.held = null;
    this.heldDistance = 1.18;
    // Deslocamento livre da mão em relação ao centro da visão.
    this.heldOffsetX = 0;
    this.heldOffsetY = 0;
    this.heldRotation = 0;
    this.primaryDown = false;
    this.lastWorkLocal = null;
    this.heldStartTransform = null;
    this.lastHeldSafePosition = null;
    this.lastHeldSafeTransform = null;
    this.rollingAngle = 0;
    this.staticObstacles = null;
    this.cutterKick = 0;
    this.dropMarkerTimer = 0;
    this.dropInfo = null;
    this.lastHintToast = 0;
    this.dropMarker = this.createDropMarker();

    this.onKeyDown = (event) => {
      // Permite segurar as setas para mover o objeto continuamente; ações
      // como pegar, soltar e girar continuam sendo executadas só uma vez.
      if (this.held && this.handleHeldMovementKey(event)) return;
      if (event.repeat) return;
      if (event.code === 'KeyE') {
        const heldType = this.held?.userData.pickup?.type;
        if (heldType === 'pizzaPeel') {
          const carrying = this.pizza.dough.parent === this.held;
          const stillBaking = this.pizza.isInOven && this.pizza.bakeState === 'baking' && !this.pizza.ovenDoorOpen;
          if (this.isOvenFocused() && !stillBaking) this.pizza.handlePeelAtOven(this.held);
          else if (carrying) this.pizza.tryUnloadPizzaAtFinishingStation(this.held, this.camera);
          else if (this.pizza.canLoadOnPeel()) this.pizza.tryLoadPizzaOnPeel(this.held, this.camera);
          else this.dropItem();
        } else if (heldType === 'pizzaSlice') {
          if (this.currentStation?.userData?.interaction?.kind === 'pizzaBox' && this.pizza.placeSliceInBox(this.held)) {
            this.clearHeldReference();
          } else this.dropItem();
        } else if (heldType === 'deliveryBox') {
          if (this.currentStation?.userData?.interaction?.kind === 'serviceCounter') {
            if (this.pizza.deliverBox(this.held)) this.clearHeldReference();
          } else this.dropItem();
        } else if (this.held) {
          this.dropItem();
        } else if (this.currentPickup) {
          // Além do clique, E também recolhe o objeto que está sob a mira.
          this.pickUpItem(this.currentPickup);
        } else if (this.currentStation) {
          const data = this.currentStation.userData.interaction;
          if (data.kind === 'oven') this.pizza.toggleOvenDoor();
          else if (data.kind === 'pizzaBox') this.pizza.interactWithPizzaBox();
          else if (data.kind === 'customerGate') this.ui.showToast(this.world.toggleCustomerGate() ? 'Portinhola aberta. Pode passar para o salão.' : 'Portinhola fechada.');
          else if (data.kind === 'managementTerminal') { this.ui.nextDevice = 'pc'; this.managementActionHandler?.('open', 'overview'); }
          else if (data.kind === 'serviceCounter' && this.counterHandler?.()) { /* atendido */ }
          else if (data.kind === 'storageInventory') {
            this.ui.nextDevice = /geladeira|freezer|refrigerad|congelad/i.test(Object.values(data).join(' ')) ? 'fridge' : 'stock';
            this.managementActionHandler?.('open', 'inventory');
          }
          else if (data.kind === 'deliveryReceiving') this.managementActionHandler?.('receive');
          else this.ui.showToast(data.message);
        }
      }
      if (event.code === 'KeyR' && this.held && !['pizzaPeel', 'rollingPin'].includes(this.held.userData.pickup?.type)) this.rotateHeldItem();
      if (this.isOvenFocused() && event.code === 'BracketLeft') this.pizza.adjustOvenTemperature(-10);
      if (this.isOvenFocused() && event.code === 'BracketRight') this.pizza.adjustOvenTemperature(10);
    };

    this.onPointerDown = (event) => {
      if (event.button !== 0 || document.pointerLockElement !== this.domElement) return;
      event.preventDefault();
      if (this.held) {
        const type = this.held.userData.pickup?.type;
        if (type === 'pizzaCutter') {
          // Corte simplificado: um clique sobre a pizza gera uma linha completa
          // e centralizada. Não é necessário arrastar nem acertar as bordas.
          if (this.pizza.performNextCut(this.camera)) this.cutterKick = 1;
          return;
        }
        if (this.isWorkingTool(type)) {
          this.primaryDown = true;
          this.lastWorkLocal = null;
                this.ui.showToast(this.getToolStartMessage(this.held.userData.pickup));
        } else {
          const now = performance.now();
          if (now - this.lastHintToast > 2500) {
            this.lastHintToast = now;
            this.ui.showToast('Pressione E para soltar ou usar o objeto.');
          }
        }
      } else if (this.currentPickup) {
        this.pickUpItem(this.currentPickup);
        // O mesmo clique que pega o ingrediente já permite arrastar e preencher.
        this.primaryDown = this.isPaintTool(this.held?.userData.pickup?.type);
      }
    };

    this.onPointerUp = (event) => {
      if (event.button !== 0) return;
      const heldType = this.held?.userData.pickup?.type;
      if (heldType === 'rollingPin') this.pizza.finishRollStroke();
      this.primaryDown = false;
      this.lastWorkLocal = null;
      };

    this.onWheel = (event) => {
      if (!this.held || document.pointerLockElement !== this.domElement || this.primaryDown) return;
      event.preventDefault();
      const step = event.shiftKey ? .08 : .18;
      this.heldDistance = THREE.MathUtils.clamp(this.heldDistance + Math.sign(event.deltaY) * step, .55, 2.8);
    };

    // Enquanto o botão estiver pressionado, o ingrediente continua sendo aplicado.
    this.onPointerMove = (event) => {
      if (document.pointerLockElement !== this.domElement) return;
      if (!this.isPaintTool(this.held?.userData.pickup?.type)) return;
      this.primaryDown = (event.buttons & 1) === 1;
      if (!this.primaryDown) this.lastWorkLocal = null;
    };
    window.addEventListener('pointermove', this.onPointerMove);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('pointerup', this.onPointerUp);
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
  }

  setManagementActionHandler(handler) {
    this.managementActionHandler = typeof handler === 'function' ? handler : null;
  }

  isPaintTool(type) {
    return ['sauceBowl', 'cheeseBowl', 'toppingBowl'].includes(type);
  }

  isWorkingTool(type) {
    return ['rollingPin', 'sauceBowl', 'cheeseBowl', 'toppingBowl'].includes(type);
  }

  getToolStartMessage(pickup) {
    const type = pickup?.type;
    if (type === 'rollingPin') return 'Segure o clique e sacuda o rolo para cima e para baixo sobre a massa, fazendo passadas de ida e volta. Ficar parado não conta.';
    if (type === 'sauceBowl') return 'Espalhe o molho: mantenha o clique e passe por toda a massa.';
    if (type === 'cheeseBowl') return 'Adicione muçarela: mantenha o clique e distribua por toda a pizza.';
    return `Distribua ${pickup?.ingredientName || 'a cobertura'}: mantenha o clique e faça faixas por toda a pizza.`;
  }

  findRoot(object, key) {
    let node = object;
    while (node && !node.userData[key]) node = node.parent;
    return node || null;
  }

  isOvenFocused() {
    return this.currentStation?.userData?.interaction?.kind === 'oven';
  }

  setHighlight(object) {
    if (this.highlighted === object) return;
    if (this.highlighted) this.applyHighlight(this.highlighted, false);
    this.highlighted = object;
    if (this.highlighted) this.applyHighlight(this.highlighted, true);
  }

  applyHighlight(root, enabled) {
    root.traverse((node) => {
      if (!node.isMesh || !node.material) return;
      const isValid = (m) => (Array.isArray(m) ? m.length > 0 && m.every((x) => x?.isMaterial) : Boolean(m?.isMaterial));
      let cached = node.userData.pmHighlight;
      // Meshes clonados herdam um pmHighlight "serializado" (sem materiais reais).
      if (cached && !(isValid(cached.original) && isValid(cached.highlighted))) {
        delete node.userData.pmHighlight;
        cached = null;
      }
      if (!cached) {
        if (!isValid(node.material)) return;
        const original = node.material;
        const highlighted = Array.isArray(original)
          ? original.map((material) => this.makeHighlightMaterial(material))
          : this.makeHighlightMaterial(original);
        cached = { original, highlighted };
        node.userData.pmHighlight = cached;
      }
      node.material = enabled ? cached.highlighted : cached.original;
    });
  }

  makeHighlightMaterial(material) {
    const clone = material.clone();
    if (clone.emissive) {
      clone.emissive.set(0x8a3d0c);
      clone.emissiveIntensity = Math.max(clone.emissiveIntensity || 0, .32);
    }
    return clone;
  }

  update(delta = 1 / 60) {
    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.center, this.camera);
    this.raycaster.far = this.pickupReach;
    if (!this.held) this.hideDropMarker();

    if (this.held) {
      this.updateHeldOrUseTool(delta);
      this.updateDropMarker(delta);
      this.setHighlight(null);
      this.currentPickup = null;
      const stationHits = this.raycaster.intersectObjects(this.interactables.filter((station) => station.visible), true);
      this.currentStation = stationHits.length ? this.findRoot(stationHits[0].object, 'interaction') : null;
      this.ui.setCrosshairActive(Boolean(this.currentStation));
      const heldType = this.held.userData.pickup?.type;
      this.ui.showHeldItem(
        this.held.userData.pickup,
        this.currentStation?.userData?.interaction || null,
        heldType === 'pizzaPeel' && this.pizza.dough.parent === this.held,
      );
      this.ui.showOvenPanel(this.pizza.isInOven || this.currentStation?.userData?.interaction?.kind === 'oven');
      return;
    }

    const pickupHits = this.raycaster.intersectObjects(this.pickups, true);
    const stationHits = this.raycaster.intersectObjects(this.interactables.filter((station) => station.visible), true);
    this.currentPickup = pickupHits.length ? this.findRoot(pickupHits[0].object, 'pickup') : null;
    this.currentStation = stationHits.length ? this.findRoot(stationHits[0].object, 'interaction') : null;

    this.setHighlight(this.currentPickup);
    this.ui.setCrosshairActive(Boolean(this.currentPickup || this.currentStation));
    if (this.currentPickup) this.ui.showPickupInteraction(this.currentPickup.userData.pickup);
    else if (this.currentStation) this.ui.showInteraction(this.currentStation.userData.interaction);
    else this.ui.hideInteraction();
    this.ui.showOvenPanel(this.pizza.isInOven || this.currentStation?.userData?.interaction?.kind === 'oven');
  }

  updateHeldOrUseTool(delta = 1 / 60) {
    const pickup = this.held.userData.pickup;
    const type = pickup?.type;
    if (this.primaryDown && this.isWorkingTool(type)) {
      const hit = this.pizza.getAimHit(this.camera);
      // Ingredientes aceitam a mira um pouco além da borda (a pintura é limitada à
      // massa), para o arrasto não falhar nos cantos.
      const onDough = hit && (this.isPaintTool(type)
        ? this.pizza.toDoughLocal(hit.point).setY(0).length() <= this.pizza.baseRadius * 1.2
        : this.pizza.isInsideDough(hit.point));
      if (onDough) {
        const point = hit.point.clone();
        const localPoint = this.pizza.toDoughLocal(point);

        if (type === 'rollingPin') {
          // A massa só avança quando o rolo percorre a superfície para cima e
          // para baixo. O próprio deslocamento também gira o cilindro.
          this.camera.getWorldDirection(this.forward);
          this.forward.y = 0;
          this.forward.normalize();
          const rollPoint = this.pizza.toBoardLocal(point);
          const rollDelta = this.pizza.rollOnSurface(rollPoint, { x: this.forward.x, z: this.forward.z });
          if (Math.abs(rollDelta) > 0) this.rollingAngle += rollDelta / .065;
        } else {
          const movedEnough = !this.lastWorkLocal || localPoint.distanceTo(this.lastWorkLocal) > .025;
          if (movedEnough) {
            const from = this.lastWorkLocal || localPoint;
            if (type === 'sauceBowl') this.pizza.applySauceBetweenLocal(from, localPoint);
            else if (type === 'cheeseBowl') this.pizza.applyCheeseBetweenLocal(from, localPoint);
            else this.pizza.applyToppingBetweenLocal(from, localPoint, pickup.ingredientId);
          }
        }
        this.lastWorkLocal = localPoint.clone();

        const surfacePoint = this.pizza.getDoughPointAtBoardHit(point);
        if (type === 'rollingPin') {
          // O eixo do rolo permanece horizontal na tela: local X do modelo
          // acompanha o eixo direita/esquerda da câmera, mesmo ao olhar de lado.
          this.heldRotation = this.camera.rotation.y;
          this.held.rotation.set(this.rollingAngle, this.heldRotation, 0);
        } else {
          this.held.rotation.set(0, this.heldRotation, 0);
        }

        if (type === 'rollingPin') {
          // Durante o trabalho, o rolo segue o ponto mirado na massa. A colisão
          // usa o formato orientado do rolo (e não uma caixa grande alinhada ao
          // mundo), permitindo mover o utensílio por toda a superfície sem
          // fazê-lo atravessar a bancada ou outros objetos.
          const desiredRollPosition = this.held.position.clone();
          desiredRollPosition.x = surfacePoint.x;
          desiredRollPosition.z = surfacePoint.z;
          this.scene.updateMatrixWorld(true);
          const rollerBounds = new THREE.Box3().setFromObject(this.held);
          const bottomOffset = rollerBounds.min.y - this.held.position.y;
          desiredRollPosition.y = this.pizza.getDoughSurfaceY() + .004 - bottomOffset;
          const safeRollPosition = this.resolveRollingPinTarget(
            this.held,
            desiredRollPosition,
            { ignoreDough: true },
          );
          this.held.position.copy(safeRollPosition);
          this.scene.updateMatrixWorld(true);
          this.lastHeldSafePosition = this.held.position.clone();
          this.lastHeldSafeTransform = { position: this.held.position.clone(), rotation: this.held.rotation.clone() };
        } else {
          // As outras ferramentas mantêm o acompanhamento suave com colisão
          // deslizante da versão 0.4.3.
          this.scene.updateMatrixWorld(true);
          const currentBounds = new THREE.Box3().setFromObject(this.held);
          const bottomOffset = currentBounds.min.y - this.held.position.y;
          const desiredToolPosition = new THREE.Vector3(
            surfacePoint.x,
            this.pizza.getDoughSurfaceY() + .045 - bottomOffset,
            surfacePoint.z,
          );
          const safeToolPosition = this.resolveHeldTarget(this.held, desiredToolPosition, { ignoreDough: true });
          this.held.position.copy(safeToolPosition);
          this.scene.updateMatrixWorld(true);
          this.lastHeldSafePosition = this.held.position.clone();
          this.lastHeldSafeTransform = { position: this.held.position.clone(), rotation: this.held.rotation.clone() };
        }
        return;
      }
      this.lastWorkLocal = null;
      if (type === 'rollingPin') this.pizza.breakRollStroke();
    }
    this.updateHeldItem(delta);
  }

  pickUpItem(item) {
    if (!item?.userData?.pickup || this.held) return;
    // Fatias são filhas do grupo da pizza até serem recolhidas. Desanexá-las
    // preservando a transformação mundial faz o sistema de mão funcionar igual
    // aos demais utensílios.
    if (item.userData.pickup.type === 'pizzaSlice' && item.parent !== this.scene) {
      this.scene.attach(item);
    }
    this.held = item;
    this.heldStartTransform = { position: item.position.clone(), rotation: item.rotation.clone() };
    this.lastHeldSafePosition = item.position.clone();
    this.lastHeldSafeTransform = { position: item.position.clone(), rotation: item.rotation.clone() };
    this.heldDistance = THREE.MathUtils.clamp(item.userData.pickup.holdDistance || 1.0, .55, 2.8);
    this.heldOffsetX = 0;
    this.heldOffsetY = 0;
    // Ao pegar o rolo, alinhe o cilindro da esquerda para a direita
    // da visão do jogador, com um pegador em cada extremidade.
    this.heldRotation = item.userData.pickup.type === 'rollingPin'
      ? this.camera.rotation.y
      : item.rotation.y;
    if (item.userData.pickup.type === 'rollingPin') {
      this.rollingAngle = item.rotation.x;
      item.rotation.set(this.rollingAngle, this.heldRotation, 0);
    }
    this.primaryDown = false;
    this.lastWorkLocal = null;
    this.currentPickup = null;
    this.setHighlight(null);
    this.ui.showToast(`${item.userData.pickup.name} na mão. Use as setas para ajustar a posição, scroll para aproximar/afastar e E para soltar.`);
    this.updateHeldItem();
  }

  handleHeldMovementKey(event) {
    const nudge = event.shiftKey ? .18 : .10;
    let handled = true;
    switch (event.code) {
      case 'ArrowLeft': this.heldOffsetX = THREE.MathUtils.clamp(this.heldOffsetX - nudge, -.9, .9); break;
      case 'ArrowRight': this.heldOffsetX = THREE.MathUtils.clamp(this.heldOffsetX + nudge, -.9, .9); break;
      case 'ArrowUp': this.heldOffsetY = THREE.MathUtils.clamp(this.heldOffsetY + nudge, -.75, .75); break;
      case 'ArrowDown': this.heldOffsetY = THREE.MathUtils.clamp(this.heldOffsetY - nudge, -.75, .75); break;
      case 'PageUp': this.heldDistance = THREE.MathUtils.clamp(this.heldDistance - .14, .55, 2.8); break;
      case 'PageDown': this.heldDistance = THREE.MathUtils.clamp(this.heldDistance + .14, .55, 2.8); break;
      case 'Home':
        this.heldOffsetX = 0;
        this.heldOffsetY = 0;
        this.heldDistance = THREE.MathUtils.clamp(this.held.userData.pickup?.holdDistance || 1.0, .55, 2.8);
        break;
      default: handled = false;
    }
    if (handled) {
      event.preventDefault();
      if (!event.repeat) {
        if (event.code !== 'Home') this.ui.showToast('Posição do objeto ajustada. Use Shift + setas para movimentos maiores.');
        else this.ui.showToast('Posição do objeto centralizada.');
      }
    }
    return handled;
  }

  getHeldBoundsInfo(item) {
    this.scene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(item);
    if (bounds.isEmpty()) {
      return { half: new THREE.Vector3(.12, .12, .12), offset: new THREE.Vector3(), bottomOffset: -.12 };
    }
    const half = bounds.getSize(new THREE.Vector3()).multiplyScalar(.5);
    const center = bounds.getCenter(new THREE.Vector3());
    const offset = center.sub(item.position);
    return { half, offset, bottomOffset: bounds.min.y - item.position.y };
  }

  getBoundsAtPosition(item, position) {
    this.scene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(item);
    return bounds.translate(position.clone().sub(item.position));
  }

  boxesOverlap(a, b, epsilon = .003) {
    return a.max.x > b.min.x + epsilon && a.min.x < b.max.x - epsilon
      && a.max.y > b.min.y + epsilon && a.min.y < b.max.y - epsilon
      && a.max.z > b.min.z + epsilon && a.min.z < b.max.z - epsilon;
  }

  overlapVolume(a, b) {
    const x = Math.max(0, Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x));
    const y = Math.max(0, Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y));
    const z = Math.max(0, Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z));
    return x * y * z;
  }

  isDescendantOf(object, ancestor) {
    let parent = object?.parent;
    while (parent) {
      if (parent === ancestor) return true;
      parent = parent.parent;
    }
    return false;
  }

  getStaticObstacles() {
    // Os colisores do cenário não se movem: monta as caixas uma única vez.
    const revision = this.world.colliderRevision || 0;
    if (!this.staticObstacles || this.staticObstaclesRevision !== revision) {
      this.staticObstacles = (this.world.colliders || []).filter((collider) => collider.active !== false && !collider.dynamic).map((collider) => ({
        box: new THREE.Box3(
          new THREE.Vector3(collider.minX, collider.minY ?? 0, collider.minZ),
          new THREE.Vector3(collider.maxX, collider.maxY ?? 2.6, collider.maxZ),
        ),
        name: collider.name || 'móvel',
      }));
      this.staticObstaclesRevision = revision;
    }
    return this.staticObstacles;
  }

  getHeldObstacleBoxes(item, checkOtherPickups = true, ignoreDough = false) {
    const obstacles = [...this.getStaticObstacles()];

    if (checkOtherPickups) {
      for (const other of this.pickups) {
        if (!other || other === item || !other.visible || !other.parent || this.isDescendantOf(other, item)) continue;
        if (ignoreDough && other === this.pizza.dough) continue;
        other.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(other);
        if (!bounds.isEmpty()) obstacles.push({ box: bounds, name: other.name || 'objeto' });
      }
    }
    return obstacles;
  }

  canMoveBounds(candidateBounds, previousBounds, obstacles) {
    // Limites físicos da cozinha.
    if (candidateBounds.min.y < .012 || candidateBounds.max.y > 3.32) return false;
    if (candidateBounds.min.x < -4.88 || candidateBounds.max.x > 4.88
      || candidateBounds.min.z < -3.88 || candidateBounds.max.z > 3.88) return false;

    for (const obstacle of obstacles) {
      const box = obstacle.box || obstacle;
      if (!this.boxesOverlap(candidateBounds, box)) continue;

      // Se o objeto já estava ligeiramente encaixado em uma superfície (por
      // exemplo, ao ser pego de cima de uma bancada), permite que ele saia.
      // Nunca permite aumentar a penetração nem deslizar dentro do obstáculo.
      const previousOverlap = this.overlapVolume(previousBounds, box);
      const nextOverlap = this.overlapVolume(candidateBounds, box);
      if (previousOverlap > 0 && nextOverlap < previousOverlap - 1e-8) continue;
      return false;
    }
    return true;
  }

  moveAxisWithSlide(item, position, bounds, axis, amount, obstacles) {
    if (Math.abs(amount) < 1e-5) return { position, bounds };
    const maxStep = .012;
    const steps = Math.max(1, Math.ceil(Math.abs(amount) / maxStep));
    const stepAmount = amount / steps;
    let moved = 0;

    for (let i = 0; i < steps; i++) {
      const remaining = amount - moved;
      const increment = Math.abs(remaining) < maxStep ? remaining : stepAmount;
      const shift = new THREE.Vector3();
      shift[axis] = increment;
      const candidateBounds = bounds.clone().translate(shift);

      if (this.canMoveBounds(candidateBounds, bounds, obstacles)) {
        position.add(shift);
        bounds = candidateBounds;
        moved += increment;
        continue;
      }

      // Encontra a posição mais próxima possível do obstáculo. Isso evita
      // saltos e deixa o objeto encostar/deslizar pela lateral da superfície.
      let low = 0;
      let high = increment;
      for (let iteration = 0; iteration < 9; iteration++) {
        const middle = (low + high) * .5;
        const testShift = new THREE.Vector3();
        testShift[axis] = middle;
        const testBounds = bounds.clone().translate(testShift);
        if (this.canMoveBounds(testBounds, bounds, obstacles)) low = middle;
        else high = middle;
      }
      if (Math.abs(low) > 1e-5) {
        const safeShift = new THREE.Vector3();
        safeShift[axis] = low;
        position.add(safeShift);
        bounds.translate(safeShift);
      }
      break; // Este eixo encontrou um obstáculo; os outros ainda podem deslizar.
    }
    return { position, bounds };
  }

  // Forma simplificada orientada do rolo: uma caixa longa alinhada ao seu
  // próprio eixo. Isso evita que a AABB grande do rolo horizontal bloqueie o
  // movimento em locais onde o modelo real ainda tem espaço para passar.
  getRollingPinShape(item, position = item.position) {
    item.updateMatrixWorld(true);
    const yaw = item.rotation.y;
    const axisLong = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
    const axisSide = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
    const centerOffset = new THREE.Vector3(0, .075, 0).applyQuaternion(item.quaternion);
    return {
      center: position.clone().add(centerOffset),
      axisLong,
      axisSide,
      halfLong: .475,
      halfSide: .071,
      halfHeight: .072,
    };
  }

  rollingPinAabbPenetration(shape, box) {
    const boxCenter = box.getCenter(new THREE.Vector3());
    const boxHalf = box.getSize(new THREE.Vector3()).multiplyScalar(.5);
    const dx = shape.center.x - boxCenter.x;
    const dy = shape.center.y - boxCenter.y;
    const dz = shape.center.z - boxCenter.z;
    const axes = [
      { x: 1, z: 0 },
      { x: 0, z: 1 },
      { x: shape.axisLong.x, z: shape.axisLong.z },
      { x: shape.axisSide.x, z: shape.axisSide.z },
    ];
    const verticalOverlap = shape.halfHeight + boxHalf.y - Math.abs(dy);
    if (verticalOverlap <= .002) return 0;

    let minOverlap = verticalOverlap;
    for (const axis of axes) {
      const distance = Math.abs(dx * axis.x + dz * axis.z);
      const aabbRadius = boxHalf.x * Math.abs(axis.x) + boxHalf.z * Math.abs(axis.z);
      const rollRadius = shape.halfLong * Math.abs(axis.x * shape.axisLong.x + axis.z * shape.axisLong.z)
        + shape.halfSide * Math.abs(axis.x * shape.axisSide.x + axis.z * shape.axisSide.z);
      const overlap = aabbRadius + rollRadius - distance;
      if (overlap <= .002) return 0;
      minOverlap = Math.min(minOverlap, overlap);
    }
    return minOverlap;
  }

  isRollingPinPositionBlocked(item, position, obstacles, previousPosition = null) {
    const shape = this.getRollingPinShape(item, position);
    const extentX = Math.abs(shape.axisLong.x) * shape.halfLong + Math.abs(shape.axisSide.x) * shape.halfSide;
    const extentZ = Math.abs(shape.axisLong.z) * shape.halfLong + Math.abs(shape.axisSide.z) * shape.halfSide;
    if (shape.center.y - shape.halfHeight < .012 || shape.center.y + shape.halfHeight > 3.32
      || shape.center.x - extentX < -4.88 || shape.center.x + extentX > 4.88
      || shape.center.z - extentZ < -3.88 || shape.center.z + extentZ > 3.88) return true;

    const previousShape = previousPosition ? this.getRollingPinShape(item, previousPosition) : null;
    for (const obstacle of obstacles) {
      const box = obstacle.box || obstacle;
      const penetration = this.rollingPinAabbPenetration(shape, box);
      if (penetration <= .002) continue;
      // Quando o rolo é apanhado de cima de uma superfície, permite que saia
      // do contato inicial e deslize tangencialmente, mas nunca que aprofunde
      // a interseção com o obstáculo.
      const previousPenetration = previousShape ? this.rollingPinAabbPenetration(previousShape, box) : 0;
      if (previousPenetration > .002 && penetration <= previousPenetration + .0015) continue;
      return true;
    }
    return false;
  }

  resolveRollingPinTarget(item, target, options = {}) {
    this.scene.updateMatrixWorld(true);
    const start = item.position.clone();
    const position = start.clone();
    const obstacles = this.getHeldObstacleBoxes(item, true, options.ignoreDough === true);
    const delta = target.clone().sub(start);
    const distance = delta.length();
    const steps = Math.max(1, Math.ceil(distance / .022));

    for (let step = 1; step <= steps; step++) {
      const fraction = step / steps;
      const desired = start.clone().addScaledVector(delta, fraction);
      const move = desired.clone().sub(position);
      const candidate = position.clone().add(move);
      if (!this.isRollingPinPositionBlocked(item, candidate, obstacles, position)) {
        position.copy(candidate);
        continue;
      }

      // Encostou em um obstáculo: testa os três eixos separadamente para
      // deslizar pela lateral ou por cima/baixo em vez de congelar o objeto.
      const axisOrder = ['x', 'z', 'y'].sort((a, b) => Math.abs(move[b]) - Math.abs(move[a]));
      for (const axis of axisOrder) {
        const slide = position.clone();
        slide[axis] += move[axis];
        if (!this.isRollingPinPositionBlocked(item, slide, obstacles, position)) position.copy(slide);
      }
    }
    return position;
  }

  resolveHeldTarget(item, target, options = {}) {
    this.scene.updateMatrixWorld(true);
    const position = item.position.clone();
    let bounds = new THREE.Box3().setFromObject(item);
    if (bounds.isEmpty()) return position;

    const obstacles = this.getHeldObstacleBoxes(item, true, options.ignoreDough === true);
    const delta = target.clone().sub(position);

    // Resolve os eixos separadamente. Se a frente do objeto bater num balcão,
    // o movimento lateral continua, fazendo-o deslizar pela borda em vez de
    // congelar no primeiro ponto de contato.
    const axes = ['x', 'z', 'y'].sort((a, b) => Math.abs(delta[b]) - Math.abs(delta[a]));
    for (const axis of axes) {
      const result = this.moveAxisWithSlide(item, position, bounds, axis, delta[axis], obstacles);
      bounds = result.bounds;
    }
    return position;
  }

  updateHeldItem(delta = 1 / 60) {
    if (!this.held) return;
    const isRollingPin = this.held.userData.pickup?.type === 'rollingPin';
    if (isRollingPin) {
      // O eixo comprido continua horizontal em relação à visão do jogador.
      // Antes de mover, tenta aplicar o novo ângulo; se ele atravessar algo,
      // conserva o último ângulo livre e continua permitindo o deslocamento.
      const previousYaw = this.heldRotation;
      const previousRotation = this.held.rotation.clone();
      this.heldRotation = this.camera.rotation.y;
      this.held.rotation.y = this.heldRotation;
      this.scene.updateMatrixWorld(true);
      const rotationBlocked = this.isRollingPinPositionBlocked(
        this.held,
        this.held.position,
        this.getHeldObstacleBoxes(this.held, true, false),
      );
      if (rotationBlocked) {
        this.heldRotation = previousYaw;
        this.held.rotation.copy(previousRotation);
      }
    } else {
      this.held.rotation.y = this.heldRotation;
    }

    this.camera.getWorldDirection(this.forward);
    const cameraRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    const cameraUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    const target = this.camera.position.clone()
      .addScaledVector(this.forward, this.heldDistance)
      .addScaledVector(cameraRight, this.heldOffsetX)
      .addScaledVector(cameraUp, this.heldOffsetY)
      .add(new THREE.Vector3(0, isRollingPin ? -.22 : -.28, 0));

    // Resposta mais imediata: o utensílio acompanha a mão sem parecer preso
    // a uma mola lenta. A suavização restante evita tremores entre quadros.
    const followSpeed = isRollingPin ? 54 : 46;
    const follow = 1 - Math.exp(-Math.min(delta, .05) * followSpeed);
    const smoothedTarget = this.held.position.clone().lerp(target, follow);
    const safeTarget = isRollingPin
      ? this.resolveRollingPinTarget(this.held, smoothedTarget)
      : this.resolveHeldTarget(this.held, smoothedTarget);
    this.held.position.copy(safeTarget);
    this.scene.updateMatrixWorld(true);

    if (isRollingPin) {
      const obstacles = this.getHeldObstacleBoxes(this.held, true, false);
      if (!this.isRollingPinPositionBlocked(this.held, this.held.position, obstacles)) {
        this.lastHeldSafePosition = this.held.position.clone();
        this.lastHeldSafeTransform = { position: this.held.position.clone(), rotation: this.held.rotation.clone() };
      }
    } else {
      const actualBounds = new THREE.Box3().setFromObject(this.held);
      if (!this.isHeldBoundsBlocked(actualBounds, this.held, true, false)) {
        this.lastHeldSafePosition = this.held.position.clone();
        this.lastHeldSafeTransform = { position: this.held.position.clone(), rotation: this.held.rotation.clone() };
      }
    }
    if (this.held.userData.pickup?.type === 'pizzaCutter') this.animateCutter(delta);
  }

  getDropTarget() {
    this.camera.getWorldDirection(this.forward);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    return this.camera.position.clone()
      .addScaledVector(this.forward, this.heldDistance)
      .addScaledVector(right, this.heldOffsetX);
  }

  getSafeDropPosition(item, desiredX, desiredZ) {
    this.scene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(item);
    const bottomOffset = bounds.min.y - item.position.y;
    const candidates = [{ x: desiredX, z: desiredZ, ring: 0 }];
    for (let ring = 1; ring <= 4; ring++) {
      const radius = ring * .24;
      for (let step = 0; step < 12; step++) {
        const angle = (step / 12) * Math.PI * 2;
        candidates.push({ x: desiredX + Math.cos(angle) * radius, z: desiredZ + Math.sin(angle) * radius, ring });
      }
    }

    // Caixas de colisão calculadas uma só vez por tentativa de soltar.
    const blockers = this.getStaticObstacles().map((o) => o.box);
    for (const other of this.pickups) {
      if (!other || other === item || !other.visible || !other.parent || this.isDescendantOf(other, item)) continue;
      other.updateMatrixWorld(true);
      const otherBounds = new THREE.Box3().setFromObject(other);
      if (!otherBounds.isEmpty()) blockers.push(otherBounds);
    }
    // A caixa de pizza aberta não é um pickup: impede soltar utensílios dentro dela.
    const pizzaBox = this.world.pizzaBox;
    if (pizzaBox && pizzaBox !== item && pizzaBox.visible && !this.pickups.includes(pizzaBox)) {
      blockers.push(new THREE.Box3(
        new THREE.Vector3(pizzaBox.position.x - .5, pizzaBox.position.y, pizzaBox.position.z - .5),
        new THREE.Vector3(pizzaBox.position.x + .5, pizzaBox.position.y + .17, pizzaBox.position.z + .5),
      ));
    }

    const down = new THREE.Vector3(0, -1, 0);
    const origin = new THREE.Vector3();
    for (const candidate of candidates) {
      const x = THREE.MathUtils.clamp(candidate.x, -4.45, 4.45);
      const z = THREE.MathUtils.clamp(candidate.z, -3.45, 3.45);
      origin.set(x, 5, z);
      this.dropRaycaster.set(origin, down);
      this.dropRaycaster.far = 6;
      const hits = this.dropRaycaster.intersectObjects(this.placementSurfaces, false);
      const surfaceY = hits.length ? hits[0].point.y : 0;
      const y = surfaceY - bottomOffset + .008;

      const proposedBounds = bounds.clone().translate(new THREE.Vector3(
        x - item.position.x,
        y - item.position.y,
        z - item.position.z,
      ));
      if (blockers.some((box) => proposedBounds.intersectsBox(box))) continue;
      const result = new THREE.Vector3(x, y, z);
      result.surfaceY = surfaceY;
      result.relocated = candidate.ring > 0;
      return result;
    }
    return null;
  }

  createDropMarker() {
    const group = new THREE.Group();
    group.name = 'Marcador de colocação';
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x6fe08a, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide });
    const discMaterial = new THREE.MeshBasicMaterial({ color: 0x6fe08a, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), ringMaterial);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(.9, 48), discMaterial);
    ring.rotation.x = disc.rotation.x = -Math.PI / 2;
    group.add(disc, ring);
    group.renderOrder = 10;
    group.visible = false;
    group.userData = { ringMaterial, discMaterial };
    this.scene.add(group);
    return group;
  }

  hideDropMarker() {
    if (this.dropMarker) this.dropMarker.visible = false;
    this.dropInfo = null;
  }

  updateDropMarker(delta) {
    const marker = this.dropMarker;
    if (!this.held || this.primaryDown) { marker.visible = false; return; }
    this.dropMarkerTimer -= delta;
    if (this.dropMarkerTimer <= 0 || !this.dropInfo) {
      this.dropMarkerTimer = .08;
      const target = this.getDropTarget();
      const pos = this.getSafeDropPosition(this.held, target.x, target.z);
      const size = new THREE.Box3().setFromObject(this.held).getSize(new THREE.Vector3());
      this.dropInfo = { pos, radius: THREE.MathUtils.clamp(Math.max(size.x, size.z) * .5, .09, .5) };
    }
    const { pos, radius } = this.dropInfo;
    if (!pos) { marker.visible = false; return; }
    marker.visible = true;
    marker.position.set(pos.x, pos.surfaceY + .012, pos.z);
    marker.scale.set(radius, 1, radius);
    const color = pos.relocated ? 0xffc14d : 0x6fe08a;
    marker.userData.ringMaterial.color.setHex(color);
    marker.userData.discMaterial.color.setHex(color);
    const pulse = .5 + .5 * Math.sin(performance.now() * .006);
    marker.userData.ringMaterial.opacity = .55 + pulse * .35;
  }

  animateCutter(delta) {
    const wheel = this.held.userData.wheel;
    this.cutterKick = Math.max(0, this.cutterKick - delta * 3.2);
    this.held.rotation.x = -Math.sin(this.cutterKick * Math.PI) * .45;
    if (wheel && this.cutterKick > 0) wheel.rotation.y += delta * 22;
  }

  isHeldBoundsBlocked(bounds, item, checkOtherPickups = true, ignoreDough = false) {
    const obstacles = this.getHeldObstacleBoxes(item, checkOtherPickups, ignoreDough);
    if (bounds.min.y < .012 || bounds.max.y > 3.32
      || bounds.min.x < -4.88 || bounds.max.x > 4.88
      || bounds.min.z < -3.88 || bounds.max.z > 3.88) return true;
    return obstacles.some((obstacle) => this.boxesOverlap(bounds, obstacle.box));
  }

  rotateHeldItem() {
    if (!this.held) return;
    const previousRotation = this.held.rotation.clone();
    const previousYaw = this.heldRotation;
    const nextYaw = previousYaw + Math.PI / 8;
    const steps = 8;
    let blocked = false;

    // Verifica a rotação em pequenos incrementos, não apenas no ângulo final.
    for (let i = 1; i <= steps; i++) {
      this.held.rotation.y = THREE.MathUtils.lerp(previousYaw, nextYaw, i / steps);
      this.scene.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(this.held);
      if (this.isHeldBoundsBlocked(bounds, this.held, true, false)) {
        blocked = true;
        break;
      }
    }

    if (blocked) {
      this.heldRotation = previousYaw;
      this.held.rotation.copy(previousRotation);
      this.ui.showToast('Sem espaço para girar o objeto aqui. Afaste-o dos móveis primeiro.');
    } else {
      this.heldRotation = nextYaw;
      this.lastHeldSafePosition = this.held.position.clone();
      this.lastHeldSafeTransform = { position: this.held.position.clone(), rotation: this.held.rotation.clone() };
    }
  }


  clearHeldReference() {
    this.held = null;
    this.heldStartTransform = null;
    this.lastHeldSafePosition = null;
    this.lastHeldSafeTransform = null;
    this.primaryDown = false;
    this.lastWorkLocal = null;
    this.hideDropMarker();
    this.ui.hideInteraction();
  }

  dropItem() {
    if (!this.held) return;
    const item = this.held;
    if (item.userData.pickup?.type === 'rollingPin') this.pizza.finishRollStroke();
    this.primaryDown = false;
    this.lastWorkLocal = null;
    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(this.forward);
    if (item.userData.pickup?.type === 'pizzaCutter') item.rotation.x = 0;
    const target = this.getDropTarget();
    const safePosition = this.getSafeDropPosition(item, target.x, target.z);

    if (safePosition) {
      item.position.copy(safePosition);
      item.rotation.y = this.heldRotation;
      this.ui.showToast(safePosition.relocated
        ? `${item.userData.pickup.name} colocado no espaço livre mais próximo.`
        : `${item.userData.pickup.name} colocado.`);
    } else {
      // Se não houver espaço, devolve o objeto ao ponto em que foi recolhido.
      if (this.heldStartTransform) {
        item.position.copy(this.heldStartTransform.position);
        item.rotation.copy(this.heldStartTransform.rotation);
      }
      this.ui.showToast('Não há espaço livre nesse local. O objeto voltou para sua posição anterior.');
    }

    this.held = null;
    this.heldStartTransform = null;
    this.lastHeldSafePosition = null;
    this.lastHeldSafeTransform = null;
    this.hideDropMarker();
    this.ui.hideInteraction();
  }

  clear() {
    if (this.held?.userData.pickup?.type === 'rollingPin') this.pizza.breakRollStroke();
    this.primaryDown = false;
    this.lastWorkLocal = null;
    this.currentPickup = null;
    this.currentStation = null;
    this.setHighlight(null);
    this.ui.hideInteraction();
  }

  dispose() {
    this.clear();
    if (this.held) this.dropItem();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.domElement.removeEventListener('wheel', this.onWheel);
  }
}
