import { auHasard, borner, distance, hasard, mix } from '../noyau/maths.js';
import { boite, etoile, forme, ovale } from '../dessin/outils.js';
import { fanion, fete } from '../dessin/decor.js';
import { gant } from '../dessin/pantin.js';

const CHUTE = [240, 430], INTERVALLE = [1.05, 0.55]; // secondes entre deux objets, pour chaque joueur
const PAPIERS = [['#e2483d', '#ffd23f'], ['#3a7bd5', '#fff8e7'], ['#7b4fc9', '#ffb3d1'], ['#2f9e6e', '#fff8e7']];

function cadeau(c, { x, y, a, papier: [fond, ruban] }) {
  c.save();
  c.translate(x, y); c.rotate(Math.sin(a) * 0.35);
  boite(c, fond, -36, -28, 72, 62, 8);
  boite(c, ruban, -8, -28, 16, 62);
  boite(c, fond, -42, -38, 84, 20, 6);
  boite(c, ruban, -8, -38, 16, 20);
  for (const s of [-1, 1]) ovale(c, ruban, s * 17, -48, 17, 10, s * -0.5);
  c.restore();
}

function tarte(c, { x, y, a }) {
  c.save();
  c.translate(x, y); c.rotate(Math.sin(a) * 0.3);
  forme(c, '#c98a4b', () => { c.moveTo(-46, 0); c.lineTo(46, 0); c.lineTo(34, 30); c.lineTo(-34, 30); });
  for (const [dx, dy, r] of [[-28, -4, 20], [28, -4, 20], [0, -10, 26], [-14, -20, 17], [14, -20, 17], [0, -32, 13]]) ovale(c, '#fff', dx, dy, r, r * 0.85);
  ovale(c, '#e2483d', 0, -46, 9);
  c.restore();
}

function eclaboussure(c, { x, y }, r, vie) {
  c.globalAlpha = Math.min(1, vie * 1.6);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + 0.3, d = r * (0.75 + 0.3 * Math.sin(i * 2.7));
    ovale(c, '#fff', x + Math.cos(a) * d, y + Math.sin(a) * d + (1.8 - vie) * 26 * (i % 3), r * 0.42);
  }
  ovale(c, '#fff', x, y, r * 0.95);
  ovale(c, '#f3e6d0', x - r * 0.28, y - r * 0.12, r * 0.13); ovale(c, '#f3e6d0', x + r * 0.28, y - r * 0.12, r * 0.13);
  ovale(c, '#e2483d', x + r * 0.15, y - r * 0.8, r * 0.16);
  c.globalAlpha = 1;
}

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.objets = [];
    this.prochain = 0;
    this.entartes = new Map(partie.joueurs.map(j => [j, 0]));
  }

  avancer(dt) {
    const { partie } = this, { temps, progression: p } = partie;
    if (temps >= this.prochain && partie.reste > 1.5) {
      for (const j of partie.joueurs) {
        const [g, d] = partie.couloir(j), tirage = Math.random();
        this.objets.push({
          genre: tirage < 0.22 ? 'tarte' : tirage < 0.32 ? 'etoile' : 'cadeau', papier: auHasard(PAPIERS),
          x: hasard(g, d), y: hasard(-150, -60), a: hasard(0, 6), vite: hasard(0.8, 1.15)
        });
      }
      this.prochain = temps + mix(...INTERVALLE, p) * (partie.solo ? 0.8 : 1);
    }
    for (const o of this.objets) { o.y += mix(...CHUTE, p) * o.vite * (o.genre === 'etoile' ? 1.35 : 1) * dt; o.a += dt * 2.4; }
    for (const j of partie.joueurs) {
      this.entartes.set(j, Math.max(0, this.entartes.get(j) - dt));
      if (j.corps) for (const o of this.objets) if (!o.pris) this.#toucher(j, o);
    }
    this.objets = this.objets.filter(o => !o.pris && o.y < partie.H + 80);
  }

  #toucher(j, o) {
    const { partie } = this, main = j.mains.some(m => m.v > 0.3 && distance(m, o) < j.torse * 0.18 + 42);
    const surLaTete = distance(j.corps.nez, o) < j.torse * 0.28 + 32;
    if (o.genre === 'tarte') {
      if (!main && !surLaTete) return;
      o.pris = true;
      this.entartes.set(j, 1.8);
      partie.perdre(j, 1, { x: o.x, y: o.y - 90, mot: 'Splatch !', son: 'tarte' });
      partie.eclats.jeter(j.corps.nez.x, j.corps.nez.y, ['#fff', '#f3e6d0'], { nombre: 26, force: 520, taille: 13 });
      partie.tempsFort(j);
    } else if (main) {
      o.pris = true;
      partie.gagner(j, o.genre === 'etoile' ? 3 : 1, { x: o.x, y: o.y - 60 });
      partie.eclats.jeter(o.x, o.y, o.genre === 'etoile' ? ['#ffd23f', '#fff'] : o.papier);
    }
  }

  dessiner(c) {
    const { partie } = this;
    for (const j of partie.joueurs) {
      if (!j.corps) continue;
      for (const m of j.mains) if (m.v > 0.3) gant(c, m, j, j.torse * 0.15);
      const vie = this.entartes.get(j);
      if (vie) eclaboussure(c, j.corps.nez, j.torse * 0.34, vie);
    }
    for (const o of this.objets) {
      if (o.genre === 'cadeau') cadeau(c, o);
      else if (o.genre === 'tarte') tarte(c, o);
      else { etoile(c, '#fff8e7', o.x, o.y, 50, o.a * 0.4); etoile(c, '#ffd23f', o.x, o.y, 40, o.a * 0.4); }
    }
    fanion(c, partie.L, 20);
  }
}

export default {
  id: 'cadeaux',
  nom: 'La pluie de cadeaux',
  regle: 'Attrape les cadeaux avec les mains, esquive les tartes à la crème !',
  detection: 'corps',
  cadrage: 'buste',
  duree: 60,
  accessoire: 'cotillon',
  theme: { encre: '#5a1846', accent: '#ffe27a', teinte: '#e0488f', decor: fete },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    if (!j.corps) return;
    const [g, d] = partie.couloir(j), portee = j.epaules.y + j.torse * 0.9;
    const libres = partie.regles.objets.filter(o => o.x > g - 60 && o.x < d + 60 && o.y < portee && o.y > 0);
    const bon = libres.filter(o => o.genre !== 'tarte').sort((a, b) => b.y - a.y)[0];
    const danger = libres.find(o => o.genre === 'tarte' && Math.abs(o.x - j.corps.nez.x) < j.torse * 0.6 && o.y > j.corps.nez.y - 330);
    m.cibleG = m.cibleD = null;
    if (danger && !j.numero) m.xVoulu = j.corps.nez.x + (danger.x > j.corps.nez.x ? -1 : 1) * j.torse * 0.8;
    else if (bon) m.xVoulu = bon.x - Math.sign(bon.x - partie.centre(j)) * j.torse * 0.7;
    m.xVoulu = borner(m.xVoulu, g + j.torse * 0.5, d - j.torse * 0.3);
    // Il laisse descendre les cadeaux avant de les prendre : l'aperçu est plus parlant
    if (bon && bon.y > j.corps.nez.y + j.torse * 0.1) m[bon.x < j.epaules.x ? 'cibleG' : 'cibleD'] = { x: bon.x, y: bon.y + 26 };
  }
};
