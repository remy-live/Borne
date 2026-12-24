// Dessins partagés par les écrans : consignes de gestes, photos, cadres.
import { CREME, NUIT, POLICE, boite, ovale, texte, trait, voiler } from '../dessin/outils.js';
import { silhouette } from '../dessin/pantin.js';
import { REPOS, construire, melerPoses } from '../noyau/squelette.js';

const BRAS_LEVES = { ...REPOS, brasG: [-168, -178], brasD: [168, 178] };

function main(c, x, y, r) {
  ovale(c, CREME, x, y, r);
  for (const [dx, dy] of [[-0.62, -0.95], [-0.2, -1.25], [0.24, -1.22], [0.64, -0.92]]) trait(c, CREME, r * 0.4, [{ x: x + dx * r * 0.7, y: y - r * 0.3 }, { x: x + dx * r, y: y + dy * r }]);
  trait(c, CREME, r * 0.42, [{ x: x + r * 0.5, y: y + r * 0.2 }, { x: x + r * 1.25, y: y - r * 0.2 }]);
}

export function consigneBalayer(c, x, y, mot, t, { encre, accent }) {
  boite(c, voiler(encre, 0.92), x - 235, y - 52, 470, 104, 52);
  const k = (t / 1000 % 2.2) / 2.2, avance = k < 0.6 ? 0.5 - Math.cos(k / 0.6 * Math.PI) / 2 : 1;
  const depart = x - 100, arrivee = x - 192;
  c.globalAlpha = k > 0.75 ? Math.max(0.25, 1 - (k - 0.75) * 4) : 1;
  trait(c, accent, 7, [{ x: depart + 8, y: y + 30 }, { x: depart + (arrivee - depart) * avance, y: y + 30 }]);
  main(c, depart + (arrivee - depart) * avance, y + 2, 20);
  c.globalAlpha = 1;
  texte(c, 'Balaie de la main', x - 66, y - 15, 31, { align: 'left', contour: null });
  texte(c, mot, x - 66, y + 19, 25, { align: 'left', contour: null, graisse: 600, couleur: accent });
}

export function consigneLever(c, x, y, mot, t, { encre, accent }, progression = 0) {
  boite(c, voiler(encre, 0.92), x - 235, y - 52, 470, 104, 52);
  if (progression) boite(c, voiler(accent, 0.45), x - 235, y - 52, Math.max(104, 470 * progression), 104, 52);
  const k = 0.5 - Math.cos(t / 1000 * 2.6) / 2;
  silhouette(c, construire(melerPoses(REPOS, BRAS_LEVES, k), { x: x - 172, sol: y + 38, torse: 21 }), CREME, 0.95);
  texte(c, 'Lève les deux bras', x - 118, y - 15, 31, { align: 'left', contour: null });
  texte(c, mot, x - 118, y + 19, 25, { align: 'left', contour: null, graisse: 600, couleur: accent });
}

export function polaroid(c, image, x, y, largeur, angle) {
  const h = largeur * image.height / image.width, bord = largeur * 0.035;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  boite(c, 'rgba(0,0,0,.3)', -largeur / 2 - bord + 6, -h / 2 - bord + 9, largeur + bord * 2, h + bord * 2, 8);
  boite(c, '#fffdf7', -largeur / 2 - bord, -h / 2 - bord, largeur + bord * 2, h + bord * 2, 8);
  c.drawImage(image, -largeur / 2, -h / 2, largeur, h);
  c.restore();
}

export function voile(c, L, H, force, couleur = NUIT) {
  c.fillStyle = voiler(couleur, force);
  c.fillRect(0, 0, L, H);
}

export function etiquette(c, s, x, y, { taille = 34, fond = NUIT, couleur = CREME } = {}) {
  c.font = `800 ${taille}px ${POLICE}`;
  const l = c.measureText(s).width + taille * 1.5;
  boite(c, fond, x - l / 2, y - taille * 0.85, l, taille * 1.7, taille * 0.85);
  texte(c, s, x, y + taille * 0.06, taille, { contour: null, couleur });
}
