// Un accessoire par jeu, posé sur la vraie tête du joueur.
// Repère : le milieu des yeux ; unité : l'écart entre les coins extérieurs des yeux.
// Une vraie tête va d'environ -1,3 (sommet du crâne) à 1,3 (menton), et de -0,85 à 0,85.
import { boite, etoile, forme, ovale, trait } from './outils.js';

const ligne = (c, couleur, e, ...points) => trait(c, couleur, e, points.map(([x, y]) => ({ x, y })));

function branches(c, couleur) { for (const s of [-1, 1]) ligne(c, couleur, 0.09, [s * 0.62, -0.05], [s * 0.98, -0.02]); }

const coeur = (c, couleur, x, y, r) => forme(c, couleur, () => {
  c.moveTo(x, y + r);
  c.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.9, y - r * 1.4, x, y - r * 0.45);
  c.bezierCurveTo(x + r * 0.9, y - r * 1.4, x + r * 1.7, y - r * 0.1, x, y + r);
});

const DESSINS = {
  helice(c, j, t) { // casquette à hélice
    forme(c, '#ffc43d', () => { c.moveTo(-1.02, -0.62); c.bezierCurveTo(-1.05, -1.75, 1.05, -1.75, 1.02, -0.62); });
    forme(c, j.couleur, () => { c.moveTo(-0.36, -0.68); c.bezierCurveTo(-0.32, -1.6, 0.32, -1.6, 0.36, -0.68); });
    boite(c, '#8a5cf6', -1.1, -0.72, 2.2, 0.2, 0.1);
    ligne(c, '#33304a', 0.08, [0, -1.45], [0, -1.78]);
    const l = Math.cos(t / 45) * 0.72;
    ovale(c, '#38c6d9', l / 2, -1.8, Math.abs(l / 2), 0.1); ovale(c, '#f0453a', -l / 2, -1.8, Math.abs(l / 2), 0.1);
  },
  cotillon(c, j) {
    forme(c, j.couleur, () => { c.moveTo(-0.72, -0.82); c.quadraticCurveTo(0, -0.6, 0.72, -0.82); c.lineTo(0.05, -2.45); });
    for (const [x, y] of [[-0.3, -1.05], [0.25, -1.1], [-0.08, -1.5], [0.12, -1.9]]) ovale(c, '#fffaf0', x, y, 0.09);
    for (let i = 0; i < 9; i++) ovale(c, i % 2 ? '#ffe27a' : '#fffaf0', 0.05 + Math.cos(i * 0.7) * 0.16, -2.45 + Math.sin(i * 0.7) * 0.16, 0.12);
    for (let i = 0; i <= 8; i++) ovale(c, i % 2 ? '#ffe27a' : '#fffaf0', -0.74 + i * 0.185, -0.78 + Math.sin(i / 8 * Math.PI) * 0.1, 0.12);
  },
  bandeau(c, j) {
    forme(c, j.couleur, () => { c.moveTo(-1.0, -0.78); c.quadraticCurveTo(0, -1.12, 1.0, -0.78); c.lineTo(0.98, -0.44); c.quadraticCurveTo(0, -0.78, -0.98, -0.44); });
    ligne(c, '#fffaf0', 0.07, [-0.97, -0.6], [-0.5, -0.76], [0, -0.82], [0.5, -0.76], [0.97, -0.6]);
  },
  papillon(c, j) {
    for (const s of [-1, 1]) forme(c, j.couleur, () => { c.moveTo(0, 1.62); c.lineTo(s * 0.72, 1.3); c.quadraticCurveTo(s * 0.86, 1.62, s * 0.72, 1.96); });
    for (const s of [-1, 1]) for (const [x, y] of [[0.4, 1.55], [0.58, 1.76]]) ovale(c, '#fffaf0', s * x, y, 0.06);
    boite(c, j.ombre, -0.13, 1.47, 0.26, 0.31, 0.09);
  },
  lunettes3d(c) {
    boite(c, '#fffaf0', -0.86, -0.3, 1.72, 0.62, 0.12);
    boite(c, '#f0453ad0', -0.75, -0.19, 0.64, 0.4, 0.06); boite(c, '#2b7fffd0', 0.11, -0.19, 0.64, 0.4, 0.06);
    branches(c, '#fffaf0');
  },
  casque(c) {
    forme(c, '#ffc43d', () => { c.moveTo(-1.0, -0.66); c.bezierCurveTo(-1.0, -1.95, 1.0, -1.95, 1.0, -0.66); });
    boite(c, '#e5a412', -0.16, -1.68, 0.32, 1.0, 0.14);
    boite(c, '#ffc43d', -1.2, -0.76, 2.4, 0.24, 0.12);
    boite(c, '#e5a412', -1.2, -0.6, 2.4, 0.08, 0.04);
  },
  fluo(c, j) { // lunettes à stores
    for (const s of [-1, 1]) {
      const x = s < 0 ? -0.84 : 0.1;
      boite(c, j.couleur, x, -0.36, 0.74, 0.7, 0.16);
      for (let i = 0; i < 4; i++) boite(c, '#1a0b3dcc', x + 0.08, -0.27 + i * 0.145, 0.58, 0.07, 0.03);
    }
    boite(c, j.couleur, -0.12, -0.1, 0.24, 0.1, 0.04);
    branches(c, j.couleur);
  },
  soleil(c) {
    for (const s of [-1, 1]) {
      forme(c, '#1d1a2b', () => { c.roundRect(s < 0 ? -0.86 : 0.1, -0.32, 0.76, 0.62, [0.12, 0.12, 0.34, 0.34]); });
      ligne(c, 'rgba(255,255,255,.45)', 0.07, [s * 0.48 - 0.18, 0.02], [s * 0.48 + 0.06, -0.2]);
    }
    boite(c, '#1d1a2b', -0.16, -0.26, 0.32, 0.1, 0.04);
    branches(c, '#1d1a2b');
  },
  toque(c) {
    for (const [x, y, r] of [[-0.62, -1.9, 0.5], [0.62, -1.9, 0.5], [0, -2.12, 0.6], [-0.3, -1.66, 0.45], [0.3, -1.66, 0.45]]) ovale(c, '#fff', x, y, r);
    boite(c, '#fff', -0.82, -1.6, 1.64, 0.95, 0.08);
    for (const x of [-0.45, 0, 0.45]) ligne(c, '#dcd6e6', 0.04, [x, -1.5], [x, -1.0]);
    boite(c, '#e9e4f0', -0.86, -0.9, 1.72, 0.26, 0.08);
  },
  fleurs(c) {
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (1.09 + i / 8 * 0.82), x = Math.cos(a) * 1.0, y = -0.32 + Math.sin(a) * 0.82;
      ovale(c, '#5fa36a', x * 1.03, y + 0.06, 0.2, 0.1, a);
      if (i % 2) { ovale(c, '#ffd23f', x, y, 0.1); continue; }
      for (let k = 0; k < 5; k++) ovale(c, i % 4 ? '#fffaf0' : '#ff9db8', x + Math.cos(k * 1.257) * 0.14, y + Math.sin(k * 1.257) * 0.14, 0.12);
      ovale(c, '#ffc43d', x, y, 0.09);
    }
  },
  coeurs(c, j, t) { // serre-tête à ressorts
    c.strokeStyle = '#33304a'; c.lineWidth = 0.1; c.lineCap = 'round';
    c.beginPath(); c.arc(0, -0.2, 1.02, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
    for (const s of [-1, 1]) {
      const b = Math.sin(t / 140 + s) * 0.1;
      ligne(c, '#33304a', 0.05, [s * 0.4, -1.12], [s * 0.52 + b, -1.35], [s * 0.42 + b, -1.5], [s * 0.6 + b * 2, -1.72]);
      coeur(c, '#ff4f7d', s * 0.62 + b * 2.2, -1.98, 0.3);
    }
  },
  beret(c, j) {
    ovale(c, j.ombre, 0.12, -1.12, 1.24, 0.5, -0.14);
    ovale(c, j.couleur, 0.16, -1.24, 1.2, 0.46, -0.14);
    ligne(c, j.ombre, 0.1, [0.2, -1.66], [0.27, -1.86]);
    boite(c, j.ombre, -0.9, -0.92, 1.8, 0.18, 0.09);
  },
  casquette(c, j) {
    forme(c, j.couleur, () => { c.moveTo(-0.98, -0.64); c.bezierCurveTo(-1.0, -1.72, 1.0, -1.72, 0.98, -0.64); });
    ligne(c, j.ombre, 0.05, [0, -1.44], [0, -0.72]);
    ovale(c, j.ombre, 0, -1.46, 0.09);
    forme(c, j.ombre, () => { c.moveTo(-1.02, -0.72); c.quadraticCurveTo(0, -0.98, 1.02, -0.72); c.quadraticCurveTo(0.9, -0.36, 0, -0.42); c.quadraticCurveTo(-0.9, -0.36, -1.02, -0.72); });
    etoile(c, '#fffaf0', 0, -1.08, 0.24);
  },
  hautDeForme(c, j) {
    forme(c, '#2b2440', () => { c.moveTo(-0.72, -0.78); c.lineTo(-0.8, -2.25); c.quadraticCurveTo(0, -2.45, 0.8, -2.25); c.lineTo(0.72, -0.78); });
    ovale(c, '#3d3459', 0, -2.27, 0.8, 0.14);
    forme(c, j.couleur, () => { c.moveTo(-0.735, -1.08); c.lineTo(0.735, -1.08); c.lineTo(0.72, -0.78); c.lineTo(-0.72, -0.78); });
    ovale(c, '#2b2440', 0, -0.76, 1.25, 0.2);
    for (const s of [-1, 1]) forme(c, '#2b2440', () => { c.moveTo(0, 0.66); c.bezierCurveTo(s * 0.35, 0.5, s * 0.6, 0.62, s * 0.78, 0.44); c.bezierCurveTo(s * 0.74, 0.86, s * 0.3, 0.92, 0, 0.74); });
  },
  clown(c, j) {
    for (const s of [-1, 1]) for (const [x, y, r] of [[1.02, -0.5, 0.42], [1.2, -0.05, 0.36], [0.82, -0.98, 0.38]]) ovale(c, s < 0 ? '#ff8a1f' : '#38c6d9', s * x, y, r);
    ovale(c, '#f0453a', 0, 0.42, 0.27); ovale(c, 'rgba(255,255,255,.7)', -0.08, 0.33, 0.07);
  },
  aviateur(c) {
    forme(c, '#7a4a2b', () => { c.moveTo(-1.02, 0.5); c.bezierCurveTo(-1.3, -1.85, 1.3, -1.85, 1.02, 0.5); c.quadraticCurveTo(0.94, -0.62, 0, -0.66); c.quadraticCurveTo(-0.94, -0.62, -1.02, 0.5); });
    boite(c, '#33304a', -1.08, -1.02, 2.16, 0.18, 0.05);
    for (const s of [-1, 1]) { ovale(c, '#d9a441', s * 0.4, -0.94, 0.37, 0.31); ovale(c, '#a8e6f5', s * 0.4, -0.94, 0.27, 0.22); ligne(c, '#ffffffb0', 0.05, [s * 0.4 - 0.1, -0.9], [s * 0.4 + 0.04, -1.03]); }
  }
};

export function accessoire(c, nom, tete, joueur, t) {
  if (!nom || !tete) return;
  c.save();
  c.translate(tete.x, tete.y);
  c.rotate(tete.angle);
  c.scale(tete.taille, tete.taille);
  DESSINS[nom](c, joueur, t);
  c.restore();
}
