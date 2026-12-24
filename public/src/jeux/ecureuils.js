import { reglages } from '../reglages.js';
import { borner, hasard, mix } from '../noyau/maths.js';
import { PELAGES, masque, tete } from '../dessin/ecureuil.js';
import { mimiqueDe } from '../dessin/visage.js';
import { clairiere, feuillage } from '../dessin/decor.js';
import { forme, ovale } from '../dessin/outils.js';

const CHUTE = [235, 430];        // vitesse au début et à la fin de la partie
const INTERVALLE = [1.3, 0.65];  // secondes entre deux noisettes
const FREIN = 0.4;               // la noisette ralentit dans une bouche ouverte
const TOLERANCE = 0.18;          // secondes : compense le retard de la caméra à la fermeture

function noisette(c, { x, y, a }, r) {
  c.save();
  c.translate(x, y); c.rotate(Math.sin(a) * 0.6); c.scale(r, r);
  forme(c, '#a8622a', () => { c.moveTo(0, 1.35); c.bezierCurveTo(1.35, 0.8, 1.2, -0.8, 0, -0.8); c.bezierCurveTo(-1.2, -0.8, -1.35, 0.8, 0, 1.35); });
  ovale(c, '#d99a55', -0.38, 0.15, 0.16, 0.42, 0.25);
  forme(c, '#6d8f35', () => {
    c.moveTo(-1.05, -0.1); c.quadraticCurveTo(-0.95, -1.15, 0, -1.15); c.quadraticCurveTo(0.95, -1.15, 1.05, -0.1);
    for (const px of [0.7, 0.35, 0, -0.35, -0.7, -1.05]) c.lineTo(px, Math.round(px / 0.35) % 2 ? -0.1 : -0.42);
  });
  c.restore();
}

function boucheDe({ visage: v }) {
  const cos = Math.cos(v.angle), sin = Math.sin(v.angle);
  return { x: v.x + (v.bx * cos - v.by * sin) * v.taille, y: v.y + (v.bx * sin + v.by * cos) * v.taille, r: v.taille * 0.55 };
}

// Les têtes sont grosses : à deux, on laisse un large vide au milieu pour ne pas se cogner
function zone(partie, joueur) {
  const [g, d] = partie.couloir(joueur);
  if (partie.solo) return [g, d];
  return joueur === partie.joueurs[0] ? [g, partie.L * 0.36] : [partie.L * 0.64, d];
}

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.noisettes = [];
    this.prochaine = 0;
    this.tour = 0;
    this.etats = new Map(partie.joueurs.map(j => [j, { ouverte: false, croque: -9, dedans: -9 }]));
  }

  avancer(dt) {
    const { partie, noisettes } = this, { temps, progression: p, H } = partie;
    if (temps >= this.prochaine && partie.reste > 2) {
      const [g, d] = zone(partie, partie.joueurs[this.tour++ % partie.joueurs.length]); // chacun son tour
      noisettes.push({ x: hasard(g + 40, d - 40), y: -40, a: hasard(0, 6), tourne: hasard(-2, 2), dans: new Map() });
      this.prochaine = temps + mix(...INTERVALLE, p) * (partie.solo ? 1.3 : 1);
    }
    for (const n of noisettes) n.frein = 1;
    for (const j of partie.joueurs) if (j.visageVisible(partie.t)) this.#mordre(j);
    for (const n of noisettes) { n.y += mix(...CHUTE, p) * n.frein * dt; n.a += n.tourne * dt; }
    this.noisettes = this.noisettes.filter(n => n.y < H + 60);
  }

  #mordre(j) {
    const { partie } = this, { temps } = partie, etat = this.etats.get(j), b = boucheDe(j), seuil = reglages.seuilBouche;
    const ouverture = j.visageBrut.ouverture;
    if (etat.ouverte) for (const n of this.noisettes)
      if (Math.hypot(n.x - b.x, n.y - b.y) < b.r) { n.dans.set(j, temps); n.frein = FREIN; }
    if (!etat.ouverte && ouverture > seuil) etat.ouverte = true;
    else if (etat.ouverte && ouverture < seuil * 0.6) {
      etat.ouverte = false;
      const i = this.noisettes.findIndex(n => temps - (n.dans.get(j) ?? -9) < TOLERANCE);
      if (i < 0) return;
      const [n] = this.noisettes.splice(i, 1);
      etat.croque = temps;
      partie.gagner(j, 1, { x: b.x, y: b.y - b.r * 2.6, son: 'croque' });
      partie.eclats.jeter(n.x, n.y, ['#d99a55', '#a8622a', '#f0c48a']);
      if (j.score % 3 === 1) partie.photo(j);
    }
  }

  dessiner(c) {
    const { partie } = this, vus = partie.joueurs.filter(j => j.visageVisible(partie.t));
    for (const j of vus) {
      const joues = partie.temps - this.etats.get(j).croque < 0.7 ? 0.13 : 0;
      masque(c, j.visage, j, reglages.transparence, { ...mimiqueDe(j.visage), joues });
    }
    const taille = vus.length ? vus.reduce((s, j) => s + j.visage.taille, 0) / vus.length : 0;
    for (const n of this.noisettes) noisette(c, n, borner(taille * 0.26, 24, 54));
    feuillage(c, partie.L);
  }
}

export default {
  id: 'ecureuils',
  nom: 'Les écureuils gourmands',
  regle: 'Ouvre la bouche sous une noisette, referme-la quand elle est dedans.',
  detection: 'visage',
  cadrage: 'visage',
  duree: 60,
  theme: { encre: '#17301f', accent: '#ffb52e', teinte: '#2f7a45', decor: clairiere },
  equipes: PELAGES,
  tete,
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    m.bouche = 0;
    if (!j.visage) return;
    const b = boucheDe(j), [g, d] = zone(partie, j);
    const n = partie.regles.noisettes.filter(q => q.x > g && q.x < d && q.y < b.y + b.r * 0.3).sort((u, v) => v.y - u.y)[0];
    if (!n) return;
    m.xVoulu = n.x;
    m.bouche = n.y > b.y - 190 && n.y < b.y - (j.numero ? 22 : 8) ? 1 : 0;
  }
};
