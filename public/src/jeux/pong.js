import { borner, hasard, vers } from '../noyau/maths.js';
import { boite, forme, ovale, texte } from '../dessin/outils.js';
import { patte } from '../dessin/pantin.js';
import { IDENTITES } from '../noyau/joueurs.js';

const RAYON = 38, DEMI = 92, EPAISSEUR = 40, BORD = 78;
const VITESSE = 620, ACCELERE = 1.06, MAXI = 1250;

function herisson(c, x, y, a) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  forme(c, '#5a3d2b', () => {
    for (let i = 0; i < 36; i++) { const q = i / 36 * Math.PI * 2, r = RAYON * (i % 2 ? 0.86 : 1.2); c.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
  });
  ovale(c, '#8a6245', 0, 0, RAYON * 0.84);
  ovale(c, '#f0d3ae', 8, 4, RAYON * 0.56, RAYON * 0.5);
  ovale(c, '#2b1a12', 0, -3, 4.5); ovale(c, '#2b1a12', 18, -3, 4.5); ovale(c, '#2b1a12', 10, 7, 6, 5);
  c.restore();
}

class Regles {
  constructor(partie) {
    this.partie = partie;
    const { L, H } = partie;
    // À un seul joueur, l'autre raquette est tenue par la borne
    this.cotes = [0, 1].map(i => {
      const joueur = partie.solo ? (partie.joueurs[0].numero === i ? partie.joueurs[0] : null) : partie.joueurs[i];
      return { joueur, identite: IDENTITES[i], x: i ? L - BORD : BORD, y: H / 2, points: 0, main: null };
    });
    this.#engager(Math.random() < 0.5 ? -1 : 1);
  }

  #engager(sens) {
    const { L, H } = this.partie, a = hasard(-0.5, 0.5);
    this.balle = { x: L / 2, y: H / 2, vx: Math.cos(a) * VITESSE * sens, vy: Math.sin(a) * VITESSE, a: 0, attente: 1 };
  }

  // À un seul joueur, le score de la borne compte pour le résultat
  get adversaire() {
    const cote = this.cotes.find(q => !q.joueur);
    return cote ? { nom: 'La borne', score: cote.points } : null;
  }

  avancer(dt) {
    const { partie, balle: b } = this, { H, L } = partie;
    for (const cote of this.cotes) this.#bouger(cote, dt);
    if ((b.attente -= dt) > 0) return;
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt / RAYON;
    if ((b.y < RAYON + 60 && b.vy < 0) || (b.y > H - RAYON - 20 && b.vy > 0)) b.vy *= -1;
    this.cotes.forEach((cote, i) => {
      const versLui = i ? b.vx > 0 : b.vx < 0;
      const touche = Math.abs(b.x - cote.x) < RAYON + EPAISSEUR / 2 && Math.abs(b.y - cote.y) < DEMI + RAYON * 0.7;
      if (!versLui || !touche) return;
      const v = Math.min(MAXI, Math.hypot(b.vx, b.vy) * ACCELERE), a = borner((b.y - cote.y) / DEMI, -1, 1) * 0.95;
      b.vx = Math.cos(a) * v * (i ? -1 : 1); b.vy = Math.sin(a) * v;
      partie.annoncer('reussi', { joueur: cote.joueur, son: 'rebond' });
      partie.eclats.jeter(b.x, b.y, [cote.identite.clair, '#fff'], { nombre: 7, force: 260 });
    });
    if (b.x < -RAYON * 2 || b.x > L + RAYON * 2) this.#marquer(b.x < 0 ? 1 : 0);
  }

  #bouger(cote, dt) {
    const { partie, balle: b } = this, { H } = partie, j = cote.joueur;
    if (!j) { // la borne suit la balle, mais pas trop vite pour rester battable
      const vise = b.vx > 0 === cote.x > partie.L / 2 ? b.y + Math.sin(partie.temps * 1.9) * 80 : H / 2;
      const avance = partie.joueurs[0].score - cote.points; // elle s'applique quand elle perd, lève le pied quand elle gagne
      const pas = borner(250 + avance * 50, 170, 400) * dt;
      cote.y += borner(vise - cote.y, -pas, pas);
    } else if (j.corps) {
      cote.main = j.corps.mainG.y < j.corps.mainD.y ? j.corps.mainG : j.corps.mainD; // la main la plus haute
      const portee = borner((cote.main.y - (j.epaules.y - j.torse)) / (j.torse * 1.75), 0, 1);
      cote.y = vers(cote.y, 60 + DEMI + portee * (H - 80 - DEMI * 2), 22, dt);
    }
    cote.y = borner(cote.y, 60 + DEMI, H - 20 - DEMI);
  }

  #marquer(i) {
    const { partie } = this, gagnant = this.cotes[i], perdant = this.cotes[1 - i];
    gagnant.points++;
    if (gagnant.joueur) partie.gagner(gagnant.joueur, 1, { x: partie.L / 2, y: 300, mot: 'Point !' });
    if (perdant.joueur) partie.annoncer('rate', { joueur: perdant.joueur });
    partie.photo(perdant.joueur ?? gagnant.joueur);
    this.#engager(i ? 1 : -1);
  }

  dessiner(c) {
    const { partie, balle: b } = this, { L, H } = partie;
    c.fillStyle = 'rgba(23,48,31,.42)';
    c.fillRect(0, 0, L, H);
    for (let y = 100; y < H; y += 62) boite(c, 'rgba(255,248,231,.5)', L / 2 - 6, y, 12, 34, 6);
    for (const { x, y, identite, joueur, main, points } of this.cotes) {
      boite(c, '#6b4226', x - EPAISSEUR / 2, y - DEMI, EPAISSEUR, DEMI * 2, 20);
      boite(c, '#855632', x - EPAISSEUR / 2 + 6, y - DEMI + 10, 10, DEMI * 2 - 20, 5);
      boite(c, identite.poil, x - EPAISSEUR / 2 - 3, y - 34, EPAISSEUR + 6, 68, 10);
      if (main) patte(c, main, identite, joueur.torse * 0.17);
      if (!joueur) texte(c, `La borne : ${points}`, x < L / 2 ? 150 : L - 150, H - 52, 38);
    }
    if (b.attente <= 0 || Math.sin(partie.temps * 18) > 0) herisson(c, b.x, b.y, b.a);
  }
}

export default {
  id: 'pong',
  nom: 'Le ping-pong du hérisson',
  regle: 'Monte et descends la main pour renvoyer le hérisson.',
  detection: 'corps',
  cadrage: 'buste',
  duree: 70,
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { balle, cotes } = partie.regles, i = cotes.findIndex(q => q.joueur === j), versLui = (i ? balle.vx : -balle.vx) > 0;
    const y = versLui ? balle.y + Math.sin(partie.temps * 2.2 + i) * 70 : partie.H / 2;
    if (!j.corps) return;
    const k = borner((y - 60 - DEMI) / (partie.H - 80 - DEMI * 2), 0, 1);
    m[i ? 'cibleD' : 'cibleG'] = { x: j.epaules.x + (i ? 0.75 : -0.75) * j.torse, y: j.epaules.y - j.torse + k * 1.75 * j.torse };
  }
};
