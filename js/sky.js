import * as THREE from 'three';

// Céu procedural de fim de tarde (golden hour).
//  - Cúpula base: gradiente atmosférico pixel a pixel, sol com halo e raios, estrelas e lua.
//  - Cúpula de nuvens: camada transparente separada, com nuvens iluminadas pelo sol e à deriva.
// As posições são dadas em UV da esfera (u = azimute, 0..1) e elevação em graus.
export const SUN = { u: 1 / 6, elevation: 17 };
export const MOON = { u: 0.705, elevation: 34 };
export const FOG_COLOR = 0xa6837a;

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Direção (unitária) de um ponto da esfera do céu, na mesma convenção da SphereGeometry do three.js.
export function skyDirection(u, elevationDeg) {
  const phi = u * TAU;
  const el = elevationDeg * DEG;
  return new THREE.Vector3(-Math.cos(phi) * Math.cos(el), Math.sin(el), Math.sin(phi) * Math.cos(el));
}

function hash2(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Ruído de valor periódico em X: o céu fecha sem emenda ao dar a volta de 360°.
function valueNoise(x, y, seed, periodX) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const ix0 = ((x0 % periodX) + periodX) % periodX;
  const ix1 = (ix0 + 1) % periodX;
  const a = hash2(ix0, y0, seed);
  const b = hash2(ix1, y0, seed);
  const c = hash2(ix0, y0 + 1, seed);
  const d = hash2(ix1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(x, y, seed, periodX, octaves) {
  let amp = 0.5;
  let sum = 0;
  let norm = 0;
  let px = periodX;
  let fx = x;
  let fy = y;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(fx, fy, seed + o * 17, px);
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
    px *= 2;
  }
  return sum / norm;
}

const SUN_STOPS = [
  [-90, [96, 66, 64]], [0, [255, 178, 112]], [3, [250, 160, 106]], [9, [226, 134, 118]],
  [18, [160, 114, 142]], [32, [90, 98, 150]], [55, [44, 66, 120]], [90, [16, 30, 70]],
];
const ANTI_STOPS = [
  [-90, [90, 66, 80]], [0, [230, 166, 172]], [4, [196, 142, 168]], [10, [146, 122, 170]],
  [20, [98, 102, 158]], [36, [56, 76, 136]], [60, [30, 50, 106]], [90, [12, 24, 62]],
];

function sampleStops(stops, el) {
  if (el <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (el <= stops[i][0]) {
      const [e0, c0] = stops[i - 1];
      const [e1, c1] = stops[i];
      let t = (el - e0) / (e1 - e0);
      t = t * t * (3 - 2 * t);
      return [lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t)];
    }
  }
  return stops[stops.length - 1][1];
}

function paintSkyBase(W, H) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(W, H);
  const data = image.data;

  const sunRows = new Array(H);
  const antiRows = new Array(H);
  for (let y = 0; y < H; y++) {
    const el = (0.5 - (y + 0.5) / H) * 180;
    sunRows[y] = sampleStops(SUN_STOPS, el);
    antiRows[y] = sampleStops(ANTI_STOPS, el);
  }
  const antiCols = new Float32Array(W);
  const dAzCols = new Float32Array(W);
  const bandCols = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    let du = x / W - SUN.u;
    du -= Math.round(du);
    dAzCols[x] = du * 360;
    antiCols[x] = smoothstep(0.1, 0.9, (1 - Math.cos(du * TAU)) / 2);
    const t = dAzCols[x] / 65;
    bandCols[x] = Math.exp(-t * t) * 0.34;
  }

  let seed = 1234567;
  for (let y = 0; y < H; y++) {
    const el = (0.5 - (y + 0.5) / H) * 180;
    const cosMid = Math.cos(((el + SUN.elevation) / 2) * DEG);
    const dEl = el - SUN.elevation;
    const sr = sunRows[y];
    const ar = antiRows[y];
    const hRow = el / 7;
    const horizon = Math.exp(-hRow * hRow);
    for (let x = 0; x < W; x++) {
      const anti = antiCols[x];
      let r = lerp(sr[0], ar[0], anti);
      let g = lerp(sr[1], ar[1], anti);
      let b = lerp(sr[2], ar[2], anti);
      const dAz = dAzCols[x] * cosMid;
      const dist = Math.sqrt(dAz * dAz + dEl * dEl);
      if (dist < 95) {
        // Mantém apenas a iluminação atmosférica do pôr do sol.
        // O disco e o núcleo concentrado criavam uma esfera enorme e artificial
        // que chamava atenção e parecia se deslocar quando a câmera se movia.
        const tw = dist / 34;
        const tm = dist / 13;
        const wide = Math.exp(-tw * tw) * 0.2;
        const mid = Math.exp(-tm * tm) * 0.045;
        r += 255 * wide + 255 * mid;
        g += 120 * wide + 190 * mid;
        b += 40 * wide + 100 * mid * 0.9;
      }
      const hb = horizon * bandCols[x];
      r += 255 * hb;
      g += 130 * hb;
      b += 40 * hb;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const n = (seed / 4294967296 - 0.5) * 2.2;
      const i = (y * W + x) * 4;
      data[i] = r + n;
      data[i + 1] = g + n;
      data[i + 2] = b + n;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  const rnd = makeRng(77);

  // Raios de luz saindo do sol, somados ao céu.
  const sx = SUN.u * W;
  const sy = (0.5 - SUN.elevation / 180) * H;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 24; i++) {
    const ang = -Math.PI * (0.04 + rnd() * 0.92);
    const len = 360 + rnd() * 760;
    const spread = 0.012 + rnd() * 0.03;
    const grad = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    grad.addColorStop(0, 'rgba(255,208,140,0.12)');
    grad.addColorStop(1, 'rgba(255,208,140,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang - spread) * len, sy + Math.sin(ang - spread) * len);
    ctx.lineTo(sx + Math.cos(ang + spread) * len, sy + Math.sin(ang + spread) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Estrelas: mais fortes no lado oposto ao sol, distribuídas uniformemente na esfera.
  for (let i = 0; i < 2600; i++) {
    const sinEl = lerp(Math.sin(12 * DEG), Math.sin(70 * DEG), rnd());
    const el = Math.asin(sinEl) / DEG;
    const x = rnd() * W;
    const y = (0.5 - el / 180) * H;
    let du = x / W - SUN.u;
    du -= Math.round(du);
    const antiF = (1 - Math.cos(du * TAU)) / 2;
    const a = smoothstep(14, 46, el) * (0.2 + 0.8 * antiF) * (0.25 + 0.75 * rnd());
    if (a < 0.04) continue;
    const size = rnd() < 0.05 ? 2.4 : 1.3;
    const warm = rnd() < 0.3 ? 255 : 222;
    ctx.fillStyle = `rgba(${warm},232,${rnd() < 0.5 ? 255 : 214},${a.toFixed(3)})`;
    ctx.fillRect(x, y, size / Math.cos(el * DEG), size);
  }

  // Lua crescente com halo suave (o crescente é recortado numa camada à parte).
  const mx = MOON.u * W;
  const my = (0.5 - MOON.elevation / 180) * H;
  const cosM = Math.cos(MOON.elevation * DEG);
  ctx.save();
  ctx.translate(mx, my);
  ctx.scale(1 / cosM, 1);
  const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 160);
  halo.addColorStop(0, 'rgba(255,240,215,0.32)');
  halo.addColorStop(1, 'rgba(255,240,215,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-160, -160, 320, 320);
  ctx.restore();

  const moon = document.createElement('canvas');
  moon.width = 120;
  moon.height = 120;
  const mctx = moon.getContext('2d');
  mctx.fillStyle = '#fff3da';
  mctx.beginPath();
  mctx.arc(60, 60, 24, 0, TAU);
  mctx.fill();
  mctx.globalCompositeOperation = 'destination-out';
  mctx.beginPath();
  mctx.arc(72, 53, 21, 0, TAU);
  mctx.fill();
  ctx.save();
  ctx.translate(mx, my);
  ctx.scale(1 / cosM, 1);
  ctx.drawImage(moon, -60, -60);
  ctx.restore();

  return canvas;
}

function mix3(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function paintClouds(W, H) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(W, H);
  const data = image.data;

  const y0 = Math.floor(H * 0.1);
  const y1 = Math.floor(H * 0.54);
  const rows = y1 - y0;
  const cells = 8;
  const cellsCirrus = 5;
  const cov = new Float32Array(W * rows);
  const cirrus = new Float32Array(W * rows);

  for (let y = y0; y < y1; y++) {
    const el = (0.5 - y / H) * 180;
    const prof = smoothstep(2.5, 9, el) * (1 - smoothstep(26, 48, el));
    const cirProf = smoothstep(26, 38, el) * (1 - smoothstep(62, 78, el));
    const ny = (y / W) * cells * 1.7;
    const nyC = (y / W) * cellsCirrus * 4.5;
    const rowOff = (y - y0) * W;
    for (let x = 0; x < W; x++) {
      const nx = (x / W) * cells;
      const warp = (valueNoise(nx * 0.5, ny * 0.5, 91, cells / 2) - 0.5) * 1.6;
      const n = fbm(nx + warp, ny + warp * 0.4, 17, cells, 6);
      cov[rowOff + x] = n - (1 - prof) * 0.55;
      if (cirProf > 0.001) {
        const nc = fbm((x / W) * cellsCirrus, nyC, 71, cellsCirrus, 4);
        cirrus[rowOff + x] = smoothstep(0.52, 0.78, nc) * cirProf * 0.45;
      }
    }
  }

  const sunX = SUN.u * W;
  const sunY = (0.5 - SUN.elevation / 180) * H;
  const half = W / 2;
  const proxR = W * 0.16;
  for (let y = 0; y < H; y++) {
    const rowOff = (y - y0) * W;
    const el = (0.5 - y / H) * 180;
    const inside = y >= y0 && y < y1;
    const horizonHaze = 1 - smoothstep(3, 16, el);
    const horizonFade = smoothstep(1.5, 7, el);
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let alpha = 0;
      let rgb = null;
      if (inside) {
        const c = cov[rowOff + x];
        const aMain = smoothstep(0.5, 0.72, c);
        const aCir = cirrus[rowOff + x];
        alpha = Math.max(aMain, aCir);
        if (alpha > 0.003) {
          let dx = sunX - x;
          if (dx > half) dx -= W;
          else if (dx < -half) dx += W;
          const dy = sunY - y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          let light;
          if (aMain >= aCir) {
            let xs = Math.round(x + (dx / dist) * 10);
            xs = ((xs % W) + W) % W;
            let ys = Math.round(y + (dy / dist) * 10);
            ys = Math.min(y1 - 1, Math.max(y0, ys));
            const covS = cov[(ys - y0) * W + xs];
            const thick = smoothstep(0.55, 0.95, c);
            light = clamp01(0.52 + (c - covS) * 3.5 - thick * 0.16);
          } else {
            light = 0.78;
          }
          const prox = Math.exp(-Math.pow(dist / proxR, 2));
          const far = smoothstep(W * 0.12, W * 0.5, dist);
          let lit = mix3([255, 196, 160], [255, 224, 172], prox);
          lit = mix3(lit, [218, 180, 204], far);
          let shade = mix3([70, 70, 112], [172, 100, 98], prox);
          shade = mix3(shade, [60, 64, 110], far);
          rgb = mix3(shade, lit, light);
          if (horizonHaze > 0) rgb = mix3(rgb, [255, 176, 124], horizonHaze * 0.6);
          alpha *= horizonFade * 0.94;
        }
      }
      if (rgb) {
        data[i] = rgb[0];
        data[i + 1] = rgb[1];
        data[i + 2] = rgb[2];
      } else {
        // Cor neutra nas áreas vazias evita franjas escuras na filtragem bilinear.
        data[i] = 255;
        data[i + 1] = 200;
        data[i + 2] = 170;
      }
      data[i + 3] = alpha * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function createSky(scene) {
  // 2048x1024 mantém o gradiente e as nuvens nítidos na esfera do céu,
  // reduzindo em aproximadamente 56% a quantidade de pixels processados
  // durante a geração procedural em relação à resolução anterior.
  const W = 2048;
  const H = 1024;

  const baseTexture = new THREE.CanvasTexture(paintSkyBase(W, H));
  baseTexture.colorSpace = THREE.SRGBColorSpace;
  baseTexture.wrapS = THREE.RepeatWrapping;
  baseTexture.anisotropy = 4;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(180, 48, 32),
    new THREE.MeshBasicMaterial({ map: baseTexture, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  dome.name = 'Céu de fim de tarde';
  dome.frustumCulled = false;
  dome.renderOrder = -1000;
  scene.add(dome);

  const cloudTexture = new THREE.CanvasTexture(paintClouds(W, H));
  cloudTexture.colorSpace = THREE.SRGBColorSpace;
  cloudTexture.wrapS = THREE.RepeatWrapping;
  cloudTexture.anisotropy = 4;
  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(175, 48, 32),
    new THREE.MeshBasicMaterial({ map: cloudTexture, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false }),
  );
  clouds.name = 'Nuvens à deriva';
  clouds.frustumCulled = false;
  clouds.renderOrder = -999;
  scene.add(clouds);

  return {
    update(delta, time, cameraPosition) {
      // As cúpulas acompanham a câmera para manter o céu no infinito visual,
      // evitando paralaxe quando o jogador caminha pelo bairro.
      if (cameraPosition) {
        dome.position.copy(cameraPosition);
        clouds.position.copy(cameraPosition);
      }
      // Deriva lenta das nuvens, uma volta completa em cerca de uma hora.
      clouds.rotation.y += delta * 0.0017;
    },
  };
}
