import * as THREE from 'three';
import { makeBox, makeCylinder } from './utils.js';

// Geometria compartilhada da fachada (parede do fundo do salão, voltada para o pátio).
export const FACADE = {
  z: 13.5,
  doorHalf: 2.2,       // a abertura central vai de -2.2 a +2.2 em X
  doorHeight: 2.65,
  wallTop: 3.35,
  window: { x0: -4.4, x1: -2.8, y0: 0.9, y1: 2.4 },
};

const FZ = FACADE.z + 0.11; // face externa da parede

function drawTexture(width, height, draw, { aniso = 8, repeat = null } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = aniso;
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
  }
  return texture;
}

function pizzaEmblem(radius) {
  const crust = new THREE.MeshStandardMaterial({ color: 0xd9984c, roughness: 0.82 });
  const sauce = new THREE.MeshStandardMaterial({ color: 0xb72e20, roughness: 0.9 });
  const cheese = new THREE.MeshStandardMaterial({ color: 0xf5d778, roughness: 0.72 });
  const pepperoni = new THREE.MeshStandardMaterial({ color: 0x9f2e22, roughness: 0.74 });
  const olive = new THREE.MeshStandardMaterial({ color: 0x303c22, roughness: 0.82 });
  const basil = new THREE.MeshStandardMaterial({ color: 0x47743b, roughness: 0.82 });
  // O corpo da pizza fica no eixo Y e é girado para que o eixo aponte para +Z.
  const face = new THREE.Group();
  face.rotation.x = Math.PI / 2;
  const s = radius;
  makeCylinder(face, s, s, 0.11 * s, [0, 0, 0], crust, 48);
  makeCylinder(face, s * 0.91, s * 0.91, 0.03 * s, [0, 0.07 * s, 0], sauce, 48);
  makeCylinder(face, s * 0.84, s * 0.84, 0.03 * s, [0, 0.09 * s, 0], cheese, 48);
  for (const [x, z, r] of [[-0.43, -0.33, 0.115], [-0.08, -0.52, 0.12], [0.32, -0.39, 0.11], [0.48, 0.02, 0.12], [0.18, 0.4, 0.11], [-0.27, 0.42, 0.12], [-0.53, 0.1, 0.105], [0.02, 0.05, 0.12]]) {
    makeCylinder(face, r * s * 1.1, r * s * 1.1, 0.025 * s, [x * s, 0.115 * s, z * s], pepperoni, 16);
  }
  for (const [x, z] of [[-0.26, -0.08], [0.3, 0.18], [-0.02, 0.48], [0.52, -0.23], [-0.47, 0.3]]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.1 * s, 10, 8), basil);
    leaf.scale.set(0.48, 0.18, 1.35);
    leaf.position.set(x * s, 0.13 * s, z * s);
    leaf.rotation.y = x * 2;
    face.add(leaf);
  }
  for (const [x, z] of [[-0.1, -0.3], [0.4, 0.3], [-0.42, 0.02], [0.08, 0.52]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05 * s, 0.016 * s, 6, 12), olive);
    ring.position.set(x * s, 0.14 * s, z * s);
    ring.rotation.x = -Math.PI / 2;
    face.add(ring);
  }
  const spin = new THREE.Group();
  spin.add(face);
  return spin;
}

export function createFacade(world) {
  const scene = world.scene;
  const { plaster, woodDark, woodLight, wood, blackMetal, metal, red, cream, green } = world.materials;
  const updaters = [];

  const stone = new THREE.MeshStandardMaterial({ color: 0x5a4a40, roughness: 0.96 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xc7b48f, roughness: 0.88 });
  const darkFrame = new THREE.MeshStandardMaterial({ color: 0x2b1b14, roughness: 0.7 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd7a05a, metalness: 0.45, roughness: 0.34, emissive: 0x5a2b0a, emissiveIntensity: 0.5 });
  const neon = new THREE.MeshStandardMaterial({ color: 0xffa14f, emissive: 0xff571d, emissiveIntensity: 2.6, roughness: 0.3 });
  const warmLed = new THREE.MeshStandardMaterial({ color: 0xffe0a8, emissive: 0xffa040, emissiveIntensity: 2.2 });
  const brickAccent = new THREE.MeshStandardMaterial({ color: 0x8b5140, roughness: 0.94 });

  // --- Base de pedra, pilastres e molduras do vão ---------------------------
  for (const side of [-1, 1]) {
    makeBox(scene, [2.9, 0.46, 0.3], [side * 3.65, 0.23, FZ + 0.04], stone);
    makeBox(scene, [0.34, 3.4, 0.4], [side * 4.95, 1.7, FZ + 0.09], trimMat);
    makeBox(scene, [0.46, 0.14, 0.52], [side * 4.95, 3.42, FZ + 0.14], trimMat);
    makeBox(scene, [0.46, 0.14, 0.52], [side * 4.95, 0.07, FZ + 0.14], stone);
    // Colunas que emolduram a porta automática
    makeBox(scene, [0.3, 3.4, 0.36], [side * 2.36, 1.7, FZ + 0.07], woodDark);
    makeBox(scene, [0.4, 0.1, 0.46], [side * 2.36, 3.42, FZ + 0.12], gold);
  }
  makeBox(scene, [4.7, 0.34, 0.34], [0, 3.17, FZ + 0.05], woodDark, 'Verga da entrada');

  // Faixas de tijolo aparente e frisos laterais dão acabamento arquitetônico
  // à parede externa sem alterar a abertura, a porta automática ou colisões.
  for (const side of [-1, 1]) {
    makeBox(scene, [0.28, 2.65, 0.16], [side * 4.55, 1.68, FZ + 0.13], brickAccent, 'Faixa de tijolo da fachada');
    for (let y = 0.48; y < 3.0; y += 0.42) {
      makeBox(scene, [0.3, 0.025, 0.18], [side * 4.55, y, FZ + 0.22], trimMat);
    }
    makeBox(scene, [0.46, 0.08, 0.32], [side * 4.55, 3.08, FZ + 0.16], gold);
    // Arandela externa com difusor quente e corpo metálico.
    makeBox(scene, [0.22, 0.34, 0.16], [side * 4.08, 2.45, FZ + 0.2], blackMetal);
    const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.12), warmLed);
    sconce.position.set(side * 4.08, 2.45, FZ + 0.3);
    scene.add(sconce);
    const wallLamp = new THREE.PointLight(0xffc27b, 1.8, 4.5, 2);
    wallLamp.position.set(side * 4.08, 2.45, FZ + 0.55);
    scene.add(wallLamp);
  }

  // --- Cornija, platibanda e letreiro --------------------------------------
  makeBox(scene, [10.6, 0.24, 0.55], [0, 3.45, 13.72], trimMat, 'Cornija');
  makeBox(scene, [10.3, 2.38, 0.28], [0, 4.76, 13.72], plaster, 'Platibanda');
  makeBox(scene, [10.64, 0.16, 0.5], [0, 6.03, 13.72], trimMat, 'Capa da platibanda');
  makeBox(scene, [10.0, 0.04, 0.04], [0, 3.31, 14.0], warmLed);

  const boardW = 6.7;
  const boardH = 1.9;
  const boardY = 4.76;
  const boardZ = 13.9;
  makeBox(scene, [boardW + 0.3, boardH + 0.3, 0.14], [0, boardY, boardZ], darkFrame, 'Moldura do letreiro');
  makeBox(scene, [boardW + 0.1, boardH + 0.1, 0.06], [0, boardY, boardZ + 0.05], gold);

  const signTexture = drawTexture(1536, 436, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#24150f');
    bg.addColorStop(0.55, '#4a2418');
    bg.addColorStop(1, '#17100c');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e6b46e';
    g.lineWidth = 12;
    g.strokeRect(16, 16, w - 32, h - 32);
    g.strokeStyle = 'rgba(255,223,168,.4)';
    g.lineWidth = 4;
    g.strokeRect(34, 34, w - 68, h - 68);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#ff8a3d';
    g.shadowBlur = 34;
    const letters = g.createLinearGradient(0, 80, 0, 280);
    letters.addColorStop(0, '#fff0c2');
    letters.addColorStop(0.55, '#ffc873');
    letters.addColorStop(1, '#f08a3a');
    g.fillStyle = letters;
    g.font = 'bold 196px Georgia, serif';
    g.fillText('PIZZA MASTER', w / 2, 186);
    g.shadowBlur = 0;
    g.fillStyle = '#f3d8ad';
    g.font = 'bold 42px Arial, sans-serif';
    g.fillText('FORNO A LENHA   •   PIZZAS ARTESANAIS   •   DESDE 1998', w / 2, 350);
    g.fillStyle = '#e6b46e';
    g.font = '40px Georgia, serif';
    g.fillText('★', 128, 186);
    g.fillText('★', w - 128, 186);
  });
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(boardW - 0.2, boardH - 0.2),
    new THREE.MeshBasicMaterial({ map: signTexture, toneMapped: false }),
  );
  signFace.position.set(0, boardY, boardZ + 0.09);
  scene.add(signFace);

  // Filetes de neon ao redor da placa
  const nz = boardZ + 0.11;
  makeBox(scene, [boardW - 0.16, 0.045, 0.035], [0, boardY + boardH / 2 - 0.1, nz], neon);
  makeBox(scene, [boardW - 0.16, 0.045, 0.035], [0, boardY - boardH / 2 + 0.1, nz], neon);
  makeBox(scene, [0.045, boardH - 0.16, 0.035], [-boardW / 2 + 0.1, boardY, nz], neon);
  makeBox(scene, [0.045, boardH - 0.16, 0.035], [boardW / 2 - 0.1, boardY, nz], neon);

  // Lâmpadas de marquise que piscam em sequência (duas instâncias alternadas).
  const bulbPositions = [];
  const bw = boardW + 0.2;
  const bh = boardH + 0.2;
  for (let x = -bw / 2; x <= bw / 2 + 0.001; x += 0.3) {
    bulbPositions.push([x, boardY + bh / 2]);
    bulbPositions.push([x, boardY - bh / 2]);
  }
  for (let y = -bh / 2 + 0.3; y < bh / 2 - 0.1; y += 0.3) {
    bulbPositions.push([-bw / 2, boardY + y]);
    bulbPositions.push([bw / 2, boardY + y]);
  }
  const bulbGeo = new THREE.SphereGeometry(0.05, 8, 6);
  const bulbMatA = new THREE.MeshStandardMaterial({ color: 0xffe3ad, emissive: 0xff9b43, emissiveIntensity: 2.4 });
  const bulbMatB = new THREE.MeshStandardMaterial({ color: 0xffe3ad, emissive: 0xff9b43, emissiveIntensity: 2.4 });
  const half = Math.ceil(bulbPositions.length / 2);
  const bulbsA = new THREE.InstancedMesh(bulbGeo, bulbMatA, half);
  const bulbsB = new THREE.InstancedMesh(bulbGeo, bulbMatB, bulbPositions.length - half);
  const m4 = new THREE.Matrix4();
  bulbPositions.forEach(([x, y], i) => {
    m4.setPosition(x, y, nz + 0.02);
    (i % 2 === 0 ? bulbsA : bulbsB).setMatrixAt(Math.floor(i / 2), m4);
  });
  bulbsA.count = Math.ceil(bulbPositions.length / 2);
  bulbsB.count = Math.floor(bulbPositions.length / 2);
  scene.add(bulbsA, bulbsB);

  // Pizzas giratórias nas pontas da platibanda, com aro de neon.
  const emblems = [];
  for (const side of [-1, 1]) {
    const holder = new THREE.Group();
    holder.position.set(side * 4.12, boardY, 13.93);
    const spin = pizzaEmblem(0.66);
    holder.add(spin);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.045, 8, 48), neon);
    ring.position.z = -0.02;
    holder.add(ring);
    scene.add(holder);
    emblems.push({ spin, dir: side });
  }

  // Refletores da placa e da entrada
  for (const x of [-2.0, 2.0]) {
    makeBox(scene, [0.1, 0.1, 0.55], [x, boardY + boardH / 2 + 0.28, boardZ + 0.28], blackMetal);
    makeCylinder(scene, 0.07, 0.1, 0.18, [x, boardY + boardH / 2 + 0.27, boardZ + 0.58], blackMetal, 10);
    const lamp = new THREE.PointLight(0xffb26a, 7, 9, 2);
    lamp.position.set(x * 0.8, boardY - 0.3, boardZ + 1.4);
    scene.add(lamp);
  }

  // --- Toldo listrado sobre a entrada ---------------------------------------
  const stripeTexture = drawTexture(512, 128, (g, w, h) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#f1e7d2' : '#b5382b';
      g.fillRect((i * w) / 16, 0, w / 16 + 1, h);
    }
    const shade = g.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, 'rgba(0,0,0,.28)');
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
  });
  const valanceTexture = drawTexture(512, 96, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#f1e7d2' : '#b5382b';
      g.fillRect((i * w) / 16, 0, w / 16 + 1, h - 22);
      g.beginPath();
      g.arc(((i + 0.5) * w) / 16, h - 22, w / 32, 0, Math.PI);
      g.fill();
    }
  });
  const tilt = 0.25;
  const awningW = 5.9;
  const awningL = 1.75;
  const awningTop = new THREE.Mesh(
    new THREE.PlaneGeometry(awningW, awningL),
    new THREE.MeshStandardMaterial({ map: stripeTexture, side: THREE.DoubleSide, roughness: 0.9 }),
  );
  awningTop.rotation.x = Math.PI / 2 + tilt;
  awningTop.position.set(0, 3.1 - (Math.sin(tilt) * awningL) / 2, FZ + (Math.cos(tilt) * awningL) / 2);
  awningTop.castShadow = true;
  scene.add(awningTop);
  const valance = new THREE.Mesh(
    new THREE.PlaneGeometry(awningW, 0.32),
    new THREE.MeshStandardMaterial({ map: valanceTexture, side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.9 }),
  );
  valance.position.set(0, 3.1 - Math.sin(tilt) * awningL - 0.16, FZ + Math.cos(tilt) * awningL);
  scene.add(valance);
  for (const side of [-1, 1]) {
    const rod = makeCylinder(scene, 0.025, 0.025, awningL + 0.1, [side * (awningW / 2 - 0.05), 3.1 - (Math.sin(tilt) * awningL) / 2 - 0.03, FZ + (Math.cos(tilt) * awningL) / 2], metal, 8);
    rod.rotation.x = Math.PI / 2 + tilt;
  }
  const entryLight = new THREE.PointLight(0xffc27a, 5, 6.5, 2);
  entryLight.position.set(0, 2.55, FZ + 1.5);
  scene.add(entryLight);

  // --- Lanternas de parede ao lado da porta ---------------------------------
  for (const side of [-1, 1]) {
    const x = side * 2.36;
    makeBox(scene, [0.05, 0.05, 0.3], [x, 2.35, FZ + 0.3], blackMetal);
    makeBox(scene, [0.2, 0.05, 0.2], [x, 2.55, FZ + 0.4], blackMetal);
    makeBox(scene, [0.15, 0.24, 0.15], [x, 2.38, FZ + 0.4], warmLed);
    makeBox(scene, [0.2, 0.05, 0.2], [x, 2.2, FZ + 0.4], blackMetal);
  }

  // --- Janela da esquerda -----------------------------------------------------
  const win = FACADE.window;
  const wcx = (win.x0 + win.x1) / 2;
  const wcy = (win.y0 + win.y1) / 2;
  const ww = win.x1 - win.x0;
  const wh = win.y1 - win.y0;
  const windowGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(ww, wh),
    new THREE.MeshStandardMaterial({ color: 0x9cc6cf, metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
  );
  windowGlass.position.set(wcx, wcy, FACADE.z);
  scene.add(windowGlass);
  makeBox(scene, [ww + 0.16, 0.09, 0.26], [wcx, win.y1 + 0.02, FACADE.z + 0.02], darkFrame);
  makeBox(scene, [ww + 0.16, 0.09, 0.26], [wcx, win.y0 - 0.02, FACADE.z + 0.02], darkFrame);
  for (const x of [win.x0, win.x1]) makeBox(scene, [0.09, wh, 0.26], [x, wcy, FACADE.z + 0.02], darkFrame);
  makeBox(scene, [0.05, wh, 0.12], [wcx, wcy, FACADE.z], darkFrame);
  makeBox(scene, [ww, 0.05, 0.12], [wcx, wcy + 0.15, FACADE.z], darkFrame);
  makeBox(scene, [ww + 0.34, 0.07, 0.4], [wcx, win.y0 - 0.1, FZ + 0.12], trimMat, 'Peitoril');
  makeBox(scene, [ww + 0.3, 0.12, 0.36], [wcx, win.y1 + 0.12, FZ + 0.1], trimMat, 'Verga da janela');

  // Adesivo dourado na vidraça e neon "ABERTO" visto de fora.
  const decalTexture = drawTexture(768, 256, (g, w) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#f2c577';
    g.shadowColor = 'rgba(0,0,0,.45)';
    g.shadowBlur = 6;
    g.font = '30px Georgia, serif';
    g.fillText('DESDE 1998', w / 2, 46);
    g.font = 'bold 112px Georgia, serif';
    g.fillText('PIZZARIA', w / 2, 128);
    g.font = '34px Georgia, serif';
    g.fillText('FORNO A LENHA', w / 2, 208);
  });
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.4), new THREE.MeshBasicMaterial({ map: decalTexture, transparent: true, toneMapped: false }));
  decal.position.set(wcx, win.y0 + 0.32, FACADE.z + 0.075);
  scene.add(decal);

  const openMaterial = new THREE.MeshBasicMaterial({
    map: drawTexture(512, 192, (g, w, h) => {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 120px Arial, sans-serif';
      g.shadowColor = '#ff2a2a';
      g.shadowBlur = 30;
      g.strokeStyle = '#ff5a4a';
      g.lineWidth = 8;
      g.strokeText('ABERTO', w / 2, h / 2);
      g.fillStyle = '#fff0ec';
      g.fillText('ABERTO', w / 2, h / 2);
    }),
    transparent: true,
    toneMapped: false,
  });
  const openSign = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.32), openMaterial);
  openSign.position.set(wcx, win.y1 - 0.34, FACADE.z - 0.12);
  scene.add(openSign);

  // Jardineira sob a janela
  const flowerBox = new THREE.Group();
  flowerBox.position.set(wcx, 0, FZ + 0.32);
  makeBox(flowerBox, [ww + 0.1, 0.26, 0.34], [0, 0.66, 0], woodLight);
  makeBox(flowerBox, [ww + 0.06, 0.04, 0.3], [0, 0.8, 0], new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 }));
  for (const bx of [-0.65, 0.65]) makeBox(flowerBox, [0.06, 0.5, 0.06], [bx, 0.4, -0.1], darkFrame);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f6a34, roughness: 1 });
  const petals = [0xd8362f, 0xf2c14a, 0xe8789a, 0xf4efe6].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  for (let i = 0; i < 9; i++) {
    const x = -ww / 2 + 0.14 + (i * (ww - 0.28)) / 8;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), leafMat);
    leaf.scale.set(1.2, 0.8, 1);
    leaf.position.set(x, 0.88, (i % 2 ? 0.05 : -0.05));
    flowerBox.add(leaf);
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), petals[i % petals.length]);
    flower.position.set(x + 0.03, 0.98 + (i % 3) * 0.03, (i % 2 ? 0.07 : -0.03));
    flowerBox.add(flower);
  }
  scene.add(flowerBox);
  world.addCollider(wcx, FZ + 0.32, ww + 0.1, 0.38, 'Jardineira da janela', 0, 1.0, false);

  // --- Parede direita: cardápio de giz, luminária, banco e vasos --------------
  const menuX = 3.62;
  makeBox(scene, [1.9, 1.42, 0.08], [menuX, 1.68, FZ + 0.06], darkFrame, 'Moldura do cardápio');
  const menuTexture = drawTexture(768, 560, (g, w, h) => {
    g.fillStyle = '#212d28';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`;
      g.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 90, 6 + Math.random() * 14);
    }
    g.textAlign = 'center';
    g.fillStyle = '#f4efe2';
    g.font = 'bold 64px "Comic Sans MS", cursive, sans-serif';
    g.fillText('CARDÁPIO', w / 2, 82);
    g.strokeStyle = 'rgba(244,239,226,.7)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(120, 106);
    g.lineTo(w - 120, 106);
    g.stroke();
    const items = [['Margherita', '42'], ['Calabresa', '45'], ['Quatro Queijos', '52'], ['Portuguesa', '49'], ['Pepperoni', '54'], ['Chocolate (doce)', '39']];
    g.font = '40px "Comic Sans MS", cursive, sans-serif';
    items.forEach(([name, price], i) => {
      const y = 170 + i * 56;
      g.fillStyle = i % 2 ? '#f2d9a0' : '#f4efe2';
      g.textAlign = 'left';
      g.fillText(name, 64, y);
      g.textAlign = 'right';
      g.fillText(`R$ ${price}`, w - 64, y);
      g.fillStyle = 'rgba(244,239,226,.35)';
      g.fillRect(64 + g.measureText(name).width + 14, y - 8, w - 128 - g.measureText(name).width - g.measureText(`R$ ${price}`).width - 28, 3);
    });
    g.textAlign = 'center';
    g.fillStyle = '#e8b36a';
    g.font = '32px "Comic Sans MS", cursive, sans-serif';
    g.fillText('Todos os dias 11h às 23h  •  Delivery', w / 2, h - 36);
  });
  const menuFace = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 1.27), new THREE.MeshStandardMaterial({ map: menuTexture, roughness: 0.9, emissive: 0xffffff, emissiveMap: menuTexture, emissiveIntensity: 0.28 }));
  menuFace.position.set(menuX, 1.68, FZ + 0.105);
  scene.add(menuFace);
  // Luminária de braço sobre o cardápio
  makeBox(scene, [0.05, 0.05, 0.42], [menuX, 2.52, FZ + 0.22], blackMetal);
  makeCylinder(scene, 0.015, 0.015, 0.14, [menuX, 2.47, FZ + 0.42], blackMetal, 6);
  const shade = makeCylinder(scene, 0.04, 0.17, 0.15, [menuX, 2.4, FZ + 0.42], blackMetal, 14);
  shade.name = 'Cúpula da luminária';
  makeCylinder(scene, 0.06, 0.06, 0.03, [menuX, 2.32, FZ + 0.42], warmLed, 10);

  // Banco de madeira sob o cardápio
  const bench = new THREE.Group();
  bench.position.set(3.62, 0, 14.0);
  makeBox(bench, [1.7, 0.07, 0.5], [0, 0.46, 0], wood);
  makeBox(bench, [1.7, 0.36, 0.05], [0, 0.72, -0.22], woodDark);
  for (const bx of [-0.75, 0.75]) {
    makeBox(bench, [0.07, 0.43, 0.46], [bx, 0.22, 0], darkFrame);
  }
  scene.add(bench);
  world.addCollider(3.62, 14.0, 1.7, 0.55, 'Banco da fachada', 0, 0.9, false);

  // Vasos altos nos cantos da fachada
  const potMat = new THREE.MeshStandardMaterial({ color: 0x8a4a32, roughness: 0.85 });
  for (const side of [-1, 1]) {
    const x = side * 4.6;
    makeCylinder(scene, 0.3, 0.22, 0.62, [x, 0.31, 14.15], potMat, 16);
    makeCylinder(scene, 0.32, 0.32, 0.06, [x, 0.64, 14.15], potMat, 16);
    world.addCollider(x, 14.15, 0.64, 0.64, 'Vaso da fachada', 0, 1.6, false);
  }

  // --- Animações ----------------------------------------------------------------
  let chase = 0;
  updaters.push((delta, time) => {
    for (const e of emblems) e.spin.rotation.z += delta * 0.55 * e.dir;
    chase += delta;
    const phase = Math.floor(chase * 2.2) % 2;
    bulbMatA.emissiveIntensity = phase ? 0.35 : 2.6;
    bulbMatB.emissiveIntensity = phase ? 2.6 : 0.35;
    openMaterial.opacity = 0.92 + Math.sin(time * 3.1) * 0.06 + (Math.sin(time * 19) > 0.985 ? -0.4 : 0);
  });

  return {
    update(delta, time) {
      for (const fn of updaters) fn(delta, time);
    },
  };
}
