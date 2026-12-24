// Un visage expressif, commun à l'écureuil, aux bonshommes et aux émojis des grimaces.
// Unité de dessin : l'écart entre les coins extérieurs des yeux.
import { borner } from '../noyau/maths.js';
import { forme, ovale } from './outils.js';

export const NEUTRE = { ouverture: 0, sourire: 0.25, bisou: 0, clinG: 0, clinD: 0, sourcils: 0, tordue: 0, joues: 0 };

// Traduit les expressions MediaPipe en grimaces dessinées
export function mimiqueDe(visage) {
  const e = visage.expressions ?? {}, v = nom => e[nom] ?? 0;
  const adoucir = (x, min, max) => borner((x - min) / (max - min), 0, 1);
  return {
    ouverture: adoucir(visage.ouverture, 0.055, 0.215),
    sourire: adoucir((v('mouthSmileLeft') + v('mouthSmileRight')) / 2, 0.35, 0.85),
    bisou: adoucir(v('mouthPucker'), 0.55, 0.9),
    // « Left » est l'œil gauche de la personne, donc à gauche de l'écran en miroir
    clinG: adoucir(v('eyeBlinkLeft'), 0.45, 0.65), clinD: adoucir(v('eyeBlinkRight'), 0.45, 0.65),
    sourcils: adoucir(v('browInnerUp'), 0.35, 0.8) - adoucir((v('browDownLeft') + v('browDownRight')) / 2, 0.3, 0.7),
    tordue: adoucir(v('mouthRight'), 0.25, 0.6) - adoucir(v('mouthLeft'), 0.25, 0.6)
  };
}

export function yeux(c, m, { trait: couleur, sourcil, grandeur = 1 }) {
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    const x = s * 0.46;
    if ((s < 0 ? m.clinG : m.clinD) > 0.5) {
      c.strokeStyle = couleur; c.lineWidth = 0.09;
      c.beginPath(); c.arc(x, 0.16, 0.2, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    } else {
      const grand = (1 + Math.max(0, m.sourcils) * 0.18) * grandeur;
      ovale(c, couleur, x, 0.04, 0.22 * grand, 0.28 * grand);
      ovale(c, '#fff', x + 0.07 * grandeur, 0.04 - 0.11 * grandeur, 0.075 * grandeur, 0.09 * grandeur);
    }
    if (Math.abs(m.sourcils) > 0.15) {
      const leve = m.sourcils > 0 ? -0.62 - m.sourcils * 0.12 : -0.4, incline = m.sourcils < 0 ? 0.2 : -0.05;
      c.strokeStyle = sourcil; c.lineWidth = 0.12;
      c.beginPath(); c.moveTo(s * 0.7, leve - incline); c.lineTo(s * 0.24, leve + incline); c.stroke();
    }
  }
}

// incisives(c, x, y) dessine de grandes dents de rongeur ; sans elle, une bouche ordinaire
export function bouche(c, m, bx, by, incisives = null) {
  const x = bx + m.tordue * 0.3;
  if (m.bisou > 0.4 && m.ouverture < 0.4) {
    ovale(c, '#e8697a', x, by, 0.2, 0.18);
    ovale(c, '#4b1420', x, by, 0.07, 0.06);
    return;
  }
  const o = m.ouverture, ry = 0.03 + o * 0.42, rx = 0.4 + m.sourire * 0.1;
  if (o < 0.12) { // bouche fermée : un trait qui sourit, boude ou se tord
    const courbe = m.sourire * 0.32 - Math.max(0, -m.sourcils) * 0.3;
    c.strokeStyle = '#4b1420'; c.lineWidth = 0.08; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - rx, by - courbe * 0.5 + m.tordue * 0.12);
    c.quadraticCurveTo(x, by + courbe * 1.5, x + rx, by - courbe * 0.5 - m.tordue * 0.12);
    c.stroke();
    incisives?.(c, x, by + courbe * 0.5);
    return;
  }
  ovale(c, '#4b1420', x, by, rx, ry);
  c.save();
  c.beginPath();
  c.ellipse(x, by, rx, ry, 0, 0, 7);
  c.clip();
  ovale(c, '#e8697a', x, by + ry, rx * 0.68, ry * 0.6);
  if (!incisives) { c.fillStyle = '#fff'; c.fillRect(x - rx, by - ry, rx * 2, ry * 0.42); }
  c.restore();
  incisives?.(c, x, by - ry);
}

// Tête ronde : bonhomme (avec cheveux et bandeau) ou émoji (sans)
export function frimousse(c, { x, y, angle = 0, taille, bx = 0, by = 0.85 }, { peau, cheveux, bandeau }, mimique = {}) {
  const m = { ...NEUTRE, ...mimique };
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(taille, taille);
  if (cheveux) for (const s of [-1, 1]) ovale(c, peau, s * 1.12, 0.22, 0.2, 0.27); // oreilles
  ovale(c, peau, 0, 0.3 + m.ouverture * 0.08, 1.14, 1.24 + m.ouverture * 0.12);
  if (cheveux) {
    forme(c, cheveux, () => {
      c.moveTo(-1.16, 0);
      c.bezierCurveTo(-1.35, -1.25, -0.5, -1.4, 0, -1.3);
      c.bezierCurveTo(0.7, -1.5, 1.35, -1.1, 1.16, 0);
      c.quadraticCurveTo(0.6, -0.55, 0, -0.52);
      c.quadraticCurveTo(-0.6, -0.55, -1.16, 0);
    });
    c.strokeStyle = bandeau; c.lineWidth = 0.26; c.lineCap = 'butt';
    c.beginPath(); c.moveTo(-1.15, -0.2); c.quadraticCurveTo(0, -0.72, 1.15, -0.2); c.stroke();
  }
  for (const s of [-1, 1]) ovale(c, 'rgba(240,69,58,.22)', s * 0.76, 0.52, 0.2, 0.14);
  yeux(c, m, { trait: '#2b2440', sourcil: '#2b2440', grandeur: 0.72 });
  bouche(c, m, bx, by);
  c.restore();
}
