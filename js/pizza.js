import * as THREE from 'three';

/**
 * Sistema de fabricação e cozimento da pizza — versão 0.4.
 * As coberturas são peças 3D individuais e a área preenchida é calculada por células.
 */
export class PizzaPreparation {
  constructor(world, ui) {
    this.world = world;
    this.ui = ui;
    this.scene = world.scene;
    this.dough = world.pizzaDough;
    this.board = world.pizzaBoard;
    this.finishAnchor = world.finishingAnchor;
    this.pizzaBox = world.pizzaBox;
    this.pizzaBoxLid = world.pizzaBoxLid;
    this.pizzaBoxHolder = world.pizzaBoxHolder;
    this.baseRadius = .29;
    // Área útil interna ao aro: ingredientes e molho nunca podem ultrapassar este raio.
    this.crustInnerRadius = .246;
    this.fillRadius = this.crustInnerRadius - .011;
    this.surfaceY = .044;
    this.sauceStampRadius = .105;
    this.gridSize = 13;
    this.cells = this.createCells();
    this.rollMask = new Set();
    this.sauceMask = new Set();
    this.cheeseMask = new Set();
    this.toppingMask = new Set();
    // Pincéis mais largos tornam o preenchimento completo mais acessível.
    this.rollingRadius = .18;
    this.sauceRadius = .105;
    this.cheeseRadius = .105;
    this.toppingRadius = .108;
    this.rollEffort = 0;
    this.rollCompletedTravel = 0;
    this.rollStrokeTravel = 0;
    this.rollDirection = 0;
    this.rollDirectionChanges = 0;
    this.rollLastPoint = null;
    this.rollMinimumStroke = .20;
    this.rollTravelRequired = 1.28;
    this.raycaster = new THREE.Raycaster();
    this.center = new THREE.Vector2(0, 0);
    this.lastStage = 'raw';
    this.sauceStampCount = 0;
    this.cheeseStampCount = 0;
    this.toppingStampCount = 0;
    this.toppingPieceCount = 0;
    this.isInOven = false;
    this.bakeProgress = 0;
    this.bakeState = 'raw';
    this.bakeDuration = 27;
    this.ovenTempTarget = 230;
    this.ovenTempCurrent = 230;
    this.ovenDoorOpen = false;
    this.ovenStatusMessage = 'FORNO AQUECIDO';

    // Fluxo de finalização da versão 0.5.
    this.isOnFinishingBoard = false;
    this.selectedSliceCount = 8;
    this.cutLines = [];
    this.cutSlices = [];
    this.cutRoot = null;
    this.cutRootScale = new THREE.Vector3(1, 1, 1);
    this.sliceSpreadTime = 1;
    this.packedSliceIndices = new Set();
    this.boxClosed = false;
    this.boxLidTarget = -1.92;
    this.boxPickupRegistered = false;
    this.deliveryComplete = false;
    this.cutMarkMaterial = new THREE.MeshStandardMaterial({ color: 0x70432b, roughness: .96 });

    this.sauceMaterial = new THREE.MeshStandardMaterial({ color: 0xb52f23, roughness: .43, side: THREE.DoubleSide });
    this.cheeseMaterial = new THREE.MeshStandardMaterial({ color: 0xf3dfa5, roughness: .82 });
    this.sauceGeometry = new THREE.CircleGeometry(this.sauceStampRadius, 22);
    // Muçarela em fios/pedaços baixos, para não parecer cubos altos sobre a massa.
    this.cheeseGeometry = new THREE.CylinderGeometry(.0045, .006, .014, 6);
    this.toppingMaterials = {
      pepperoni: new THREE.MeshStandardMaterial({ color: 0xa92e23, roughness: .67 }),
      calabresa: new THREE.MeshStandardMaterial({ color: 0x8f3327, roughness: .72 }),
      mushroom: new THREE.MeshStandardMaterial({ color: 0xd7c2a2, roughness: .84 }),
      olive: new THREE.MeshStandardMaterial({ color: 0x272b1d, roughness: .55 }),
      pepper: new THREE.MeshStandardMaterial({ color: 0x4f873e, roughness: .68 }),
      bacon: new THREE.MeshStandardMaterial({ color: 0xb95d48, roughness: .7 }),
      mushroomStem: new THREE.MeshStandardMaterial({ color: 0xe9ddc7, roughness: .9 }),
      baconFat: new THREE.MeshStandardMaterial({ color: 0xe8c9a6, roughness: .84 }),
    };
    this.updateUI();
    this.updateOvenUI();
  }

  createCells() {
    const cells = [];
    const limit = this.fillRadius;
    const step = (limit * 2) / this.gridSize;
    for (let z = 0; z < this.gridSize; z++) {
      for (let x = 0; x < this.gridSize; x++) {
        const px = -limit + step * (x + .5);
        const pz = -limit + step * (z + .5);
        if (px * px + pz * pz <= limit * limit) cells.push({ id: `${x}:${z}`, x: px, z: pz });
      }
    }
    return cells;
  }

  getAimHit(camera) {
    if (!this.board || !camera || this.isInOven) return null;
    this.scene.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.center, camera);
    this.raycaster.far = 5.5;
    const hits = this.raycaster.intersectObject(this.board, false);
    return hits.length ? hits[0] : null;
  }

  toDoughLocal(worldPoint) {
    this.dough.updateMatrixWorld(true);
    return this.dough.worldToLocal(worldPoint.clone());
  }

  toBoardLocal(worldPoint) {
    this.board.updateMatrixWorld(true);
    return this.board.worldToLocal(worldPoint.clone());
  }

  isInsideDough(worldPoint) {
    if (!worldPoint || !this.dough || this.isInOven) return false;
    const local = this.toDoughLocal(worldPoint);
    const radius = this.baseRadius * .92;
    return local.x * local.x + local.z * local.z <= radius * radius;
  }

  getDoughSurfaceY() {
    this.dough.updateMatrixWorld(true);
    return this.dough.localToWorld(new THREE.Vector3(0, this.surfaceY, 0)).y;
  }

  getDoughPointAtBoardHit(hitPoint) {
    const local = this.toDoughLocal(hitPoint);
    return this.dough.localToWorld(new THREE.Vector3(local.x, this.surfaceY + .001, local.z));
  }

  clampPointToPizza(point, maxRadius) {
    const safe = point.clone();
    const distance = Math.hypot(safe.x, safe.z);
    if (distance > maxRadius && distance > 1e-6) {
      const scale = maxRadius / distance;
      safe.x *= scale;
      safe.z *= scale;
    }
    return safe;
  }

  getToppingFootprint(type) {
    // Raio externo aproximado de cada modelo, incluindo detalhes laterais.
    return ({ pepperoni: .041, calabresa: .041, mushroom: .036, olive: .028, pepper: .037, bacon: .039 })[type] || .041;
  }

  markCellsAlongSegment(mask, a, b, radius) {
    if (!a || !b) return;
    for (const cell of this.cells) {
      if (distanceToSegmentSquared(cell.x, cell.z, a.x, a.z, b.x, b.z) <= radius * radius) mask.add(cell.id);
    }
  }

  rollOnSurface(point, axis = { x: 0, z: 1 }) {
    if (!point || this.isInOven) return 0;

    // O eixo acompanha a direção horizontal da câmera: mover o mouse para cima
    // e para baixo na tela faz o rolo ir e voltar sobre a superfície da massa.
    if (!this.rollLastPoint) {
      this.rollLastPoint = point.clone();
      return 0;
    }

    const dx = point.x - this.rollLastPoint.x;
    const dz = point.z - this.rollLastPoint.z;
    this.rollLastPoint.copy(point);

    const axisLength = Math.hypot(axis.x || 0, axis.z || 0) || 1;
    const axisX = (axis.x || 0) / axisLength;
    const axisZ = (axis.z || 0) / axisLength;
    const along = dx * axisX + dz * axisZ;
    const sideways = -dx * axisZ + dz * axisX;

    // Ignora tremores mínimos e deslocamentos laterais à passada de vai e volta.
    if (Math.abs(along) < .004 || Math.abs(along) < Math.abs(sideways) * .82) return 0;

    const direction = Math.sign(along);
    if (this.rollDirection && direction !== this.rollDirection) {
      if (this.rollStrokeTravel >= this.rollMinimumStroke) {
        this.rollCompletedTravel += this.rollStrokeTravel;
        this.rollDirectionChanges++;
      }
      this.rollStrokeTravel = 0;
    }
    this.rollDirection = direction;
    this.rollStrokeTravel += Math.abs(along);

    // Só começa a contar depois da primeira inversão de direção, garantindo
    // pelo menos um movimento de ida e volta em vez de um clique parado/arrasto único.
    const previewTravel = this.rollCompletedTravel + (this.rollDirectionChanges > 0 ? this.rollStrokeTravel : 0);
    this.rollEffort = THREE.MathUtils.clamp(previewTravel / this.rollTravelRequired, 0, 1);
    this.applyRollProgress();
    return along;
  }

  finishRollStroke() {
    if (this.rollDirectionChanges > 0 && this.rollStrokeTravel >= this.rollMinimumStroke) {
      this.rollCompletedTravel += this.rollStrokeTravel;
    }
    this.rollStrokeTravel = 0;
    this.rollDirection = 0;
    this.rollLastPoint = null;
    this.rollEffort = THREE.MathUtils.clamp(this.rollCompletedTravel / this.rollTravelRequired, 0, 1);
    this.applyRollProgress();
  }

  breakRollStroke() {
    // Sair da borda interrompe a passada atual e desfaz qualquer prévia não concluída.
    this.rollStrokeTravel = 0;
    this.rollDirection = 0;
    this.rollLastPoint = null;
    this.rollEffort = THREE.MathUtils.clamp(this.rollCompletedTravel / this.rollTravelRequired, 0, 1);
    this.applyRollProgress();
  }

  applyRollProgress() {
    const cellsToFill = Math.ceil(this.cells.length * this.rollEffort);
    this.rollMask.clear();
    for (let i = 0; i < cellsToFill; i++) this.rollMask.add(this.cells[i].id);
    this.updateDoughShape();
    this.updateUI();
    if (this.rollProgress >= .999 && !['rolled', 'sauced', 'cheesed', 'topped'].includes(this.lastStage)) {
      this.lastStage = 'rolled';
      this.ui.showToast('Massa aberta! Passe o molho por toda a superfície.');
    }
  }

  // Mantido como alias para compatibilidade com chamadas antigas.
  rollBetweenLocal(a, b) {
    if (!this.rollLastPoint) this.rollLastPoint = (a || b)?.clone() || null;
    this.rollOnSurface(b || a);
  }

  updateDoughShape() {
    const progress = THREE.MathUtils.clamp(this.rollProgress, 0, 1);
    const eased = 1 - Math.pow(1 - progress, 1.45);
    const scale = 1 + eased * .43;
    this.dough.scale.set(scale, 1 - eased * .1, scale);
  }

  applySauceBetweenLocal(a, b) {
    if (this.isInOven) return;
    if (this.rollProgress < .999) {
      if (this.lastStage !== 'need-roll') {
        this.lastStage = 'need-roll';
        this.ui.showToast('Abra a massa com o rolo antes de colocar o molho.');
      }
      return;
    }
    const maxCenter = this.fillRadius - this.sauceStampRadius - .003;
    const start = this.clampPointToPizza(a || b, maxCenter);
    const end = this.clampPointToPizza(b || a, maxCenter);
    this.paintSauceSegment(start, end);
    this.markCellsAlongSegment(this.sauceMask, start, end, .108);
    this.updateUI();
    if (this.sauceProgress >= .999 && !['sauced', 'cheesed', 'topped'].includes(this.lastStage)) {
      this.lastStage = 'sauced';
      this.ui.showToast('Boa! Agora espalhe a muçarela por toda a pizza.');
    }
  }

  paintSauceSegment(a, b) {
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(distance / .034));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const raw = new THREE.Vector3(
        THREE.MathUtils.lerp(a.x, b.x, t),
        0,
        THREE.MathUtils.lerp(a.z, b.z, t),
      );
      const center = this.clampPointToPizza(raw, this.fillRadius - this.sauceStampRadius - .003);
      if (this.sauceStampCount >= 720) continue;
      const patch = new THREE.Mesh(this.sauceGeometry, this.sauceMaterial);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(center.x, this.surfaceY + .002, center.z);
      patch.renderOrder = 2;
      patch.userData.pizzaTopping = true;
      patch.userData.pizzaFood = true;
      this.dough.add(patch);
      this.sauceStampCount++;
    }
  }

  applyCheeseBetweenLocal(a, b) {
    if (this.isInOven) return;
    if (this.sauceProgress < .999) {
      if (this.lastStage !== 'need-sauce') {
        this.lastStage = 'need-sauce';
        this.ui.showToast('Cubra toda a massa com molho antes de colocar o queijo.');
      }
      return;
    }
    const maxPath = this.fillRadius - .072 - .010 - .003;
    const start = this.clampPointToPizza(a || b, maxPath);
    const end = this.clampPointToPizza(b || a, maxPath);
    this.paintCheeseSegment(start, end);
    this.markCellsAlongSegment(this.cheeseMask, start, end, .112);
    this.updateUI();
    if (this.cheeseProgress >= .999 && !['cheesed', 'topped'].includes(this.lastStage)) {
      this.lastStage = 'cheesed';
      this.ui.showToast('Muçarela distribuída! Escolha as coberturas e preencha toda a pizza.');
    }
  }

  paintCheeseSegment(a, b) {
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(distance / .052));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const centerX = THREE.MathUtils.lerp(a.x, b.x, t);
      const centerZ = THREE.MathUtils.lerp(a.z, b.z, t);
      if (centerX * centerX + centerZ * centerZ > (this.fillRadius + .001) ** 2) continue;
      for (let j = 0; j < 8; j++) {
        if (this.cheeseStampCount >= 1900) return;
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.random() * .072;
        const raw = new THREE.Vector3(
          centerX + Math.cos(angle) * radius,
          0,
          centerZ + Math.sin(angle) * radius,
        );
        const position = this.clampPointToPizza(raw, this.fillRadius - .010 - .003);
        const shred = new THREE.Mesh(this.cheeseGeometry, this.cheeseMaterial);
        shred.position.set(position.x, this.surfaceY + .009 + Math.random() * .003, position.z);
        shred.rotation.set((Math.random() - .5) * .5, Math.random() * Math.PI, (Math.random() - .5) * .5);
        shred.castShadow = true;
        shred.renderOrder = 3;
        shred.userData.pizzaTopping = true;
        shred.userData.pizzaFood = true;
        shred.userData.pizzaCheese = true;
        this.dough.add(shred);
        this.cheeseStampCount++;
      }
    }
  }

  applyToppingBetweenLocal(a, b, ingredientId) {
    if (this.isInOven) return;
    if (this.cheeseProgress < .999) {
      if (this.lastStage !== 'need-cheese') {
        this.lastStage = 'need-cheese';
        this.ui.showToast('Espalhe a muçarela antes de adicionar as coberturas.');
      }
      return;
    }
    if (!this.toppingMaterials[ingredientId]) return;
    const maxPath = this.fillRadius - .052 - this.getToppingFootprint(ingredientId) - .004;
    const start = this.clampPointToPizza(a || b, maxPath);
    const end = this.clampPointToPizza(b || a, maxPath);
    this.paintToppingSegment(start, end, ingredientId);
    this.markCellsAlongSegment(this.toppingMask, start, end, .108);
    this.updateUI();
    if (this.toppingProgress >= .999 && this.lastStage !== 'topped') {
      this.lastStage = 'topped';
      this.ui.showToast('Pizza coberta por toda a superfície! Pegue a pá e leve ao forno.');
    }
  }

  paintToppingSegment(a, b, ingredientId) {
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    const spacing = ingredientId === 'olive' ? .052 : .058;
    const steps = Math.max(1, Math.ceil(distance / spacing));
    for (let i = 0; i <= steps; i++) {
      if (this.toppingPieceCount >= 1250) return;
      const t = i / steps;
      const centerX = THREE.MathUtils.lerp(a.x, b.x, t);
      const centerZ = THREE.MathUtils.lerp(a.z, b.z, t);
      const count = ingredientId === 'olive' || ingredientId === 'pepper' ? 4 : 3;
      for (let n = 0; n < count; n++) {
        const angle = Math.random() * Math.PI * 2;
        const scatter = Math.random() * .052;
        const raw = new THREE.Vector3(
          centerX + Math.cos(angle) * scatter,
          0,
          centerZ + Math.sin(angle) * scatter,
        );
        const position = this.clampPointToPizza(raw, this.fillRadius - this.getToppingFootprint(ingredientId) - .004);
        const piece = this.createToppingPiece(ingredientId, position.x, position.z);
        if (!piece) continue;
        this.dough.add(piece);
        this.toppingPieceCount++;
      }
      this.toppingStampCount++;
    }
  }

  createToppingPiece(type, x, z) {
    const group = new THREE.Group();
    const mat = this.toppingMaterials[type];
    const random = Math.random();
    if (type === 'pepperoni') {
      const slice = new THREE.Mesh(new THREE.CylinderGeometry(.037 * (.9 + random * .2), .037 * (.9 + random * .2), .014, 22), mat);
      slice.position.y = .057;
      slice.rotation.y = random * Math.PI;
      slice.castShadow = true;
      group.add(slice);
    } else if (type === 'calabresa') {
      const slice = new THREE.Mesh(new THREE.CylinderGeometry(.028, .031, .017, 18), mat);
      slice.position.y = .058;
      slice.rotation.y = random * Math.PI;
      slice.castShadow = true;
      group.add(slice);
      const fleck = new THREE.Mesh(new THREE.SphereGeometry(.005, 7, 6), this.toppingMaterials.baconFat);
      fleck.position.set(.009, .066, .004);
      group.add(fleck);
    } else if (type === 'mushroom') {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.009, .012, .018, 9), this.toppingMaterials.mushroomStem);
      stem.position.y = .055;
      group.add(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(.028, 14, 10), mat);
      cap.scale.set(1, .35, .88);
      cap.position.y = .061;
      cap.castShadow = true;
      group.add(cap);
    } else if (type === 'olive') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.021, .007, 7, 14), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = .057;
      ring.scale.set(1, .9, 1);
      ring.castShadow = true;
      group.add(ring);
    } else if (type === 'pepper') {
      const strip = new THREE.Mesh(new THREE.TorusGeometry(.031, .006, 6, 16, 1.25), mat);
      strip.rotation.x = Math.PI / 2;
      strip.rotation.y = random * Math.PI * 2;
      strip.position.y = .057;
      strip.castShadow = true;
      group.add(strip);
    } else if (type === 'bacon') {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(.068, .014, .026), mat);
      strip.position.y = .058;
      strip.rotation.y = random * Math.PI;
      strip.rotation.z = (random - .5) * .16;
      strip.castShadow = true;
      group.add(strip);
      const fat = new THREE.Mesh(new THREE.BoxGeometry(.035, .004, .006), this.toppingMaterials.baconFat);
      fat.position.set(0, .065, .002);
      group.add(fat);
    }
    group.position.set(x, 0, z);
    group.userData.pizzaTopping = true;
    group.userData.pizzaFood = true;
    group.traverse((node) => { if (node.isMesh) node.userData.pizzaTopping = true; });
    return group;
  }

  get rollProgress() { return this.rollMask.size / this.cells.length; }
  get sauceProgress() { return this.sauceMask.size / this.cells.length; }
  get cheeseProgress() { return this.cheeseMask.size / this.cells.length; }
  get toppingProgress() { return this.toppingMask.size / this.cells.length; }

  isReadyForOven() {
    return this.rollProgress >= .999 && this.sauceProgress >= .999 && this.cheeseProgress >= .999 && this.toppingProgress >= .999;
  }

  getOvenRequirementMessage() {
    if (this.rollProgress < .999) return 'Faça movimentos de vai e volta com o rolo sobre a massa até ela ficar completamente aberta.';
    if (this.sauceProgress < .999) return `Cubra toda a pizza com molho: ${Math.round(this.sauceProgress * 100)}%.`;
    if (this.cheeseProgress < .999) return `Cubra toda a pizza com muçarela: ${Math.round(this.cheeseProgress * 100)}%.`;
    if (this.toppingProgress < .999) return `Preencha toda a superfície com coberturas: ${Math.round(this.toppingProgress * 100)}%.`;
    return '';
  }

  tryLoadPizzaOnPeel(peel, camera) {
    if (!peel || !camera || this.isInOven || this.isOnFinishingBoard || this.dough.parent === peel || this.deliveryComplete) return false;

    // Não precisa acertar o centro da pizza com a mira: basta chegar perto da
    // bancada. A pizza encaixa automaticamente no centro da pá ao pressionar E.
    this.scene.updateMatrixWorld(true);
    this.dough.updateMatrixWorld(true);
    const doughWorld = this.dough.getWorldPosition(new THREE.Vector3());
    const distance = Math.hypot(camera.position.x - doughWorld.x, camera.position.z - doughWorld.z);
    if (distance > 2.85) {
      this.ui.showToast('Chegue mais perto da bancada de preparo e pressione E. A pizza será encaixada automaticamente na pá.');
      return false;
    }

    const requirement = this.getOvenRequirementMessage();
    if (requirement) {
      this.ui.showToast(requirement);
      return false;
    }
    this.scene.updateMatrixWorld(true);
    peel.updateMatrixWorld(true);
    peel.attach(this.dough);
    this.dough.position.set(0, .051, -.025);
    this.dough.rotation.set(0, 0, 0);
    this.dough.userData.pickup = null;
    const doughPickupIndex = this.world.pickups.indexOf(this.dough);
    if (doughPickupIndex >= 0) this.world.pickups.splice(doughPickupIndex, 1);
    this.ui.showToast('Pizza encaixada na pá! Agora leve-a até o forno.');
    return true;
  }

  handlePeelAtOven(peel) {
    if (!peel) return false;
    if (this.isInOven) {
      if (this.bakeState === 'baking') {
        if (this.ovenDoorOpen) {
          this.ovenDoorOpen = false;
          this.ui.showToast('Porta fechada novamente. A pizza continua assando.');
          this.updateOvenUI();
        } else {
          this.ui.showToast('A pizza ainda está assando. Aguarde o ponto ideal antes de abrir.');
        }
        return true;
      }
      if (!this.ovenDoorOpen) {
        this.ovenDoorOpen = true;
        this.ui.showToast('Porta aberta. Pressione E novamente para retirar a pizza com a pá.');
        this.updateOvenUI();
        return true;
      }
      this.scene.updateMatrixWorld(true);
      peel.updateMatrixWorld(true);
      peel.attach(this.dough);
      this.dough.position.set(0, .051, -.025);
      this.dough.rotation.set(0, 0, 0);
      this.isInOven = false;
      this.isOnFinishingBoard = false;
      this.ui.showToast(this.bakeState === 'burnt' ? 'Pizza retirada, mas passou do ponto! Leve-a à bancada de finalização.' : 'Pizza retirada do forno no ponto! Leve-a à bancada de finalização.');
      this.updateOvenUI();
      return true;
    }

    if (this.dough.parent !== peel) {
      // A pá vazia também pode abrir/fechar a porta e retirar uma pizza que esteja assando.
      this.toggleOvenDoor();
      return true;
    }
    if (!this.ovenDoorOpen) {
      this.ovenDoorOpen = true;
      this.ui.showToast('Porta aberta. Pressione E novamente para colocar a pizza no forno.');
      this.updateOvenUI();
      return true;
    }
    const requirement = this.getOvenRequirementMessage();
    if (requirement) {
      this.ui.showToast(requirement);
      return true;
    }

    this.scene.attach(this.dough);
    this.dough.position.set(2.35, .82, -2.52);
    this.dough.rotation.set(0, 0, 0);
    this.isInOven = true;
    this.isOnFinishingBoard = false;
    this.bakeProgress = 0;
    this.bakeState = 'baking';
    this.ovenDoorOpen = false;
    this.ui.showToast('Pizza no forno! A porta será fechada para manter o calor.');
    this.updateOvenUI();
    return true;
  }


  tryUnloadPizzaAtFinishingStation(peel, camera) {
    if (!peel || !camera || this.isInOven || this.dough.parent !== peel || !this.finishAnchor) return false;
    if (!['ready', 'burnt'].includes(this.bakeState)) {
      this.ui.showToast('A pizza precisa sair do forno antes de ir para a bancada de finalização.');
      return false;
    }
    this.scene.updateMatrixWorld(true);
    const stationPosition = this.finishAnchor.getWorldPosition(new THREE.Vector3());
    const distance = Math.hypot(camera.position.x - stationPosition.x, camera.position.z - stationPosition.z);
    if (distance > 3.2) {
      this.ui.showToast('Aproxime-se da bancada de finalização e pressione E para colocar a pizza.');
      return false;
    }

    this.finishAnchor.updateMatrixWorld(true);
    this.finishAnchor.attach(this.dough);
    // A base da massa já começa 2 mm acima da origem local; manter o root em
    // zero apoia a pizza no tampo sem criar uma folga vertical desnecessária.
    this.dough.position.set(0, 0, 0);
    this.dough.rotation.set(0, 0, 0);
    this.isOnFinishingBoard = true;
    this.selectedSliceCount = 8;
    this.cutLines = [];
    this.cutSlices = [];
    this.packedSliceIndices.clear();
    this.boxClosed = false;
    this.boxLidTarget = -1.92;
    this.boxPickupRegistered = false;
    this.pizzaBoxLid.rotation.x = -1.92;
    this.ui.showToast('Pizza na bancada! Pegue o cortador e clique quatro vezes na pizza para dividi-la em 8 fatias.');
    this.updateFinalizationUI();
    return true;
  }

  getFinishingPizzaHit(camera) {
    if (!this.isOnFinishingBoard || this.isInOven || this.cutRoot || !camera || !this.dough) return null;
    this.scene.updateMatrixWorld(true);
    this.dough.updateMatrixWorld(true);
    const surface = this.dough.localToWorld(new THREE.Vector3(0, .046, 0));
    this.raycaster.setFromCamera(this.center, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -surface.y);
    const point = this.raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    if (!point || !this.isInsideDough(point)) return null;
    return { point, localPoint: this.toDoughLocal(point) };
  }

  clearCutMarks() {
    if (!this.dough) return;
    const marks = this.dough.children.filter((child) => child.userData.isPizzaCutMark);
    for (const mark of marks) {
      this.dough.remove(mark);
      mark.geometry?.dispose?.();
    }
  }

  performNextCut(camera) {
    if (this.cutRoot) {
      this.ui.showToast('A pizza já foi cortada. Pegue as fatias e coloque na caixa aberta.');
      return false;
    }
    if (!this.isOnFinishingBoard) {
      this.ui.showToast('Coloque a pizza na bancada de finalização antes de cortar.');
      return false;
    }

    // O jogador só precisa mirar em qualquer parte da pizza e clicar uma vez.
    // O sistema cria automaticamente um corte completo, passando pelo centro.
    const hit = this.getFinishingPizzaHit(camera);
    if (!hit) {
      this.ui.showToast('Mire em qualquer parte da pizza e clique para cortar.');
      return false;
    }

    const required = this.selectedSliceCount / 2;
    if (this.cutLines.length >= required) return false;

    // Os cortes seguintes são distribuídos automaticamente em ângulos iguais.
    // Isso elimina a necessidade de arrastar o cortador com precisão.
    const angle = (this.cutLines.length * Math.PI) / required;
    const radius = this.baseRadius * .96;
    const direction = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const start = direction.clone().multiplyScalar(-radius);
    const end = direction.clone().multiplyScalar(radius);

    this.cutLines.push({ angle, start: start.clone(), end: end.clone() });
    this.addCutMark(start, end);
    this.ui.showToast(`Corte ${this.cutLines.length} de 4 concluído — faltam ${Math.max(0, 4 - this.cutLines.length)}.`);
    this.updateFinalizationUI();

    if (this.cutLines.length >= required) {
      this.ui.showToast('Pizza cortada em 8 fatias! Elas permanecem alinhadas sobre a tábua.');
      this.splitPizzaIntoSlices();
    }
    return true;
  }


  addCutMark(start, end) {
    const a = new THREE.Vector3(start.x, .047, start.z);
    const b = new THREE.Vector3(end.x, .047, end.z);
    const direction = b.clone().sub(a);
    const curve = new THREE.LineCurve3(a, b);
    const geometry = new THREE.TubeGeometry(curve, 1, .0028, 6, false);
    const line = new THREE.Mesh(geometry, this.cutMarkMaterial);
    line.userData.isPizzaCutMark = true;
    line.position.y = .001;
    line.renderOrder = 5;
    this.dough.add(line);
    this.cutLines[this.cutLines.length - 1].mark = line;
  }

  createWedgeShape(radius, startAngle, endAngle) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(radius * Math.cos(startAngle), radius * Math.sin(startAngle));
    shape.absarc(0, 0, radius, startAngle, endAngle, false);
    shape.lineTo(0, 0);
    return shape;
  }

  createWedgeMesh(radius, startAngle, endAngle, depth, topY, material) {
    // Geometria de setor construída diretamente no plano XZ. A versão anterior
    // extrudava uma Shape 2D e rotacionava o resultado; dependendo da origem e
    // da transformação acumulada da massa, os setores podiam parecer deslocados
    // ou empilhados fora da tábua. Aqui cada fatia tem topo, fundo e laterais
    // explícitos, todos no mesmo sistema local horizontal da pizza.
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const bottomY = topY - depth;
    const segments = 20;
    const arc = [];

    for (let i = 0; i <= segments; i++) {
      const angle = startAngle + (endAngle - startAngle) * (i / segments);
      arc.push({
        x: radius * Math.cos(angle),
        z: radius * Math.sin(angle),
      });
    }

    const centerBottom = { x: 0, y: bottomY, z: 0 };
    const centerTop = { x: 0, y: topY, z: 0 };
    const addTriangle = (a, b, c) => {
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    };
    const addQuad = (a, b, c, d) => {
      addTriangle(a, b, c);
      addTriangle(a, c, d);
    };

    for (let i = 0; i < segments; i++) {
      const current = arc[i];
      const next = arc[i + 1];
      const currentBottom = { x: current.x, y: bottomY, z: current.z };
      const nextBottom = { x: next.x, y: bottomY, z: next.z };
      const currentTop = { x: current.x, y: topY, z: current.z };
      const nextTop = { x: next.x, y: topY, z: next.z };

      // Topo voltado para cima e fundo voltado para baixo.
      addTriangle(centerTop, nextTop, currentTop);
      addTriangle(centerBottom, currentBottom, nextBottom);
      // Parede curva externa.
      addQuad(currentBottom, currentTop, nextTop, nextBottom);
    }

    const first = arc[0];
    const last = arc[arc.length - 1];
    const firstBottom = { x: first.x, y: bottomY, z: first.z };
    const firstTop = { x: first.x, y: topY, z: first.z };
    const lastBottom = { x: last.x, y: bottomY, z: last.z };
    const lastTop = { x: last.x, y: topY, z: last.z };
    // Duas faces radiais fecham a espessura na linha de cada corte.
    addQuad(centerBottom, centerTop, firstTop, firstBottom);
    addQuad(centerBottom, lastBottom, lastTop, centerTop);

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    const sideMaterial = material.clone();
    sideMaterial.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geometry, sideMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  splitPizzaIntoSlices() {
    if (this.cutRoot || !this.isOnFinishingBoard) return false;
    const oldDough = this.dough;
    const parent = oldDough.parent || this.scene;
    const children = [...oldDough.children];
    const baseMesh = children.find((child) => child.userData.pizzaBase);
    const topMesh = children.find((child) => child.userData.pizzaTop);
    const crustMesh = children.find((child) => child.userData.pizzaCrust);
    if (!baseMesh || !topMesh || !crustMesh) {
      this.ui.showToast('Não foi possível separar a pizza. A base visual não foi encontrada.');
      return false;
    }

    const cutRoot = new THREE.Group();
    cutRoot.name = 'Pizza cortada';
    cutRoot.position.copy(oldDough.position);
    cutRoot.quaternion.copy(oldDough.quaternion);
    cutRoot.scale.copy(oldDough.scale);
    cutRoot.userData.isPizzaRoot = true;
    parent.add(cutRoot);

    const count = this.selectedSliceCount;
    const sector = (Math.PI * 2) / count;
    const gap = .012;
    const foodChildren = children.filter((child) => child.userData.pizzaFood || (child.userData.pizzaTopping && !child.userData.pizzaBase && !child.userData.pizzaTop && !child.userData.pizzaCrust));
    const slices = [];

    for (let index = 0; index < count; index++) {
      const start = index * sector + gap * .5;
      const end = (index + 1) * sector - gap * .5;
      const middle = (start + end) * .5;
      const slice = new THREE.Group();
      slice.name = `Fatia ${index + 1}`;
      slice.userData.sliceIndex = index;
      slice.userData.pickup = {
        name: `Fatia ${index + 1}`,
        description: 'Fatia de pizza assada',
        type: 'pizzaSlice',
        holdDistance: .98,
        bottomOffset: -.01,
      };

      slice.add(this.createWedgeMesh(.29, start, end, .034, .036, baseMesh.material));
      slice.add(this.createWedgeMesh(.265, start, end, .008, .044, topMesh.material));

      const crustPoints = [];
      const arcSteps = 22;
      for (let step = 0; step <= arcSteps; step++) {
        const angle = start + (end - start) * (step / arcSteps);
        crustPoints.push(new THREE.Vector3(.258 * Math.cos(angle), .044, .258 * Math.sin(angle)));
      }
      const crustCurve = new THREE.CatmullRomCurve3(crustPoints);
      const crustGeometry = new THREE.TubeGeometry(crustCurve, arcSteps, .012, 7, false);
      const crust = new THREE.Mesh(crustGeometry, crustMesh.material.clone());
      crust.castShadow = true;
      slice.add(crust);

      for (const child of foodChildren) {
        const angle = normalizeAngle(Math.atan2(child.position.z, child.position.x));
        const childIndex = Math.min(count - 1, Math.floor(angle / sector));
        if (childIndex === index) {
          const copy = child.clone(true);
          // clone() copia userData via JSON: o cache de destaque viraria objetos
          // simples (não-materiais) e quebraria o render ao mirar na fatia.
          copy.traverse((node) => { if (node.userData) delete node.userData.pmHighlight; });
          slice.add(copy);
        }
      }

      // Todas as oito fatias compartilham o mesmo centro local. As pequenas
      // folgas angulares entre os setores já deixam os cortes visíveis; não
      // deslocamos cada grupo radialmente para evitar que a pizza se desmonte
      // visualmente ou pareça cair para fora da bancada.
      slice.position.set(0, 0, 0);
      slice.userData.spreadDir = { x: Math.cos(middle), z: Math.sin(middle) };
      cutRoot.add(slice);
      slices.push(slice);
      this.world.pickups.push(slice);
    }

    parent.remove(oldDough);
    // A massa original não existe mais: remove da lista de pickups para não
    // deixar um obstáculo "fantasma" nem um alvo de raycast invisível.
    const oldIndex = this.world.pickups.indexOf(oldDough);
    if (oldIndex >= 0) this.world.pickups.splice(oldIndex, 1);
    oldDough.traverse((node) => { if (node.userData?.isPizzaCutMark) node.geometry?.dispose?.(); });
    this.sliceSpreadTime = 0;
    this.dough = cutRoot;
    this.cutRoot = cutRoot;
    this.cutRootScale.copy(cutRoot.scale);
    this.cutSlices = slices;
    this.world.pizzaDough = cutRoot;
    this.ui.showToast(`Pizza dividida em ${count} fatias! Pegue cada fatia e coloque na caixa aberta.`);
    this.updateFinalizationUI();
    return true;
  }

  placeSliceInBox(slice) {
    if (!slice || !this.cutSlices.includes(slice) || this.boxClosed || !this.pizzaBoxHolder) return false;
    const index = slice.userData.sliceIndex;
    if (this.packedSliceIndices.has(index)) return false;
    this.scene.updateMatrixWorld(true);
    this.pizzaBoxHolder.add(slice);
    slice.position.set(0, 0, 0);
    slice.rotation.set(0, 0, 0);
    slice.scale.copy(this.cutRootScale);
    slice.userData.pickup = null;
    const pickupIndex = this.world.pickups.indexOf(slice);
    if (pickupIndex >= 0) this.world.pickups.splice(pickupIndex, 1);
    this.packedSliceIndices.add(index);
    this.ui.showToast(`Fatia colocada na caixa (${this.packedSliceIndices.size}/${this.selectedSliceCount}).`);
    this.updateFinalizationUI();
    if (this.packedSliceIndices.size === this.selectedSliceCount) {
      this.ui.showToast('Todas as fatias estão na caixa! Olhe para a caixa e pressione E para fechar.');
    }
    return true;
  }

  interactWithPizzaBox() {
    if (!this.cutRoot || this.boxClosed) {
      this.ui.showToast('A caixa será liberada depois de colocar todas as fatias.');
      return false;
    }
    if (this.packedSliceIndices.size < this.selectedSliceCount) {
      const remaining = this.selectedSliceCount - this.packedSliceIndices.size;
      this.ui.showToast(`Ainda faltam ${remaining} fatia(s). Pegue-as na bancada e coloque dentro da caixa.`);
      return false;
    }
    this.boxClosed = true;
    this.boxLidTarget = 0;
    this.ui.showToast('Caixa fechando... Depois pegue a embalagem e leve ao balcão de atendimento.');
    this.updateFinalizationUI();
    return true;
  }

  deliverBox(box) {
    if (!box || box !== this.pizzaBox || !this.boxClosed || !this.boxPickupRegistered) {
      this.ui.showToast('Feche a caixa antes de levar ao balcão.');
      return false;
    }
    const pickupIndex = this.world.pickups.indexOf(box);
    if (pickupIndex >= 0) this.world.pickups.splice(pickupIndex, 1);
    box.userData.pickup = null;
    box.visible = false;
    this.deliveryComplete = true;
    const stars = this.bakeState === 'burnt' ? 2 : 5;
    this.ui.showToast(`Pedido entregue! ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)} — ${stars === 5 ? 'Pizza bem preparada!' : 'A pizza passou do ponto.'}`);
    this.updateFinalizationUI();
    return true;
  }

  updateFinalizationUI() {
    const totalCuts = this.selectedSliceCount / 2;
    const allSlicesPacked = this.cutRoot && this.packedSliceIndices.size >= this.selectedSliceCount;
    const status = this.deliveryComplete
      ? 'PEDIDO ENTREGUE'
      : this.boxClosed
        ? (this.boxPickupRegistered ? 'CAIXA FECHADA' : 'FECHANDO CAIXA')
        : allSlicesPacked
          ? 'FECHE A CAIXA'
          : this.cutRoot
            ? 'COLOQUE AS FATIAS NA CAIXA'
            : this.cutLines.length
              ? 'CONTINUE CORTANDO A PIZZA'
              : this.isOnFinishingBoard
                ? 'PRONTO PARA CORTAR — 8 FATIAS'
                : 'AGUARDANDO PIZZA';
    const help = this.deliveryComplete
      ? 'Entrega concluída. A primeira pizza foi finalizada.'
      : this.boxClosed
        ? (this.boxPickupRegistered
          ? 'Pegue a caixa fechada e leve ao balcão de atendimento.'
          : 'Aguarde a tampa terminar de fechar.')
        : allSlicesPacked
          ? 'Todas as fatias estão na caixa. Mire nela e pressione E para fechar a tampa.'
          : this.cutRoot
            ? 'Pegue cada fatia separadamente e pressione E olhando para a caixa aberta.'
            : this.isOnFinishingBoard
              ? 'A pizza sempre será dividida em 8 fatias. Segure o cortador e clique quatro vezes em qualquer parte da pizza; cada clique faz um corte completo automaticamente.'
              : 'Retire a pizza do forno e leve-a à bancada de finalização.';
    this.ui.updateFinalizationStatus({
      status,
      sliceCount: this.selectedSliceCount,
      cutsDone: this.cutLines.length,
      cutsRequired: totalCuts,
      packed: this.packedSliceIndices.size,
      packedRequired: this.selectedSliceCount,
      visible: this.isOnFinishingBoard || Boolean(this.cutRoot) || this.deliveryComplete,
      help,
    });
  }

  toggleOvenDoor() {
    if (this.isInOven && this.bakeState === 'baking' && this.bakeProgress < 1) {
      this.ovenDoorOpen = !this.ovenDoorOpen;
    } else {
      this.ovenDoorOpen = !this.ovenDoorOpen;
    }
    this.ui.showToast(this.ovenDoorOpen ? 'Porta do forno aberta.' : 'Porta do forno fechada.');
    this.updateOvenUI();
  }

  adjustOvenTemperature(amount) {
    this.ovenTempTarget = THREE.MathUtils.clamp(this.ovenTempTarget + amount, 160, 320);
    this.ui.showToast(`Temperatura configurada para ${this.ovenTempTarget}°C.`);
    this.updateOvenUI();
  }

  update(delta = 0) {
    if (this.cutRoot && this.sliceSpreadTime < 1) {
      this.sliceSpreadTime = Math.min(1, this.sliceSpreadTime + delta * 2.6);
      const eased = 1 - Math.pow(1 - this.sliceSpreadTime, 3);
      const offset = .009 * eased;
      for (const slice of this.cutSlices) {
        const dir = slice.userData.spreadDir;
        if (dir && slice.parent === this.cutRoot) slice.position.set(dir.x * offset, 0, dir.z * offset);
      }
    }
    const oven = this.world.ovenDoor;
    if (oven) {
      const target = this.ovenDoorOpen ? Math.PI / 2 : 0;
      oven.rotation.x = THREE.MathUtils.damp(oven.rotation.x, target, 5.5, delta);
    }

    if (this.pizzaBoxLid) {
      this.pizzaBoxLid.rotation.x = THREE.MathUtils.damp(this.pizzaBoxLid.rotation.x, this.boxLidTarget, 6.5, delta);
      if (this.boxClosed && !this.boxPickupRegistered && Math.abs(this.pizzaBoxLid.rotation.x - this.boxLidTarget) < .035) {
        this.boxPickupRegistered = true;
        const interactableIndex = this.world.interactables.indexOf(this.pizzaBox);
        if (interactableIndex >= 0) this.world.interactables.splice(interactableIndex, 1);
        this.pizzaBox.userData.interaction = null;
        this.pizzaBox.userData.pickup = {
          name: 'Caixa de pizza fechada',
          description: 'Pedido pronto para entrega',
          type: 'deliveryBox',
          holdDistance: 1.12,
          bottomOffset: -.01,
        };
        this.world.pickups.push(this.pizzaBox);
        this.ui.showToast('Caixa fechada! Pegue a embalagem e leve até o balcão de atendimento.');
        this.updateFinalizationUI();
      }
    }

    if (this.ovenDoorOpen) this.ovenTempCurrent = Math.max(80, this.ovenTempCurrent - delta * 7.5);
    else this.ovenTempCurrent = THREE.MathUtils.damp(this.ovenTempCurrent, this.ovenTempTarget, .42, delta);
    if (this.world.ovenFireLight) {
      this.world.ovenFireLight.intensity = THREE.MathUtils.mapLinear(this.ovenTempCurrent, 80, 320, 1.1, 4.2);
    }
    if (this.world.ovenInteriorMaterial) {
      this.world.ovenInteriorMaterial.emissiveIntensity = THREE.MathUtils.mapLinear(this.ovenTempCurrent, 80, 320, .18, .9);
    }

    if (this.isInOven && this.bakeState !== 'burnt') {
      const temperatureFactor = THREE.MathUtils.clamp(this.ovenTempCurrent / 230, .35, 1.35);
      const doorFactor = this.ovenDoorOpen ? .13 : 1;
      this.bakeProgress += (delta / this.bakeDuration) * temperatureFactor * doorFactor;
      if (this.bakeProgress >= 1.28) {
        this.bakeState = 'burnt';
        this.ui.showToast('Atenção! A pizza queimou. Retire-a do forno.');
      } else if (this.bakeProgress >= 1 && this.bakeState === 'baking') {
        this.bakeState = 'ready';
        this.ui.showToast('Pizza pronta! Abra o forno e retire com a pá.');
      }
      this.updateBakedAppearance();
    }
    this.updateOvenUI();
  }

  updateBakedAppearance() {
    const progress = THREE.MathUtils.clamp((this.bakeProgress - .55) / .7, 0, 1);
    const cheeseColor = new THREE.Color(0xf3dfa5).lerp(new THREE.Color(0xb97835), progress * .58);
    this.cheeseMaterial.color.copy(cheeseColor);
    const sauceColor = new THREE.Color(0xb52f23).lerp(new THREE.Color(0x65241b), progress * .35);
    this.sauceMaterial.color.copy(sauceColor);
    const doughMeshes = [];
    this.dough.traverse((node) => {
      if (!node.isMesh) return;
      if (node.userData.pizzaCheese) node.scale.y = 1 - progress * .52;
      if (!node.userData.pizzaTopping && !node.userData.pizzaCheese) doughMeshes.push(node);
    });
    for (const mesh of doughMeshes) {
      if (mesh.material?.color) {
        if (!mesh.userData.originalBakeColor) mesh.userData.originalBakeColor = mesh.material.color.clone();
        mesh.material.color.copy(mesh.userData.originalBakeColor).lerp(new THREE.Color(0x9c572d), progress * .32);
      }
    }
  }

  updateUI() {
    this.ui.updatePizzaProgress({
      rolled: this.rollProgress,
      sauce: this.sauceProgress,
      cheese: this.cheeseProgress,
      toppings: this.toppingProgress,
    });
  }

  updateOvenUI() {
    const progress = THREE.MathUtils.clamp(this.bakeProgress, 0, 1);
    const remaining = this.isInOven && this.bakeState === 'baking'
      ? Math.max(0, Math.ceil(this.bakeDuration * (1 - this.bakeProgress)))
      : 0;
    this.ui.updateOvenStatus({
      targetTemp: Math.round(this.ovenTempTarget),
      currentTemp: Math.round(this.ovenTempCurrent),
      doorOpen: this.ovenDoorOpen,
      state: this.bakeState,
      inOven: this.isInOven,
      progress,
      remaining,
    });
  }
}

function distanceToSegmentSquared(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const lengthSq = abx * abx + abz * abz;
  let t = lengthSq > 0 ? ((px - ax) * abx + (pz - az) * abz) / lengthSq : 0;
  t = THREE.MathUtils.clamp(t, 0, 1);
  const dx = px - (ax + abx * t);
  const dz = pz - (az + abz * t);
  return dx * dx + dz * dz;
}


function normalizeAngle(angle) {
  return ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
}

function normalizeHalfTurn(angle) {
  return ((angle % Math.PI) + Math.PI) % Math.PI;
}

function angleDifferenceHalfTurn(a, b) {
  const difference = Math.abs(normalizeHalfTurn(a) - normalizeHalfTurn(b));
  return Math.min(difference, Math.PI - difference);
}
