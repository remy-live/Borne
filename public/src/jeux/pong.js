import { borner, hasard, vers } from '../noyau/maths.js';
import { IDENTITES } from '../noyau/joueurs.js';
import { CREME, boite, ovale, texte, voiler } from '../dessin/outils.js';
import { arcade } from '../dessin/decor.js';
import { gant } from '../dessin/pantin.js';

const RAYON = 42, DEMI = 108, EPAISSEUR = 38, BORD = 74;
const HAUT = 104, BAS = 28;      // marges du terrain, sous les scores et en bas
const VITESSE = 640, ACCELERE = 1.07, MAXI = 1300;
const TRAINEE = 14;

// Un néon : le trait net, entouré de deux halos plus larges et plus transparents
function neon(c, couleur, x, y, l, h, r) {
  for (const [marge, force] of [[20, 0.14], [10, 0.28]]) boite(c, voiler(couleur, force), x - marge, y - marge, l + marge * 2, h + marge * 2, r + marge);
  boite(c, couleur, x, y, l, h, r);
}

class Regles {
  constructor(partie) {
    this.partie = partie;
    const { L, H } = partie;
    // À un seul joueur, l'autre raquette est tenue par la borne
    this.cotes = [0, 1].map(i => {
      const joueur = partie.solo ? (partie.joueurs[0].numero === i ? partie.joueurs[0] : null) : partie.joueurs[i];
      return { joueur, identite: IDENTITES[i], x: i ? L - BORD : BORD, y: H / 2, points: 0, main: null, eclat: 0 };
    });
    this.#engager(Math.random() < 0.5 ? -1 : 1);
  }

  // À un seul joueur, le score de la borne compte pour le résultat
  get adversaire() {
    const cote = this.cotes.find(q => !q.joueur);
    return cote ? { nom: 'La borne', score: cote.points } : null;
  }

  #engager(sens) {
    const { L, H } = this.partie, a = hasard(-0.5, 0.5);
    this.balle = { x: L / 2, y: H / 2, vx: Math.cos(a) * VITESSE * sens, vy: Math.sin(a) * VITESSE, attente: 1, couleur: '#fff45c', trace: [] };
  }

  avancer(dt) {
    const { partie, balle: b } = this, { H, L } = partie;
    for (const cote of this.cotes) { this.#bouger(cote, dt); cote.eclat = Math.max(0, cote.eclat - dt * 3); }
    if ((b.attente -= dt) > 0) return;
    b.trace.unshift({ x: b.x, y: b.y });
    b.trace.length = Math.min(b.trace.length, TRAINEE);
    b.x += b.vx * dt; b.y += b.vy * dt;
    if ((b.y < HAUT + RAYON && b.vy < 0) || (b.y > H - BAS - RAYON && b.vy > 0)) b.vy *= -1;
    this.cotes.forEach((cote, i) => {
      const versLui = i ? b.vx > 0 : b.vx < 0;
      const touche = Math.abs(b.x - cote.x) < RAYON + EPAISSEUR / 2 && Math.abs(b.y - cote.y) < DEMI + RAYON * 0.7;
      if (!versLui || !touche) return;
      const v = Math.min(MAXI, Math.hypot(b.vx, b.vy) * ACCELERE), a = borner((b.y - cote.y) / DEMI, -1, 1) * 0.95;
      b.vx = Math.cos(a) * v * (i ? -1 : 1); b.vy = Math.sin(a) * v;
      b.couleur = cote.identite.couleur;
      cote.eclat = 1;
      partie.annoncer('reussi', { joueur: cote.joueur, son: 'rebond' });
      partie.eclats.jeter(b.x, b.y, [cote.identite.couleur, '#fff'], { nombre: 12, force: 380 });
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
      cote.y = vers(cote.y, HAUT + DEMI + portee * (H - HAUT - BAS - DEMI * 2), 22, dt);
    }
    cote.y = borner(cote.y, HAUT + DEMI, H - BAS - DEMI);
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
    c.fillStyle = 'rgba(20,10,58,.4)';
    c.fillRect(0, 0, L, H);
    for (const y of [HAUT - 8, H - BAS]) neon(c, '#ff4fd8', 24, y, L - 48, 8, 4);
    for (let y = HAUT + 24; y < H - BAS - 20; y += 58) boite(c, 'rgba(255,250,240,.45)', L / 2 - 5, y, 10, 32, 5);
    for (const [i, { points }] of this.cotes.entries()) texte(c, points, L * (i ? 0.62 : 0.38), H * 0.86, 150, { contour: null, couleur: 'rgba(255,250,240,.3)' });
    for (const { x, y, identite, joueur, main, eclat } of this.cotes) {
      if (main) gant(c, main, identite, joueur.torse * 0.14);
      const gros = eclat * 8;
      neon(c, identite.couleur, x - EPAISSEUR / 2 - gros / 2, y - DEMI - gros, EPAISSEUR + gros, DEMI * 2 + gros * 2, 19);
      boite(c, voiler('#ffffff', 0.55 + eclat * 0.45), x - 6, y - DEMI + 16, 12, DEMI * 2 - 32, 6);
    }
    b.trace.forEach((p, i) => ovale(c, voiler(b.couleur, 0.34 * (1 - i / TRAINEE)), p.x, p.y, RAYON * (1 - i / TRAINEE * 0.75)));
    if (b.attente <= 0 || Math.sin(partie.temps * 18) > 0) {
      for (const [r, force] of [[1.55, 0.16], [1.26, 0.3]]) ovale(c, voiler(b.couleur, force), b.x, b.y, RAYON * r);
      ovale(c, b.couleur, b.x, b.y, RAYON);
      ovale(c, CREME, b.x, b.y, RAYON * 0.68);
    }
  }
}

export default {
  id: 'pong',
  nom: 'Le ping-pong néon',
  regle: 'Monte et descends la main pour renvoyer la balle.',
  detection: 'corps',
  cadrage: 'buste',
  duree: 70,
  theme: { encre: '#140a3a', accent: '#fff45c', teinte: '#a3209b', decor: arcade },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { balle, cotes } = partie.regles, i = cotes.findIndex(q => q.joueur === j), versLui = (i ? balle.vx : -balle.vx) > 0;
    const y = versLui ? balle.y + Math.sin(partie.temps * 2.2 + i) * 85 : partie.H / 2;
    if (!j.corps) return;
    const k = borner((y - HAUT - DEMI) / (partie.H - HAUT - BAS - DEMI * 2), 0, 1);
    m[i ? 'cibleD' : 'cibleG'] = { x: j.epaules.x + (i ? 0.75 : -0.75) * j.torse, y: j.epaules.y - j.torse + k * 1.75 * j.torse };
  }
};
