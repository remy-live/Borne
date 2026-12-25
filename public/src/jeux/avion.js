import { borner, hasard, mix, vers } from '../noyau/maths.js';
import { azur } from '../dessin/decor.js';
import { CREME, boite, forme, ovale } from '../dessin/outils.js';
import { hublot } from '../dessin/pantin.js';

const VOYAGE = [3.4, 2.1];      // secondes pour qu'un anneau arrive, au début et à la fin
const INTERVALLE = [1.7, 1.05];
const INCLINAISON = 0.5;        // radians pour aller au bord
const RAYON = 165, RAYON_OR = 112;
const FUITE = { x: 0.5, y: 0.4 }; // point de fuite, en part de l'écran

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.anneaux = [];
    this.nuages = Array.from({ length: 9 }, () => this.#nuage(Math.random()));
    this.prochain = 0.5;
    this.avions = new Map(partie.joueurs.map(j => [j, { x: partie.centre(j), y: partie.H * 0.6, roulis: 0, tangage: 0 }]));
  }

  #nuage(z) { return { x: hasard(-0.4, 1.4), y: hasard(-0.2, 1.1), z, e: hasard(0.7, 1.4) }; }

  // Un point du ciel à la distance z (1 : au loin, 0 : à la hauteur des avions)
  #projeter(x, y, z) {
    const { L, H } = this.partie, s = 1 / (1 + z * 8);
    return { x: L * FUITE.x + (x - L * FUITE.x) * s, y: H * FUITE.y + (y - H * FUITE.y) * s, s };
  }

  avancer(dt) {
    const { partie } = this, { L, H, temps, progression: p } = partie, voyage = mix(...VOYAGE, p);
    if (temps > this.prochain && partie.reste > voyage) {
      const or = Math.random() < 0.22;
      this.anneaux.push({ x: L * hasard(0.2, 0.8), y: H * hasard(0.32, 0.76), z: 1, or, juge: false });
      this.prochain = temps + mix(...INTERVALLE, p);
    }
    for (const [j, a] of this.avions) this.#piloter(j, a, dt);
    for (const o of this.anneaux) {
      o.z -= dt / voyage;
      if (o.z > 0 || o.juge) continue;
      o.juge = true;
      for (const [j, a] of this.avions) if (Math.hypot(a.x - o.x, a.y - o.y) < (o.or ? RAYON_OR : RAYON)) {
        partie.gagner(j, o.or ? 3 : 1, { x: a.x, y: a.y - 150 });
        partie.eclats.jeter(a.x, a.y, o.or ? ['#ffc43d', '#fff'] : [j.couleur, '#fff'], { nombre: 20, force: 560 });
        partie.photo(j);
      }
    }
    this.anneaux = this.anneaux.filter(o => o.z > -0.09);
    this.nuages = this.nuages.map(n => { const z = n.z - dt / voyage * 0.8; return z > -0.09 ? { ...n, z } : this.#nuage(1); });
  }

  #piloter(j, a, dt) {
    const { L, H } = this.partie;
    if (!j.corps) return;
    const { mainG: g, mainD: d } = j.corps;
    if (Math.min(g.v, d.v) > 0.3 && d.x - g.x > j.torse * 0.8) { // bras écartés
      const roulis = Math.atan2(d.y - g.y, d.x - g.x), hauteur = (j.epaules.y - (g.y + d.y) / 2) / j.torse;
      a.roulis = vers(a.roulis, borner(roulis, -0.9, 0.9), 14, dt);
      a.tangage = vers(a.tangage, borner(hauteur, -0.7, 0.7), 10, dt);
    }
    const ecart = this.partie.solo ? 0 : j.numero ? 0.06 : -0.06; // côte à côte au repos
    a.x = vers(a.x, L * (0.5 + ecart + borner(a.roulis / INCLINAISON, -1, 1) * 0.36), 5, dt);
    a.y = vers(a.y, H * (0.56 - a.tangage * 0.42), 6, dt);
  }

  dessiner(c) {
    const { partie } = this, { L, H } = partie;
    const objets = [...this.nuages.map(n => ({ ...n, nuage: true })), ...this.anneaux].sort((a, b) => b.z - a.z); // le plus loin d'abord
    for (const o of objets) {
      const p = this.#projeter(o.nuage ? o.x * L : o.x, o.nuage ? o.y * H : o.y, Math.max(-0.09, o.z));
      c.globalAlpha = Math.min(1, (1 - o.z) * 5) * (o.z < 0 ? Math.max(0, 1 + o.z * 11) : 1) * (o.nuage ? 0.62 : 1);
      if (o.nuage) for (const [dx, dy, r] of [[-70, 10, 40], [-20, -12, 56], [40, -4, 48], [84, 14, 32]]) ovale(c, '#fff', p.x + dx * p.s * o.e * 1.7, p.y + dy * p.s * o.e * 1.7, r * p.s * o.e * 1.7, r * p.s * o.e);
      else this.#anneau(c, o, p);
      c.globalAlpha = 1;
    }
    for (const [j, a] of this.avions) this.#avion(c, j, a);
  }

  #anneau(c, { or }, { x, y, s }) {
    const r = (or ? RAYON_OR : RAYON) * s;
    for (const [couleur, e] of [['#fffaf0', 34], [or ? '#ffc43d' : '#ff5a3c', 22]]) { c.strokeStyle = couleur; c.lineWidth = e * s; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
    if (or) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + this.partie.temps * 2; ovale(c, '#fff6cf', x + Math.cos(a) * r, y + Math.sin(a) * r, 8 * s); }
  }

  #avion(c, j, { x, y, roulis, tangage }) {
    c.save();
    c.translate(x, y);
    c.rotate(roulis);
    c.scale(1.35, 1.35);
    boite(c, j.ombre, -152, -4 - tangage * 10, 304, 26, 13);            // ailes
    boite(c, j.couleur, -152, -10 - tangage * 10, 304, 22, 11);
    for (const s of [-1, 1]) boite(c, CREME, s * 118 - 13, -10 - tangage * 10, 26, 22, 4);
    boite(c, j.ombre, -46, 44, 92, 15, 7);                              // empennage
    forme(c, j.couleur, () => { c.moveTo(-9, 48); c.lineTo(0, 4); c.lineTo(9, 48); });
    ovale(c, j.couleur, 0, 14, 40, 47); ovale(c, j.ombre, 0, 36, 25, 23);
    c.fillStyle = 'rgba(255,255,255,.5)';                               // hélice
    c.beginPath(); c.ellipse(0, 40, 62, 7, this.partie.temps * 37, 0, 7); c.fill();
    ovale(c, '#ffc43d', 0, 40, 9);
    hublot(c, j, this.partie.imageTete(j, true), 0, -40, 46);           // le pilote, en direct
    c.restore();
  }
}

export default {
  id: 'avion',
  nom: 'Les as du ciel',
  regle: 'Écarte les bras : penche-toi pour tourner, monte ou baisse les bras pour voler plus haut ou plus bas.',
  detection: 'corps',
  cadrage: 'buste',
  duree: 60,
  incarne: true,
  accessoire: 'aviateur',
  theme: { encre: '#123f6e', accent: '#ffe27a', teinte: '#1c7fd6', decor: azur },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    if (!j.corps) return;
    const { avions, anneaux } = partie.regles, o = anneaux.find(q => q.z > 0) ?? { x: partie.centre(j), y: partie.H * 0.56 };
    const erreur = Math.sin(partie.temps * 1.1 + j.numero * 2.4) * (j.numero ? 150 : 70), { L, H } = partie;
    const roulis = borner(((o.x + erreur) / L - 0.5) / 0.36, -1, 1) * INCLINAISON, hauteur = borner((0.56 - (o.y + erreur * 0.4) / H) / 0.42, -0.7, 0.7);
    const l = j.torse * 1.0, y = j.epaules.y - hauteur * j.torse;
    if (!avions.has(j)) return;
    m.cibleG = { x: j.epaules.x - Math.cos(roulis) * l, y: y - Math.sin(roulis) * l };
    m.cibleD = { x: j.epaules.x + Math.cos(roulis) * l, y: y + Math.sin(roulis) * l };
  }
};
