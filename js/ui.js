export class GameUI {
  constructor() {
    this.loading = document.querySelector('#loading-screen');
    this.loadingProgress = document.querySelector('#loading-progress');
    this.start = document.querySelector('#start-screen');
    this.pause = document.querySelector('#pause-screen');
    this.pauseCard = document.querySelector('.pause-card');
    this.hud = document.querySelector('#hud');
    this.crosshair = document.querySelector('#crosshair');
    this.prompt = document.querySelector('#interaction-prompt');
    this.title = document.querySelector('#interaction-title');
    this.keyHint = document.querySelector('.key-hint');
    this.subtitle = document.querySelector('#interaction-subtitle');
    this.toast = document.querySelector('#toast');
    this.pauseMainView = document.querySelector('#pause-main-view');
    this.controlsMenuView = document.querySelector('#controls-menu-view');
    this.pizzaPanel = document.querySelector('#pizza-progress-panel');
    this.ovenPanel = document.querySelector('#oven-panel');
    this.finishingPanel = document.querySelector('#finishing-panel');
    this.finishingPanelVisible = false;
    this.finishValues = {
      status: document.querySelector('#finish-status'),
      slices: document.querySelector('#finish-slices'),
      cuts: document.querySelector('#finish-cuts'),
      cutsBar: document.querySelector('#finish-cuts-bar'),
      packed: document.querySelector('#finish-packed'),
      packedBar: document.querySelector('#finish-packed-bar'),
      help: document.querySelector('#finish-help'),
    };
    this.ovenPanelVisible = false;
    this.progressValues = {
      rolled: document.querySelector('#progress-rolled'),
      sauce: document.querySelector('#progress-sauce'),
      cheese: document.querySelector('#progress-cheese'),
      toppings: document.querySelector('#progress-toppings'),
    };
    this.progressBars = {
      rolled: document.querySelector('#bar-rolled'),
      sauce: document.querySelector('#bar-sauce'),
      cheese: document.querySelector('#bar-cheese'),
      toppings: document.querySelector('#bar-toppings'),
    };
    this.ovenValues = {
      state: document.querySelector('#oven-state'),
      target: document.querySelector('#oven-temp-target'),
      current: document.querySelector('#oven-temp-current'),
      timer: document.querySelector('#oven-timer'),
      door: document.querySelector('#oven-door-status'),
      bar: document.querySelector('#oven-progress-bar'),
    };
    this.error = document.querySelector('#error-screen');
    this.errorMessage = document.querySelector('#error-message');
    this.toastTimeout = null;
  }

  setCrosshairActive(active) {
    const next = Boolean(active);
    if (this._crosshairActive === next) return;
    this._crosshairActive = next;
    this.crosshair?.classList.toggle('active', next);
  }

  setLoading(value) { this.loadingProgress.style.width = `${value}%`; }
  showStart() { this.loading.classList.add('hidden'); this.start.classList.remove('hidden'); }
  enterGame() {
    this.start.classList.add('hidden');
    this.pause.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.crosshair.classList.remove('hidden');
    this.pizzaPanel?.classList.remove('hidden');
    this.ovenPanel?.classList.toggle('hidden', !this.ovenPanelVisible);
    this.finishingPanel?.classList.toggle('hidden', !this.finishingPanelVisible);
  }
  pauseGame() {
    this.showPauseMenu();
    this.pause.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.crosshair.classList.add('hidden');
    this.pizzaPanel?.classList.add('hidden');
    this.ovenPanel?.classList.add('hidden');
    this.finishingPanel?.classList.add('hidden');
    this.hideInteraction();
  }
  showPauseMenu() {
    this.pauseCard?.classList.remove('controls-open');
    this.pauseMainView?.classList.remove('hidden');
    this.controlsMenuView?.classList.add('hidden');
  }
  showControlsMenu() {
    this.pauseCard?.classList.add('controls-open');
    this.pauseMainView?.classList.add('hidden');
    this.controlsMenuView?.classList.remove('hidden');
  }
  resumeGame() {
    this.pause.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.crosshair.classList.remove('hidden');
    this.pizzaPanel?.classList.remove('hidden');
    this.ovenPanel?.classList.toggle('hidden', !this.ovenPanelVisible);
    this.finishingPanel?.classList.toggle('hidden', !this.finishingPanelVisible);
  }
  showInteraction(data) {
    this.keyHint.textContent = 'E';
    this.title.textContent = data.title;
    this.subtitle.textContent = data.subtitle;
    this.prompt.classList.remove('hidden');
  }
  showPickupInteraction(data) {
    this.keyHint.textContent = 'CLIQUE';
    this.title.textContent = data.name;
    this.subtitle.textContent = `${data.description} · Clique esquerdo ou E para pegar`;
    this.prompt.classList.remove('hidden');
  }
  showHeldItem(data, station = null, hasPizza = false) {
    const type = data?.type;
    let hint = null;
    if (type === 'rollingPin') hint = ['VAI E VOLTA', 'Segure o clique e mova o mouse para cima e para baixo sobre a massa'];
    else if (type === 'sauceBowl') hint = ['CLIQUE + ARRASTE', 'Faça passadas até cobrir 100% da pizza com molho'];
    else if (type === 'cheeseBowl') hint = ['CLIQUE + ARRASTE', 'Faça passadas até cobrir 100% da pizza com muçarela'];
    else if (type === 'toppingBowl') hint = ['CLIQUE + ARRASTE', `Preencha toda a pizza com ${data.ingredientName || 'a cobertura'}`];
    else if (type === 'pizzaCutter') hint = ['8 FATIAS', 'Clique quatro vezes na pizza para fazer os quatro cortes automaticamente'];
    else if (type === 'pizzaSlice') hint = ['E', station?.kind === 'pizzaBox' ? 'Coloque esta fatia na caixa' : 'Leve esta fatia até a caixa aberta'];
    else if (type === 'deliveryBox') hint = ['E', station?.kind === 'serviceCounter' ? 'Entregar pedido no balcão' : 'Leve a caixa fechada até o balcão de atendimento'];
    else if (type === 'pizzaPeel') {
      if (station?.kind === 'oven') hint = ['E', hasPizza ? 'Colocar ou retirar a pizza do forno' : 'Interagir com a porta do forno'];
      else if (station?.kind === 'finishingStation' && hasPizza) hint = ['E', 'Colocar a pizza assada na bancada de finalização'];
      else if (hasPizza) hint = ['E', 'Leve a pá até a bancada de finalização depois de assar'];
      else hint = ['E', 'Aproxime-se da bancada e pressione E para encaixar a pizza automaticamente'];
    }
    this.keyHint.textContent = hint ? hint[0] : 'CLIQUE';
    this.title.textContent = hint ? `${data.name}` : `Segurando: ${data.name}`;
    const moveHint = type === 'pizzaSlice' || type === 'deliveryBox'
      ? 'E interagir no local indicado'
      : type === 'pizzaCutter'
        ? 'Quatro cliques na pizza para dividir em 8 fatias'
        : 'Setas mover ao redor · Scroll aproximar/afastar';
    this.subtitle.textContent = hint ? `${hint[1]} · ${moveHint}` : `E soltar · ${moveHint} · R girar`;
    this.prompt.classList.remove('hidden');
  }
  updatePizzaProgress(progress) {
    if (!progress) return;
    for (const key of Object.keys(this.progressValues)) {
      const value = Math.round(Math.min(1, Math.max(0, progress[key] || 0)) * 100);
      if (this.progressValues[key]) this.progressValues[key].textContent = `${value}%`;
      if (this.progressBars[key]) this.progressBars[key].style.width = `${value}%`;
    }
  }
  showFinalizationPanel(visible) {
    this.finishingPanelVisible = Boolean(visible);
    this.finishingPanel?.classList.toggle('hidden', !this.finishingPanelVisible);
  }
  updateFinalizationStatus(data) {
    if (!data || !this.finishValues.status) return;
    this.showFinalizationPanel(Boolean(data.visible));
    this.finishValues.status.textContent = data.status || 'FINALIZAÇÃO';
    this.finishValues.slices.textContent = '8';
    this.finishValues.cuts.textContent = `${data.cutsDone || 0} / ${data.cutsRequired || 0}`;
    this.finishValues.cutsBar.style.width = `${data.cutsRequired ? (data.cutsDone / data.cutsRequired) * 100 : 0}%`;
    this.finishValues.packed.textContent = `${data.packed || 0} / ${data.packedRequired || 0}`;
    this.finishValues.packedBar.style.width = `${data.packedRequired ? (data.packed / data.packedRequired) * 100 : 0}%`;
    this.finishValues.help.textContent = data.help || '';
  }

  updateOvenStatus(data) {
    if (!data || !this.ovenValues.state) return;
    const labels = {
      raw: 'AGUARDANDO PIZZA',
      baking: 'ASSANDO',
      ready: 'PIZZA PRONTA',
      burnt: 'PIZZA QUEIMADA',
    };
    this.ovenValues.state.textContent = labels[data.state] || 'FORNO AQUECIDO';
    this.ovenValues.target.textContent = `${data.targetTemp}°C`;
    this.ovenValues.current.textContent = `${data.currentTemp}°C`;
    this.ovenValues.timer.textContent = data.inOven ? formatTime(data.remaining) : '--:--';
    this.ovenValues.door.textContent = data.doorOpen ? 'PORTA ABERTA' : 'PORTA FECHADA';
    this.ovenValues.bar.style.width = `${Math.round(data.progress * 100)}%`;
    this.ovenValues.bar.classList.toggle('burnt', data.state === 'burnt');
  }
  showOvenPanel(visible) {
    this.ovenPanelVisible = Boolean(visible);
    if (this.pause?.classList.contains('hidden') && this.hud && !this.hud.classList.contains('hidden')) {
      this.ovenPanel?.classList.toggle('hidden', !this.ovenPanelVisible);
    }
  }
  hideInteraction() { this.prompt.classList.add('hidden'); }
  showToast(message) {
    this.toast.textContent = message;
    this.toast.classList.remove('hidden');
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => this.toast.classList.add('hidden'), 2800);
  }
  showError(message) {
    this.loading.classList.add('hidden');
    this.errorMessage.textContent = message;
    this.error.classList.remove('hidden');
  }
}

function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}
