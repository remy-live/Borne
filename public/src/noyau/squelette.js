// Un corps = des points nommés dans l'image en miroir : G est à gauche de l'écran, D à droite.
// Une pose = la direction de chaque os en degrés : 0 vers le bas, 90 vers la droite de l'écran,
// 180 vers le haut. Le torse se mesure depuis la verticale : 0 = droit, positif = penché à droite.
import { RAD, distance, ecartAngle, milieu, mix } from './maths.js';

// Longueurs en « torses » (distance hanches-épaules), l'unité qui marche pour un enfant comme pour un adulte
export const LONGUEURS = { epaule: 0.36, hanche: 0.2, bras: 0.56, avantBras: 0.5, main: 0.14, cuisse: 0.82, tibia: 0.8, nez: 0.46 };
export const REPOS = { torse: 0, brasG: [-14, -6], brasD: [14, 6], jambeG: [-7, -3], jambeD: [7, 3] };

const pas = (p, angle, longueur) => ({ x: p.x + Math.sin(angle * RAD) * longueur, y: p.y + Math.cos(angle * RAD) * longueur, v: 1 });

export function construire(pose, { x, sol, torse }) {
  const l = LONGUEURS;
  const haut = { x: Math.sin(pose.torse * RAD), y: -Math.cos(pose.torse * RAD) };
  const cote = { x: -haut.y, y: haut.x };
  const relatif = (o, u, v) => ({ x: o.x + haut.x * u + cote.x * v, y: o.y + haut.y * u + cote.y * v, v: 1 });
  const p = {}, hanches = { x: 0, y: 0 }, cou = relatif(hanches, 1, 0);
  p.nez = relatif(cou, l.nez, 0);
  for (const [c, s] of [['G', -1], ['D', 1]]) {
    p[`oreille${c}`] = relatif(cou, l.nez + 0.04, s * 0.17);
    p[`oeil${c}`] = relatif(cou, l.nez + 0.08, s * 0.08);
    p[`epaule${c}`] = relatif(cou, 0, s * l.epaule);
    p[`hanche${c}`] = { x: s * l.hanche, y: 0, v: 1 };
    const [bras, avant] = pose[`bras${c}`], [cuisse, tibia] = pose[`jambe${c}`];
    p[`coude${c}`] = pas(p[`epaule${c}`], bras, l.bras);
    p[`poignet${c}`] = pas(p[`coude${c}`], avant, l.avantBras);
    p[`main${c}`] = pas(p[`poignet${c}`], avant, l.main);
    p[`genou${c}`] = pas(p[`hanche${c}`], cuisse, l.cuisse);
    p[`cheville${c}`] = pas(p[`genou${c}`], tibia, l.tibia);
  }
  const bas = Math.max(p.chevilleG.y, p.chevilleD.y);
  for (const q of Object.values(p)) { q.x = x + q.x * torse; q.y = sol + (q.y - bas) * torse; }
  return p;
}

// Amène la main sur une cible, ou au plus près. Quand la cible est proche, un vrai bras plie
// surtout vers l'avant, ce qui se voit peu de face : le coude ne s'écarte donc qu'un peu, vers le bas.
export function tendreBras(p, c, cible, torse) {
  const e = p[`epaule${c}`], portee = (LONGUEURS.bras + LONGUEURS.avantBras + LONGUEURS.main) * torse;
  const d = distance(e, cible) || 1, k = Math.min(1, portee / d);
  const main = { x: e.x + (cible.x - e.x) * k, y: e.y + (cible.y - e.y) * k, v: 1 };
  const plie = Math.min(0.2 * torse, Math.sqrt(Math.max(0, portee ** 2 - (d * k) ** 2)) / 2), m = milieu(e, main);
  const sens = main.x >= e.x ? 1 : -1; // perpendiculaire au bras, du côté du bas
  p[`coude${c}`] = { x: m.x - (main.y - e.y) / (d * k) * plie * sens, y: m.y + Math.abs(main.x - e.x) / (d * k) * plie, v: 1 };
  p[`main${c}`] = main;
  p[`poignet${c}`] = { ...milieu(main, milieu(main, p[`coude${c}`])), v: 1 };
}

const direction = (a, b) => Math.atan2(b.x - a.x, b.y - a.y) / RAD;

export function mesurerPose(p) {
  const cou = milieu(p.epauleG, p.epauleD), hanches = milieu(p.hancheG, p.hancheD);
  const os = (a, b, c) => [direction(p[a], p[b]), direction(p[b], p[c])].map(Math.round);
  return {
    torse: Math.round(Math.atan2(cou.x - hanches.x, hanches.y - cou.y) / RAD),
    brasG: os('epauleG', 'coudeG', 'poignetG'), brasD: os('epauleD', 'coudeD', 'poignetD'),
    jambeG: os('hancheG', 'genouG', 'chevilleG'), jambeD: os('hancheD', 'genouD', 'chevilleD')
  };
}

export const miroir = pose => ({
  ...pose, torse: -pose.torse,
  brasG: pose.brasD.map(a => -a), brasD: pose.brasG.map(a => -a),
  jambeG: pose.jambeD.map(a => -a), jambeD: pose.jambeG.map(a => -a)
});

export function melerPoses(a, b, k) {
  const angle = (u, v) => u + ecartAngle(v, u) * k;
  const deux = nom => [0, 1].map(i => angle(a[nom][i], b[nom][i]));
  return { torse: mix(a.torse, b.torse, k), brasG: deux('brasG'), brasD: deux('brasD'), jambeG: deux('jambeG'), jambeD: deux('jambeD') };
}

// k : 0 debout, 1 accroupi
export const accroupi = k => ({
  ...REPOS, brasG: [-30 - 20 * k, 20 * k], brasD: [30 + 20 * k, -20 * k],
  jambeG: [-7 - 58 * k, -3 + 12 * k], jambeD: [7 + 58 * k, 3 - 12 * k]
});

// L'inverse : à quel point s'accroupir pour descendre d'une hauteur donnée, en torses
export const pourDescendre = hauteur => {
  const c = Math.cos(7 * RAD) - Math.max(0, hauteur) / LONGUEURS.cuisse;
  return Math.min(1, (Math.acos(Math.max(0, c)) / RAD - 7) / 58);
};
