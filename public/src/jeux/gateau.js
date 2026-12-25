import { borner, hasard, mix } from '../noyau/maths.js';
import { AMBRE, boite, forme, ovale, trait } from '../dessin/outils.js';
import { guirlande, reception } from '../dessin/decor.js';

const PAR_ETAGE = 4;      // secondes d'équilibre pour gagner un étage
const ETAGES = 6;         // une pièce montée complète
const PARFUMS = ['#ffb3d1', '#fff3dc', '#b5e0a8', '#ffd98a', '#c9b3f0', '#a8dcec'];
const NEUF = { place: 0, vitesse: 0, etages: 1, monte: 0, penche: 0, vent: 0, attente: 0 };

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.plateaux = new Map(partie.joueurs.map(j => [j, { ...NEUF, tombe: null }]));
  }

  avancer(dt) { for (const [j, p] of this.plateaux) this.#equilibrer(j, p, dt); }

  #equilibrer(j, p, dt) {
    const { partie } = this;
    if (p.tombe && (p.tombe.vie -= dt) <= 0) p.tombe = null;
    p.tenu = false;
    if (!j.corps) return;
    const { mainG: g, mainD: d } = j.corps, largeur = Math.hypot(d.x - g.x, d.y - g.y);
    if (g.v < 0.3 || d.v < 0.3 || d.x - g.x < j.torse * 0.45) return;
    const angle = Math.atan2(d.y - g.y, d.x - g.x);
    Object.assign(p, { tenu: true, angle, largeur: Math.max(largeur, j.torse * 0.9), x: (g.x + d.x) / 2, y: (g.y + d.y) / 2 });
    if (p.attente > 0) { p.attente -= dt; return; }
    // Plus la pièce montée est haute, plus elle glisse vite
    const nerveux = mix(3.2, 6.2, (p.etages - 1) / (ETAGES - 1));
    if (Math.random() < dt * 0.5) p.vent = hasard(-0.55, 0.55);
    p.vent *= Math.exp(-dt * 1.2);
    p.vitesse += (Math.sin(angle) * nerveux + p.vent) * dt;
    p.vitesse *= Math.exp(-dt * 0.9);
    p.place += p.vitesse * dt;
    p.penche = mix(p.penche, borner(p.vitesse * 0.35 + p.place * 0.12, -0.5, 0.5), 1 - Math.exp(-10 * dt));
    p.monte += dt;
    if (p.monte > PAR_ETAGE) {
      p.monte = 0;
      if (p.etages < ETAGES) {
        p.etages++;
        partie.gagner(j, 1, { x: p.x, y: p.y - 130 - p.etages * 46, mot: 'Un étage !' });
      } else { // complète : elle est servie, on en commence une autre
        partie.gagner(j, 3, { x: p.x, y: p.y - 200, mot: 'Servie ! +3' });
        partie.eclats.jeter(p.x, p.y - 160, [...PARFUMS, AMBRE], { nombre: 44, force: 640, taille: 11 });
        partie.photo(j);
        Object.assign(p, NEUF, { attente: 1.2 });
      }
    }
    if (Math.abs(p.place) > 1) this.#tomber(j, p);
  }

  #tomber(j, p) {
    const { partie } = this, x = p.x + Math.sign(p.place) * p.largeur * 0.5;
    p.tombe = { x, y: p.y, sens: Math.sign(p.place), etages: p.etages, vie: 0.9 };
    partie.perdre(j, 0, { x: p.x, y: p.y - 150, mot: 'Patatras !', son: 'tarte' });
    partie.eclats.jeter(x, Math.min(p.y + 120, partie.H - 60), PARFUMS, { nombre: 40, force: 700, taille: 17 });
    partie.tempsFort(j);
    Object.assign(p, NEUF, { attente: 1.4 });
  }

  dessiner(c) {
    guirlande(c, this.partie.L, this.partie.temps);
    for (const [j, p] of this.plateaux) {
      if (p.tombe) {
        const k = 1 - p.tombe.vie / 0.9;
        c.save();
        c.translate(p.tombe.x + p.tombe.sens * k * 120, p.tombe.y + k * k * 620);
        c.rotate(p.tombe.sens * k * 2.4);
        this.#gateau(c, p.tombe.etages, 1);
        c.restore();
      }
      if (!p.tenu) continue;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.angle);
      const l = p.largeur / 2 + j.torse * 0.12;
      if (p.attente <= 0) {
        c.save();
        c.translate(p.place * (p.largeur / 2 - 20), -12);
        c.rotate(p.penche);
        this.#gateau(c, p.etages, borner(j.torse / 270, 0.6, 1.2));
        c.restore();
      }
      boite(c, '#c9d3dc', -l, -13, l * 2, 22, 11);
      boite(c, '#f2f6f9', -l + 10, -11, l * 2 - 20, 7, 4);
      const danger = Math.abs(p.place);
      if (danger > 0.55) boite(c, '#e2483d', p.place > 0 ? l - 44 : -l, -13, 44, 22, 11);
      for (const s of [-1, 1]) ovale(c, j.couleur, s * p.largeur / 2, 6, j.torse * 0.1);
      c.restore();
    }
  }

  #gateau(c, etages, e) {
    c.save();
    c.scale(e, e);
    for (let i = 0; i < etages; i++) {
      const l = 176 - i * 24, y = -(i + 1) * 46, decale = Math.sin(this.partie.temps * 5 + i * 0.7) * i * 1.3;
      boite(c, PARFUMS[i], decale - l / 2, y, l, 47, 10);
      for (let x = -l / 2 + 12; x < l / 2; x += 24) ovale(c, '#fff', decale + x, y + 6, 13, 10);
      for (let x = -l / 2 + 24; x < l / 2 - 8; x += 34) ovale(c, i % 2 ? '#e2483d' : AMBRE, decale + x, y + 30, 5);
    }
    const y = -etages * 46;
    for (const [x, h, r, couleur] of [[-17, -34, 19, '#f0453a'], [17, -46, 23, '#e0488f']]) { // deux cœurs piqués au sommet
      trait(c, '#fff', 5, [{ x: x * 0.7, y: y + 4 }, { x, y: y + h + r }]);
      forme(c, couleur, () => {
        c.moveTo(x, y + h + r);
        c.bezierCurveTo(x - r * 1.7, y + h - r * 0.1, x - r * 0.9, y + h - r * 1.4, x, y + h - r * 0.45);
        c.bezierCurveTo(x + r * 0.9, y + h - r * 1.4, x + r * 1.7, y + h - r * 0.1, x, y + h + r);
      });
    }
    c.restore();
  }
}

export default {
  id: 'gateau',
  nom: 'La pièce montée',
  regle: 'Tiens le plateau à deux mains, bien droit. Le gâteau monte… et glisse !',
  detection: 'corps',
  cadrage: 'buste',
  duree: 60,
  accessoire: 'toque',
  theme: { encre: '#5b2a3c', accent: '#ffd98a', teinte: '#c9647c', decor: reception },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    if (!j.corps) return;
    const p = partie.regles.plateaux.get(j), maladresse = Math.sin(partie.temps * 0.9 + j.numero * 2) * (j.numero ? 0.34 : 0.16);
    const angle = borner(-(p.place * 0.55 + p.vitesse * 0.5) + maladresse, -0.45, 0.45), l = j.torse * 0.95, y = j.epaules.y + j.torse * 0.42;
    m.cibleG = { x: j.epaules.x - Math.cos(angle) * l, y: y - Math.sin(angle) * l };
    m.cibleD = { x: j.epaules.x + Math.cos(angle) * l, y: y + Math.sin(angle) * l };
  }
};
