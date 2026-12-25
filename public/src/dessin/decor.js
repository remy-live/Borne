// Les univers des jeux. Chaque décor remplit l'écran quand il n'y a pas d'image de caméra :
// aperçus du menu et joueurs simulés. En vrai, c'est la vidéo des joueurs que l'on voit.
import { etoile, forme, ovale, boite } from './outils.js';

function ciel(c, L, H, ...couleurs) {
  const g = c.createLinearGradient(0, 0, 0, H);
  couleurs.forEach((couleur, i) => g.addColorStop(i / Math.max(1, couleurs.length - 1), couleur));
  c.fillStyle = g;
  c.fillRect(0, 0, L, H);
}

const colline = (c, L, H, couleur, y, h, largeur, phase) => forme(c, couleur, () => {
  c.moveTo(0, H);
  for (let x = 0; x <= L + 30; x += 30) c.lineTo(x, y + Math.sin(x / largeur + phase) * h);
  c.lineTo(L + 30, H);
});

// Suite de nombres toujours la même : un décor ne doit pas bouger d'une image à l'autre
const fixe = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// --- Noisettes : la clairière ---

export function feuillage(c, L) {
  const pas = 68;
  for (const [couleur, bas, decale] of [['#2f6b35', 45, 0], ['#4a8f3c', 18, 0.5]])
    for (let i = -1; i * pas < L + pas; i++)
      ovale(c, couleur, (i + decale) * pas, bas + 11 * Math.sin(i * 2.3), pas * 0.72, pas * 0.6);
}

export function clairiere(c, L, H) {
  ciel(c, L, H, '#6fc3d8', '#d9efc9', '#d9efc9');
  ovale(c, '#fff2b8', L * 0.8, H * 0.2, 62);
  colline(c, L, H, '#9fcf87', H * 0.6, 42, 260, 0.6);
  for (let i = 0; i * 190 < L + 190; i++) { // sapins au loin
    const x = i * 190 + (i % 3) * 34, y = H * 0.66 + Math.sin(i * 3.1) * 16, h = 128 + (i % 4) * 26;
    for (let k = 0; k < 3; k++) forme(c, '#5fa36a', () => { c.moveTo(x - 56 + k * 12, y - k * h * 0.24); c.lineTo(x + 56 - k * 12, y - k * h * 0.24); c.lineTo(x, y - k * h * 0.24 - h * 0.5); });
  }
  colline(c, L, H, '#7cb866', H * 0.72, 26, 260, 2.4);
  colline(c, L, H, '#5d9c4c', H * 0.86, 14, 260, 4.4);
}

// --- Oiseau : coucher de soleil en papier découpé ---

export function crepuscule(c, L, H) {
  ciel(c, L, H, '#ff8a7a', '#ffb88a', '#ffe0a8');
  for (const [r, a] of [[300, 0.25], [220, 0.35], [140, 1]]) { c.globalAlpha = a; ovale(c, '#fff0c2', L * 0.62, H * 0.56, r); }
  c.globalAlpha = 1;
  for (const [x, y, e] of [[0.12, 0.2, 1], [0.42, 0.12, 0.7], [0.86, 0.24, 1.15]])
    for (const [dx, dy, r] of [[-60, 8, 34], [-20, -10, 46], [34, -2, 40], [74, 12, 28]]) ovale(c, '#fff1e0', L * x + dx * e, H * y + dy * e, r * e, r * e * 0.72);
  colline(c, L, H, '#d9788f', H * 0.66, 46, 210, 0.4);
  colline(c, L, H, '#a9568c', H * 0.76, 34, 170, 2.1);
  colline(c, L, H, '#6d3f7d', H * 0.87, 22, 230, 4);
}

// --- Cadeaux : la fête ---

export function fanion(c, L, y, couleurs = ['#ffc43d', '#f0453a', '#38c6d9', '#fffaf0', '#8b5cf6']) {
  c.strokeStyle = '#fffaf0';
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

export function fete(c, L, H) {
  ciel(c, L, H, '#ff7eb6', '#ff9ec9');
  c.save();
  c.translate(L / 2, H * 0.52);
  for (let i = 0; i < 18; i += 2) forme(c, '#ff8fc0', () => { const a = i / 18 * Math.PI * 2, b = (i + 1) / 18 * Math.PI * 2, r = L; c.moveTo(0, 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(b) * r, Math.sin(b) * r); });
  c.restore();
  for (let i = 0; i < 60; i++) boite(c, ['#ffe27a', '#fffaf0', '#8b5cf6', '#38c6d9'][i % 4], fixe(i) * L, fixe(i + 99) * H * 0.8, 16, 9, 4);
  for (const [x, y, couleur] of [[0.05, 0.42, '#8b5cf6'], [0.1, 0.3, '#ffc43d'], [0.95, 0.4, '#38c6d9'], [0.9, 0.28, '#f0453a']]) { // ballons
    c.strokeStyle = '#fffaf0'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(L * x, H * y + 60); c.quadraticCurveTo(L * x + 26, H * y + 170, L * x - 6, H * y + 300); c.stroke();
    ovale(c, couleur, L * x, H * y, 50, 62);
    ovale(c, 'rgba(255,255,255,.45)', L * x - 17, H * y - 22, 11, 17, 0.4);
  }
  c.fillStyle = '#d94f93';
  c.fillRect(0, H * 0.88, L, H * 0.12);
}

// --- Haies : le stade ---

export function stade(c, L, H) {
  ciel(c, L, H, '#4aa8ff', '#bfe3ff', '#bfe3ff');
  boite(c, '#3d4a7a', 0, H * 0.24, L, H * 0.3);
  for (let r = 0; r < 8; r++) for (let i = 0; i * 34 < L; i++) // le public
    ovale(c, ['#ffd23f', '#f0453a', '#fffaf0', '#2b7fff', '#7ed957', '#ff9ec9'][Math.floor(fixe(r * 71 + i) * 6)], i * 34 + (r % 2) * 17, H * 0.27 + r * 31, 11);
  boite(c, '#fffaf0', 0, H * 0.52, L, 40);
  for (let i = 0; i * 330 < L; i++) boite(c, ['#f0453a', '#2b7fff', '#ffc43d'][i % 3], i * 330 + 20, H * 0.52 + 6, 290, 28, 6);
  c.fillStyle = '#5bb85a';
  c.fillRect(0, H * 0.52 + 40, L, H);
}

// --- Grimaces : la bande dessinée ---

export function bd(c, L, H) {
  c.fillStyle = '#ffd400';
  c.fillRect(0, 0, L, H);
  c.save();
  c.translate(L / 2, H * 0.45);
  for (let i = 0; i < 28; i += 2) forme(c, '#ff9d00', () => { const a = i / 28 * Math.PI * 2, b = (i + 1) / 28 * Math.PI * 2; c.moveTo(0, 0); c.lineTo(Math.cos(a) * L, Math.sin(a) * L); c.lineTo(Math.cos(b) * L, Math.sin(b) * L); });
  c.restore();
  for (let y = 0; y < 11; y++) for (let x = 0; x * 40 < L; x++) { // trame qui s'estompe vers le haut
    const r = y * 1.35;
    if (r > 1) ovale(c, '#f0453a', x * 40 + (y % 2) * 20, H * 0.55 + y * 38, r);
  }
}

// --- Ping-pong : la salle d'arcade ---

export function arcade(c, L, H) {
  ciel(c, L, H, '#140a3a', '#2a1066', '#5a1a8a');
  for (let i = 0; i < 70; i++) ovale(c, '#fff', fixe(i) * L, fixe(i + 50) * H * 0.55, 1 + fixe(i + 9) * 2.5);
  const horizon = H * 0.62;
  for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#ff4fa3' : '#ff7ac0'; c.beginPath(); c.arc(L / 2, horizon, 170 - i * 9, Math.PI, 0); c.fill(); }
  c.fillStyle = '#1c0b4a';
  c.fillRect(0, horizon, L, H);
  c.strokeStyle = '#ff4fd8'; c.lineWidth = 3;
  c.beginPath();
  for (let i = -14; i <= 14; i++) { c.moveTo(L / 2 + i * 60, horizon); c.lineTo(L / 2 + i * 330, H); }
  for (let k = 0; k < 8; k++) { const y = horizon + (H - horizon) * (k / 7) ** 1.9; c.moveTo(0, y); c.lineTo(L, y); }
  c.stroke();
}

// --- Mur : le plateau de télévision ---

export function plateau(c, L, H) {
  ciel(c, L, H, '#0f6e8c', '#17a2b8');
  for (let i = 0; i * 74 < L; i++) boite(c, i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,30,60,.12)', i * 74, 0, 74, H * 0.78); // rideau
  for (let i = 0; i * 46 < L; i++) { ovale(c, '#fff3b0', i * 46 + 23, 26, 12); ovale(c, '#ffc43d', i * 46 + 23, 26, 7); }
  for (const x of [0.2, 0.5, 0.8]) forme(c, 'rgba(255,250,220,.13)', () => { c.moveTo(L * x, 0); c.lineTo(L * x - 230, H); c.lineTo(L * x + 230, H); });
  c.fillStyle = '#0b3f57';
  c.fillRect(0, H * 0.78, L, H);
  for (let i = 0; i * 200 < L; i++) etoile(c, 'rgba(255,196,61,.5)', i * 200 + 100, H * 0.9, 34);
}

// --- Disco : la boîte de nuit ---

export function club(c, L, H) {
  ciel(c, L, H, '#1a0b3d', '#3a1470');
  const y0 = H * 0.66, n = 12;
  for (let r = 0; r < 5; r++) for (let i = 0; i < n; i++) { // piste lumineuse en perspective
    const a = y0 + (H - y0) * (r / 5) ** 1.5, b = y0 + (H - y0) * ((r + 1) / 5) ** 1.5;
    const bord = (y, k) => L / 2 + (k / n - 0.5) * L * (1 + (y - y0) / (H - y0) * 0.9);
    forme(c, ['#ff5fa2', '#4fd1ff', '#ffd23f', '#8b5cf6', '#2a0f5c', '#2a0f5c'][Math.floor(fixe(r * 13 + i * 7) * 6)], () => { c.moveTo(bord(a, i) + 2, a + 2); c.lineTo(bord(a, i + 1) - 2, a + 2); c.lineTo(bord(b, i + 1) - 2, b - 2); c.lineTo(bord(b, i) + 2, b - 2); });
  }
  for (const s of [0, 1]) { // enceintes
    const x = s ? L - 150 : 20;
    boite(c, '#120828', x, H * 0.38, 130, 270, 14);
    for (const [y, r] of [[0.46, 34], [0.58, 50]]) { ovale(c, '#3a1470', x + 65, H * y, r); ovale(c, '#1a0b3d', x + 65, H * y, r * 0.45); }
  }
}

// --- Soleil : la plage ---

export function plage(c, L, H) {
  ciel(c, L, H, '#35b6e6', '#a8e6f5', '#a8e6f5');
  c.fillStyle = '#1e95c9';
  c.fillRect(0, H * 0.52, L, H * 0.2);
  for (let i = 0; i < 26; i++) boite(c, 'rgba(255,255,255,.55)', fixe(i) * L, H * (0.54 + fixe(i + 40) * 0.15), 70, 6, 3);
  colline(c, L, H, '#ffe6a8', H * 0.7, 9, 120, 1);
  for (const [x, couleur] of [[0.07, '#f0453a'], [0.93, '#2b7fff']]) { // parasols
    boite(c, '#fffaf0', L * x - 5, H * 0.52, 10, 210, 4);
    for (let i = 0; i < 6; i++) forme(c, i % 2 ? '#fffaf0' : couleur, () => { c.moveTo(L * x, H * 0.45); c.arc(L * x, H * 0.56, 118, Math.PI * (1 + i / 6), Math.PI * (1 + (i + 1) / 6)); });
  }
}

// --- Pièce montée : la réception ---

export function guirlande(c, L, t = 0) {
  for (const [y, creux, phase] of [[4, 92, 0], [0, 52, 1]]) {
    const n = Math.ceil(L / 460);
    c.strokeStyle = '#5b3a4a'; c.lineWidth = 3;
    for (let k = 0; k < n; k++) {
      const x0 = L * k / n, x1 = L * (k + 1) / n;
      c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo((x0 + x1) / 2, y + creux * 2, x1, y); c.stroke();
      for (let i = 1; i < 8; i++) {
        const q = i / 8, x = x0 + (x1 - x0) * q, h = y + 4 * q * (1 - q) * creux + 9;
        c.globalAlpha = 0.28; ovale(c, '#ffd98a', x, h, 20);
        c.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3 + i * 1.9 + k + phase); ovale(c, '#fff3c4', x, h, 9);
        c.globalAlpha = 1;
      }
    }
  }
}

export function reception(c, L, H) {
  ciel(c, L, H, '#f6cfd6', '#fdeee6');
  for (let i = 0; i * 230 < L; i++) { // boiseries
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 6;
    c.beginPath(); c.roundRect(i * 230 + 24, H * 0.2, 182, H * 0.5, 14); c.stroke();
  }
  c.fillStyle = '#e9b8a0';
  c.fillRect(0, H * 0.82, L, H);
  for (const x of [0.05, 0.95]) { // bouquets
    boite(c, '#fffaf0', L * x - 34, H * 0.62, 68, 180, 14);
    for (const [dx, dy, r] of [[-46, -8, 32], [44, -4, 32], [0, -34, 38], [-26, -52, 28], [30, -54, 28], [0, 6, 30]]) {
      ovale(c, '#7fb08a', L * x + dx * 1.18, H * 0.62 + dy + 8, r * 0.8);
      ovale(c, dx > 0 ? '#f08aa0' : '#fff', L * x + dx, H * 0.62 + dy, r);
      ovale(c, dx > 0 ? '#d9607c' : '#f3dfe0', L * x + dx, H * 0.62 + dy, r * 0.42);
    }
  }
}

// --- Yoga : l'aube au bord du lac ---

export function aube(c, L, H) {
  ciel(c, L, H, '#8fd6cf', '#d4efe0', '#ffe3cf');
  ovale(c, '#ffb59a', L / 2, H * 0.5, 190);
  colline(c, L, H, '#8cc4bd', H * 0.56, 50, 190, 1.2);
  colline(c, L, H, '#5fa3a0', H * 0.64, 26, 150, 3.4);
  c.fillStyle = '#bfe3dc';
  c.fillRect(0, H * 0.7, L, H * 0.3);
  for (let i = 0; i < 9; i++) boite(c, 'rgba(255,181,154,.6)', L / 2 - 170 + i * 14, H * 0.72 + i * 13, 340 - i * 28, 6, 3);
  c.fillStyle = '#e8c79c';
  c.fillRect(0, H * 0.86, L, H); // ponton
  for (let i = 0; i * 120 < L; i++) boite(c, 'rgba(120,80,50,.25)', i * 120, H * 0.86, 4, H);
  for (const s of [0, 1]) for (let k = 0; k < 3; k++) { // bambous
    const x = s ? L - 30 - k * 44 : 30 + k * 44;
    for (let i = 0; i < 9; i++) boite(c, k % 2 ? '#4f9a6b' : '#6bb582', x - 9, i * 92 - 20 - k * 30, 18, 86, 7);
    for (let i = 0; i < 4; i++) ovale(c, '#3f8a5c', x + (s ? -1 : 1) * 34, 110 + i * 150 + k * 36, 34, 9, (s ? 1 : -1) * 0.5);
  }
}

// --- Qui de nous deux ? : le jeu télévisé des cœurs ---

const petitCoeur = (c, couleur, x, y, r) => forme(c, couleur, () => {
  c.moveTo(x, y + r);
  c.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.9, y - r * 1.4, x, y - r * 0.45);
  c.bezierCurveTo(x + r * 0.9, y - r * 1.4, x + r * 1.7, y - r * 0.1, x, y + r);
});

export function boudoir(c, L, H) {
  c.fillStyle = '#d6336c';
  c.fillRect(0, 0, L, H);
  c.fillStyle = '#f0453a';
  c.fillRect(0, 0, L / 2, H);
  c.fillStyle = '#2b7fff';
  c.fillRect(L / 2, 0, L / 2, H);
  for (let y = 0; y < 9; y++) for (let x = 0; x * 116 < L + 116; x++) petitCoeur(c, 'rgba(255,255,255,.13)', x * 116 + (y % 2) * 58, y * 104 + 20, 23);
  petitCoeur(c, '#ff8fb3', L / 2, H * 0.5, 330);
  petitCoeur(c, '#ffc2d6', L / 2, H * 0.5, 280);
  c.fillStyle = '#7a1b45';
  c.fillRect(0, H * 0.88, L, H);
  for (let i = 0; i * 54 < L; i++) { ovale(c, '#ffd98a', i * 54 + 27, H * 0.88, 11); ovale(c, '#fffaf0', i * 54 + 27, H * 0.88, 6); }
}

// --- Peinture : l'atelier ---

export function atelier(c, L, H) {
  c.fillStyle = '#f7f1e6';
  c.fillRect(0, 0, L, H);
  for (let i = 0; i * 160 < L; i++) boite(c, 'rgba(180,160,130,.16)', i * 160, 0, 4, H * 0.86); // lambris
  for (let i = 0; i < 26; i++) { // vieilles taches
    const x = fixe(i) * L, y = fixe(i + 31) * H * 0.8, couleur = ['#ffd23f', '#7ed957', '#38c6d9', '#ff9ec9', '#b79cf0'][i % 5];
    c.globalAlpha = 0.35;
    ovale(c, couleur, x, y, 10 + fixe(i + 7) * 26);
    ovale(c, couleur, x + 28, y + 18, 7);
    c.globalAlpha = 1;
  }
  c.fillStyle = '#c99a66';
  c.fillRect(0, H * 0.86, L, H);
  for (const [x, couleur] of [[0.05, '#f0453a'], [0.11, '#ffc43d'], [0.89, '#7ed957'], [0.95, '#2b7fff']]) { // pots
    boite(c, '#dfe5ea', L * x - 38, H * 0.8, 76, 84, 8);
    boite(c, couleur, L * x - 38, H * 0.8, 76, 22, 8);
    boite(c, couleur, L * x + 8, H * 0.81, 15, 58, 7);
  }
}

// --- Gardien : le stade, la nuit ---

export function stadeNuit(c, L, H) {
  ciel(c, L, H, '#0c1b3a', '#1d3b6e');
  for (const x of [0.27, 0.73]) { // projecteurs
    boite(c, '#33466e', L * x - 7, H * 0.1, 14, H * 0.32);
    for (let i = 0; i < 8; i++) { ovale(c, 'rgba(255,250,214,.2)', L * x - 54 + (i % 4) * 36, H * 0.06 + Math.floor(i / 4) * 34, 30); ovale(c, '#fffce6', L * x - 54 + (i % 4) * 36, H * 0.06 + Math.floor(i / 4) * 34, 13); }
  }
  boite(c, '#16294f', 0, H * 0.27, L, H * 0.24);
  for (let r = 0; r < 6; r++) for (let i = 0; i * 34 < L; i++)
    ovale(c, ['#5b78b0', '#7d97c9', '#f0453a', '#fffaf0', '#ffc43d', '#42598a'][Math.floor(fixe(r * 57 + i) * 6)], i * 34 + (r % 2) * 17, H * 0.295 + r * 31, 10);
  for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#2f9a4d' : '#38ab58'; c.fillRect(0, H * 0.5 + i * H * 0.06, L, H * 0.06 + 1); }
}

// --- Miroir : le théâtre ---

export function theatre(c, L, H) {
  ciel(c, L, H, '#3a1258', '#7a2a9c');
  for (const x of [0.27, 0.73]) { // deux grands miroirs
    boite(c, '#ffc43d', L * x - 262, 74, 524, H * 0.78, 262);
    reflet(c, L * x - 238, 98, 476, H * 0.78 - 48, 238);
    for (let i = 0; i < 15; i++) { const a = Math.PI * (1 + i / 14); ovale(c, '#fff6cf', L * x + Math.cos(a) * 250, 336 + Math.sin(a) * 250, 10); }
  }
  for (const s of [0, 1]) for (let i = 0; i < 4; i++) boite(c, i % 2 ? '#c2234f' : '#9c1a40', s ? L - (i + 1) * 30 : i * 30, 0, 32, H * 0.9);
  for (let i = 0; i * 120 < L; i++) forme(c, i % 2 ? '#c2234f' : '#9c1a40', () => { c.moveTo(i * 120, 0); c.lineTo(i * 120 + 120, 0); c.lineTo(i * 120 + 120, 44); c.quadraticCurveTo(i * 120 + 60, 104, i * 120, 44); });
  c.fillStyle = '#8a4f2c';
  c.fillRect(0, H * 0.89, L, H);
}

function reflet(c, x, y, l, h, r) { // reflet d'un miroir
  const g = c.createLinearGradient(x, y, x + l, y + h);
  for (const [k, couleur] of [[0, '#cfe6ff'], [0.45, '#f3faff'], [0.55, '#d6e9ff'], [1, '#b5d3f7']]) g.addColorStop(k, couleur);
  c.fillStyle = g;
  c.beginPath(); c.roundRect(x, y, l, h, r); c.fill();
}

// --- Ne ris pas : le cirque ---

export function cirque(c, L, H) {
  c.fillStyle = '#fff3d6';
  c.fillRect(0, 0, L, H);
  for (let i = 0; i < 22; i += 2) forme(c, '#f0453a', () => { const a = Math.PI * i / 22, b = Math.PI * (i + 1) / 22, r = L * 1.2; c.moveTo(L / 2, -60); c.lineTo(L / 2 + Math.cos(a) * r, -60 + Math.sin(a) * r); c.lineTo(L / 2 + Math.cos(b) * r, -60 + Math.sin(b) * r); });
  for (let i = 0; i * 100 < L; i++) ovale(c, i % 2 ? '#ffc43d' : '#2b7fff', i * 100 + 50, 0, 50, 58);
  ovale(c, '#e2b06a', L / 2, H * 1.04, L * 0.62, 150);
  for (let i = 0; i < 17; i++) { const a = Math.PI * (1.04 + i / 16 * 0.92); ovale(c, i % 2 ? '#2b7fff' : '#ffc43d', L / 2 + Math.cos(a) * L * 0.62, H * 1.04 + Math.sin(a) * 150, 30, 22); }
}

// --- Avion : le grand ciel ---

export function azur(c, L, H) {
  ciel(c, L, H, '#1c7fd6', '#6cc4f2', '#d9f3ff');
  ovale(c, 'rgba(255,248,214,.5)', L * 0.82, H * 0.15, 120); ovale(c, '#fff6cf', L * 0.82, H * 0.15, 74);
  for (let i = 0; i < 9; i++) { // mer de nuages
    const x = fixe(i + 3) * L, y = H * (0.8 + fixe(i + 17) * 0.18), e = 0.8 + fixe(i + 29);
    for (const [dx, dy, r] of [[-110, 12, 60], [-40, -18, 84], [52, -6, 74], [126, 16, 50]]) ovale(c, '#fff', x + dx * e, y + dy * e, r * e, r * e * 0.62);
  }
}
