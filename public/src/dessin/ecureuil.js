// La tête d'écureuil : masque des joueurs, emblème des scores et modèle des grimaces.
import { borner } from '../noyau/maths.js';
import { forme, ovale } from './outils.js';

// Traduit les expressions MediaPipe en grimaces de l'écureuil
export function mimiqueDe(visage, seuilSourire = 0.35) {
  const e = visage.expressions ?? {}, v = nom => e[nom] ?? 0;
  const adoucir = (x, min, max) => borner((x - min) / (max - min), 0, 1);
  return {
    ouverture: adoucir(visage.ouverture, 0.055, 0.215),
    sourire: adoucir((v('mouthSmileLeft') + v('mouthSmileRight')) / 2, seuilSourire, 0.85),
    bisou: adoucir(v('mouthPucker'), 0.55, 0.9),
    // « Left » est l'œil gauche de la personne, donc à gauche de l'écran en miroir
    clinG: adoucir(v('eyeBlinkLeft'), 0.45, 0.65), clinD: adoucir(v('eyeBlinkRight'), 0.45, 0.65),
    sourcils: adoucir(v('browInnerUp'), 0.35, 0.8) - adoucir((v('browDownLeft') + v('browDownRight')) / 2, 0.3, 0.7),
    tordue: adoucir(v('mouthRight'), 0.25, 0.6) - adoucir(v('mouthLeft'), 0.25, 0.6)
  };
}

const NEUTRE = { ouverture: 0, sourire: 0.25, bisou: 0, clinG: 0, clinD: 0, sourcils: 0, tordue: 0 };

// Unité de dessin : l'écart entre les coins extérieurs des yeux
export function tete(c, { x, y, angle = 0, taille, bx = 0, by = 0.85 }, identite, mimique = {}) {
  const m = { ...NEUTRE, ...mimique }, { poil, ombre } = identite, o = m.ouverture, joue = m.joues ?? 0;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(taille, taille);
  for (const s of [-1, 1]) { // oreilles
    forme(c, ombre, () => { c.moveTo(s * 0.35, -0.8); c.quadraticCurveTo(s * 0.75, -2.1, s * 1.05, -1.95); c.quadraticCurveTo(s * 1.3, -1.2, s * 1.02, -0.4); });
    forme(c, '#f3c9a5', () => { c.moveTo(s * 0.6, -0.8); c.quadraticCurveTo(s * 0.8, -1.55, s * 0.97, -1.5); c.quadraticCurveTo(s * 1.08, -1.1, s * 0.95, -0.6); });
  }
  const bas = Math.max(1.5, by + 0.65) + o * 0.45;
  forme(c, poil, () => { // le bas de la tête suit la mâchoire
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
  yeux(c, m, ombre);
  bouche(c, m, bx, by);
  ovale(c, '#3b2018', bx * 0.6, by - 0.5, 0.15, 0.1);
  c.restore();
}

function yeux(c, m, ombre) {
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    const x = s * 0.46;
    if ((s < 0 ? m.clinG : m.clinD) > 0.5) {
      c.strokeStyle = '#2b1a12'; c.lineWidth = 0.09;
      c.beginPath(); c.arc(x, 0.16, 0.2, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    } else {
      const grand = 1 + Math.max(0, m.sourcils) * 0.18;
      ovale(c, '#2b1a12', x, 0.04, 0.22 * grand, 0.28 * grand);
      ovale(c, '#fff', x + 0.07, -0.07, 0.075, 0.09);
    }
    if (Math.abs(m.sourcils) > 0.15) {
      const leve = m.sourcils > 0 ? -0.62 - m.sourcils * 0.12 : -0.4, incline = m.sourcils < 0 ? 0.2 : -0.05;
      c.strokeStyle = ombre; c.lineWidth = 0.12;
      c.beginPath(); c.moveTo(s * 0.7, leve - incline); c.lineTo(s * 0.24, leve + incline); c.stroke();
    }
  }
}

function bouche(c, m, bx, by) {
  const x = bx + m.tordue * 0.3;
  if (m.bisou > 0.4 && m.ouverture < 0.4) {
    ovale(c, '#e8697a', x, by, 0.2, 0.18);
    ovale(c, '#4b1420', x, by, 0.07, 0.06);
    return;
  }
  const o = m.ouverture, ry = 0.03 + o * 0.42, rx = 0.4 + m.sourire * 0.1;
  if (o < 0.12) { // bouche fermée : un trait qui sourit, boude ou se tord
    const courbe = m.sourire * 0.32 - Math.max(0, -m.sourcils) * 0.3;
    c.strokeStyle = '#4b1420'; c.lineWidth = 0.07; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - rx, by - courbe * 0.5 + m.tordue * 0.12);
    c.quadraticCurveTo(x, by + courbe * 1.5, x + rx, by - courbe * 0.5 - m.tordue * 0.12);
    c.stroke();
    dents(c, x, by + courbe * 0.5);
    return;
  }
  ovale(c, '#4b1420', x, by, rx, ry);
  c.save();
  c.beginPath();
  c.ellipse(x, by, rx, ry, 0, 0, 7);
  c.clip();
  ovale(c, '#e8697a', x, by + ry, rx * 0.68, ry * 0.6);
  c.restore();
  dents(c, x, by - ry);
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
