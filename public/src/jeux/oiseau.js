import { hasard, mix, vers, borner } from '../noyau/maths.js';
import { pourDescendre } from '../noyau/squelette.js';
import { boite, etoile, forme, ovale } from '../dessin/outils.js';
import { crepuscule } from '../dessin/decor.js';

const AMPLITUDE = 0.5;           // un squat complet = les épaules descendent d'un demi-torse
const HAUT = 190, BAS = 730;     // hauteur de vol debout et accroupi
const VITESSE = [300, 470], ECART = [620, 520], PASSAGE = [330, 270];
const LARGEUR = 116, RAYON = 34;

// Un sucre d'orge géant, avec un bout arrondi du côté du passage
function sucre(c, x, y1, y2, bout) {
  const g = x - LARGEUR / 2, sens = bout === y1 ? 1 : -1;
  c.save();
  c.beginPath();
  c.roundRect(g, Math.min(y1, y2), LARGEUR, Math.abs(y2 - y1), 16);
  c.clip();
  c.fillStyle = '#fffaf0';
  c.fillRect(g, y1, LARGEUR, y2 - y1);
  for (let y = y1 - 120; y < y2 + 120; y += 84) forme(c, '#f0453a', () => { c.moveTo(g, y + 74); c.lineTo(g + LARGEUR, y); c.lineTo(g + LARGEUR, y + 40); c.lineTo(g, y + 114); });
  c.fillStyle = 'rgba(109,63,125,.16)';
  c.fillRect(g + LARGEUR * 0.72, y1, LARGEUR, y2 - y1);
  c.restore();
  boite(c, '#fffaf0', g - 16, bout - (sens > 0 ? 0 : 44), LARGEUR + 32, 44, 20);
  boite(c, '#ffc43d', g - 16, bout + (sens > 0 ? 30 : -44), LARGEUR + 32, 14, 7);
}

function oiseau(c, { x, y, aile, pique, etourdi }, j) {
  c.save();
  c.translate(x, y);
  c.rotate(pique);
  forme(c, j.ombre, () => { c.moveTo(-24, -4); c.lineTo(-66, -20); c.lineTo(-58, 2); c.lineTo(-68, 18); c.lineTo(-22, 14); });
  ovale(c, j.couleur, 0, 0, RAYON * 1.18, RAYON);
  ovale(c, '#fff3dc', 6, 12, RAYON * 0.8, RAYON * 0.55);
  ovale(c, j.ombre, -10, 2 - aile * 12, 23, 13 + Math.abs(aile) * 10, -0.35 + aile * 0.7);
  forme(c, '#ffb52e', () => { c.moveTo(34, -8); c.lineTo(60, 1); c.lineTo(34, 11); });
  ovale(c, '#fff', 19, -12, 12);
  if (etourdi) {
    c.strokeStyle = '#2b1a12'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(13, -18); c.lineTo(25, -6); c.moveTo(25, -18); c.lineTo(13, -6); c.stroke();
  } else ovale(c, '#2b1a12', 23, -11, 6);
  forme(c, j.clair, () => { c.moveTo(-6, -30); c.quadraticCurveTo(-20, -56, -26, -50); c.quadraticCurveTo(-24, -38, -16, -27); });
  c.restore();
}

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.obstacles = [];
    this.etoiles = [];
    this.parcouru = 0;
    this.prochain = 0;
    this.vols = new Map(partie.joueurs.map((j, i) => [j, { x: partie.L * 0.24 - i * 105, y: HAUT, aile: 0, pique: 0, etourdi: 0, squat: false }]));
  }

  avancer(dt) {
    const { partie, obstacles } = this, p = partie.progression, v = mix(...VITESSE, p);
    this.parcouru += v * dt;
    if (this.parcouru >= this.prochain) {
      const x = partie.L + LARGEUR, avant = obstacles.at(-1)?.trou ?? HAUT;
      const trou = borner(avant + hasard(-330, 330), HAUT + 50, BAS - 60);
      obstacles.push({ x, trou, demi: mix(...PASSAGE, p) / 2, juges: new Set() });
      this.etoiles.push({ x: x + mix(...ECART, p) / 2, y: hasard(HAUT, BAS), pris: false });
      this.prochain = this.parcouru + mix(...ECART, p);
    }
    for (const o of [...obstacles, ...this.etoiles]) o.x -= v * dt;
    this.obstacles = obstacles.filter(o => o.x > -200);
    this.etoiles = this.etoiles.filter(f => f.x > -100 && !f.pris);
    for (const [j, o] of this.vols) this.#voler(j, o, dt);
  }

  #voler(j, vol, dt) {
    const { partie } = this, avant = vol.y;
    const cible = mix(HAUT, BAS, borner(-j.hauteur / AMPLITUDE, -0.1, 1));
    vol.y = vers(vol.y, cible, 14, dt);
    vol.pique = vers(vol.pique, borner((vol.y - avant) / dt / 900, -0.6, 0.6), 10, dt);
    vol.aile = Math.sin(partie.temps * 16);
    vol.etourdi = Math.max(0, vol.etourdi - dt);
    if (j.hauteur < -AMPLITUDE * 0.6 && !vol.squat) { vol.squat = true; partie.photo(j); }
    if (j.hauteur > -0.1) vol.squat = false;
    for (const f of this.etoiles) if (Math.hypot(f.x - vol.x, f.y - vol.y) < RAYON + 26) {
      f.pris = true;
      partie.gagner(j, 1, { x: vol.x, y: vol.y - 50 });
    }
    for (const o of this.obstacles) {
      if (o.juges.has(j)) continue;
      const dedans = Math.abs(o.x - vol.x) < LARGEUR / 2 + RAYON * 0.7;
      if (dedans && !vol.etourdi && Math.abs(vol.y - o.trou) > o.demi - RAYON * 0.6) {
        o.juges.add(j);
        vol.etourdi = 1.2;
        partie.perdre(j, 0, { x: vol.x + 60, y: vol.y - 60, mot: 'Boum !' });
        partie.photo(j);
        partie.eclats.jeter(vol.x, vol.y, [j.couleur, j.clair, '#fff'], { nombre: 18, taille: 11 });
      } else if (o.x < vol.x - LARGEUR / 2 - RAYON) {
        o.juges.add(j);
        partie.gagner(j, 1, { x: vol.x, y: vol.y - 50 });
      }
    }
  }

  dessiner(c) {
    const { partie } = this, { L, H } = partie;
    c.fillStyle = 'rgba(255,138,122,.22)';
    c.fillRect(0, 0, L, H);
    for (const o of this.obstacles) {
      sucre(c, o.x, -20, o.trou - o.demi, o.trou - o.demi);
      sucre(c, o.x, o.trou + o.demi, H + 20, o.trou + o.demi);
    }
    for (const f of this.etoiles) {
      etoile(c, '#fffaf0', f.x, f.y, 36, Math.sin(partie.temps * 3 + f.x / 90) * 0.3);
      etoile(c, '#ffc43d', f.x, f.y, 27, Math.sin(partie.temps * 3 + f.x / 90) * 0.3);
    }
    for (const [j, vol] of this.vols) {
      c.globalAlpha = vol.etourdi && Math.sin(partie.temps * 40) > 0.3 ? 0.35 : 1;
      oiseau(c, vol, j);
    }
    c.globalAlpha = 1;
  }
}

export default {
  id: 'oiseau',
  nom: 'L’oiseau en squat',
  regle: 'Accroupis-toi pour descendre, relève-toi pour monter. Évite les sucres d’orge !',
  detection: 'corps',
  cadrage: 'buste',
  duree: 60,
  theme: { encre: '#4b2559', accent: '#ffd166', teinte: '#d9607c', decor: crepuscule },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { vols, obstacles, etoiles } = partie.regles, vol = vols.get(j);
    const devant = [...obstacles.map(o => ({ x: o.x + LARGEUR / 2 + 30, y: o.trou })), ...etoiles].filter(o => o.x > vol.x - 20).sort((a, b) => a.x - b.x)[0];
    if (!devant) return;
    const y = devant.y + Math.sin(partie.temps * 1.3 + j.numero * 2) * (j.numero ? 120 : 45);
    m.accroupi = pourDescendre(borner((y - HAUT) / (BAS - HAUT), 0, 1) * AMPLITUDE);
  }
};
