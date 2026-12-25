// Dessine un corps : bonhomme (joueur simulé), silhouette pleine ou guide coloré.
import { distance, milieu } from '../noyau/maths.js';
import { ROUGE, VERT, forme, ovale, texte, trait } from './outils.js';
import { frimousse, mimiqueDe } from './visage.js';

const torseDe = p => distance(milieu(p.epauleG, p.epauleD), milieu(p.hancheG, p.hancheD));
const MEMBRES = {
  brasG: ['epauleG', 'coudeG', 'poignetG'], brasD: ['epauleD', 'coudeD', 'poignetD'],
  jambeG: ['hancheG', 'genouG', 'chevilleG'], jambeD: ['hancheD', 'genouD', 'chevilleD']
};
export const PEAU = '#ffe3c2';
const CHEVEUX = ['#4a2c2a', '#2b2440'], PANTALON = '#33304a';

// Tête par défaut des joueurs : dans les scores, au résultat et sur les bonshommes
export const teteJoueur = (c, place, joueur, mimique) =>
  frimousse(c, place, { peau: PEAU, cheveux: CHEVEUX[joueur.numero ?? 0], bandeau: joueur.couleur }, mimique);

// Tête ronde cerclée de la couleur du joueur : son vrai portrait si on l'a, sinon un dessin
export function medaillon(c, joueur, jeu, x, y, r, mimique = { sourire: 0.9 }) {
  ovale(c, joueur.couleur, x, y, r * 1.12);
  if (joueur.portrait) return c.drawImage(joueur.portrait, x - r, y - r, r * 2, r * 2);
  ovale(c, joueur.clair, x, y, r);
  (jeu.tete ?? teteJoueur)(c, { x, y: y - r * 0.12, taille: r * 0.58 }, joueur, mimique);
}

// La tête en direct dans un rond : image vient de partie.imageTete()
export function hublot(c, joueur, image, x, y, r) {
  ovale(c, joueur.couleur, x, y, r * 1.12);
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.clip();
  c.drawImage(image, x - r, y - r, r * 2, r * 2);
  c.restore();
}

export function bonhomme(c, joueur) {
  const p = joueur.corps, t = torseDe(p) || joueur.torse, { couleur, ombre, visage: v } = joueur;
  for (const m of ['jambeG', 'jambeD']) {
    trait(c, PANTALON, t * 0.27, MEMBRES[m].map(n => p[n]));
    const pied = p[MEMBRES[m][2]], s = m === 'jambeG' ? -1 : 1;
    ovale(c, '#fff', pied.x + s * t * 0.08, pied.y + t * 0.07, t * 0.21, t * 0.11);
    ovale(c, couleur, pied.x + s * t * 0.02, pied.y + t * 0.03, t * 0.11, t * 0.07);
  }
  const cou = milieu(p.epauleG, p.epauleD), bassin = milieu(p.hancheG, p.hancheD);
  trait(c, PEAU, t * 0.24, [cou, p.nez]);
  // Maillot : un trapèze aux coins ronds
  const coins = [p.epauleG, p.epauleD, p.hancheD, p.hancheG];
  forme(c, couleur, () => { coins.forEach(q => c.lineTo(q.x, q.y)); c.closePath(); });
  trait(c, couleur, t * 0.24, [...coins, p.epauleG]);
  c.save();
  c.translate((cou.x + bassin.x) / 2, (cou.y + bassin.y) / 2);
  c.rotate(Math.atan2(cou.x - bassin.x, bassin.y - cou.y));
  texte(c, joueur.numero + 1, 0, t * 0.03, t * 0.5, { contour: null, couleur: '#fff' });
  c.restore();
  for (const m of ['brasG', 'brasD']) {
    const [e, k] = MEMBRES[m].map(n => p[n]), main = p[m === 'brasG' ? 'mainG' : 'mainD'];
    trait(c, PEAU, t * 0.15, [k, main]);
    trait(c, ombre, t * 0.2, [e, { x: e.x + (k.x - e.x) * 0.8, y: e.y + (k.y - e.y) * 0.8 }]);
    ovale(c, PEAU, main.x, main.y, t * 0.105);
  }
  teteJoueur(c, v ?? { x: p.nez.x, y: p.nez.y - t * 0.13, taille: t * 0.31 }, joueur, v ? mimiqueDe(v) : {});
}

export function silhouette(c, p, couleur, grossir = 1) {
  const t = torseDe(p), tr = t * 0.26 * grossir;
  for (const [nom, points] of Object.entries(MEMBRES)) {
    const main = nom === 'brasG' ? [p.mainG] : nom === 'brasD' ? [p.mainD] : [];
    trait(c, couleur, tr * (nom.startsWith('jambe') ? 1.2 : 0.95), [...points.map(n => p[n]), ...main]);
  }
  forme(c, couleur, () => { c.moveTo(p.epauleG.x, p.epauleG.y); c.lineTo(p.epauleD.x, p.epauleD.y); c.lineTo(p.hancheD.x, p.hancheD.y); c.lineTo(p.hancheG.x, p.hancheG.y); c.closePath(); });
  trait(c, couleur, tr * 1.3, [p.epauleG, p.epauleD, p.hancheD, p.hancheG, p.epauleG]);
  const cou = milieu(p.epauleG, p.epauleD);
  trait(c, couleur, tr * 0.8, [cou, p.nez]);
  ovale(c, couleur, p.nez.x, p.nez.y - t * 0.03, t * 0.23 * (1 + (grossir - 1) * 0.6), t * 0.3 * (1 + (grossir - 1) * 0.6));
}

// Trace les membres du joueur : vert quand l'os est bien placé, rouge sinon
export function guide(c, p, os, epaisseur) {
  const couleur = juste => (juste > 0.7 ? VERT : juste > 0.35 ? '#ffd23f' : ROUGE);
  c.globalAlpha = 0.85;
  trait(c, couleur(os.torse), epaisseur, [milieu(p.epauleG, p.epauleD), milieu(p.hancheG, p.hancheD)]);
  for (const [nom, [a, b, d]] of Object.entries(MEMBRES)) {
    trait(c, couleur(os[`${nom}0`]), epaisseur, [p[a], p[b]]);
    trait(c, couleur(os[`${nom}1`]), epaisseur, [p[b], p[d]]);
  }
  c.globalAlpha = 1;
}

// Gant de dessin animé posé sur la main du joueur
export function gant(c, main, joueur, r) {
  const doigts = [[-0.62, -0.62, 0.36], [-0.16, -0.92, 0.38], [0.34, -0.84, 0.37], [0.86, -0.1, 0.33]];
  for (const [bord, couleur] of [[r * 0.16, joueur.couleur], [0, '#fff']]) {
    for (const [dx, dy, d] of doigts) ovale(c, couleur, main.x + dx * r, main.y + dy * r, d * r + bord);
    ovale(c, couleur, main.x, main.y, r * 0.8 + bord);
  }
  manchette(c, main, joueur, r);
}

function manchette(c, main, { couleur, ombre }, r) {
  trait(c, couleur, r * 0.42, [{ x: main.x - r * 0.42, y: main.y + r * 0.86 }, { x: main.x + r * 0.42, y: main.y + r * 0.86 }]);
  trait(c, ombre, r * 0.08, [{ x: main.x - r * 0.5, y: main.y + r * 0.72 }, { x: main.x + r * 0.5, y: main.y + r * 0.72 }]);
}
