// Trabalho da equipe (sem nada de 3D): anotar, cozinhar, entregar e cuidar do estoque.
const TOPPING_USES = 14;

export class Crew {
  constructor({ management, orders, customers, pizza, notify = () => {}, changed = () => {} }) {
    Object.assign(this, { management, orders, customers, pizza, notify, changed });
    this.jobs = new Map(); // id do pizzaiolo -> pizza que ele está fazendo
    this.ready = [];       // pizzas prontas aguardando entrega
    this.timers = {};
    this.idleCurrent = 0;
  }

  get staff() { return this.management.staff; }

  // Conta o tempo de uma tarefa; devolve true quando ela deve ser executada.
  wait(key, active, seconds, delta) {
    this.timers[key] = active ? (this.timers[key] || 0) + delta : 0;
    if (this.timers[key] < seconds) return false;
    this.timers[key] = 0;
    return true;
  }

  update(delta) {
    this.updateAttendants(delta);
    this.updateHelper(delta);
    this.updateCooks(delta);
    this.updateDemand();
    this.updateAssistant(delta);
  }

  updateAttendants(delta) {
    const attendants = this.staff.getAll('attendant');
    attendants.forEach((person, index) => {
      const { seconds } = this.staff.levelOf(person);
      // O primeiro anota pedidos; com dois, o segundo cuida das entregas.
      if (index === 0 && this.wait(`take-${person.id}`, Boolean(this.customers.customerAtCounter()), seconds, delta)) {
        if (this.customers.takeOrder()) this.staff.addWork(person);
      }
      const delivers = attendants.length === 1 || index === 1;
      if (delivers && this.wait(`give-${person.id}`, this.ready.length > 0, seconds, delta)) {
        if (this.deliverReady()) this.staff.addWork(person);
      }
    });
  }

  // Pizzaiolos de nível 1 e 2 ajudam na pizza do jogador (um de cada vez, o melhor deles).
  updateHelper(delta) {
    const helper = this.staff.getAll('pizzaiolo').filter((cook) => cook.level < 3).sort((a, b) => b.level - a.level)[0];
    this.helperId = null;
    if (!helper || !this.pizza?.helpStep) return;
    const seconds = helper.level === 1 ? 1.1 : .75;
    if (!this.wait('help', true, seconds, delta)) { this.helperId = this.helping ? helper.id : null; return; }
    const done = this.pizza.helpStep(helper.level, seconds);
    this.helping = !done && Boolean(this.orders.currentOrder);
    this.helperId = this.helping ? helper.id : null;
    // Conta uma tarefa por massa concluída.
    const dough = this.pizza.nextPrep?.dough || this.pizza.dough;
    if (done && this.helpedDough !== dough) {
      this.helpedDough = dough;
      this.staff.addWork(helper);
      this.notify(`${helper.name} terminou a parte dele. Agora é com você!`);
    }
  }

  // Quanto maior a equipe, mais clientes chegam.
  updateDemand() {
    const cooks = this.staff.getAll('pizzaiolo').length;
    const attendants = this.staff.getAll('attendant').length;
    this.customers.spawnInterval = 30 / (1 + cooks * .35 + attendants * .15);
  }

  // Vagas livres no forno, contando a pizza do jogador.
  freeOvenSlots() {
    const baking = [...this.jobs.values()].filter((job) => job.stage === 'oven').length;
    return this.management.ovenSlots - baking - (this.pizza?.isInOven ? 1 : 0);
  }

  nextTicket(delta) {
    const open = this.orders.tickets.filter((ticket) => !ticket.cook);
    const current = this.orders.currentOrder;
    // A comanda atual é do jogador; se ele não começar em 25 s, a equipe assume.
    const untouched = Boolean(current) && this.pizza?.boundOrderId !== current.id;
    this.idleCurrent = untouched && this.idleFor === current.id ? this.idleCurrent + delta : 0;
    this.idleFor = current?.id;
    if (open.length > 1) return open[open.length - 1];
    return untouched && this.idleCurrent >= 25 ? current : null;
  }

  updateCooks(delta) {
    const cooks = this.staff.getAll('pizzaiolo');
    for (const id of this.jobs.keys()) {
      if (cooks.some((cook) => cook.id === id)) continue;
      this.jobs.get(id).order.cook = null; // demitido: a comanda volta para a fila
      this.jobs.delete(id);
      this.orders.sync();
    }
    let ticket = this.nextTicket(delta);
    // Só os níveis 3 e 4 fazem a pizza inteira sozinhos.
    for (const cook of cooks.filter((entry) => entry.level >= 3)) {
      let job = this.jobs.get(cook.id);
      if (!job) {
        if (!ticket) continue;
        const cost = this.takeIngredients(ticket);
        if (cost === null) { ticket = null; continue; }
        ticket.cook = cook.id;
        job = { order: ticket, cost, progress: 0, stage: 'prep' };
        this.jobs.set(cook.id, job);
        this.orders.sync();
        this.notify(`${cook.name} assumiu o pedido #${ticket.number}.`);
        ticket = null;
        continue;
      }
      const step = delta / this.staff.levelOf(cook).seconds;
      // 60% do tempo é preparo e 40% é forno.
      if (job.stage === 'prep') {
        job.progress = Math.min(.6, job.progress + step);
        if (job.progress >= .6 && this.freeOvenSlots() > 0) job.stage = 'oven';
      } else {
        job.progress += step;
        if (job.progress >= 1) {
          this.jobs.delete(cook.id);
          this.ready.push({ ...job, level: cook.level });
          this.staff.addWork(cook);
          this.notify(`Pedido #${job.order.number} pronto!${this.staff.getAll('attendant').length ? '' : ' Pressione E no balcão para entregar.'}`);
        }
      }
    }
  }

  // Desconta o estoque de uma pizza inteira; null se faltar algum ingrediente.
  takeIngredients(order) {
    const needs = [['sauce', 190], ['cheese', 185], ...order.recipe.toppings.map((id) => [id, TOPPING_USES * 2])];
    const inventory = this.management.inventory;
    if (needs.some(([id, grams]) => inventory.getQuantity(id) < grams)) {
      if (!order.warned) this.notify(`Falta ingrediente para o pedido #${order.number}. Reponha o estoque.`);
      order.warned = true;
      return null;
    }
    return needs.reduce((sum, [id, grams]) => sum + (this.management.consumeIngredient(id, grams).costCents || 0), 0);
  }

  deliverReady() {
    const job = this.ready[0];
    if (!job) return false;
    const coverage = job.level === 1 ? .8 : 1; // o aprendiz ainda não capricha
    const snapshot = {
      sauceCoverage: coverage, cheeseCoverage: coverage, toppingCoverage: coverage,
      toppings: [...job.order.recipe.toppings], bakeState: 'ready', sliceCount: 8, packedSlices: 8,
      ingredientQuality: 1, inventoryTracked: true, inventoryIngredientCostCents: job.cost,
    };
    const result = this.orders.finish(job.order, this.orders.evaluate(snapshot, job.order), snapshot);
    if (!result) return false;
    this.ready.shift();
    return true;
  }

  updateAssistant(delta) {
    const person = this.staff.getAll('assistant')[0];
    if (!person) return;
    const { seconds } = this.staff.levelOf(person);
    if (this.wait('receive', this.management.getReadyIngredientIds().length > 0, seconds, delta)) {
      if (this.management.receiveReadyDeliveries().ok) { this.staff.addWork(person); this.changed(); }
    }
    if (!this.wait('stock', true, 45, delta)) return;
    const snapshot = this.management.getSnapshot();
    const low = snapshot.lowStock.filter((item) => !(item.reservedGrams > 0));
    if (!low.length) return;
    this.notify(`${person.name}: estoque acabando — ${low.map((item) => item.name).join(', ')}.`);
    const supplier = person.level > 1 ? snapshot.suppliers[0] : null;
    if (!supplier) return;
    const items = low.map((item) => ({ ingredientId: item.id, packs: supplier.minimumPacks }));
    if (this.management.purchaseOrder(supplier.id, items).ok) { this.staff.addWork(person); this.changed(); }
  }
}
