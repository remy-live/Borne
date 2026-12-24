export const POLICE = '"Baloo 2","Arial Rounded MT Bold","Trebuchet MS",sans-serif';
export const NUIT = '#1d1a2b', CREME = '#fffaf0', AMBRE = '#ffc43d', ROUGE = '#f0453a', VERT = '#7ed957';

// « #rrggbb » + opacité -> couleur utilisable par le canevas
export const voiler = (hex, opacite) => hex + Math.round(opacite * 255).toString(16).padStart(2, '0');

export function melerCouleurs(a, b, k) {
  const lire = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map(i => Math.round(lire(a, i) + (lire(b, i) - lire(a, i)) * k).toString(16).padStart(2, '0')).join('')}`;
}

export function forme(c, couleur, trace) {
  c.fillStyle = couleur;
  c.beginPath();
  trace(c);
  c.fill();
}

export const ovale = (c, couleur, x, y, rx, ry = rx, a = 0) => forme(c, couleur, () => c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), a, 0, 7));
export const boite = (c, couleur, x, y, l, h, r = 0) => forme(c, couleur, () => c.roundRect(x, y, l, h, r));

export function trait(c, couleur, epaisseur, points) {
  c.strokeStyle = couleur;
  c.lineWidth = epaisseur;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.stroke();
}

export function anneau(c, couleur, x, y, r, epaisseur, part = 1) {
  if (part <= 0) return;
  c.strokeStyle = couleur;
  c.lineWidth = epaisseur;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, part));
  c.stroke();
}

export function texte(c, s, x, y, taille, { align = 'center', couleur = CREME, contour = NUIT, graisse = 800, largeur } = {}) {
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.font = `${graisse} ${taille}px ${POLICE}`;
  if (largeur) { // réduit le texte s'il dépasse
    const l = c.measureText(s).width;
    if (l > largeur) c.font = `${graisse} ${taille * largeur / l}px ${POLICE}`;
  }
  if (contour) {
    c.lineJoin = 'round';
    c.lineWidth = taille * 0.2;
    c.strokeStyle = contour;
    c.strokeText(s, x, y);
  }
  c.fillStyle = couleur;
  c.fillText(s, x, y);
}

export function etoile(c, couleur, x, y, r, a = 0, branches = 5, creux = 0.48) {
  forme(c, couleur, () => {
    for (let i = 0; i < branches * 2; i++) {
      const q = a - Math.PI / 2 + i * Math.PI / branches, d = i % 2 ? r * creux : r;
      c.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d);
    }
    c.closePath();
  });
}

// Petits morceaux qui volent : miettes, plumes, confettis
export class Eclats {
  constructor() { this.liste = []; }

  jeter(x, y, couleurs, { nombre = 14, force = 380, taille = 8 } = {}) {
    for (let i = 0; i < nombre; i++) {
      const a = Math.random() * Math.PI * 2, v = force * (0.25 + Math.random() * 0.75);
      this.liste.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * 0.5, a, r: taille * (0.6 + Math.random() * 0.7),
        couleur: couleurs[i % couleurs.length], vie: 0.6 + Math.random() * 0.4 });
    }
  }

  avancer(dt) {
    this.liste = this.liste.filter(e => (e.vie -= dt) > 0);
    for (const e of this.liste) { e.vy += 1100 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.a += e.vx * dt * 0.02; }
  }

  dessiner(c) {
    for (const e of this.liste) {
      c.globalAlpha = Math.min(1, e.vie * 2.5);
      ovale(c, e.couleur, e.x, e.y, e.r, e.r * 0.62, e.a);
    }
    c.globalAlpha = 1;
  }
}

// Mots qui montent et disparaissent : « +3 », « Aïe ! »
export class Bulles {
  constructor(vue) { this.vue = vue; this.liste = []; }
  dire(s, x, y, couleur = CREME, taille = 54) { this.liste.push({ s, x, y, couleur, taille, vie: 1 }); }
  avancer(dt) { this.liste = this.liste.filter(b => (b.vie -= dt) > 0); }
  dessiner(c) {
    for (const b of this.liste) {
      c.globalAlpha = Math.min(1, b.vie * 2.5);
      c.font = `800 ${b.taille}px ${POLICE}`;
      const bord = c.measureText(b.s).width / 2 + 24; // jamais coupé au bord, jamais caché par les scores
      const x = Math.min(this.vue.L - bord, Math.max(bord, b.x)), y = Math.max(140, b.y - (1 - b.vie) * 90);
      texte(c, b.s, x, y, b.taille * Math.min(1, 0.6 + (1 - b.vie) * 4), { couleur: b.couleur });
    }
    c.globalAlpha = 1;
  }
}
