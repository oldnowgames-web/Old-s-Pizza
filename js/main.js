import * as THREE from 'three';
import { PizzeriaScene } from './scene.js';
import { PlayerController } from './player.js';
import { InteractionSystem } from './interaction.js';
import { PizzaPreparation } from './pizza.js';
import { GameUI } from './ui.js';
import { FOG_COLOR } from './sky.js';

const ui = new GameUI();
let renderer;
let player;
let interactions;
let pizzaPreparation;
let world;
const clock = new THREE.Clock();

function init() {
  try {
    const container = document.querySelector('#game-container');
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(FOG_COLOR);
    // Névoa mais distante para a cidade continuar visível além do pátio.
    scene.fog = new THREE.Fog(FOG_COLOR, 62, 172);

    const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, .1, 210);
    camera.position.set(0, 1.66, 2.7);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.prepend(renderer.domElement);

    world = new PizzeriaScene(scene);
    player = new PlayerController(camera, renderer.domElement, world.colliders);
    pizzaPreparation = new PizzaPreparation(world, ui);
    interactions = new InteractionSystem(camera, world, ui, renderer.domElement, pizzaPreparation);

    const startButton = document.querySelector('#start-button');
    const resumeButton = document.querySelector('#resume-button');
    const controlsButton = document.querySelector('#controls-button');
    const backToPauseButton = document.querySelector('#back-to-pause-button');

    startButton.addEventListener('click', () => player.lock());
    resumeButton.addEventListener('click', () => player.lock());
    controlsButton?.addEventListener('click', () => ui.showControlsMenu());
    backToPauseButton?.addEventListener('click', () => ui.showPauseMenu());

    player.controls.addEventListener('lock', () => ui.enterGame());
    player.controls.addEventListener('unlock', () => {
      interactions.clear();
      ui.pauseGame();
      ui.showToast('Pressione CONTINUAR para voltar à cozinha.');
    });

    window.addEventListener('resize', onResize);
    ui.setLoading(100);
    setTimeout(() => ui.showStart(), 350);
    renderer.setAnimationLoop(animate);
  } catch (error) {
    console.error(error);
    ui.showError(error?.message || 'Erro inesperado ao carregar o jogo.');
  }
}

function animate() {
  const delta = clock.getDelta();
  // A simulação (inclusive o forno e a animação da caixa) pausa junto com o
  // jogo quando o jogador libera o pointer lock com ESC.
  if (player?.isLocked) {
    player.update(delta);
    pizzaPreparation?.update(delta);
    interactions?.update(delta);
    world?.update(delta, player.camera.position);
  }
  renderer.render(world.scene, cameraFromPlayer());
}

function cameraFromPlayer() {
  return player.camera;
}

function onResize() {
  if (!renderer || !player) return;
  const camera = player.camera;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
}

window.addEventListener('beforeunload', () => {
  renderer?.setAnimationLoop(null);
  player?.dispose();
  interactions?.dispose();
  renderer?.dispose();
});

init();
