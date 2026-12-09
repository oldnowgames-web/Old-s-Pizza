import { hasSavedGame, getSaveSummary, clearSavedGame, consumeNewGameFlag } from './saveGame.js';
import * as THREE from 'three';
import { PizzeriaScene } from './scene.js';
import { PlayerController } from './player.js';
import { InteractionSystem } from './interaction.js';
import { PizzaPreparation } from './pizza.js';
import { Crew } from './crew.js';
import { CrewView } from './crewView.js';
import { GameUI } from './ui.js';
import { CustomerManager } from './customers.js';
import { OrderSystem } from './orders.js';
import { EconomySystem, formatBRL } from './economy.js';
import { ReputationSystem } from './reputation.js';
import { ManagementSystem } from './management.js';
import { GameClock } from './gameClock.js';
import { TutorialGuide } from './tutorial.js';
import { FOG_COLOR } from './sky.js';

const ui = new GameUI();
let storeMode = 'open';
let discardSaveOnUnload = false;
// Controla se a pizzaria está aberta: fechada até o tutorial acabar (ou ser pulado).
function setStoreMode(mode) {
  storeMode = mode;
  customers?.setStoreMode(mode);
  if (orders) orders.timePaused = mode === 'training';
  ui.setStoreStatus(mode);
}
const tutorial = new TutorialGuide(ui, { setStoreMode });
let renderer;
let player;
let interactions;
let pizzaPreparation;
let crew;
let crewView;
let customers;
let orders;
let economy;
let reputation;
let management;
let gameClock;
let world;
let pendingManagementTab = null;
let closingNoticeShown = false;
const clock = new THREE.Clock();

function init() {
  try {
    const container = document.querySelector('#game-container');
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(FOG_COLOR);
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
    economy = new EconomySystem();
    gameClock = new GameClock(economy.state.dayNumber);
    reputation = new ReputationSystem();
    ui.updateGameClock(gameClock.getSnapshot());
    management = new ManagementSystem(economy, {
      notify: (message) => ui.showToast(message),
      onDeliveryReady: () => {
        world.setDeliveryReady(management.getReadyIngredientIds());
        refreshManagementUI();
      },
    });

    orders = new OrderSystem(ui);
    customers = new CustomerManager(world, ui, orders, reputation);
    pizzaPreparation = new PizzaPreparation(world, ui, orders);
    // Primeira partida: a loja fica fechada até o tutorial terminar ou ser pulado.
    setStoreMode(ui.hasCompletedTutorial() ? 'open' : 'closed');
    pizzaPreparation.setIngredientConsumer((ingredientId, grams) => management.consumeIngredient(ingredientId, grams));
    management.applyToGame(pizzaPreparation, orders, world);

    orders.addCompletionListener((order, result, snapshot) => {
      const financial = economy.recordCompletedOrder(order, result, snapshot);
      if (!financial) return null;
      management.recordProduction();
      management.applyToGame(pizzaPreparation, orders, world);
      const reputationSnapshot = reputation.recordReview(order, result);
      result.reputation = reputationSnapshot;
      refreshFinancialUI();
      refreshManagementUI();
      return financial;
    });

    interactions = new InteractionSystem(camera, world, ui, renderer.domElement, pizzaPreparation);
    crew = new Crew({ management, orders, customers, pizza: pizzaPreparation, notify: (message) => ui.showToast(message), changed: () => { world.setDeliveryReady(management.getReadyIngredientIds()); refreshFinancialUI(); } });
    crewView = new CrewView(world, customers, crew, orders);
    interactions.counterHandler = () => customers.takeOrder() || crew.deliverReady();
    interactions.setManagementActionHandler((action, tab = 'overview') => {
      if (action === 'open') {
        if (player.isLocked) {
          pendingManagementTab = tab;
          player.unlock();
        } else {
          ui.openManagementPanel(getManagementData(), tab);
        }
      } else if (action === 'receive') {
        const result = management.receiveReadyDeliveries();
        world.setDeliveryReady(management.getReadyIngredientIds());
        ui.showToast(result.message);
        refreshManagementUI();
      }
    });

    const startButton = document.querySelector('#start-button');
    const resumeButton = document.querySelector('#resume-button');
    const controlsButton = document.querySelector('#controls-button');
    const tutorialButton = document.querySelector('#tutorial-button');
    const tutorialExitButton = document.querySelector('#tutorial-coach-exit-button');
    const backToPauseButton = document.querySelector('#back-to-pause-button');
    const financeButton = document.querySelector('#finance-button');
    const financeCloseButton = document.querySelector('#finance-close-button');
    const financeCloseDayButton = document.querySelector('#finance-close-day-button');
    const managementButton = document.querySelector('#management-button');
    const managementCloseButton = document.querySelector('#management-close-button');
    const managementScreen = document.querySelector('#management-screen');

    const startGame = () => {
      if (!ui.hasCompletedTutorial() && !tutorial.active) tutorial.start(getTutorialContext(), { gateStore: true });
      player.lock();
    };
    startButton?.addEventListener('click', startGame);
    document.querySelector('#continue-button')?.addEventListener('click', startGame);
    document.querySelector('#new-game-button')?.addEventListener('click', () => {
      // Sem progresso salvo não há nada a perder: começa direto.
      if (!hasSavedGame()) { startGame(); return; }
      ui.openNewGameWarning(getSaveSummary());
    });
    document.querySelector('#new-game-cancel')?.addEventListener('click', () => ui.closeNewGameWarning());
    document.querySelector('#new-game-confirm')?.addEventListener('click', () => {
      // Apaga o save e recarrega para recriar todos os sistemas do zero; o beforeunload não pode regravar.
      discardSaveOnUnload = true;
      renderer?.setAnimationLoop(null);
      clearSavedGame();
      location.reload();
    });
    resumeButton?.addEventListener('click', () => player.lock());
    controlsButton?.addEventListener('click', () => ui.showControlsMenu());
    tutorialButton?.addEventListener('click', () => {
      // Refazer o tutorial depois de concluído não fecha a loja; antes disso, a trava continua valendo.
      tutorial.start(getTutorialContext(), { gateStore: !ui.hasCompletedTutorial() });
      player.lock();
    });
    tutorialExitButton?.addEventListener('click', () => {
      const skipped = tutorialExitButton.dataset.complete !== 'true';
      if (skipped && !ui.isTutorialSkipArmed()) {
        ui.armTutorialSkip();
        return;
      }
      tutorial.finish({ skipped });
    });
    backToPauseButton?.addEventListener('click', () => ui.showPauseMenu());
    financeButton?.addEventListener('click', () => ui.openFinancePanel(getFinancialData()));
    financeCloseButton?.addEventListener('click', () => ui.closeFinancePanel());
    managementButton?.addEventListener('click', () => ui.openManagementPanel(getManagementData()));
    managementCloseButton?.addEventListener('click', () => ui.closeManagementPanel());

    financeCloseDayButton?.addEventListener('click', () => {
      const payroll = management.billStaffBeforeClosing();
      if (payroll?.insufficient) {
        ui.setFinanceNotice(payroll.message);
        refreshFinancialUI();
        return;
      }
      const report = economy.closeShift(reputation.getSnapshot());
      if (report) {
        gameClock.syncDay(economy.state.dayNumber);
        closingNoticeShown = false;
        ui.updateGameClock(gameClock.getSnapshot());
      }
      if (!report) {
        ui.setFinanceNotice('Ainda não há atividade suficiente para fechar este expediente. Continue atendendo clientes.');
      } else {
        ui.setFinanceNotice(`EXPEDIENTE ${String(report.dayNumber).padStart(2, '0')} FECHADO · ${report.orders} pedidos · Vendas ${formatBRL(report.salesCents)} · Gorjetas ${formatBRL(report.tipsCents)} · Ingredientes ${formatBRL(report.ingredientCostsCents)} · Despesas operacionais ${formatBRL(report.operatingExpensesCents)} · Lucro líquido ${formatBRL(report.netProfitCents)} · Reputação ${Math.round(report.reputation)}/100. Saldo preservado.`);
      }
      refreshFinancialUI();
      refreshManagementUI();
    });

    const updatePurchasePreview = (input, commit = false) => {
      if (!input) return;
      const data = getManagementData();
      const supplier = (data?.suppliers || []).find((item) => item.id === ui.managementSupplier);
      if (!supplier) return;
      const inputs = [...ui.managementContent.querySelectorAll('[data-pack-count]')];
      let totalCents = 0;
      let selectedCount = 0;
      let invalidCapacity = false;
      for (const itemInput of inputs) {
        const ingredientId = itemInput.dataset.packCount;
        const product = supplier.products.find((entry) => entry.id === ingredientId);
        if (!product) continue;
        const raw = String(itemInput.value ?? '').trim();
        let packs = raw === '' || Number(raw) <= 0 ? 0 : Math.min(20, Math.max(supplier.minimumPacks, Math.round(Number(raw) || 0)));
        if (commit && itemInput === input) itemInput.value = String(packs);
        const subtotal = product.priceCents * packs;
        totalCents += subtotal;
        if (packs > 0) selectedCount++;
        const lineTotal = ui.managementContent.querySelector(`[data-buy-total="${ingredientId}"]`);
        if (lineTotal) lineTotal.textContent = `Subtotal: ${formatBRL(subtotal)}`;
        const lineOverCapacity = packs > 0 && packs * product.packGrams > product.availableCapacityGrams + 1e-6;
        if (lineOverCapacity) invalidCapacity = true;
      }
      const total = ui.managementContent.querySelector('[data-order-total]');
      if (total) total.textContent = `Total: ${formatBRL(totalCents)}`;
      const confirm = ui.managementContent.querySelector('[data-action="purchase-order"]');
      const canAfford = Number(data?.balanceCents || 0) >= totalCents;
      if (confirm) confirm.disabled = selectedCount === 0 || invalidCapacity || !canAfford;
      const message = ui.managementContent.querySelector('[data-order-message]');
      if (message) {
        message.textContent = selectedCount === 0
          ? `Selecione os ingredientes. Mínimo ${supplier.minimumPacks} pacote(s) por item escolhido.`
          : invalidCapacity
            ? 'Quantidade acima do espaço disponível em pelo menos um ingrediente.'
            : !canAfford
              ? 'Saldo insuficiente para confirmar este pedido.'
              : `${selectedCount} ingrediente(s) selecionado(s) · entrega estimada em ${supplier.deliverySeconds} s.`;
      }
    };
    managementScreen?.addEventListener('input', (event) => {
      updatePurchasePreview(event.target.closest('[data-pack-count]'), false);
    });
    managementScreen?.addEventListener('change', (event) => {
      updatePurchasePreview(event.target.closest('[data-pack-count]'), true);
    });

    managementScreen?.addEventListener('click', (event) => {
      const tabButton = event.target.closest('[data-management-tab]');
      if (tabButton) {
        refreshManagementUI(tabButton.dataset.managementTab);
        return;
      }
      const actionButton = event.target.closest('[data-action]');
      if (!actionButton || actionButton.disabled) return;
      handleManagementAction(actionButton);
    });

    player.controls.addEventListener('lock', () => ui.enterGame());
    player.controls.addEventListener('unlock', () => {
      interactions.clear();
      ui.pauseGame();
      if (pendingManagementTab) {
        const tab = pendingManagementTab;
        pendingManagementTab = null;
        ui.openManagementPanel(getManagementData(), tab);
      } else {
        ui.showToast('Pressione CONTINUAR para voltar à pizzaria.');
      }
    });

    window.addEventListener('resize', onResize);
    refreshFinancialUI();
    refreshManagementUI();
    ui.setLoading(70);
    prepareScene(scene, camera).then(() => {
      ui.setLoading(100);
      clock.getDelta();
      renderer.setAnimationLoop(animate);
      setTimeout(() => {
        ui.showStart({ summary: getSaveSummary(), freshGame: consumeNewGameFlag() });
      }, 350);
    });
  } catch (error) {
    console.error(error);
    ui.showError(error?.message || 'Erro inesperado ao carregar o jogo.');
  }
}

async function prepareScene(scene, camera) {
  try {
    const timeout = new Promise((resolve) => setTimeout(resolve, 15000));
    await Promise.race([Promise.all([world.modelsReady, customers?.modelsReady]), timeout]);
    ui.setLoading(85);
    await renderer.compileAsync(scene, camera);
    const culled = [];
    scene.traverse((node) => {
      if (node.frustumCulled) { culled.push(node); node.frustumCulled = false; }
    });
    renderer.render(scene, camera);
    culled.forEach((node) => { node.frustumCulled = true; });
  } catch (error) {
    console.warn('Não foi possível preparar a cena antecipadamente:', error);
  }
}

function animate() {
  const delta = clock.getDelta();
  if (player?.isLocked) {
    // O relógio só corre com a pizzaria aberta; durante o tutorial fica parado.
    const gameTime = gameClock?.update(delta, economy?.state?.dayNumber || 1, storeMode === 'open');
    ui.updateGameClock(gameTime);
    if (gameTime?.isClosingTime && !closingNoticeShown) {
      closingNoticeShown = true;
      const payroll = management.billStaffBeforeClosing();
      if (payroll.totalCents > 0) ui.showToast(payroll.ok ? `Diárias pagas: ${formatBRL(payroll.totalCents)}.` : payroll.message);
      refreshFinancialUI();
      ui.showToast('São 23:59. Abra o Painel Financeiro e feche o expediente para iniciar o próximo dia.');
    }
    player.update(delta);
    customers?.update(delta, player.camera.position);
    pizzaPreparation?.update(delta);
    if (storeMode === 'open') crew?.update(delta);
    crewView?.update(delta);
    interactions?.update(delta);
    orders?.update(delta, pizzaPreparation);
    economy?.update(delta, pizzaPreparation);
    const deliveriesChanged = management?.update(delta);
    if (deliveriesChanged) refreshManagementUI();
    world?.update(delta, player.camera.position, customers?.getDoorPositions() || []);
  }
  tutorial?.update(getTutorialContext());
  updateTutorialGuidance();
  renderer.render(world.scene, cameraFromPlayer());
}

const markerPoint = new THREE.Vector3();
const RECEIVING_POS = { x: 3.1, z: 14.5 }; // frente da pizzaria, ao lado da porta
const markerLabels = {
  prepBench: 'ÁREA DE PREPARO',
  rollingPin: 'ROLO DE MASSA',
  dough: 'MASSA',
  sauceBowl: 'MOLHO',
  cheeseBowl: 'MUÇARELA',
  pizzaPeel: 'PÁ DE PIZZA',
  pizzaCutter: 'CORTADOR',
  pizzaBox: 'CAIXA',
  finishing: 'BANCADA DE FINALIZAÇÃO',
  oven: 'FORNO',
  counter: 'BALCÃO',
  terminal: 'COMPUTADOR',
  receiving: 'RECEBIMENTO',
};
const TOPPING_NAMES = { pepperoni: 'PEPPERONI', calabresa: 'CALABRESA', mushroom: 'COGUMELOS', olive: 'AZEITONAS', pepper: 'PIMENTÃO', bacon: 'BACON' };

function findPickup(predicate) {
  return (world?.pickups || []).find((item) => item.userData?.pickup && predicate(item.userData.pickup) && item !== interactions?.held);
}

function objectTop(object, lift) {
  return object.getWorldPosition(markerPoint).add(new THREE.Vector3(0, lift, 0));
}

function getTutorialTarget(name) {
  if (!name) return null;
  if (name.startsWith('topping:')) {
    const id = name.slice(8);
    const tray = findPickup((pickup) => pickup.type === 'toppingBowl' && pickup.ingredientId === id);
    return tray ? { point: objectTop(tray, .38), label: TOPPING_NAMES[id] || 'COBERTURA' } : null;
  }
  const label = markerLabels[name] || '';
  switch (name) {
    case 'prepBench': return { point: markerPoint.set(-2.2, 1.55, -1.5), label };
    case 'rollingPin': case 'pizzaPeel': case 'pizzaCutter': {
      const item = findPickup((pickup) => pickup.type === name);
      return item ? { point: objectTop(item, .4), label } : null;
    }
    case 'sauceBowl': case 'cheeseBowl': {
      const item = findPickup((pickup) => pickup.type === name);
      return item ? { point: objectTop(item, .4), label } : null;
    }
    case 'dough': {
      const dough = pizzaPreparation?.dough;
      return dough ? { point: objectTop(dough, .5), label } : null;
    }
    case 'pizzaBox': return world?.pizzaBox ? { point: objectTop(world.pizzaBox, .75), label } : null;
    case 'finishing': return world?.finishingStation ? { point: objectTop(world.finishingStation, 1.5), label } : null;
    case 'oven': return world?.ovenRoot ? { point: objectTop(world.ovenRoot, 1.75), label } : null;
    case 'terminal': return world?.managementTerminal ? { point: objectTop(world.managementTerminal, 1.75), label } : null;
    case 'counter': return { point: markerPoint.set(-.09, 1.55, 4.0), label };
    case 'receiving': return { point: markerPoint.set(RECEIVING_POS.x, 1.2, RECEIVING_POS.z), label };
    default: return null;
  }
}

// Destaca elementos do HUD e desenha o marcador flutuante do passo atual.
function updateTutorialGuidance() {
  if (!tutorial) return;
  const visible = tutorial.active && player?.isLocked;
  ui.setTutorialHighlight(visible ? tutorial.getHighlight() : null);
  ui.setTutorialShifted(tutorial.active && ui.isOvenPanelVisible());
  ui.setTutorialDocked(!player?.isLocked && ui.isAdminPanelOpen());
  const name = visible ? tutorial.getTarget(getTutorialContext()) : null;
  const target = getTutorialTarget(name);
  if (!target) { ui.setTutorialMarker(null); return; }
  const point = target.point;
  const markerLabel = target.label;
  const camera = player.camera;
  const ndc = point.clone().project(camera);
  const behind = ndc.z > 1;
  const width = window.innerWidth;
  const height = window.innerHeight;
  let x = (ndc.x * .5 + .5) * width;
  let y = (-ndc.y * .5 + .5) * height;
  if (behind) { x = width - x; y = height - y; }
  const margin = 46;
  const offscreen = behind || x < margin || x > width - margin || y < margin || y > height - margin;
  if (!offscreen) {
    ui.setTutorialMarker({ x, y, label: markerLabel });
    return;
  }
  const cx = width / 2;
  const cy = height / 2;
  const angle = Math.atan2(y - cy, x - cx);
  const scale = Math.min((width / 2 - margin) / Math.max(Math.abs(Math.cos(angle)), .001), (height / 2 - margin) / Math.max(Math.abs(Math.sin(angle)), .001));
  ui.setTutorialMarker({ x: cx + Math.cos(angle) * scale, y: cy + Math.sin(angle) * scale, angle, edge: true, label: markerLabel });
}

function getTutorialContext() {
  return { player, interactions, pizza: pizzaPreparation, orders, ui, management };
}

function getFinancialData() {
  if (!economy || !reputation) return null;
  const reputationSnapshot = reputation.getSnapshot();
  return { economy: economy.getSnapshot(reputationSnapshot), reputation: reputationSnapshot };
}

function getManagementData() {
  if (!management || !economy || !reputation) return null;
  const reputationSnapshot = reputation.getSnapshot();
  const economySnapshot = economy.getSnapshot(reputationSnapshot);
  return management.getSnapshot(economySnapshot, reputationSnapshot);
}

function refreshFinancialUI() {
  const data = getFinancialData();
  if (!data) return;
  ui.updateEconomyHUD(data);
  if (ui.financeScreen && !ui.financeScreen.classList.contains('hidden')) ui.renderFinancePanel(data);
  refreshManagementUI();
}

function refreshManagementUI(tab = ui.managementTab) {
  const data = getManagementData();
  if (!data || !ui.managementScreen || ui.managementScreen.classList.contains('hidden')) return;
  ui.renderManagementPanel(data, tab);
}

function handleManagementAction(button) {
  const action = button.dataset.action;
  let result = null;
  if (action === 'select-supplier') {
    ui.managementSupplier = button.dataset.supplier || 'express';
    refreshManagementUI('suppliers');
    return;
  }
  if (action === 'purchase-order') {
    const selectedSupplier = getManagementData()?.suppliers?.find((item) => item.id === button.dataset.supplier);
    const minimum = Math.max(1, Number(selectedSupplier?.minimumPacks) || 1);
    const items = [...ui.managementContent.querySelectorAll('[data-pack-count]')]
      .map((input) => ({ ingredientId: input.dataset.packCount, packs: Math.round(Number(input.value) || 0) }))
      .filter((item) => item.packs > 0)
      .map((item) => ({ ...item, packs: Math.max(minimum, Math.min(20, item.packs)) }));
    result = management.purchaseOrder(button.dataset.supplier, items);
  } else if (action === 'buy') {
    const ingredientId = button.dataset.ingredient;
    const quantityInput = ui.managementContent.querySelector(`[data-pack-count="${ingredientId}"]`);
    const selectedSupplier = getManagementData()?.suppliers?.find((item) => item.id === button.dataset.supplier);
    const minimum = Math.max(1, Number(selectedSupplier?.minimumPacks) || 1);
    const packs = Math.max(minimum, Math.min(20, Math.round(Number(quantityInput?.value) || minimum)));
    result = management.purchaseIngredients(button.dataset.supplier, ingredientId, packs);
  } else if (action === 'upgrade') {
    result = management.purchaseUpgrade(button.dataset.equipment);
    if (result.ok) management.applyToGame(pizzaPreparation, orders, world);
  } else if (action === 'repair') {
    result = management.repairEquipment(button.dataset.equipment);
    if (result.ok) management.applyToGame(pizzaPreparation, orders, world);
  } else if (action === 'hire') {
    result = management.hireStaff(button.dataset.role);
    if (result.ok) management.applyToGame(pizzaPreparation, orders, world);
  } else if (action === 'dismiss') {
    result = management.dismissStaff(button.dataset.role);
    if (result.ok) management.applyToGame(pizzaPreparation, orders, world);
  } else if (action === 'staff-upgrade') {
    result = management.upgradeStaff(button.dataset.id);
  } else if (action === 'expand-oven') {
    result = management.expandOven();
  } else if (action === 'decoration') {
    result = management.purchaseDecoration(button.dataset.decoration, world);
  }
  if (result) {
    ui.setManagementNotice(result.message || (result.ok ? 'Alteração registrada e salva.' : 'Não foi possível concluir a operação.'));
    if (result.ok) ui.showToast(result.message || 'Alteração concluída.');
    else ui.showToast(result.message || 'Operação não realizada.');
  }
  refreshFinancialUI();
  refreshManagementUI(ui.managementTab);
}

function cameraFromPlayer() { return player.camera; }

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
  customers?.dispose();
  if (!discardSaveOnUnload) {
    economy?.save();
    reputation?.save();
    management?.save();
  }
  renderer?.dispose();
});

init();
