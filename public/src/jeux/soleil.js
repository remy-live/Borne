import { borner, hasard, vers } from '../noyau/maths.js';
import { boite, etoile, forme, ovale, texte, trait, ROUGE, AMBRE } from '../dessin/outils.js';
import { tete } from '../dessin/ecureuil.js';
import { feuillage } from '../dessin/decor.js';

const PLEINE_VITESSE = 2.2;  // agitation (torses par seconde) qui fait courir à fond
const TRAVERSEE = 13;        // secondes de course à fond pour arriver
const IMMOBILE = 0.75;       // agitation tolérée quand le hibou regarde
const GRACE = 0.55;          // secondes pour se figer
const DEMI_TOUR = 0.35;

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.coureurs = new Map(partie.joueurs.map(j => [j, { place: 0, pris: 0 }]));
    this.tourne = 0; // 0 = de dos, 1 = il regarde
    this.#phase('dos');
  }

  #phase(nom) {
    this.phase = nom;
    this.debut = this.partie.temps;
    this.duree = nom === 'dos' ? hasard(2.4, 4.6) : hasard(1.8, 2.8);
    if (nom === 'regarde') this.vus = new Set();
  }

  avancer(dt) {
    const { partie } = this, passe = partie.temps - this.debut;
    this.tourne = vers(this.tourne, this.phase === 'regarde' ? 1 : 0, 14, dt);
    if (passe > this.duree) this.#phase(this.phase === 'dos' ? 'regarde' : 'dos');
    for (const [j, q] of this.coureurs) {
      q.pris = Math.max(0, q.pris - dt);
      if (this.phase === 'dos') {
        if (partie.temps - this.debut > DEMI_TOUR) q.place += borner(j.agitation / PLEINE_VITESSE, 0, 1) * dt / TRAVERSEE;
        if (q.place >= 1) this.#arriver(j);
      } else if (partie.temps - this.debut > DEMI_TOUR + GRACE && j.agitation > IMMOBILE && !this.vus.has(j) && j.corps) {
        this.vus.add(j);
        q.place = Math.max(0, q.place - 0.22);
        q.pris = 1.3;
        partie.perdre(j, 0, { x: j.corps.nez.x, y: j.corps.nez.y - j.torse * 0.7, mot: 'Vu !' });
        partie.photo(j);
      }
    }
  }

  #arriver(j) {
    const { partie } = this;
    partie.gagner(j, 1, { x: partie.L / 2, y: 330, mot: `${j.nom} est arrivé !` });
    partie.eclats.jeter(partie.L - 150, partie.H - 120, [AMBRE, '#fff', j.poil], { nombre: 40, force: 720, taille: 12 });
    partie.photo(j);
    for (const q of this.coureurs.values()) q.place = 0;
  }

  dessiner(c) {
    const { partie } = this, { L, H } = partie, regarde = this.phase === 'regarde';
    feuillage(c, L, 0.8);
    trait(c, '#6b4226', 26, [{ x: L / 2 - 250, y: 262 }, { x: L / 2 + 250, y: 250 }]);
    for (const s of [-1, 1]) ovale(c, '#4a8f3c', L / 2 + s * 250, 246, 46, 24, s * 0.4);
    this.#hibou(c, L / 2, 172);
    for (const [j, q] of this.coureurs) if (q.pris && j.corps) {
      c.globalAlpha = Math.min(1, q.pris) * 0.8;
      for (const s of [-1, 1]) trait(c, ROUGE, 9, [{ x: L / 2 + s * 34, y: 146 }, { x: j.corps.nez.x + s * j.torse * 0.12, y: j.corps.nez.y }]);
      c.globalAlpha = 1;
    }
    const passe = partie.temps - this.debut;
    const mot = regarde ? 'Soleil !' : passe < this.duree * 0.33 ? '1…' : passe < this.duree * 0.66 ? '1, 2…' : '1, 2, 3…';
    texte(c, mot, L / 2, 324, regarde ? 82 : 60, { couleur: regarde ? ROUGE : '#fff8e7', contour: regarde ? '#fff8e7' : '#17301f' });
    [...this.coureurs].forEach(([j, q], i, tous) => {
      const y = H - 58 - (tous.length - 1 - i) * 84, x0 = 90, x1 = L - 130;
      boite(c, 'rgba(23,48,31,.72)', x0 - 50, y - 32, x1 - x0 + 130, 64, 32);
      for (let x = x0; x < x1; x += 42) boite(c, 'rgba(255,248,231,.35)', x, y - 3, 22, 6, 3);
      etoile(c, AMBRE, x1 + 34, y, 27);
      const court = !regarde && j.agitation > 0.4;
      tete(c, { x: x0 + (x1 - x0) * q.place, y: y - 2 - (court ? Math.abs(Math.sin(partie.temps * 14)) * 12 : 0), taille: 23, angle: court ? Math.sin(partie.temps * 14) * 0.15 : 0 }, j, q.pris ? { ouverture: 0.8 } : { sourire: 0.5 });
    });
  }

  #hibou(c, x, y) {
    const k = this.tourne;
    ovale(c, '#7a5a3d', x, y + 34, 74, 80);
    ovale(c, '#c9a57c', x, y + 52, 48 * k + 4, 54);
    for (const s of [-1, 1]) ovale(c, '#5f452e', x + s * 66, y + 40, 22, 52, s * 0.2);
    for (const s of [-1, 1]) forme(c, '#7a5a3d', () => { c.moveTo(x + s * 24, y - 70); c.lineTo(x + s * 74, y - 104); c.lineTo(x + s * 66, y - 40); });
    ovale(c, '#8a6848', x, y - 30, 78, 58);
    if (k < 0.5) { // de dos : quelques plumes
      for (const [dx, dy] of [[-30, -40], [0, -46], [30, -40], [-16, -18], [16, -18]]) ovale(c, '#6f5138', x + dx, y + dy, 11, 7);
    } else for (const s of [-1, 1]) {
      const r = 34 * (k - 0.5) * 2;
      ovale(c, '#fff3dc', x + s * 34, y - 28, r + 4);
      ovale(c, this.vus?.size ? ROUGE : AMBRE, x + s * 34, y - 28, r * 0.78);
      ovale(c, '#2b1a12', x + s * 34, y - 28, r * 0.42);
    }
    if (k > 0.5) forme(c, '#ffb52e', () => { c.moveTo(x - 11, y - 14); c.lineTo(x + 11, y - 14); c.lineTo(x, y + 10); });
  }
}

export default {
  id: 'soleil',
  nom: '1, 2, 3, soleil !',
  regle: 'Cours sur place pour avancer. Quand le hibou se retourne, on ne bouge plus !',
  detection: 'corps',
  cadrage: 'buste',
  duree: 70,
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { phase, debut, duree } = partie.regles, passe = partie.temps - debut;
    const distrait = j.numero === 1 && Math.floor(debut) % 3 === 0;
    m.gigote = phase === 'dos' ? (passe > 0.3 && passe < duree - 0.15 + j.numero * 0.3 ? 1 : 0) : distrait || passe < 0.25 ? 1 : 0;
  }
};
