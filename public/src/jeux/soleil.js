import { borner, hasard, vers } from '../noyau/maths.js';
import { AMBRE, CREME, ROUGE, boite, forme, melerCouleurs, ovale, texte, trait } from '../dessin/outils.js';
import { plage } from '../dessin/decor.js';

const PLEINE_VITESSE = 2.2;  // agitation (torses par seconde) qui fait courir à fond
const TRAVERSEE = 13;        // secondes de course à fond pour arriver
const IMMOBILE = 0.75;       // agitation tolérée quand le soleil regarde
const GRACE = 0.55;          // secondes pour se figer
const REVEIL = 0.35;        // secondes pour ouvrir ou fermer les yeux

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.coureurs = new Map(partie.joueurs.map(j => [j, { place: 0, pris: 0 }]));
    this.eveil = 0; // 0 = il dort, 1 = il regarde
    this.#phase('dort');
  }

  #phase(nom) {
    this.phase = nom;
    this.debut = this.partie.temps;
    this.duree = nom === 'dort' ? hasard(2.4, 4.6) : hasard(1.8, 2.8);
    if (nom === 'regarde') this.vus = new Set();
  }

  avancer(dt) {
    const { partie } = this, passe = partie.temps - this.debut;
    this.eveil = vers(this.eveil, this.phase === 'regarde' ? 1 : 0, 14, dt);
    if (passe > this.duree) this.#phase(this.phase === 'dort' ? 'regarde' : 'dort');
    for (const [j, q] of this.coureurs) {
      q.pris = Math.max(0, q.pris - dt);
      if (this.phase === 'dort') {
        if (partie.temps - this.debut > REVEIL) q.place += borner(j.agitation / PLEINE_VITESSE, 0, 1) * dt / TRAVERSEE;
        if (q.place >= 1) this.#arriver(j);
      } else if (partie.temps - this.debut > REVEIL + GRACE && j.agitation > IMMOBILE && !this.vus.has(j) && j.corps) {
        this.vus.add(j);
        q.place = Math.max(0, q.place - 0.22);
        q.pris = 1.3;
        partie.perdre(j, 0, { x: j.corps.nez.x, y: j.corps.nez.y - j.torse * 0.7, mot: 'Vu !' });
        partie.tempsFort(j);
      }
    }
  }

  #arriver(j) {
    const { partie } = this;
    partie.gagner(j, 1, { x: partie.L / 2, y: 330, mot: `${j.nom} est arrivé !` });
    partie.eclats.jeter(partie.L - 150, partie.H - 120, [AMBRE, '#fff', j.couleur], { nombre: 40, force: 720, taille: 12 });
    partie.photo(j);
    for (const q of this.coureurs.values()) q.place = 0;
  }

  dessiner(c) {
    const { partie } = this, { L, H, temps } = partie, regarde = this.phase === 'regarde', x = L / 2, y = 176;
    for (const [j, q] of this.coureurs) if (q.pris && j.corps) {
      c.globalAlpha = Math.min(1, q.pris) * 0.8;
      for (const s of [-1, 1]) trait(c, ROUGE, 10, [{ x: x + s * 26, y: y - 8 }, { x: j.corps.nez.x + s * j.torse * 0.12, y: j.corps.nez.y }]);
      c.globalAlpha = 1;
    }
    this.#soleil(c, x, y);
    const passe = temps - this.debut;
    const mot = regarde ? 'Soleil !' : passe < this.duree * 0.33 ? '1…' : passe < this.duree * 0.66 ? '1, 2…' : '1, 2, 3…';
    texte(c, mot, x, 348, regarde ? 84 : 62, { couleur: regarde ? ROUGE : CREME, contour: regarde ? CREME : partie.jeu.theme.encre });
    const sable = 88 * this.coureurs.size;
    boite(c, 'rgba(255,230,168,.95)', 0, H - sable - 18, L, sable + 18);
    for (let k = 0; k < L; k += 60) ovale(c, 'rgba(255,230,168,.95)', k + 30, H - sable - 16, 34, 9);
    [...this.coureurs].forEach(([j, q], i, tous) => {
      const y = H - 58 - (tous.length - 1 - i) * 88, x0 = 96, x1 = L - 140;
      for (let k = x0; k < x1; k += 46) ovale(c, '#e8c47a', k, y + 12 + (k / 46 % 2) * 8, 9, 5);
      trait(c, '#33304a', 6, [{ x: x1 + 32, y: y + 24 }, { x: x1 + 32, y: y - 30 }]);
      forme(c, j.couleur, () => { c.moveTo(x1 + 32, y - 32); c.lineTo(x1 + 78, y - 17); c.lineTo(x1 + 32, y - 2); });
      this.#crabe(c, x0 + (x1 - x0) * q.place, y, j, !regarde && j.agitation > 0.4, q.pris > 0);
    });
  }

  #soleil(c, x, y) {
    const k = this.eveil, { temps } = this.partie, eveil = k > 0.5, chaud = melerCouleurs('#ffb347', '#ffd23f', k);
    c.save();
    c.translate(x, y);
    c.rotate(temps * (eveil ? 0.9 : 0.15));
    for (let i = 0; i < 12; i++) { // rayons, plus longs quand il est réveillé
      c.rotate(Math.PI / 6);
      forme(c, eveil ? '#ff8a1f' : '#ffc978', () => { c.moveTo(-15, -84); c.lineTo(15, -84); c.lineTo(0, -108 - 20 * k - (i % 2) * 8); });
    }
    c.restore();
    ovale(c, chaud, x, y, 86);
    for (const s of [-1, 1]) ovale(c, 'rgba(240,69,58,.25)', x + s * 52, y + 22, 15, 10);
    c.lineCap = 'round';
    c.strokeStyle = '#6b2d1a'; c.lineWidth = 8;
    for (const s of [-1, 1]) {
      if (!eveil) { c.beginPath(); c.arc(x + s * 30, y - 12, 15, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); continue; }
      ovale(c, '#fff', x + s * 30, y - 8, 22, 24);
      ovale(c, this.vus?.size ? ROUGE : '#6b2d1a', x + s * 30, y - 6, 11);
      c.beginPath(); c.moveTo(x + s * 54, y - 46); c.lineTo(x + s * 14, y - 30); c.stroke(); // sourcils froncés
    }
    if (eveil) { c.beginPath(); c.moveTo(x - 20, y + 40); c.lineTo(x + 20, y + 40); c.stroke(); return; }
    ovale(c, '#6b2d1a', x, y + 34, 9, 11 + Math.sin(temps * 2.4) * 3);
    ['z', 'Z'].forEach((z, i) => { // il dort
      const v = (temps * 0.5 + i * 0.5) % 1;
      c.globalAlpha = Math.sin(v * Math.PI);
      texte(c, z, x + 96 + v * 44, y - 50 - v * 62, 34 + i * 12, { contour: '#1c5a7a' });
      c.globalAlpha = 1;
    });
  }

  #crabe(c, x, y, { couleur, ombre }, court, pris) {
    const t = this.partie.temps * 22, h = court ? Math.abs(Math.sin(t / 2)) * 7 : 0;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) trait(c, ombre, 5, [{ x: x + s * (14 + i * 5), y: y + 4 }, { x: x + s * (32 + i * 5), y: y + 8 + i * 4 }, { x: x + s * (33 + i * 6), y: y + 21 + (court ? Math.sin(t + i * 2 + s) * 5 : 0) }]);
      trait(c, ombre, 7, [{ x: x + s * 24, y: y - h }, { x: x + s * 40, y: y - 15 - h }]);
      ovale(c, couleur, x + s * 42, y - 25 - h, 13, 11, s * 0.5);
      forme(c, 'rgba(255,230,168,1)', () => { c.moveTo(x + s * 42, y - 24 - h); c.lineTo(x + s * 38, y - 40 - h); c.lineTo(x + s * 50, y - 38 - h); });
    }
    ovale(c, couleur, x, y - h, 31, 21);
    for (const s of [-1, 1]) {
      trait(c, ombre, 5, [{ x: x + s * 9, y: y - 14 - h }, { x: x + s * 11, y: y - 27 - h }]);
      ovale(c, '#fff', x + s * 11, y - 30 - h, 9);
      ovale(c, '#1d1a2b', x + s * 11, y - 30 - h, pris ? 7 : 4.5);
    }
  }
}

export default {
  id: 'soleil',
  nom: '1, 2, 3, soleil !',
  regle: 'Cours sur place pour avancer. Quand le soleil ouvre les yeux, on ne bouge plus !',
  detection: 'corps',
  cadrage: 'buste',
  duree: 70,
  accessoire: 'soleil',
  theme: { encre: '#1c5a7a', accent: '#ffd23f', teinte: '#1e95c9', decor: plage },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { phase, debut, duree } = partie.regles, passe = partie.temps - debut;
    const distrait = j.numero === 1 && Math.floor(debut) % 3 === 0;
    m.gigote = phase === 'dort' ? (passe > 0.3 && passe < duree - 0.15 + j.numero * 0.3 ? 1 : 0) : distrait || passe < 0.25 ? 1 : 0;
  }
};
