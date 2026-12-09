import * as THREE from 'three';
import { makeBox, makeCylinder, makeWoodTexture, makeTileTexture, createLabelTexture, createBoxLogoTexture, createRugTexture, createSubwayTexture, createNeonTexture, createPosterTexture } from './utils.js';
import { FACADE, createFacade } from './facade.js';
import { createSky } from './sky.js';
import { createCity } from './city.js';

const TERMINAL_POS = { x: -4.53, z: 3.1 };
const RECEIVING_POS = { x: 3.1, z: 14.5 }; // frente da pizzaria, ao lado da porta
const DELIVERY_INGREDIENTS = {
  sauce: { name: 'Molho', icon: '🍅', color: '#f4b9a6' },
  cheese: { name: 'Muçarela', icon: '🧀', color: '#fbe29a' },
  pepperoni: { name: 'Pepperoni', icon: '🍕', color: '#f2b49a' },
  calabresa: { name: 'Calabresa', icon: '🥩', color: '#efb0a0' },
  mushroom: { name: 'Cogumelos', icon: '🍄', color: '#e6d3bd' },
  olive: { name: 'Azeitonas', icon: '🫒', color: '#cfdca4' },
  pepper: { name: 'Pimentão', icon: '🫑', color: '#bfe0a4' },
  bacon: { name: 'Bacon', icon: '🥓', color: '#f0b8a0' },
};

export class PizzeriaScene {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];
    this.interactables = [];
    this.pickups = [];
    this.placementSurfaces = [];
    this.colliderRevision = 0;
    this.swingDoors = [];
    this.autoDoor = null;
    this.exterior = [];
    this.materials = this.createMaterials();
    this.createRoom();
    this.createMainCounter();
    this.createPrepStation();
    this.createPickupItems();
    this.createOvenStation();
    this.createFridgeStation();
    this.createStorageShelves();
    this.createFreezerUnit();
    this.createManagementTerminal();
    this.createReceivingArea();
    this.createServiceArea();
    this.createDiningArea();
    this.createCustomerGate();
    this.createAutomaticDoor();
    this.createOutdoorArea();
    this.createFinishingStation();
    this.createDecor();
    this.createRoomDetails();
    this.createLighting();
    this.time = 0;
    this.managementDecorationGroups = new Map();
    this.applyManagementUpgrades({ oven: 0, fridge: 0, bench: 0 });
  }

  update(delta = 0, playerPosition = null, customerPositions = []) {
    this.time += delta;
    this.updateAutomaticDoor(delta, playerPosition, customerPositions);
    for (const part of this.exterior) part.update(delta, this.time, playerPosition);
    if (this.neonLight) {
      this.neonLight.intensity = 4 + Math.sin(this.time * 3) * .15 + (Math.sin(this.time * 23) > .985 ? -1.4 : 0);
    }
    for (const door of this.swingDoors) {
      const target = door.isOpen ? door.openAngle : 0;
      door.group.rotation.y = THREE.MathUtils.damp(door.group.rotation.y, target, 8.5, Math.min(delta, .05));
      const nextActive = Math.abs(door.group.rotation.y) < .28;
      if (door.collider && door.collider.active !== nextActive) {
        door.collider.active = nextActive;
        this.colliderRevision++;
      }
    }
  }

  toggleCustomerGate() {
    if (!this.customerGate) return false;
    this.customerGate.isOpen = !this.customerGate.isOpen;
    return this.customerGate.isOpen;
  }

  createMaterials() {
    const wood = makeWoodTexture();
    const tiles = makeTileTexture();
    return {
      floor: new THREE.MeshStandardMaterial({ map: tiles, roughness: .82 }),
      wood: new THREE.MeshStandardMaterial({ map: wood, roughness: .74 }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x493021, roughness: .75 }),
      woodLight: new THREE.MeshStandardMaterial({ color: 0xb07a50, roughness: .7 }),
      plaster: new THREE.MeshStandardMaterial({ color: 0xd9c9ae, roughness: .94 }),
      brick: new THREE.MeshStandardMaterial({ color: 0x8b5541, roughness: .9 }),
      tileCream: new THREE.MeshStandardMaterial({ color: 0xe6d8c2, roughness: .8 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x8e9698, metalness: .72, roughness: .32 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xc4c9c7, metalness: .84, roughness: .24 }),
      blackMetal: new THREE.MeshStandardMaterial({ color: 0x202326, metalness: .55, roughness: .38 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x91b2b5, metalness: .12, roughness: .16, transparent: true, opacity: .34 }),
      green: new THREE.MeshStandardMaterial({ color: 0x526d46, roughness: .83 }),
      red: new THREE.MeshStandardMaterial({ color: 0x963e2b, roughness: .8 }),
      orangeGlow: new THREE.MeshStandardMaterial({ color: 0xff8a32, emissive: 0xff4a12, emissiveIntensity: 2.2, roughness: .4 }),
      cream: new THREE.MeshStandardMaterial({ color: 0xf0e4cf, roughness: .83 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x171513, roughness: .8 }),
    };
  }

  addCollider(x, z, width, depth, name, minY = 0, maxY = 2.6, heldOnly = false) {
    // O jogador usa a área horizontal; o sistema de objetos também consulta
    // minY/maxY para impedir que utensílios atravessem móveis.
    const collider = {
      minX: x - width / 2, maxX: x + width / 2,
      minY, maxY,
      minZ: z - depth / 2, maxZ: z + depth / 2,
      name,
      heldOnly,
      active: true,
    };
    this.colliders.push(collider);
    this.colliderRevision++;
    return collider;
  }

  addInteractable(group, title, subtitle, message, collider, kind = 'station') {
    group.userData.interaction = { title, subtitle, message, kind };
    this.interactables.push(group);
    if (collider) {
      const [x, z, width, depth, minY = 0, maxY = 2.6] = collider;
      this.addCollider(x, z, width, depth, title, minY, maxY);
    }
    return group;
  }

  createRoom() {
    const { floor, plaster, brick, woodDark } = this.materials;
    // A loja foi ampliada para a frente: a cozinha ocupa a parte antiga e o
    // novo salão fica além da divisória, com saída no fundo do salão.
    const ground = makeBox(this.scene, [10, .22, 17.5], [0, -.11, 4.75], floor, 'Piso da pizzaria');
    ground.receiveShadow = true;

    makeBox(this.scene, [10, 3.35, .22], [0, 1.675, -4], plaster, 'Parede do fundo da cozinha');
    makeBox(this.scene, [.22, 3.35, 17.5], [-5, 1.675, 4.75], plaster, 'Parede esquerda');
    makeBox(this.scene, [.22, 3.35, 17.5], [5, 1.675, 4.75], plaster, 'Parede direita');

    // Fachada voltada para o pátio: abertura central larga para a porta automática
    // de vidro, janela à esquerda e parede cheia à direita (onde ficava a porta de madeira).
    const D = FACADE.doorHalf;
    const win = FACADE.window;
    const facadeZ = FACADE.z;
    const wallW = 5 - D;
    makeBox(this.scene, [wallW, 3.35, .22], [(5 + D) / 2, 1.675, facadeZ], plaster, 'Parede da fachada direita');
    makeBox(this.scene, [win.x0 + 5, 3.35, .22], [(-5 + win.x0) / 2, 1.675, facadeZ], plaster, 'Pilar esquerdo da janela');
    makeBox(this.scene, [-D - win.x1, 3.35, .22], [(win.x1 - D) / 2, 1.675, facadeZ], plaster, 'Pilar direito da janela');
    makeBox(this.scene, [win.x1 - win.x0, win.y0, .22], [(win.x0 + win.x1) / 2, win.y0 / 2, facadeZ], plaster, 'Parede sob a janela');
    makeBox(this.scene, [win.x1 - win.x0, 3.35 - win.y1, .22], [(win.x0 + win.x1) / 2, (win.y1 + 3.35) / 2, facadeZ], plaster, 'Parede sobre a janela');
    makeBox(this.scene, [D * 2, 3.35 - FACADE.doorHeight, .22], [0, (FACADE.doorHeight + 3.35) / 2, facadeZ], plaster, 'Viga sobre a porta de vidro');

    // Colisores das paredes externas. A abertura na parede antiga (z=4) agora
    // é a própria divisória/atendimento e não recebe uma parede sólida.
    this.addCollider(0, -4, 10, .22, 'Parede do fundo da cozinha', 0, 3.35, true);
    this.addCollider(-5, 4.75, .22, 17.5, 'Parede esquerda', 0, 3.35, true);
    this.addCollider(5, 4.75, .22, 17.5, 'Parede direita', 0, 3.35, true);
    // A fachada bloqueia o jogador também (a antiga porta da direita virou parede).
    this.addCollider(-(5 + D) / 2, facadeZ, wallW, .22, 'Parede da fachada esquerda', 0, 3.35, false);
    this.addCollider((5 + D) / 2, facadeZ, wallW, .22, 'Parede da fachada direita', 0, 3.35, false);
    this.addCollider(0, facadeZ, D * 2, .22, 'Viga sobre a porta de vidro', FACADE.doorHeight, 3.35, true);

    // Rodapés em madeira acompanhando a extensão nova.
    for (const [size, pos] of [
      [[.07, .18, 17.3], [-4.86, .12, 4.75]],
      [[.07, .18, 17.3], [4.86, .12, 4.75]],
      [[10, .18, .07], [0, .12, -3.86]],
      [[wallW - .12, .18, .07], [-(5 + D) / 2, .12, facadeZ - .14]],
      [[wallW - .12, .18, .07], [(5 + D) / 2, .12, facadeZ - .14]],
    ]) makeBox(this.scene, size, pos, woodDark);

    // Teto contínuo da cozinha e do pequeno salão.
    makeBox(this.scene, [10, .18, 17.5], [0, 3.42, 4.75], new THREE.MeshStandardMaterial({ color: 0x49392d, roughness: .95 }), 'Teto');
    for (let x = -4; x <= 4; x += 2) {
      makeBox(this.scene, [.025, .012, 17.2], [x, 3.32, 4.75], new THREE.MeshStandardMaterial({ color: 0x6c5948, roughness: 1 }));
    }

    // Revestimento de tijolinhos atrás do forno, na cozinha.
    makeBox(this.scene, [3.2, 1.75, .035], [2.55, 1.8, -3.865], brick);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 8; col++) {
        const offset = row % 2 ? .19 : 0;
        makeBox(this.scene, [.36, .025, .018], [1.05 + col * .39 + offset, 1.12 + row * .31, -3.83], new THREE.MeshStandardMaterial({ color: 0xa86d51, roughness: .92 }));
      }
    }
  }

  createMainCounter() {
    const g = new THREE.Group();
    g.position.set(-3.25, 0, .4);
    const { wood, woodDark, woodLight, metal } = this.materials;
    makeBox(g, [2.7, .88, 1.15], [0, .48, 0], woodDark);
    const counterTop = makeBox(g, [2.82, .13, 1.25], [0, .99, 0], wood);
    this.placementSurfaces.push(counterTop);
    makeBox(g, [2.62, .06, 1.06], [0, .91, 0], woodLight);
    for (let x of [-1.05, -.36, .36, 1.05]) {
      makeBox(g, [.035, .68, .015], [x, .47, .581], woodLight);
      makeBox(g, [.18, .025, .035], [x, .6, .605], metal);
    }
    // Prateleira inferior e pés.
    makeBox(g, [2.45, .07, .94], [0, .15, 0], wood);
    for (const x of [-1.23, 1.23]) for (const z of [-.48, .48]) makeBox(g, [.09, .15, .09], [x, .08, z], woodDark);
    this.scene.add(g);
    this.addCollider(-3.25, .4, 2.95, 1.42, 'Balcão lateral', 0, 1.055);
  }

  createPrepStation() {
    const g = new THREE.Group();
    g.position.set(-2.2, 0, -1.5);
    const { wood, woodDark, steel, cream, metal, red, green } = this.materials;
    makeBox(g, [2.25, .88, .95], [0, .46, 0], woodDark);
    const prepTop = makeBox(g, [2.34, .095, 1.04], [0, .96, 0], wood);
    this.placementSurfaces.push(prepTop);
    const steelTop = makeBox(g, [1.9, .025, .75], [0, 1.025, 0], steel);
    this.placementSurfaces.push(steelTop);
    // Tábua de madeira para a pizza.
    const board = new THREE.Mesh(new THREE.CylinderGeometry(.47, .47, .045, 64), woodLightMaterial());
    board.rotation.x = 0;
    board.position.set(-.26, 1.07, .02);
    board.scale.z = .88;
    board.castShadow = true;
    board.receiveShadow = true;
    g.add(board);
    this.placementSurfaces.push(board);
    this.pizzaBoard = board;
    this.scene.add(g);
    this.addInteractable(g, 'Bancada de preparo', 'Preparar a massa e montar pizzas', 'Abra a massa com movimentos de vai e volta; espalhe molho, queijo e coberturas por toda a pizza.', [-2.2, -1.5, 2.5, 1.35, 0, 1.0075]);
    // Superfície superior de aço e tábua: os objetos podem repousar sobre elas,
    // mas não atravessá-las enquanto estiverem sendo carregados.
    this.addCollider(-2.2, -1.5, 1.9, .75, 'Tampo de aço da bancada', 1.0075, 1.0375, true);
    this.addCollider(-2.46, -1.48, .94, .83, 'Tábua de pizza', 1.0475, 1.0925, true);
  }

  createPickupItems() {
    // Todos os itens começam sobre a bancada de preparo e podem ser recolhidos.
    const dough = new THREE.Group();
    dough.name = 'Massa de pizza';
    const doughMat = new THREE.MeshStandardMaterial({ color: 0xd8ad72, roughness: .88 });
    const crustMat = new THREE.MeshStandardMaterial({ color: 0xc99255, roughness: .82 });
    const doughBase = new THREE.Mesh(new THREE.CylinderGeometry(.29, .285, .034, 48), doughMat);
    doughBase.position.y = .019;
    doughBase.userData.pizzaBase = true;
    doughBase.castShadow = true;
    doughBase.receiveShadow = true;
    dough.add(doughBase);
    const doughTop = new THREE.Mesh(new THREE.CylinderGeometry(.265, .29, .008, 48), new THREE.MeshStandardMaterial({ color: 0xe8c28e, roughness: .91 }));
    doughTop.position.y = .040;
    doughTop.userData.pizzaTop = true;
    doughTop.castShadow = true;
    dough.add(doughTop);
    const crust = new THREE.Mesh(new THREE.TorusGeometry(.258, .012, 10, 48), crustMat);
    crust.rotation.x = Math.PI / 2;
    crust.position.y = .044;
    crust.userData.pizzaCrust = true;
    crust.castShadow = true;
    dough.add(crust);
    dough.position.set(-2.46, 1.0905, -1.48);
    dough.userData.pickup = { name: 'Massa de pizza', description: 'Massa fina e fresca', type: 'dough', bottomOffset: -.002, holdDistance: 1.12 };
    this.pizzaDough = dough;
    this.pizzaDoughTop = doughTop;
    this.scene.add(dough);
    this.pickups.push(dough);

    // Rolo com corpo de madeira e dois pegadores laterais.
    const rollingPin = new THREE.Group();
    rollingPin.name = 'Rolo de massa';
    const pinWood = new THREE.MeshStandardMaterial({ color: 0xc18b55, roughness: .7 });
    const pinDark = new THREE.MeshStandardMaterial({ color: 0x744626, roughness: .76 });
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, .54, 32), pinWood);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.y = .075;
    barrel.castShadow = true;
    rollingPin.add(barrel);
    for (const side of [-1, 1]) {
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .09, 16), pinDark);
      neck.rotation.z = Math.PI / 2;
      neck.position.set(side * .31, .075, 0);
      neck.castShadow = true;
      rollingPin.add(neck);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .14, 16), pinWood);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(side * .405, .075, 0);
      grip.castShadow = true;
      rollingPin.add(grip);
    }
    rollingPin.position.set(-1.8, 1.0275, -1.5);
    // No repouso, o cilindro fica atravessado no eixo X da bancada.
    // Quando segurado, a interação alinha o eixo com a horizontal da câmera.
    rollingPin.rotation.y = 0;
    rollingPin.userData.pickup = { name: 'Rolo de massa', description: 'Utensílio de madeira', type: 'rollingPin', bottomOffset: -.01, holdDistance: 1.1 };
    this.rollingPin = rollingPin;
    this.scene.add(rollingPin);
    this.pickups.push(rollingPin);

    const createBowl = (name, position, fillMaterial, type) => {
      const bowl = new THREE.Group();
      bowl.name = name;
      const ceramic = new THREE.MeshStandardMaterial({ color: 0xe1d4bd, roughness: .38, metalness: .04, side: THREE.DoubleSide });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.155, .12, .12, 32, 1, true), ceramic);
      body.position.y = .06;
      body.castShadow = true;
      body.receiveShadow = true;
      bowl.add(body);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .018, 32), ceramic);
      base.position.y = .012;
      base.castShadow = true;
      bowl.add(base);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.151, .012, 8, 32), ceramic);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = .12;
      rim.castShadow = true;
      bowl.add(rim);

      if (type === 'sauce') {
        const sauce = new THREE.Mesh(new THREE.CylinderGeometry(.132, .132, .018, 32), fillMaterial);
        sauce.position.y = .105;
        sauce.castShadow = true;
        bowl.add(sauce);
        // Pequeno brilho para dar aparência úmida ao molho.
        const shine = new THREE.Mesh(new THREE.SphereGeometry(.018, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb27a }));
        shine.scale.set(1.8, .25, .75);
        shine.position.set(-.045, .12, .025);
        bowl.add(shine);
      } else {
        for (let i = 0; i < 13; i++) {
          const strand = new THREE.Mesh(new THREE.CylinderGeometry(.009, .012, .055 + (i % 3) * .012, 6), fillMaterial);
          const angle = i * 2.399;
          const radius = .025 + (i % 4) * .022;
          strand.position.set(Math.cos(angle) * radius, .135 + (i % 3) * .006, Math.sin(angle) * radius);
          strand.rotation.z = (i % 2 ? 1 : -1) * .28;
          strand.rotation.x = Math.sin(angle) * .3;
          strand.castShadow = true;
          bowl.add(strand);
        }
      }
      bowl.position.set(...position);
      bowl.userData.pickup = { name, description: type === 'sauce' ? 'Molho de tomate' : 'Queijo muçarela ralado', type: type === 'sauce' ? 'sauceBowl' : 'cheeseBowl', bottomOffset: -.003, holdDistance: 1.0 };
      if (type === 'sauce') this.sauceBowl = bowl;
      else this.cheeseBowl = bowl;
      this.scene.add(bowl);
      this.pickups.push(bowl);
    };

    const sauceMat = new THREE.MeshStandardMaterial({ color: 0xb83c28, roughness: .32 });
    const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xf0d99b, roughness: .78 });
    createBowl('Tigela de molho', [-1.50, 1.0345, -1.83], sauceMat, 'sauce');
    createBowl('Tigela de queijo', [-3.15, 1.0345, -1.83], cheeseMat, 'cheese');

    // Potes individuais de coberturas. Cada pote pode ser recolhido e usado
    // como ferramenta para distribuir ingredientes 3D pela superfície inteira.
    const toppingDefinitions = [
      { id: 'pepperoni', name: 'Pepperoni', color: 0xa92e23, pos: [-1.24, 1.0365, -1.83] },
      { id: 'calabresa', name: 'Calabresa', color: 0x8f3327, pos: [-1.24, 1.0365, -1.57] },
      { id: 'mushroom', name: 'Cogumelos', color: 0xd7c2a2, pos: [-1.50, 1.0365, -1.31] },
      { id: 'olive', name: 'Azeitonas', color: 0x272b1d, pos: [-1.24, 1.0365, -1.31] },
      { id: 'pepper', name: 'Pimentão', color: 0x4f873e, pos: [-1.50, 1.0365, -1.11] },
      { id: 'bacon', name: 'Bacon', color: 0xb95d48, pos: [-1.24, 1.0365, -1.11] },
    ];
    this.toppingBowls = [];
    for (const definition of toppingDefinitions) {
      const tray = new THREE.Group();
      tray.name = `Pote de ${definition.name}`;
      const ceramic = new THREE.MeshStandardMaterial({ color: 0xd8d0c2, roughness: .42, metalness: .04, side: THREE.DoubleSide });
      const fill = new THREE.MeshStandardMaterial({ color: definition.color, roughness: .72 });
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(.093, .078, .075, 28, 1, true), ceramic);
      dish.position.y = .038;
      dish.castShadow = true;
      tray.add(dish);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.078, .078, .014, 24), ceramic);
      base.position.y = .008;
      tray.add(base);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.091, .008, 7, 28), ceramic);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = .077;
      tray.add(rim);
      for (let i = 0; i < 7; i++) {
        const bit = new THREE.Mesh(new THREE.SphereGeometry(.022, 9, 7), fill);
        const angle = i * 2.399;
        const radius = .018 + (i % 3) * .018;
        bit.scale.set(1.25, .48, .9);
        bit.position.set(Math.cos(angle) * radius, .077 + (i % 2) * .012, Math.sin(angle) * radius);
        bit.castShadow = true;
        tray.add(bit);
      }
      tray.position.set(...definition.pos);
      tray.userData.pickup = {
        name: `Pote de ${definition.name}`,
        description: `${definition.name} para cobrir a pizza`,
        type: 'toppingBowl',
        ingredientId: definition.id,
        ingredientName: definition.name,
        bottomOffset: -.002,
        holdDistance: .98,
      };
      this.scene.add(tray);
      this.pickups.push(tray);
      this.toppingBowls.push(tray);
    }

    // Pá de pizza com cabo longo, usada para transportar a pizza até o forno.
    const peel = new THREE.Group();
    peel.name = 'Pá de pizza';
    const peelWood = new THREE.MeshStandardMaterial({ color: 0xc7955e, roughness: .69 });
    const edgeWood = new THREE.MeshStandardMaterial({ color: 0x8b5a35, roughness: .76 });
    const paddle = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, .045, 56), peelWood);
    paddle.position.y = .025;
    paddle.castShadow = true;
    paddle.receiveShadow = true;
    peel.add(paddle);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.452, .012, 7, 56), edgeWood);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = .048;
    peel.add(rim);
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(.055, .62, 4, 10), edgeWood);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, .03, .56);
    handle.castShadow = true;
    peel.add(handle);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(.057, .057, .18, 16), peelWood);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0, .03, .91);
    peel.add(grip);
    peel.position.set(-3.85, 1.12, .35);
    peel.userData.pickup = { name: 'Pá de pizza', description: 'Pá de madeira para levar a pizza ao forno', type: 'pizzaPeel', bottomOffset: -.01, holdDistance: 1.25 };
    this.pizzaPeel = peel;
    this.scene.add(peel);
    this.pickups.push(peel);
  }

  createOvenStation() {
    const g = new THREE.Group();
    g.position.set(2.35, 0, -3.05);
    const { metal, steel, blackMetal, woodDark, orangeGlow, red } = this.materials;
    // Corpo em formato de caixa oca para que a pizza fique visível no interior.
    makeBox(g, [2.05, .16, 1.35], [0, .22, .1], metal);
    makeBox(g, [2.05, .16, 1.35], [0, 1.55, .1], metal);
    makeBox(g, [.16, 1.22, 1.35], [-.945, .88, .1], metal);
    makeBox(g, [.16, 1.22, 1.35], [.945, .88, .1], metal);
    makeBox(g, [1.75, 1.22, .16], [0, .88, -.50], metal);
    // Moldura de aço em volta da abertura frontal.
    makeBox(g, [1.82, .10, .08], [0, 1.39, .84], blackMetal);
    makeBox(g, [1.82, .10, .08], [0, .67, .84], blackMetal);
    makeBox(g, [.10, .72, .08], [-.86, 1.03, .84], blackMetal);
    makeBox(g, [.10, .72, .08], [.86, 1.03, .84], blackMetal);
    makeBox(g, [1.35, .035, .05], [0, .72, .88], steel);
    makeBox(g, [1.36, .035, .05], [0, 1.34, .88], steel);
    makeBox(g, [.035, .65, .05], [-.68, 1.03, .88], steel);
    makeBox(g, [.035, .65, .05], [.68, 1.03, .88], steel);
    // Interior refratário: parede traseira e piso quente, deixando espaço para a pizza.
    this.ovenInteriorMaterial = new THREE.MeshStandardMaterial({ color: 0x71351c, emissive: 0xd94a13, emissiveIntensity: .62, roughness: .6 });
    makeBox(g, [1.35, .55, .035], [0, 1.03, -.56], this.ovenInteriorMaterial);
    makeBox(g, [1.52, .035, 1.08], [0, .76, .08], orangeGlow);
    makeBox(g, [1.42, .025, 1.0], [0, .792, .08], new THREE.MeshStandardMaterial({ color: 0x4a3022, roughness: .88 }));
    this.ovenFireLight = new THREE.PointLight(0xff6a2a, 3.2, 3.2, 2);
    this.ovenFireLight.position.set(0, 1.05, -.18);
    g.add(this.ovenFireLight);
    // Porta articulada: fechada fica vertical; aberta bascula para baixo.
    const door = new THREE.Group();
    door.position.set(0, .70, .925);
    const doorBody = makeBox(door, [1.48, .62, .075], [0, .31, 0], blackMetal);
    const doorWindow = makeBox(door, [1.12, .32, .018], [0, .32, .045], new THREE.MeshStandardMaterial({ color: 0x43271b, emissive: 0x6d2b12, emissiveIntensity: .25, roughness: .3, metalness: .12 }));
    const doorHandle = makeCylinder(door, .026, .026, .25, [0, .53, .075], steel, 16);
    doorHandle.rotation.z = Math.PI / 2;
    this.ovenDoor = door;
    g.add(door);
    // Console e botões.
    makeBox(g, [.5, .2, .12], [0, 1.77, .32], blackMetal);
    for (let i = 0; i < 3; i++) {
      makeCylinder(g, .045, .045, .035, [-.15 + i * .15, 1.78, .41], i === 1 ? red : steel, 20).rotation.x = Math.PI / 2;
    }
    // Chaminé e base.
    makeBox(g, [.62, .72, .58], [0, 2.02, -.22], metal);
    makeBox(g, [.72, .08, .68], [0, 2.4, -.22], blackMetal);
    makeBox(g, [2.12, .12, 1.42], [0, .17, .1], woodDark);
    this.scene.add(g);
    this.ovenRoot = g;
    this.addInteractable(g, 'Forno a lenha', 'Abrir a porta, ajustar a temperatura e assar pizzas', 'Pressione E para abrir ou fechar a porta. Use [ e ] para ajustar a temperatura. Com a pá em mãos, pressione E para colocar ou retirar a pizza.', [2.35, -3.0, 2.25, 1.75, 0, 2.6], 'oven');
  }

  createFridgeStation() {
    const g = new THREE.Group();
    g.position.set(4.05, 0, -2.18);
    const { steel, metal, blackMetal, glass, green } = this.materials;
    makeBox(g, [.95, 2.15, .9], [0, 1.12, 0], steel);
    makeBox(g, [.86, 1.02, .035], [0, 1.65, .47], glass);
    makeBox(g, [.86, .95, .035], [0, .57, .47], glass);
    makeBox(g, [.9, .045, .05], [0, 1.12, .49], metal);
    for (const y of [1.38, .82]) makeBox(g, [.72, .025, .35], [0, y, .19], steel);
    makeBox(g, [.035, .33, .045], [.34, 1.65, .51], blackMetal);
    makeBox(g, [.035, .33, .045], [.34, .58, .51], blackMetal);
    // Potes coloridos vistos através das portas.
    for (let i = 0; i < 3; i++) {
      makeCylinder(g, .11, .11, .12, [-.23 + i * .22, 1.45, .16], [green, this.materials.red, this.materials.cream][i], 20);
      makeCylinder(g, .11, .11, .12, [-.23 + i * .22, .89, .16], [this.materials.cream, green, this.materials.red][i], 20);
    }
    this.scene.add(g);
    this.fridgeRoot = g;
    this.addInteractable(g, 'Geladeira', 'Armazenamento refrigerado de ingredientes', 'Pressione E para consultar o estoque e a disponibilidade dos ingredientes.', [4.05, -2.18, 1.05, 1.0, 0, 2.25], 'storageInventory');
  }

  createStorageShelves() {
    const g = new THREE.Group();
    g.position.set(-4.35, 0, -2.55);
    const { wood, woodDark, red, green, cream, metal } = this.materials;
    for (const y of [.65, 1.35, 2.05]) {
      makeBox(g, [1.0, .08, .55], [0, y, 0], wood);
      makeBox(g, [1.0, .035, .035], [0, y + .08, .26], woodDark);
    }
    for (const x of [-.43, .43]) makeBox(g, [.07, 2.2, .07], [x, 1.15, 0], woodDark);
    const canColors = [red, green, cream, metal, red, green, cream];
    canColors.forEach((mat, i) => {
      const shelf = i < 3 ? .78 : i < 5 ? 1.48 : 2.18;
      const x = i < 3 ? -.28 + i * .28 : i < 5 ? -.2 + (i - 3) * .4 : -.15 + (i - 5) * .3;
      makeCylinder(g, .085, .085, .28, [x, shelf + .15, 0], mat, 20);
      makeCylinder(g, .087, .087, .025, [x, shelf + .3, 0], metal, 20);
    });
    this.scene.add(g);
    this.addInteractable(g, 'Prateleiras de estoque', 'Visualizar ingredientes e utensílios', 'Pressione E para consultar o estoque armazenado na pizzaria.', [-4.3, -2.55, 1.2, .85, 0, 2.35], 'storageInventory');
  }

  createFreezerUnit() {
    const group = new THREE.Group();
    group.name = 'Freezer de armazenamento';
    group.position.set(-4.2, 0, -1.45);
    const { steel, metal, blackMetal, cream, orangeGlow } = this.materials;
    makeBox(group, [.98, .92, .76], [0, .48, 0], steel, 'Corpo do freezer');
    makeBox(group, [1.04, .09, .82], [0, .98, 0], blackMetal, 'Tampa superior do freezer');
    makeBox(group, [.91, .035, .70], [0, 1.035, 0], metal, 'Friso da tampa');
    makeBox(group, [.46, .035, .055], [0, .88, .405], blackMetal, 'Puxador do freezer');
    makeBox(group, [.18, .10, .025], [.32, .70, .397], orangeGlow, 'Indicador de temperatura');
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(.56, .19),
      new THREE.MeshStandardMaterial({ map: createLabelTexture('FREEZER', 'ARMAZENAMENTO'), roughness: .9 }),
    );
    label.position.set(-.20, .66, .396);
    group.add(label);
    for (const x of [-.39, .39]) {
      makeBox(group, [.10, .11, .76], [x, .06, 0], blackMetal, 'Pé do freezer');
    }
    this.scene.add(group);
    this.freezerRoot = group;
    this.addInteractable(group, 'Freezer', 'Armazenamento de ingredientes congelados', 'Pressione E para consultar o estoque e a disponibilidade dos ingredientes.', [-4.2, -1.45, 1.05, .88, 0, 1.25], 'storageInventory');
  }

  createManagementTerminal() {
    const group = new THREE.Group();
    group.name = 'Terminal administrativo da pizzaria';
    // Posição indicada pelo jogador: parede esquerda da cozinha, logo depois da divisória
    // (z ≈ 3,3). A frente (teclado) olha para o centro da cozinha (+X).
    group.position.set(TERMINAL_POS.x, 0, TERMINAL_POS.z);
    group.rotation.y = Math.PI / 2;
    const { woodDark, wood, steel, blackMetal, cream, orangeGlow } = this.materials;
    makeBox(group, [.92, .12, .68], [0, .94, 0], woodDark, 'Tampo do terminal');
    makeBox(group, [.78, .78, .56], [0, .43, 0], wood, 'Base do terminal');
    makeBox(group, [.58, .43, .08], [0, 1.28, -.20], blackMetal, 'Monitor administrativo');
    makeBox(group, [.51, .34, .018], [0, 1.29, -.153], new THREE.MeshStandardMaterial({ color: 0x1c332e, emissive: 0x1a6448, emissiveIntensity: .45, roughness: .3 }), 'Tela verde do terminal');
    makeBox(group, [.18, .035, .13], [0, 1.06, -.10], steel, 'Base do monitor');
    makeBox(group, [.38, .025, .15], [0, 1.015, .15], cream, 'Teclado');
    makeBox(group, [.13, .018, .08], [.29, 1.015, .16], orangeGlow, 'Indicador do terminal');
    for (const x of [-.34, .34]) makeBox(group, [.07, .78, .07], [x, .43, -.25], woodDark, 'Pé lateral');
    this.scene.add(group);
    this.managementTerminal = group;
    this.addInteractable(group, 'Computador da pizzaria', 'Abrir administração, estoque e fornecedores', 'Pressione E para abrir o painel de administração da pizzaria.', [TERMINAL_POS.x, TERMINAL_POS.z, .92, 1.05, 0, 1.85], 'managementTerminal');
  }

  // Recebimento na frente da pizzaria, ao lado da porta: um estrado com uma caixa de papelão por
  // ingrediente entregue, cada uma com a imagem do ingrediente na frente.
  createReceivingArea() {
    const group = new THREE.Group();
    group.name = 'Área de recebimento de mercadorias';
    group.position.set(RECEIVING_POS.x, 0, RECEIVING_POS.z);
    const { woodDark } = this.materials;
    const pallet = makeBox(group, [1.3, .11, .8], [0, .055, 0], woodDark, 'Estrado de recebimento');
    pallet.castShadow = true;
    this.deliveryBoxes = new THREE.Group();
    group.add(this.deliveryBoxes);
    group.visible = false;
    this.scene.add(group);
    this.deliveryReceivingGroup = group;
    this.deliveryReceivingCollider = this.addCollider(RECEIVING_POS.x, RECEIVING_POS.z, 1.4, .9, 'Caixas de recebimento', 0, .8, false);
    this.deliveryReceivingCollider.active = false;
    this.addInteractable(group, 'Recebimento de mercadorias', 'Confirmar chegada dos fornecedores', 'Pressione E para conferir e guardar as mercadorias que chegaram.', null, 'deliveryReceiving');
  }

  // ids: lista de ingredientes entregues (ou booleano). Vazio/false esconde a área.
  setDeliveryReady(ids) {
    const list = Array.isArray(ids) ? ids : (ids ? ['sauce'] : []);
    const next = list.length > 0;
    if (this.deliveryBoxes) {
      for (const child of [...this.deliveryBoxes.children]) {
        this.deliveryBoxes.remove(child);
        child.traverse((node) => {
          node.geometry?.dispose?.();
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          mats.forEach((m) => { m?.map?.dispose?.(); m?.dispose?.(); });
        });
      }
      list.slice(0, 6).forEach((id, index) => {
        const box = this.createDeliveryBox(id);
        const row = Math.floor(index / 3);
        const col = index % 3;
        box.position.set((col - 1) * .4, .11 + row * .4, row ? .0 : .08);
        box.rotation.y = (index % 2 ? -1 : 1) * .06;
        this.deliveryBoxes.add(box);
      });
    }
    if (this.deliveryReceivingGroup) this.deliveryReceivingGroup.visible = next;
    if (this.deliveryReceivingCollider && this.deliveryReceivingCollider.active !== next) {
      this.deliveryReceivingCollider.active = next;
      this.colliderRevision++;
    }
  }

  createDeliveryBox(ingredientId) {
    const info = DELIVERY_INGREDIENTS[ingredientId] || { name: 'Ingrediente', icon: '📦', color: '#e8d2a8' };
    const box = new THREE.Group();
    const cardboard = new THREE.MeshStandardMaterial({ color: 0xc89a5e, roughness: .9 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(.36, .34, .34), cardboard);
    body.position.y = .17;
    body.castShadow = true;
    box.add(body);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(.06, .005, .345), new THREE.MeshStandardMaterial({ color: 0xa87a43, roughness: .8 }));
    tape.position.y = .343;
    box.add(tape);
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 256;
    const g = canvas.getContext('2d');
    g.fillStyle = '#f7ead2'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = info.color; g.fillRect(14, 14, 228, 170);
    g.font = '120px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(info.icon, 128, 102);
    g.fillStyle = '#3a2412'; g.font = '700 30px sans-serif';
    g.fillText(info.name.toUpperCase(), 128, 218);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(.3, .3), new THREE.MeshBasicMaterial({ map: texture }));
    label.position.set(0, .17, .171);
    box.add(label);
    return box;
  }

  clearManagementVisuals() {
    if (!this.managementUpgradeGroup) return;
    this.scene.remove(this.managementUpgradeGroup);
    this.managementUpgradeGroup.traverse((node) => {
      if (node.geometry) node.geometry.dispose();
      if (node.material && node.material !== this.materials.steel && node.material !== this.materials.blackMetal && node.material !== this.materials.orangeGlow) {
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        materials.forEach((material) => material?.dispose?.());
      }
    });
    this.managementUpgradeGroup = null;
  }

  applyManagementUpgrades(levels = {}) {
    this.clearManagementVisuals();
    const group = new THREE.Group();
    group.name = 'Melhorias visuais dos equipamentos';
    const ovenLevel = Math.max(0, Math.min(2, Number(levels.oven) || 0));
    const fridgeLevel = Math.max(0, Math.min(2, Number(levels.fridge) || 0));
    const benchLevel = Math.max(0, Math.min(2, Number(levels.bench) || 0));
    if (ovenLevel > 0) {
      const accent = new THREE.MeshStandardMaterial({ color: ovenLevel > 1 ? 0xc6d1d1 : 0x858e90, metalness: .72, roughness: .28 });
      makeBox(group, [.12, .54, .10], [3.42, 1.0, -2.20], accent, 'Painel externo do forno');
      makeBox(group, [.22, .12, .035], [3.42, 1.43, -2.13], this.materials.orangeGlow, 'Indicador do forno');
      if (ovenLevel > 1) {
        makeBox(group, [.38, .06, .08], [2.35, 2.58, -3.27], this.materials.steel, 'Chapéu industrial do forno');
        makeBox(group, [.08, .24, .08], [3.47, .60, -2.20], this.materials.blackMetal, 'Módulo industrial');
      }
    }
    if (fridgeLevel > 0) {
      const trim = new THREE.MeshStandardMaterial({ color: 0xd3dfe0, metalness: .68, roughness: .24 });
      makeBox(group, [.08, 2.20, .035], [4.54, 1.12, -1.69], trim, 'Acabamento da geladeira');
      if (fridgeLevel > 1) {
        makeBox(group, [.23, .10, .18], [4.05, 2.30, -2.18], this.materials.orangeGlow, 'Indicador de refrigeração avançada');
      }
    }
    if (benchLevel > 0) {
      makeBox(group, [.82, .05, .92], [-.92, 1.04, -1.50], this.materials.steel, 'Extensão da bancada');
      if (benchLevel > 1) {
        makeBox(group, [.045, .10, .88], [-.50, 1.10, -1.50], this.materials.orangeGlow, 'Friso profissional da bancada');
      }
    }
    this.scene.add(group);
    this.managementUpgradeGroup = group;
  }

  applyDecoration(id) {
    if (this.managementDecorationGroups.has(id)) return;
    const group = new THREE.Group();
    group.name = `Personalização: ${id}`;
    const { woodDark, wood, cream, green, steel, orangeGlow } = this.materials;
    if (id === 'plant') {
      makeCylinder(group, .22, .18, .34, [-4.15, .17, 8.6], woodDark, 24);
      const foliage = new THREE.Mesh(new THREE.IcosahedronGeometry(.34, 1), green);
      foliage.position.set(-4.15, .63, 8.6);
      foliage.scale.set(.9, 1.2, .85);
      foliage.castShadow = true;
      group.add(foliage);
      for (let i = 0; i < 4; i++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(.09, .38, 8), green);
        leaf.position.set(-4.15 + Math.cos(i * 1.57) * .16, .80, 8.6 + Math.sin(i * 1.57) * .16);
        leaf.rotation.z = Math.cos(i * 1.57) * .45;
        group.add(leaf);
      }
    } else if (id === 'wallArt') {
      makeBox(group, [.06, 1.0, .78], [4.83, 2.02, 8.8], woodDark, 'Moldura de quadro');
      const canvas = new THREE.Mesh(new THREE.PlaneGeometry(.68, .88), new THREE.MeshStandardMaterial({ map: createLabelTexture('PIZZA', 'FATTA CON AMORE'), roughness: .8 }));
      canvas.rotation.y = -Math.PI / 2;
      canvas.position.set(4.79, 2.02, 8.8);
      group.add(canvas);
    } else if (id === 'warmLamp') {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .48, 8), steel);
      cable.position.set(0, 3.05, 9.0);
      group.add(cable);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(.12, .24, .16, 20, 1, true), woodDark);
      shade.position.set(0, 2.76, 9.0);
      group.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffd39a, emissive: 0xff9b40, emissiveIntensity: 1.4 }));
      bulb.position.set(0, 2.68, 9.0);
      group.add(bulb);
      const light = new THREE.PointLight(0xffc887, 7, 5, 2);
      light.position.set(0, 2.65, 9.0);
      group.add(light);
    } else if (id === 'tableCloth') {
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.12, .82), new THREE.MeshStandardMaterial({ color: 0x9c3527, roughness: .94, side: THREE.DoubleSide }));
      cloth.rotation.x = -Math.PI / 2;
      cloth.position.set(-2.5, 1.02, 8.3);
      group.add(cloth);
      for (let i = -4; i <= 4; i++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(.012, .004, .82), cream);
        stripe.position.set(-2.5 + i * .12, 1.025, 8.3);
        group.add(stripe);
      }
    } else if (id === 'menuBoard') {
      makeBox(group, [.08, 1.05, .78], [4.80, 2.0, 6.7], woodDark, 'Quadro de cardápio');
      const face = new THREE.Mesh(new THREE.PlaneGeometry(.68, .90), new THREE.MeshStandardMaterial({ map: createLabelTexture('MENU', 'PIZZAS • MASSA • FORNO'), roughness: .9 }));
      face.rotation.y = -Math.PI / 2;
      face.position.set(4.75, 2.0, 6.7);
      group.add(face);
      makeBox(group, [.025, .05, .025], [4.73, 1.46, 6.7], orangeGlow);
    }
    this.scene.add(group);
    this.managementDecorationGroups.set(id, group);
  }

  createServiceArea() {
    // Balcão novo: atravessa a loja e funciona como divisória entre cozinha
    // (atrás) e salão de clientes (na frente). O antigo balcão isolado foi removido.
    const g = new THREE.Group();
    g.name = 'Balcão divisório de atendimento';
    g.position.set(-.0875, 0, 4.0);
    const { wood, woodDark, woodLight, metal, steel, cream } = this.materials;

    makeBox(g, [4.325, .91, .76], [0, .455, 0], woodDark, 'Corpo do balcão divisório');
    const top = makeBox(g, [4.48, .12, .86], [0, .97, 0], wood, 'Tampo do balcão de atendimento');
    this.placementSurfaces.push(top);
    makeBox(g, [4.30, .045, .72], [0, .91, 0], woodLight);

    // Painéis ripados voltados ao salão de clientes.
    for (let x = -1.95; x <= 1.95; x += .26) {
      makeBox(g, [.035, .70, .025], [x, .48, .397], woodLight);
    }
    // Friso metálico fino e rodapé escuro.
    makeBox(g, [4.34, .035, .035], [0, .83, .405], metal);
    makeBox(g, [4.34, .09, .79], [0, .09, 0], woodDark);

    // Caixa registradora simples e campainha decorativa, sem bloquear o tampo.
    const register = new THREE.Group();
    register.position.set(1.55, 1.03, -.12);
    makeBox(register, [.38, .16, .28], [0, .08, 0], this.materials.blackMetal);
    makeBox(register, [.31, .13, .035], [0, .22, -.04], woodDark);
    makeBox(register, [.28, .025, .02], [0, .225, -.015], cream);
    makeCylinder(register, .045, .045, .025, [-.27, .035, .13], metal, 16);
    g.add(register);

    // Pequeno letreiro acima do balcão, sem parede fechando a visão entre os lados.
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.65, .42),
      new THREE.MeshStandardMaterial({ map: createLabelTexture('OLD PIZZA’S', 'PEDIDOS AQUI'), roughness: .82 }),
    );
    sign.position.set(-.1, 2.05, .02);
    g.add(sign);
    makeBox(g, [.045, .98, .045], [-.95, 1.55, -.03], woodDark);
    makeBox(g, [.045, .98, .045], [.75, 1.55, -.03], woodDark);

    this.scene.add(g);
    this.addInteractable(
      g,
      'Balcão de atendimento',
      'Área para receber e entregar pedidos',
      'Leve a caixa fechada até o balcão e pressione E para concluir a entrega.',
      [-.0875, 4.0, 4.42, .88, 0, .93],
      'serviceCounter',
    );
    // Tampo físico para os utensílios apoiados; não bloqueia o jogador.
    this.addCollider(-.0875, 4.0, 4.42, .86, 'Tampo do balcão divisório', .91, 1.10, true);

    // Trechos altos de divisória nas laterais, deixando o balcão central aberto
    // e reservando uma passagem com portinhola no canto direito.
    const wallMat = this.materials.plaster;
    const dividerZ = 4.0;
    const dividerParts = [
      { x: -3.625, w: 2.75, name: 'Divisória esquerda' },
      { x: 2.55, w: .95, name: 'Divisória direita interna' },
      { x: 4.475, w: .95, name: 'Divisória direita externa' },
    ];
    for (const part of dividerParts) {
      makeBox(this.scene, [part.w, 2.65, .16], [part.x, 1.325, dividerZ], wallMat, part.name);
      makeBox(this.scene, [part.w, .12, .20], [part.x, 2.60, dividerZ], woodDark);
      this.addCollider(part.x, dividerZ, part.w, .18, part.name, 0, 2.65, false);
    }
    // Acabamento em madeira nas bordas da divisória.
    for (const x of [-4.99, -2.25, 2.075, 3.025, 4.0, 4.95]) {
      makeBox(this.scene, [.07, 2.68, .22], [x, 1.34, dividerZ], woodDark);
    }

    // Luminárias pequenas voltadas ao balcão.
    for (const x of [-1.4, .0, 1.4]) {
      makeCylinder(this.scene, .012, .012, .28, [x, 3.06, 3.60], metal, 8);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(.14, .21, .13, 24, 1, true), woodDark);
      shade.position.set(x, 2.85, 3.60);
      this.scene.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffd79a, emissive: 0xffa84a, emissiveIntensity: 1.2 }));
      bulb.position.set(x, 2.76, 3.60);
      this.scene.add(bulb);
      const light = new THREE.PointLight(0xffd6a2, 4.5, 2.8, 2);
      light.position.set(x, 2.67, 3.60);
      this.scene.add(light);
    }
  }

  createDiningArea() {
    const { wood, woodDark, woodLight, green, red, cream, metal } = this.materials;

    // Quatro mesas pequenas ficam junto às paredes laterais. O centro do salão
    // permanece livre para circulação entre a cozinha e a saída.
    const tablePositions = [
      { x: -3.25, z: 6.45 },
      { x: -3.25, z: 10.55 },
      { x: 3.25, z: 6.45 },
      { x: 3.25, z: 10.55 },
    ];

    const makeChair = (x, z, rotationY) => {
      const chair = new THREE.Group();
      chair.position.set(x, 0, z);
      // Geometria local: a frente da cadeira aponta para +Z. A rotação do
      // grupo direciona o assento para a mesa, inclusive nas mesas laterais.
      makeBox(chair, [.46, .075, .44], [0, .47, 0], wood);
      for (const dx of [-.17, .17]) {
        for (const dz of [-.15, .15]) makeBox(chair, [.055, .45, .055], [dx, .235, dz], woodDark);
      }
      makeBox(chair, [.46, .55, .065], [0, .76, -.18], woodDark);
      makeBox(chair, [.40, .035, .035], [0, .88, -.18], woodLight);
      chair.rotation.y = rotationY;
      this.scene.add(chair);
      this.addCollider(x, z, .52, .52, 'Cadeira do salão', 0, 1.05, false);
    };

    for (const { x, z } of tablePositions) {
      const table = new THREE.Group();
      table.position.set(x, 0, z);
      makeBox(table, [.94, .09, .72], [0, .79, 0], wood);
      makeBox(table, [.86, .035, .64], [0, .845, 0], woodLight);
      makeBox(table, [.16, .68, .16], [0, .39, 0], woodDark);
      makeBox(table, [.62, .08, .55], [0, .12, 0], woodDark);
      // Pequeno vaso central para decoração.
      makeCylinder(table, .085, .065, .16, [0, .965, 0], red, 18);
      makeCylinder(table, .055, .055, .04, [0, 1.065, 0], cream, 16);
      const plant = new THREE.Mesh(new THREE.SphereGeometry(.085, 12, 10), green);
      plant.scale.set(.8, 1.35, .8);
      plant.position.set(0, 1.14, 0);
      table.add(plant);
      this.scene.add(table);
      this.addCollider(x, z, 1.02, .80, 'Mesa do salão', 0, .95, false);

      // Cadeiras em lados opostos, viradas para dentro: a da esquerda olha
      // para +X e a da direita olha para -X.
      makeChair(x - .84, z, Math.PI / 2);
      makeChair(x + .84, z, -Math.PI / 2);
    }

    // Plantas ocupam os cantos sem invadir o corredor nem a área de assentos.
    const makePlant = (x, z, scale = 1) => {
      makeCylinder(this.scene, .16 * scale, .12 * scale, .24 * scale, [x, .12 * scale, z], red, 20);
      for (let i = 0; i < 4; i++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(.11 * scale, 12, 10), green);
        leaf.scale.set(.7, 1.35, .55);
        leaf.position.set(x + Math.cos(i * Math.PI / 2) * .10 * scale, .34 * scale, z + Math.sin(i * Math.PI / 2) * .10 * scale);
        leaf.castShadow = true;
        this.scene.add(leaf);
      }
    };
    makePlant(-4.42, 12.35, 1.05);
    makePlant(4.42, 5.15, .92);

    const sideboard = new THREE.Group();
    sideboard.position.set(-4.25, 0, 8.45);
    makeBox(sideboard, [.78, .78, .42], [0, .40, 0], woodDark);
    makeBox(sideboard, [.86, .08, .48], [0, .82, 0], wood);
    makeBox(sideboard, [.68, .035, .025], [0, .56, .215], woodLight);
    makeBox(sideboard, [.08, .08, .04], [0, .40, .245], metal);
    this.scene.add(sideboard);
    this.addCollider(-4.25, 8.45, .92, .56, 'Aparador do salão', 0, .95, false);

    // O quadro central de cardápio foi removido para deixar os pôsteres
    // decorativos laterais livres e a parede visualmente mais limpa.

    // Pendentes posicionados individualmente sobre cada mesa.
    for (const { x, z } of tablePositions) {
      makeCylinder(this.scene, .012, .012, .42, [x, 3.05, z], metal, 8);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(.18, .27, .16, 24, 1, true), woodDark);
      shade.position.set(x, 2.80, z);
      this.scene.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(.055, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffd79a, emissive: 0xffa84a, emissiveIntensity: 1.4 }));
      bulb.position.set(x, 2.69, z);
      this.scene.add(bulb);
      const light = new THREE.PointLight(0xffd6a2, 5.5, 3.2, 2);
      light.position.set(x, 2.58, z);
      this.scene.add(light);
    }
  }

  createCustomerGate() {
    const { wood, woodDark, woodLight, metal } = this.materials;
    const hingeX = 3.025;
    const gateZ = 4.0;
    const width = .975;

    // Pilares e cabeçote da pequena portinhola que liga cozinha e salão.
    for (const x of [hingeX, hingeX + width]) {
      makeBox(this.scene, [.10, 1.18, .15], [x, .59, gateZ], woodDark);
      makeBox(this.scene, [.15, .08, .20], [x, 1.20, gateZ], woodLight);
    }

    const gate = new THREE.Group();
    gate.name = 'Portinhola da cozinha';
    gate.position.set(hingeX, 0, gateZ);
    makeBox(gate, [width, .90, .075], [width / 2, .56, 0], wood);
    makeBox(gate, [width, .07, .09], [width / 2, .13, 0], woodDark);
    makeBox(gate, [width, .07, .09], [width / 2, .99, 0], woodDark);
    for (let x = .18; x < width; x += .20) makeBox(gate, [.025, .72, .025], [x, .56, .045], woodLight);
    makeCylinder(gate, .025, .025, .13, [width - .13, .60, .07], metal, 12);

    this.scene.add(gate);
    const collider = this.addCollider(hingeX + width / 2, gateZ, width, .11, 'Portinhola entre cozinha e salão', 0, 1.08, false);
    this.addInteractable(gate, 'Portinhola do salão', 'Passagem entre cozinha e clientes', 'Pressione E para abrir ou fechar a portinhola e passar para o salão.', null, 'customerGate');
    this.customerGate = { group: gate, collider, isOpen: false, openAngle: -Math.PI / 2 };
    this.swingDoors.push(this.customerGate);
  }

  createAutomaticDoor() {
    const z = FACADE.z;
    const D = FACADE.doorHalf;
    const panelW = D / 2;
    const glassH = 2.44;
    const alu = new THREE.MeshStandardMaterial({ color: 0x2c3035, metalness: .7, roughness: .34 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xcfd4d6, metalness: .9, roughness: .22 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x9cc6cf, metalness: .2, roughness: .06, transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false });
    const frostMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .42, roughness: .5, side: THREE.DoubleSide, depthWrite: false });

    // Caixa do mecanismo acima do vão, batentes laterais e trilho no piso.
    makeBox(this.scene, [D * 2 + .2, .26, .34], [0, 2.62, z + .02], alu, 'Caixa do mecanismo da porta');
    for (const s of [-1, 1]) makeBox(this.scene, [.1, FACADE.doorHeight, .3], [s * (D - .05), FACADE.doorHeight / 2, z], alu);
    makeBox(this.scene, [D * 2, .02, .16], [0, .01, z], alu);

    // Sensor de presença com LED indicador (verde = aberta, âmbar = fechada).
    makeBox(this.scene, [.36, .09, .06], [0, 2.62, z + .22], alu, 'Sensor da porta');
    const ledMat = new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff9a10, emissiveIntensity: 2.2 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 6), ledMat);
    led.position.set(0, 2.62, z + .255);
    this.scene.add(led);

    const buildPanel = (parent, width, handleSide = 0) => {
      const y0 = .05;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(width - .08, glassH - .2), glassMat);
      glass.position.set(0, y0 + glassH / 2, 0);
      parent.add(glass);
      makeBox(parent, [.06, glassH, .06], [-width / 2 + .03, y0 + glassH / 2, 0], alu);
      makeBox(parent, [.06, glassH, .06], [width / 2 - .03, y0 + glassH / 2, 0], alu);
      makeBox(parent, [width, .08, .07], [0, y0 + glassH - .04, 0], alu);
      makeBox(parent, [width, .16, .07], [0, y0 + .08, 0], alu);
      const band = new THREE.Mesh(new THREE.PlaneGeometry(width - .08, .14), frostMat);
      band.position.set(0, 1.18, 0);
      parent.add(band);
      if (handleSide) {
        const hx = handleSide * (width / 2 - .13);
        makeCylinder(parent, .022, .022, .95, [hx, 1.05, .07], steel, 10);
        for (const hy of [.62, 1.48]) makeBox(parent, [.025, .025, .07], [hx, hy, .035], steel);
      }
    };

    // Duas laterais fixas e duas folhas deslizantes. Abertas, as folhas cobrem as laterais
    // e deixam um vão livre de 2,2 m no centro.
    for (const side of [-1, 1]) {
      const fixed = new THREE.Group();
      fixed.position.set(side * (D - panelW / 2), 0, z);
      buildPanel(fixed, panelW);
      this.scene.add(fixed);
      this.addCollider(side * (D - panelW / 2), z, panelW, .16, 'Vitrine fixa da entrada', 0, 2.6, false);
    }
    const leaves = [];
    for (const side of [-1, 1]) {
      const leaf = new THREE.Group();
      leaf.name = 'Folha da porta automática';
      leaf.position.set(side * (panelW / 2), 0, z + .075);
      buildPanel(leaf, panelW, -side);
      this.scene.add(leaf);
      leaves.push({ group: leaf, side });
    }
    const collider = this.addCollider(0, z, panelW * 2, .16, 'Porta de vidro automática', 0, 2.6, false);
    this.autoDoor = { leaves, panelW, progress: 0, hold: 0, collider, ledMat, wasOpen: false };

    // Soleira de pedra e capacho de boas-vindas.
    makeBox(this.scene, [D * 2 + .5, .06, .5], [0, .03, z + .36], new THREE.MeshStandardMaterial({ color: 0x91836d, roughness: .96 }));
    const matCanvas = document.createElement('canvas');
    matCanvas.width = 512;
    matCanvas.height = 208;
    const mg = matCanvas.getContext('2d');
    mg.fillStyle = '#2a1c16';
    mg.fillRect(0, 0, 512, 208);
    mg.strokeStyle = '#a2402c';
    mg.lineWidth = 10;
    mg.strokeRect(12, 12, 488, 184);
    mg.fillStyle = '#f0dcb4';
    mg.textAlign = 'center';
    mg.textBaseline = 'middle';
    mg.font = 'bold 66px Georgia, serif';
    mg.fillText('BEM-VINDO', 256, 82);
    mg.font = '30px Georgia, serif';
    mg.fillStyle = '#e0a860';
    mg.fillText('OLD PIZZA’S', 256, 150);
    const matTexture = new THREE.CanvasTexture(matCanvas);
    matTexture.colorSpace = THREE.SRGBColorSpace;
    matTexture.anisotropy = 8;
    const doormat = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .97), new THREE.MeshStandardMaterial({ map: matTexture, roughness: 1 }));
    doormat.rotation.x = -Math.PI / 2;
    doormat.position.set(0, .072, z + 1.35);
    doormat.receiveShadow = true;
    this.scene.add(doormat);

    // Placa de saída, vista de dentro, acima da porta.
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(.9, .28),
      new THREE.MeshBasicMaterial({ map: createLabelTexture('SAÍDA', 'OBRIGADO PELA VISITA'), transparent: true, toneMapped: false }),
    );
    exitSign.position.set(0, 3.0, z - .125);
    exitSign.rotation.y = Math.PI;
    this.scene.add(exitSign);
  }

  updateAutomaticDoor(delta, playerPosition, customerPositions = []) {
    const door = this.autoDoor;
    if (!door) return;
    const dt = Math.min(delta, .05);
    // Sensor: abre quando o jogador se aproxima, de qualquer um dos lados, e
    // segura a porta aberta por um instante depois que ele passa.
    let sensed = false;
    if (playerPosition) {
      const dz = playerPosition.z - FACADE.z;
      sensed = Math.abs(playerPosition.x) < FACADE.doorHalf + .7 && dz > -2.4 && dz < 2.7;
    }
    // O mesmo sensor reconhece clientes que estão atravessando a entrada,
    // inclusive na saída. A porta permanece aberta enquanto qualquer NPC
    // estiver na zona de passagem.
    if (!sensed && customerPositions?.length) {
      sensed = customerPositions.some((position) => {
        const dz = position.z - FACADE.z;
        return Math.abs(position.x) < FACADE.doorHalf + .45 && dz > -2.0 && dz < 2.25;
      });
    }
    if (sensed) door.hold = .95;
    else door.hold = Math.max(0, door.hold - dt);
    const target = door.hold > 0 ? 1 : 0;
    const speed = target ? 1 / .8 : 1 / 1.15;
    if (door.progress < target) door.progress = Math.min(target, door.progress + speed * dt);
    else if (door.progress > target) door.progress = Math.max(target, door.progress - speed * dt);

    const p = door.progress;
    const eased = p * p * (3 - 2 * p);
    for (const leaf of door.leaves) leaf.group.position.x = leaf.side * (door.panelW / 2 + door.panelW * eased);

    // Com vão livre de pelo menos ~1,6 m a passagem é liberada.
    const blocking = eased < .72;
    if (door.collider.active !== blocking) {
      door.collider.active = blocking;
      this.colliderRevision++;
    }
    const open = eased > .5;
    if (open !== door.wasOpen) {
      door.wasOpen = open;
      door.ledMat.color.setHex(open ? 0x40ff80 : 0xffb040);
      door.ledMat.emissive.setHex(open ? 0x10e060 : 0xff9a10);
    }
  }


  createOutdoorArea() {
    const { wood, woodDark, woodLight, green, red, cream, metal } = this.materials;
    const grass = new THREE.MeshStandardMaterial({ color: 0x405536, roughness: 1 });
    const paving = new THREE.MeshStandardMaterial({ color: 0x817969, roughness: .98 });
    const grout = new THREE.MeshStandardMaterial({ color: 0x5b5549, roughness: 1 });
    const hedge = new THREE.MeshStandardMaterial({ color: 0x34502d, roughness: 1 });
    const warmBulb = new THREE.MeshStandardMaterial({
      color: 0xffd79a,
      emissive: 0xffa84a,
      emissiveIntensity: 1.6,
      roughness: .35,
    });

    // Pátio aberto: gramado de base e piso de pedra mais largo que a porta.
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(18, .18, 20), grass);
    lawn.position.set(0, -.17, 23.55);
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    const patio = new THREE.Mesh(new THREE.BoxGeometry(13.1, .12, 15.0), paving);
    patio.position.set(0, -.045, 21.0);
    patio.receiveShadow = true;
    this.scene.add(patio);

    // Juntas de pedra em grelha discreta para dar escala ao piso.
    for (let x = -5.85; x <= 5.86; x += 1.30) {
      makeBox(this.scene, [.018, .008, 14.82], [x, .019, 21.0], grout);
    }
    for (let z = 13.95; z <= 28.1; z += 1.18) {
      makeBox(this.scene, [13.0, .008, .018], [0, .019, z], grout);
    }

    // Caminho claro da porta para o pátio. Mantém a passagem livre ao entrar.
    const path = new THREE.Mesh(new THREE.BoxGeometry(3.6, .035, 5.6), new THREE.MeshStandardMaterial({ color: 0xa49a84, roughness: .96 }));
    path.position.set(0, .035, 16.55);
    path.receiveShadow = true;
    this.scene.add(path);
    for (let z = 13.95; z <= 19.1; z += .72) {
      makeBox(this.scene, [3.54, .009, .016], [0, .055, z], grout);
    }

    // Bordas baixas de pedra e cercas de madeira que definem o limite do jardim.
    makeBox(this.scene, [.22, .28, 14.8], [-6.62, .14, 21.0], woodDark, 'Borda externa esquerda');
    makeBox(this.scene, [.22, .28, 14.8], [6.62, .14, 21.0], woodDark, 'Borda externa direita');
    for (const side of [-1, 1]) makeBox(this.scene, [4.75, .28, .22], [side * 4.175, .14, 28.45], woodDark, 'Borda externa ao fundo');
    this.addCollider(-6.62, 21.0, .24, 14.8, 'Cerca externa esquerda', 0, 1.05, false);
    this.addCollider(6.62, 21.0, .24, 14.8, 'Cerca externa direita', 0, 1.05, false);
    for (const side of [-1, 1]) this.addCollider(side * 4.175, 28.45, 4.75, .24, 'Cerca externa ao fundo', 0, 1.05, false);

    for (const side of [-1, 1]) {
      for (let z = 14.3; z <= 27.9; z += 2.25) {
        makeBox(this.scene, [.14, 1.05, .14], [side * 6.55, .525, z], woodDark);
      }
      makeBox(this.scene, [.08, .09, 14.0], [side * 6.55, .38, 21.1], wood);
      makeBox(this.scene, [.08, .09, 14.0], [side * 6.55, .86, 21.1], woodLight);
    }
    for (const x of [-6.55, -4.4, 4.4, 6.55]) {
      makeBox(this.scene, [.14, 1.05, .14], [x, .525, 28.35], woodDark);
    }
    for (const side of [-1, 1]) {
      makeBox(this.scene, [4.75, .09, .08], [side * 4.175, .38, 28.35], wood);
      makeBox(this.scene, [4.75, .09, .08], [side * 4.175, .86, 28.35], woodLight);
      // Portão aberto: pilares altos com lanterna e caminho de pedra até a rua.
      makeBox(this.scene, [.26, 1.9, .26], [side * 1.95, .95, 28.4], woodDark, 'Pilar do portão');
      makeBox(this.scene, [.4, .1, .4], [side * 1.95, 1.95, 28.4], woodLight);
      makeBox(this.scene, [.2, .26, .2], [side * 1.95, 2.13, 28.4], warmBulb);
      makeBox(this.scene, [.3, .06, .3], [side * 1.95, 2.3, 28.4], woodDark);
    }
    const gatePath = new THREE.Mesh(new THREE.BoxGeometry(3.6, .035, 11.2), new THREE.MeshStandardMaterial({ color: 0xa49a84, roughness: .96 }));
    gatePath.position.set(0, -.07, 34.0);
    gatePath.receiveShadow = true;
    this.scene.add(gatePath);
    for (let z = 28.9; z <= 39.4; z += .72) makeBox(this.scene, [3.54, .009, .016], [0, -.05, z], grout);

    // Mesas compactas para refeições ao ar livre, deixando o caminho da porta livre.
    const outdoorTables = [
      // Duas fileiras alinhadas, fora do caminho central e longe dos postes e vasos.
      ...[16.9, 19.7, 22.5, 25.3].flatMap((z) => [{ x: -3.5, z }, { x: 3.5, z }]),
    ];
    const makeOutdoorChair = (x, z, rotationY) => {
      const chair = new THREE.Group();
      chair.position.set(x, 0, z);
      makeBox(chair, [.43, .075, .43], [0, .46, 0], wood);
      for (const dx of [-.155, .155]) {
        for (const dz of [-.15, .15]) makeBox(chair, [.05, .43, .05], [dx, .225, dz], woodDark);
      }
      makeBox(chair, [.43, .52, .06], [0, .73, -.175], woodDark);
      makeBox(chair, [.37, .035, .035], [0, .91, -.175], woodLight);
      chair.rotation.y = rotationY;
      this.scene.add(chair);
      this.addCollider(x, z, .49, .49, 'Cadeira externa', 0, 1.0, false);
    };

    for (const { x, z } of outdoorTables) {
      const table = new THREE.Group();
      table.position.set(x, 0, z);
      makeCylinder(table, .62, .62, .09, [0, .78, 0], wood, 32);
      makeCylinder(table, .12, .15, .67, [0, .39, 0], woodDark, 18);
      makeCylinder(table, .46, .46, .08, [0, .08, 0], woodDark, 24);
      makeCylinder(table, .075, .06, .14, [0, .90, 0], red, 18);
      makeCylinder(table, .047, .047, .035, [0, 1.0, 0], cream, 16);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 10), green);
      leaf.scale.set(.78, 1.35, .78);
      leaf.position.set(0, 1.08, 0);
      leaf.castShadow = true;
      table.add(leaf);
      this.scene.add(table);
      this.addCollider(x, z, 1.30, 1.30, 'Mesa externa', 0, .95, false);

      // Duas cadeiras em lados opostos, sempre apontadas para a mesa.
      makeOutdoorChair(x - .86, z, Math.PI / 2);
      makeOutdoorChair(x + .86, z, -Math.PI / 2);
    }

    // Vasos de plantas junto às cercas para dar acabamento sem apertar o pátio.
    const makeOutdoorPlanter = (x, z, scale = 1) => {
      makeCylinder(this.scene, .25 * scale, .20 * scale, .34 * scale, [x, .17 * scale, z], red, 20);
      for (let i = 0; i < 5; i++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(.17 * scale, 12, 10), hedge);
        leaf.scale.set(.72, 1.45, .70);
        leaf.position.set(x + Math.cos(i * Math.PI * 2 / 5) * .16 * scale, .48 * scale, z + Math.sin(i * Math.PI * 2 / 5) * .16 * scale);
        leaf.castShadow = true;
        this.scene.add(leaf);
      }
      this.addCollider(x, z, .52 * scale, .52 * scale, 'Vaso externo', 0, .75 * scale, false);
    };
    makeOutdoorPlanter(-5.75, 15.8, 1.0);
    makeOutdoorPlanter(-5.75, 26.7, 1.0);
    makeOutdoorPlanter(5.72, 18.3, .92);
    makeOutdoorPlanter(5.72, 26.5, 1.0);

    // Floreiras compridas no fundo do pátio, integradas à cerca sem fechar o portão.
    const flowerbedMat = new THREE.MeshStandardMaterial({ color: 0x76503b, roughness: .9 });
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x382b20, roughness: 1 });
    for (const side of [-1, 1]) {
      const x = side * 4.25;
      const z = 27.35;
      makeBox(this.scene, [1.25, .42, .42], [x, .21, z], flowerbedMat);
      makeBox(this.scene, [1.14, .045, .34], [x, .44, z], soilMat);
      for (let i = 0; i < 5; i++) {
        const shrub = new THREE.Mesh(new THREE.SphereGeometry(.19, 10, 8), hedge);
        shrub.scale.set(1.1, .9, .9);
        shrub.position.set(x - .48 + i * .24, .61 + (i % 2) * .05, z);
        this.scene.add(shrub);
      }
      this.addCollider(x, z, 1.35, .52, 'Floreira do pátio', 0, .85, false);
    }

    // As duas árvores de enquadramento do gramado são instanciadas em GLB
    // pelo módulo city.js, junto com as árvores das calçadas.

    // Postes com lanternas quentes: iluminação de noite sem teto sobre o pátio.
    for (const [x, z] of [[-5.55, 17.4], [5.55, 22.0], [-5.55, 27.0]]) {
      makeBox(this.scene, [.13, 2.45, .13], [x, 1.225, z], woodDark);
      makeBox(this.scene, [.36, .10, .36], [x, 2.50, z], woodLight);
      makeBox(this.scene, [.27, .36, .27], [x, 2.75, z], this.materials.blackMetal);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(.18, .23, .18), warmBulb);
      glass.position.set(x, 2.75, z);
      this.scene.add(glass);
      makeBox(this.scene, [.35, .06, .35], [x, 2.98, z], woodDark);
      const lamp = new THREE.PointLight(0xffc783, 3.2, 6.5, 2);
      lamp.position.set(x, 2.72, z);
      this.scene.add(lamp);
    }

    // Iluminação ambiente adicional para o lado externo.
    const outdoorFill = new THREE.HemisphereLight(0xd9e4c2, 0x35412c, .72);
    outdoorFill.position.set(0, 8, 21);
    this.scene.add(outdoorFill);
    const patioLight = new THREE.PointLight(0xffc98c, 12, 15, 2);
    patioLight.position.set(0, 3.8, 22.0);
    this.scene.add(patioLight);

    // Ambientação externa: céu, cidade e fachada com letreiro.
    this.exterior = [createSky(this.scene), createCity(this), createFacade(this)];
  }

  createFinishingStation() {
    // Bancada dedicada à finalização, posicionada no centro da cozinha para
    // facilitar o transporte da pizza desde o forno.
    const station = new THREE.Group();
    station.name = 'Estação de finalização';
    station.position.set(0, 0, -.25);
    const { wood, woodDark, woodLight, steel, metal } = this.materials;

    makeBox(station, [3.35, .86, 1.38], [0, .45, 0], woodDark);
    const top = makeBox(station, [3.48, .12, 1.48], [0, .94, 0], wood);
    this.placementSurfaces.push(top);
    makeBox(station, [3.34, .035, 1.35], [0, .89, 0], woodLight);
    for (const x of [-1.48, 1.48]) {
      for (const z of [-.55, .55]) makeBox(station, [.10, .14, .10], [x, .08, z], woodDark);
    }

    const board = new THREE.Mesh(
      new THREE.CylinderGeometry(.49, .49, .035, 64),
      woodLight,
    );
    board.position.set(.25, 1.0175, 0);
    board.castShadow = true;
    board.receiveShadow = true;
    station.add(board);
    this.placementSurfaces.push(board);
    this.finishingBoard = board;

    // Acabamento da tábua: aro escuro, cabo e frisos de inox na borda do tampo.
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.49, .011, 8, 64), woodDark);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(.25, 1.034, 0);
    station.add(rim);
    makeBox(station, [.30, .022, .08], [.25 + .49 + .12, 1.0175, 0], woodLight);
    makeBox(station, [3.5, .02, .03], [0, .995, .745], steel);
    makeBox(station, [3.5, .02, .03], [0, .995, -.745], steel);
    const finishPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(.9, .45),
      new THREE.MeshStandardMaterial({ map: createLabelTexture('FINALIZAÇÃO', 'CORTE • EMBALE • ENTREGUE'), roughness: .8 }),
    );
    finishPlate.position.set(0, .55, .692);
    station.add(finishPlate);

    // Temperos e guardanapos de apoio (decorativos).
    const { cream: creamMat } = this.materials;
    makeCylinder(station, .042, .042, .12, [1.5, 1.06, -.5], creamMat, 18);
    makeCylinder(station, .044, .044, .02, [1.5, 1.13, -.5], metal, 18);
    const oilMat = new THREE.MeshStandardMaterial({ color: 0xa4381f, roughness: .25, transparent: true, opacity: .92 });
    makeCylinder(station, .035, .035, .16, [1.38, 1.08, -.52], oilMat, 14);
    makeCylinder(station, .014, .016, .06, [1.38, 1.19, -.52], oilMat, 10);
    makeCylinder(station, .018, .018, .02, [1.38, 1.23, -.52], woodDark, 10);
    makeBox(station, [.17, .1, .1], [1.64, 1.05, -.42], metal);
    makeBox(station, [.15, .03, .08], [1.64, 1.115, -.42], creamMat);

    // Lâmpada pendente exclusiva sobre a bancada.
    makeCylinder(this.scene, .018, .018, .48, [.25, 3.02, .1], metal, 10);
    const stationShade = new THREE.Mesh(new THREE.CylinderGeometry(.28, .42, .22, 32, 1, true), woodDark);
    stationShade.position.set(.25, 2.73, .1);
    stationShade.castShadow = true;
    this.scene.add(stationShade);
    const stationBulb = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffd79a, emissive: 0xffa84a, emissiveIntensity: 1.6 }));
    stationBulb.position.set(.25, 2.61, .1);
    this.scene.add(stationBulb);
    const stationLight = new THREE.PointLight(0xffdca8, 11, 4.2, 2);
    stationLight.position.set(.25, 2.45, .1);
    this.scene.add(stationLight);

    // Ponto de ancoragem para colocar a pizza já assada na bancada.
    const anchor = new THREE.Group();
    anchor.name = 'Suporte da pizza na finalização';
    // O centro da tábua é (0.25, 1.0175, 0) dentro da estação (z = 0.10).
    // A superfície superior fica em y = 1.035; a pizza agora é ancorada
    // exatamente nesse centro, evitando que as fatias apareçam fora da bancada.
    anchor.position.set(.25, 1.035, -.25);
    this.scene.add(anchor);
    this.finishingAnchor = anchor;

    this.scene.add(station);
    this.finishingStation = station;
    this.addInteractable(
      station,
      'Bancada de finalização',
      'Corte e embale a pizza',
      'Traga a pizza assada com a pá, coloque-a nesta bancada e finalize o pedido.',
      [0, -.25, 3.55, 1.58, 0, 1.0],
      'finishingStation',
    );
    // O tampo termina em y = 1.0: objetos apoiados nele (base ~1.008) não podem colidir com este volume.
    this.addCollider(0, -.25, 3.48, 1.48, 'Tampo da bancada de finalização', .9, 1.0, true);

    // Cortador de pizza com roda metálica vertical e cabo de madeira.
    const cutter = new THREE.Group();
    cutter.name = 'Cortador de pizza';
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0xc5c9c7, metalness: .82, roughness: .24 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x9b683f, roughness: .68 });
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.078, .078, .018, 32), wheelMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(0, .085, 0);
    wheel.castShadow = true;
    cutter.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, .026, 18), metal);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, .085, 0);
    cutter.add(hub);
    cutter.userData.wheel = wheel;
    const guard = new THREE.Mesh(new THREE.TorusGeometry(.092, .006, 8, 24, Math.PI), metal);
    guard.position.set(0, .085, 0);
    cutter.add(guard);
    const hangLoop = new THREE.Mesh(new THREE.TorusGeometry(.018, .005, 6, 14), metal);
    hangLoop.position.set(0, .4, -.125);
    hangLoop.rotation.y = Math.PI / 2;
    cutter.add(hangLoop);
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(.027, .22, 4, 10), handleMat);
    handle.rotation.z = -.38;
    handle.position.set(0, .225, -.055);
    handle.castShadow = true;
    cutter.add(handle);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(.034, .034, .09, 16), woodDark);
    grip.rotation.z = -.38;
    grip.position.set(0, .325, -.095);
    cutter.add(grip);
    cutter.position.set(1.35, 1.005, .10);
    cutter.userData.pickup = {
      name: 'Cortador de pizza',
      description: 'Roda metálica para cortar a pizza',
      type: 'pizzaCutter',
      holdDistance: .92,
      bottomOffset: -.01,
    };
    this.pizzaCutter = cutter;
    this.scene.add(cutter);
    this.pickups.push(cutter);

    // Caixa de pizza aberta, com bandeja, quatro laterais e tampa articulada.
    const box = new THREE.Group();
    box.name = 'Caixa de pizza aberta';
    const cardboard = new THREE.MeshStandardMaterial({ color: 0xc99a62, roughness: .92 });
    const cardboardInside = new THREE.MeshStandardMaterial({ color: 0xe0bb83, roughness: .95 });
    const boxDark = new THREE.MeshStandardMaterial({ color: 0x9b673c, roughness: .9 });
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(.94, .035, .94), cardboard);
    bottom.position.y = .025;
    bottom.castShadow = true;
    bottom.receiveShadow = true;
    box.add(bottom);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(.88, .009, .88), cardboardInside);
    floor.position.y = .047;
    box.add(floor);
    for (const x of [-.452, .452]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(.035, .13, .89), cardboard);
      wall.position.set(x, .09, 0);
      wall.castShadow = true;
      box.add(wall);
    }
    for (const z of [-.452, .452]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(.89, .13, .035), cardboard);
      wall.position.set(0, .09, z);
      wall.castShadow = true;
      box.add(wall);
    }
    const boxLogo = createBoxLogoTexture();
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(.80, .80), new THREE.MeshStandardMaterial({ map: boxLogo, roughness: .9 }));
    logo.rotation.x = -Math.PI / 2;
    logo.position.set(0, .0525, 0);
    box.add(logo);

    const lid = new THREE.Group();
    lid.name = 'Tampa articulada da caixa';
    lid.position.set(0, .145, -.46);
    const lidPanel = new THREE.Mesh(new THREE.BoxGeometry(.96, .025, .96), cardboard);
    lidPanel.position.set(0, .012, .48);
    lidPanel.castShadow = true;
    lid.add(lidPanel);
    const lidPrint = new THREE.Mesh(new THREE.PlaneGeometry(.80, .80), new THREE.MeshStandardMaterial({ map: boxLogo, roughness: .9 }));
    lidPrint.rotation.x = -Math.PI / 2;
    lidPrint.position.set(0, .026, .48);
    lid.add(lidPrint);
    const frontTab = new THREE.Mesh(new THREE.BoxGeometry(.20, .045, .035), cardboard);
    frontTab.position.set(0, .005, .94);
    lid.add(frontTab);
    lid.rotation.x = -1.92; // Tampa aberta inclinada para trás, sem atravessar a frente da bancada.
    box.add(lid);
    this.pizzaBoxLid = lid;

    const holder = new THREE.Group();
    holder.name = 'Compartimento das fatias';
    holder.position.set(0, .052, 0);
    box.add(holder);
    this.pizzaBoxHolder = holder;
    box.position.set(-1.12, 1.01, .12); // Caixa centrada na área livre do tampo, totalmente apoiada.
    box.userData.interaction = {
      title: 'Caixa de pizza',
      subtitle: 'Coloque todas as fatias e feche a tampa',
      message: 'Coloque as fatias dentro da caixa. Quando todas estiverem guardadas, pressione E para fechar.',
      kind: 'pizzaBox',
    };
    this.pizzaBox = box;
    this.scene.add(box);
    this.interactables.push(box);
  }

  createDecor() {
    const { woodDark, cream, green, red, metal } = this.materials;
    // Quadro de menu na parede esquerda.
    const board = new THREE.Group();
    board.position.set(-4.86, 2.25, -.1);
    const frame = makeBox(board, [1.45, .95, .08], [0, 0, 0], woodDark);
    const menu = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .8), new THREE.MeshStandardMaterial({ map: createLabelTexture('MENU', 'MASSAS • MOLHOS • SABORES'), roughness: .9 }));
    menu.position.set(.05, 0, 0);
    board.add(menu);
    board.rotation.y = Math.PI / 2;
    this.scene.add(board);

    // Relógio decorativo na parede do fundo.
    const clock = new THREE.Group();
    clock.position.set(-2.8, 2.65, -3.84);
    makeCylinder(clock, .34, .34, .08, [0, 0, 0], woodDark, 40).rotation.x = Math.PI / 2;
    makeCylinder(clock, .29, .29, .09, [0, 0, .045], cream, 40).rotation.x = Math.PI / 2;
    makeBox(clock, [.025, .19, .02], [0, .06, .1], woodDark);
    makeBox(clock, [.16, .025, .02], [.06, 0, .1], woodDark);
    this.scene.add(clock);

    // Vasos pequenos com plantas para dar vida ao ambiente.
    for (const [x, z] of [[-4.35, -.7]]) {
      makeCylinder(this.scene, .2, .16, .3, [x, .16, z], red, 24);
      for (let i = 0; i < 5; i++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 10), green);
        leaf.scale.set(.65, 1.4, .55);
        leaf.position.set(x + Math.sin(i * 1.3) * .13, .48 + (i % 2) * .05, z + Math.cos(i * 1.3) * .12);
        leaf.castShadow = true;
        this.scene.add(leaf);
      }
    }

    // Luminárias pendentes.
    for (const x of [-2.4, 1.2, 4.0]) {
      makeCylinder(this.scene, .018, .018, .48, [x, 3.02, .8], metal, 10);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(.28, .42, .22, 32, 1, true), woodDark);
      shade.position.set(x, 2.73, .8);
      shade.castShadow = true;
      this.scene.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffd79a, emissive: 0xffa84a, emissiveIntensity: 1.5 }));
      bulb.position.set(x, 2.61, .8);
      this.scene.add(bulb);
    }
  }

  createRoomDetails() {
    const { woodDark, woodLight, dark } = this.materials;

    // Rodapés em madeira escura.
    for (const [size, pos] of [
      [[.05, .14, 17.2], [-4.865, .07, 4.75]],
      [[.05, .14, 17.2], [4.865, .07, 4.75]],
      [[9.6, .14, .05], [0, .07, -3.865]],
    ]) makeBox(this.scene, size, pos, woodDark);

    // Revestimento de azulejo "metrô" nas paredes, com requadro de madeira.
    const bands = [
      { size: [.025, .92, 17.2], pos: [-4.878, .6, 4.75], cap: [.05, .04, 17.2], capPos: [-4.865, 1.08, 4.75], rep: [17, 2] },
      { size: [.025, .92, 17.2], pos: [4.878, .6, 4.75], cap: [.05, .04, 17.2], capPos: [4.865, 1.08, 4.75], rep: [17, 2] },
      { size: [5.78, .92, .025], pos: [-1.99, .6, -3.878], cap: [5.78, .04, .05], capPos: [-1.99, 1.08, -3.865], rep: [6, 2] },
    ];
    for (const band of bands) {
      const mat = new THREE.MeshStandardMaterial({ map: createSubwayTexture(band.rep[0], band.rep[1]), roughness: .36, metalness: .04 });
      makeBox(this.scene, band.size, band.pos, mat);
      makeBox(this.scene, band.cap, band.capPos, woodDark);
    }

    // Tapete no corredor central.
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 8.2), new THREE.MeshStandardMaterial({ map: createRugTexture(), roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, .007, 8.65);
    rug.receiveShadow = true;
    this.scene.add(rug);

    // Letreiro de neon na parede do fundo.
    const neonGroup = new THREE.Group();
    neonGroup.position.set(-.75, 2.55, -3.86);
    makeBox(neonGroup, [1.95, .64, .04], [0, 0, -.01], dark);
    const neon = new THREE.Mesh(
      new THREE.PlaneGeometry(1.84, .54),
      new THREE.MeshBasicMaterial({ map: createNeonTexture('OLD PIZZA’S'), transparent: true, toneMapped: false }),
    );
    neon.position.z = .02;
    neonGroup.add(neon);
    this.scene.add(neonGroup);
    this.neonLight = new THREE.PointLight(0xff7a4a, 4, 3.5, 2);
    this.neonLight.position.set(-.75, 2.45, -3.4);
    this.scene.add(this.neonLight);

    // Quadros na parede direita.
    [[7.45, 'NAPOLETANA', 'DESDE 1998', '#8a2f21'], [9.05, 'MARGHERITA', 'TRADIÇÃO', '#2f5a3b']].forEach(([z, title, sub, color]) => {
      makeBox(this.scene, [.05, 1.0, .74], [4.865, 2.05, z], woodDark);
      const poster = new THREE.Mesh(new THREE.PlaneGeometry(.62, .88), new THREE.MeshStandardMaterial({ map: createPosterTexture(title, sub, color), roughness: .9 }));
      poster.position.set(4.838, 2.05, z);
      poster.rotation.y = -Math.PI / 2;
      this.scene.add(poster);
    });
  }

  createLighting() {
    const ambient = new THREE.HemisphereLight(0xffe7c7, 0x514133, 1.35);
    this.scene.add(ambient);

    // Preenchimento de luz solar quente para fachadas, rua e novos quarteirões.
    // Sem sombras próprias: a luz de sombra de alta qualidade continua dedicada
    // à área de trabalho da pizzaria para preservar o desempenho.
    const exteriorSun = new THREE.DirectionalLight(0xffc49a, 1.05);
    exteriorSun.position.set(-48, 58, 112);
    this.scene.add(exteriorSun);

    const key = new THREE.DirectionalLight(0xffd6a2, 2.25);
    key.position.set(-3, 7, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -9;
    key.shadow.camera.right = 9;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -9;
    key.shadow.bias = -.0002;
    key.shadow.normalBias = .02;
    this.scene.add(key);

    const warm = new THREE.PointLight(0xffa45e, 35, 9, 2);
    warm.position.set(2.35, 1.5, -2.3);
    this.scene.add(warm);
    const service = new THREE.PointLight(0xffd19b, 18, 7, 2);
    service.position.set(1.4, 2.55, 2.2);
    this.scene.add(service);
  }
}

function woodLightMaterial() {
  return new THREE.MeshStandardMaterial({ color: 0xc49a6c, roughness: .78 });
}
