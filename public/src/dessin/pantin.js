// Dessine un corps : écureuil complet (joueur simulé), silhouette pleine ou guide coloré.
import { distance, milieu } from '../noyau/maths.js';
import { mimiqueDe, tete } from './ecureuil.js';
import { ROUGE, VERT, forme, ovale, trait } from './outils.js';

const torseDe = p => distance(milieu(p.epauleG, p.epauleD), milieu(p.hancheG, p.hancheD));
const MEMBRES = {
  brasG: ['epauleG', 'coudeG', 'poignetG'], brasD: ['epauleD', 'coudeD', 'poignetD'],
  jambeG: ['hancheG', 'genouG', 'chevilleG'], jambeD: ['hancheD', 'genouD', 'chevilleD']
};

export function ecureuil(c, joueur) {
  const p = joueur.corps, t = torseDe(p) || joueur.torse, { poil, ombre } = joueur;
  const cou = milieu(p.epauleG, p.epauleD), bassin = milieu(p.hancheG, p.hancheD), cote = joueur.numero ? 1 : -1;
  const q = (dx, dy) => [bassin.x + dx * t * cote, bassin.y + dy * t];
  forme(c, ombre, () => { // queue en panache
    c.moveTo(...q(0, 0));
    c.bezierCurveTo(...q(0.9, 0.45), ...q(1.5, -0.35), ...q(1.0, -1.15));
    c.bezierCurveTo(...q(0.85, -1.5), ...q(0.45, -1.3), ...q(0.62, -1.0));
    c.bezierCurveTo(...q(0.85, -0.55), ...q(0.5, -0.2), ...q(0, -0.35));
  });
  for (const m of ['jambeG', 'jambeD']) {
    trait(c, ombre, t * 0.27, MEMBRES[m].map(n => p[n]));
    const pied = p[MEMBRES[m][2]];
    ovale(c, ombre, pied.x + (m === 'jambeG' ? -1 : 1) * t * 0.07, pied.y + t * 0.05, t * 0.2, t * 0.11);
  }
  trait(c, poil, t * 0.62, [milieu(cou, milieu(cou, bassin)), bassin]);
  trait(c, '#fff3dc', t * 0.36, [milieu(cou, bassin), milieu(bassin, milieu(cou, bassin))]);
  trait(c, poil, t * 0.3, [p.epauleG, p.epauleD]);
  for (const m of ['brasG', 'brasD']) {
    const main = p[m === 'brasG' ? 'mainG' : 'mainD'];
    trait(c, poil, t * 0.2, [...MEMBRES[m].slice(0, 2).map(n => p[n]), main]);
    ovale(c, ombre, main.x, main.y, t * 0.12);
  }
  const v = joueur.visage;
  tete(c, v ?? { x: p.nez.x, y: p.nez.y - t * 0.13, taille: t * 0.31 }, joueur, v ? mimiqueDe(v) : {});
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

export function patte(c, main, joueur, r) {
  ovale(c, joueur.ombre, main.x, main.y, r * 1.08);
  ovale(c, joueur.poil, main.x, main.y, r * 0.94);
  ovale(c, '#f3c9a5', main.x, main.y + r * 0.22, r * 0.42, r * 0.34);
  for (const s of [-1, 0, 1]) ovale(c, '#f3c9a5', main.x + s * r * 0.42, main.y - r * (0.36 + (s ? 0 : 0.12)), r * 0.17);
}
