import { forme, ovale } from './outils.js';

// Feuillage en haut de l'écran
export function feuillage(c, L, profondeur = 1) {
  const pas = 68;
  for (const [couleur, bas, decale] of [['#2f6b35', 45, 0], ['#4a8f3c', 18, 0.5]])
    for (let i = -1; i * pas < L + pas; i++)
      ovale(c, couleur, (i + decale) * pas, (bas + 11 * Math.sin(i * 2.3)) * profondeur, pas * 0.72, pas * 0.6);
}

// Décor de clairière quand il n'y a pas d'image de caméra : aperçus et joueurs simulés
export function clairiere(c, L, H) {
  const ciel = c.createLinearGradient(0, 0, 0, H * 0.75);
  ciel.addColorStop(0, '#6fc3d8');
  ciel.addColorStop(1, '#d9efc9');
  c.fillStyle = ciel;
  c.fillRect(0, 0, L, H);
  ovale(c, '#fff2b8', L * 0.8, H * 0.2, 62);
  const colline = (couleur, y, h, phase) => forme(c, couleur, () => {
    c.moveTo(0, H);
    for (let x = 0; x <= L + 40; x += 40) c.lineTo(x, y + Math.sin(x / 260 + phase) * h);
    c.lineTo(L + 40, H);
  });
  colline('#9fcf87', H * 0.6, 42, 0.6);
  for (let i = 0; i * 190 < L + 190; i++) { // sapins au loin
    const x = i * 190 + (i % 3) * 34, y = H * 0.66 + Math.sin(i * 3.1) * 16, h = 128 + (i % 4) * 26;
    for (let k = 0; k < 3; k++) forme(c, '#5fa36a', () => { c.moveTo(x - 56 + k * 12, y - k * h * 0.24); c.lineTo(x + 56 - k * 12, y - k * h * 0.24); c.lineTo(x, y - k * h * 0.24 - h * 0.5); });
  }
  colline('#7cb866', H * 0.72, 26, 2.4);
  colline('#5d9c4c', H * 0.86, 14, 4.4);
}

export function fanion(c, L, y, couleurs = ['#ffb52e', '#e2483d', '#6fc3d8', '#fff8e7']) {
  c.strokeStyle = '#fff8e7';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, y);
  c.quadraticCurveTo(L / 2, y + 60, L, y);
  c.stroke();
  const n = Math.round(L / 74);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, x = k * L, h = y + 4 * k * (1 - k) * 30;
    forme(c, couleurs[i % couleurs.length], () => { c.moveTo(x - 19, h); c.lineTo(x + 19, h); c.lineTo(x, h + 38); });
  }
}
