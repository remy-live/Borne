// La tête d'écureuil : masque des joueurs et emblème du jeu des noisettes.
import { forme, ovale } from './outils.js';
import { NEUTRE, bouche, yeux } from './visage.js';

// Les deux équipes de ce jeu : elles remplacent Rouge et Bleu
export const PELAGES = [
  { nom: 'Roux', couleur: '#d9682b', ombre: '#a84516', clair: '#ffb37a' },
  { nom: 'Gris', couleur: '#8d95a3', ombre: '#5d6573', clair: '#d3dae6' }
];

// Unité de dessin : l'écart entre les coins extérieurs des yeux
export function tete(c, { x, y, angle = 0, taille, bx = 0, by = 0.85 }, identite, mimique = {}) {
  const m = { ...NEUTRE, ...mimique }, { couleur, ombre } = identite, o = m.ouverture, joue = m.joues;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(taille, taille);
  for (const s of [-1, 1]) { // oreilles
    forme(c, ombre, () => { c.moveTo(s * 0.35, -0.8); c.quadraticCurveTo(s * 0.75, -2.1, s * 1.05, -1.95); c.quadraticCurveTo(s * 1.3, -1.2, s * 1.02, -0.4); });
    forme(c, '#f3c9a5', () => { c.moveTo(s * 0.6, -0.8); c.quadraticCurveTo(s * 0.8, -1.55, s * 0.97, -1.5); c.quadraticCurveTo(s * 1.08, -1.1, s * 0.95, -0.6); });
  }
  const bas = Math.max(1.5, by + 0.65) + o * 0.45;
  forme(c, couleur, () => { // le bas de la tête suit la mâchoire
    c.moveTo(0, -1.15);
    c.bezierCurveTo(1.0, -1.15, 1.2, -0.35, 1.2 + joue, 0.4);
    c.bezierCurveTo(1.2 + joue, 1.1, 0.75, bas, 0, bas);
    c.bezierCurveTo(-0.75, bas, -1.2 - joue, 1.1, -1.2 - joue, 0.4);
    c.bezierCurveTo(-1.2, -0.35, -1.0, -1.15, 0, -1.15);
  });
  ovale(c, ombre, 0, -0.8, 0.12, 0.28);
  for (const s of [-1, 1]) {
    ovale(c, '#fff3dc', s * 0.48, 0.02, 0.36, 0.42);
    ovale(c, '#fff3dc', bx + s * (0.36 + joue), by, 0.5 + joue, 0.45 + o * 0.1);
  }
  ovale(c, '#fff3dc', bx, by + 0.2 + o * 0.25, 0.55, 0.38 + o * 0.12);
  yeux(c, m, { trait: '#2b1a12', sourcil: ombre });
  bouche(c, m, bx, by, dents);
  ovale(c, '#3b2018', bx * 0.6, by - 0.5, 0.15, 0.1);
  c.restore();
}

function dents(c, x, y) {
  c.fillStyle = '#fff'; c.strokeStyle = '#cbbfae'; c.lineWidth = 0.02;
  for (const s of [-1, 0]) { c.beginPath(); c.roundRect(x + s * 0.13, y, 0.13, 0.2, 0.03); c.fill(); c.stroke(); }
}

// Masque transparent : la tête est dessinée à part puis posée d'un bloc,
// sinon les formes superposées se verraient les unes à travers les autres.
const calque = document.createElement('canvas');
const L = 2.8, H = 4.6, HAUT = 2.2; // place occupée par la tête, en unités de dessin

export function masque(c, visage, identite, opacite, mimique) {
  if (opacite >= 1) return tete(c, visage, identite, mimique);
  const px = Math.min(260, visage.taille * c.getTransform().a);
  calque.width = Math.ceil(L * px);
  calque.height = Math.ceil(H * px);
  const k = calque.getContext('2d');
  k.setTransform(px, 0, 0, px, L / 2 * px, HAUT * px);
  tete(k, { ...visage, x: 0, y: 0, angle: 0, taille: 1 }, identite, mimique);
  c.save();
  c.globalAlpha *= opacite;
  c.translate(visage.x, visage.y);
  c.rotate(visage.angle);
  c.scale(visage.taille, visage.taille);
  c.drawImage(calque, -L / 2, -HAUT, L, H);
  c.restore();
}
