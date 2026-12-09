const STAFF_ROLES = {
  attendant: { id: 'attendant', name: 'Atendente', icon: '🛎️', max: 2, description: 'Anota os pedidos no balcão e entrega as pizzas prontas.',
    levels: [{ salaryCents: 4200, seconds: 7 }, { salaryCents: 6000, seconds: 2.5, upgradeCents: 20000, work: 8 }] },
  pizzaiolo: { id: 'pizzaiolo', name: 'Pizzaiolo', icon: '👨‍🍳', max: 3, description: 'Nível 1: abre a massa e passa o molho. Nível 2: também queijo e coberturas. Níveis 3 e 4: fazem pedidos sozinhos.',
    levels: [{ salaryCents: 5200, seconds: 90 }, { salaryCents: 7000, seconds: 70, upgradeCents: 15000, work: 5 },
      { salaryCents: 9000, seconds: 55, upgradeCents: 30000, work: 10 }, { salaryCents: 12000, seconds: 35, upgradeCents: 50000, work: 20 }] },
  assistant: { id: 'assistant', name: 'Auxiliar', icon: '📦', max: 1, description: 'Guarda as entregas e avisa o estoque baixo. No nível 2 também recompra sozinho.',
    levels: [{ salaryCents: 3500, seconds: 8 }, { salaryCents: 5500, seconds: 4, upgradeCents: 20000, work: 5 }] },
};
const formatSalary = (cents) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
const NAMES = {
  attendant: ['Marina Costa', 'Rafael Lima', 'Camila Alves'],
  pizzaiolo: ['Diego Martins', 'Bruna Ferreira', 'Lucas Rocha'],
  assistant: ['Ana Souza', 'Pedro Mendes', 'Julia Santos'],
};

export class StaffSystem {
  constructor(state, economy, { save = () => {}, notify = () => {} } = {}) {
    this.state = state;
    this.economy = economy;
    this.save = save;
    this.notify = notify;
    if (!Array.isArray(this.state.staff)) this.state.staff = [];
    this.state.staff = this.state.staff.filter((person) => person && STAFF_ROLES[person.role]).slice(0, 6).map((person) => ({
      id: String(person.id || `EMP-${person.role}`),
      role: person.role,
      name: String(person.name || STAFF_ROLES[person.role].name),
      hiredAt: Number(person.hiredAt) || Date.now(),
      active: person.active !== false,
      level: Math.max(1, Math.min(STAFF_ROLES[person.role].levels.length, Math.round(Number(person.level) || 1))),
      done: Math.max(0, Math.round(Number(person.done) || 0)),
    }));
    if (!Array.isArray(this.state.salaryBilledDays)) this.state.salaryBilledDays = [];
  }

  getByRole(role) { return this.state.staff.find((person) => person.role === role && person.active); }

  getAll(role) { return this.state.staff.filter((person) => person.role === role && person.active); }

  levelOf(person) { return STAFF_ROLES[person.role].levels[person.level - 1]; }

  // Uma nova vaga só abre quando todos os atuais do cargo estão no nível máximo.
  canHireMore(role) {
    const people = this.getAll(role);
    const definition = STAFF_ROLES[role];
    return people.length < definition.max && people.every((person) => person.level === definition.levels.length);
  }

  hire(role) {
    const definition = STAFF_ROLES[role];
    if (!definition) return { ok: false, message: 'Cargo inválido.' };
    const salaryCents = definition.levels[0].salaryCents;
    if (!this.economy.canAfford(salaryCents)) {
      return { ok: false, message: `Saldo insuficiente para assumir a diária de ${formatSalary(salaryCents)}.` };
    }
    if (!this.canHireMore(role)) return { ok: false, message: `Leve a equipe de ${definition.name.toLowerCase()} ao nível máximo para contratar mais (limite: ${definition.max}).` };
    const used = new Set(this.state.staff.map((person) => person.name));
    const name = NAMES[role].find((candidate) => !used.has(candidate)) || definition.name;
    const person = { id: `EMP-${role}-${Date.now().toString(36)}-${this.state.staff.length}`, role, name, hiredAt: Date.now(), active: true, level: 1, done: 0 };
    this.state.staff.push(person);
    this.save();
    this.notify(`${name} foi contratado(a) como ${definition.name}. Diária: ${formatSalary(salaryCents)}.`);
    return { ok: true, person };
  }

  upgrade(id) {
    const person = this.state.staff.find((entry) => entry.id === id);
    if (!person) return { ok: false, message: 'Funcionário não encontrado.' };
    const next = STAFF_ROLES[person.role].levels[person.level];
    if (!next) return { ok: false, message: `${person.name} já está no nível máximo.` };
    if (person.done < next.work) return { ok: false, message: `${person.name} precisa de mais experiência: ${person.done}/${next.work} tarefas.` };
    if (!this.economy.recordAssetPurchase(`Treinamento — ${person.name}`, next.upgradeCents, 'Treinamento de funcionário', 'training')) {
      return { ok: false, message: 'Saldo insuficiente para o treinamento.' };
    }
    person.level += 1;
    person.done = 0;
    this.save();
    return { ok: true, message: `${person.name} subiu para o nível ${person.level}!` };
  }

  addWork(person) { person.done += 1; this.save(); }

  dismiss(role) {
    const person = this.getAll(role).pop();
    if (!person) return { ok: false, message: 'Não há funcionário ativo neste cargo.' };
    this.state.staff = this.state.staff.filter((entry) => entry !== person);
    this.save();
    this.notify(`${person.name} foi desligado(a).`);
    return { ok: true, person };
  }

  getBonuses() {
    const attendant = this.getByRole('attendant');
    const pizzaiolo = this.getByRole('pizzaiolo');
    const assistant = this.getByRole('assistant');
    return {
      servicePatienceMultiplier: attendant ? .85 : 1,
      prepMultiplier: pizzaiolo ? .92 : 1,
      storageCapacityBonus: assistant ? 500 : 0,
      activeCount: [attendant, pizzaiolo, assistant].filter(Boolean).length,
    };
  }

  billForShift() {
    const day = this.economy.state.dayNumber;
    if (this.state.salaryBilledDays.includes(day)) return { ok: true, totalCents: 0, alreadyBilled: true };
    const active = this.state.staff.filter((person) => person.active);
    const totalCents = active.reduce((sum, person) => sum + this.levelOf(person).salaryCents, 0);
    if (totalCents > 0 && !this.economy.canAfford(totalCents)) {
      return { ok: false, insufficient: true, totalCents, message: `Saldo insuficiente para pagar a equipe (${formatSalary(totalCents)}). Continue atendendo para aumentar o caixa antes de fechar o expediente.` };
    }
    if (totalCents > 0) {
      this.economy.recordExpense('Folha de pagamento', totalCents, 'salary', `${active.map((person) => `${person.name} — ${STAFF_ROLES[person.role].name}`).join('; ')} · Expediente ${day}.`);
    }
    this.state.salaryBilledDays.push(day);
    this.state.salaryBilledDays = this.state.salaryBilledDays.slice(-100);
    this.save();
    return { ok: true, totalCents, count: active.length };
  }

  getSnapshot() {
    return Object.values(STAFF_ROLES).map((role) => ({
      ...role,
      hired: this.getAll(role.id).length > 0,
      canHire: this.canHireMore(role.id),
      people: this.getAll(role.id).map((person) => ({ ...person, ...this.levelOf(person), next: role.levels[person.level] || null })),
    }));
  }
}

export { STAFF_ROLES };
