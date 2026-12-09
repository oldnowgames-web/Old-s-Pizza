// Parte visual da equipe: funcionários uniformizados, pizzas no forno e lista de comandas.
import * as THREE from 'three';

import { freeSpot } from './crewSpots.js';

// Posições desejadas; freeSpot afasta o funcionário de qualquer móvel ou parede.
const SPOTS = {
  attendant: [[1.25, 3.05, 0], [-1.1, 3.05, 0]],
  pizzaiolo: [[.7, -2.2, 0], [-1.9, -2.75, 0], [-.5, -2.75, 0]],
  assistant: [[-3.3, -3.2, -Math.PI / 2]],
};
const UNIFORM = { attendant: 0xc4472d, pizzaiolo: 0xffffff, assistant: 0x2f7d5a };

export class CrewView {
  constructor(world, customers, crew, orders) {
    Object.assign(this, { world, customers, crew, orders });
    this.people = new Map();
    this.time = 0;
    this.panel = document.createElement('div');
    this.panel.className = 'tickets';
    document.querySelector('#game-container').append(this.panel);
    this.disc = new THREE.CylinderGeometry(.14, .14, .035, 24);
    this.dough = new THREE.MeshStandardMaterial({ color: 0xe0a24c, roughness: .6 });
    this.pizzas = [0, 1, 2].map((index) => {
      const mesh = new THREE.Mesh(this.disc, this.dough);
      mesh.position.set(2.05 + index * .3, .83, -2.7);
      mesh.visible = false;
      world.scene.add(mesh);
      return mesh;
    });
  }

  createPerson(person, index) {
    const character = this.customers.createCharacter(person.id, null);
    const material = new THREE.MeshStandardMaterial({ color: UNIFORM[person.role], roughness: .85 });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(.34, .5, .03), material);
    apron.position.set(0, .86, .17);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(.13, .11, person.role === 'pizzaiolo' ? .2 : .07, 16), material);
    hat.position.y = 1.78;
    character.group.add(apron, hat);
    const [x, z, yaw] = SPOTS[person.role][index];
    const others = [...this.people.values()].map((other) => other.group.position);
    const spot = freeSpot(x, z, this.world.colliders, others);
    character.group.position.set(spot.x, 0, spot.z);
    character.group.rotation.y = yaw;
    this.world.scene.add(character.group);
    return character;
  }

  update(delta) {
    if (!this.customers.ready) return;
    this.time += delta;
    const active = new Set();
    for (const role of Object.keys(SPOTS)) {
      this.crew.staff.getAll(role).forEach((person, index) => {
        active.add(person.id);
        if (!this.people.has(person.id)) this.people.set(person.id, this.createPerson(person, index));
        const character = this.people.get(person.id);
        character.mixer?.update(delta);
        // Balanço de trabalho enquanto o pizzaiolo está preparando.
        const working = this.crew.jobs.get(person.id)?.stage === 'prep' || this.crew.helperId === person.id;
        character.group.rotation.x = working ? Math.abs(Math.sin(this.time * 5)) * .07 : 0;
      });
    }
    for (const [id, character] of this.people) {
      if (active.has(id)) continue;
      character.mixer?.stopAllAction();
      this.world.scene.remove(character.group);
      this.people.delete(id);
    }
    const jobs = [...this.crew.jobs.values()];
    const baking = jobs.filter((job) => job.stage === 'oven').length;
    this.pizzas.forEach((mesh, index) => { mesh.visible = index < baking; });
    this.renderTickets(jobs);
  }

  renderTickets(jobs) {
    const lines = this.orders.tickets.map((ticket) => {
      const job = jobs.find((entry) => entry.order === ticket);
      const status = job ? `equipe ${Math.floor(job.progress * 100)}%`
        : this.crew.ready.some((entry) => entry.order === ticket) ? 'PRONTA'
          : ticket === this.orders.currentOrder ? 'sua vez' : 'na fila';
      return `<b>#${ticket.number}</b> ${ticket.recipe.name} · ${status}`;
    });
    const html = lines.join('<br>');
    if (html !== this.html) { this.panel.innerHTML = html; this.html = html; }
    const hidden = !html || !document.querySelector('#pause-screen').classList.contains('hidden')
      || !document.querySelector('#start-screen').classList.contains('hidden')
      || !document.querySelector('#management-screen').classList.contains('hidden');
    this.panel.classList.toggle('hidden', hidden);
  }
}
