import { melanger, mix, vers } from '../noyau/maths.js';
import { noterPose, posesPour } from '../noyau/poses.js';
import { construire, miroir } from '../noyau/squelette.js';
import { guide, silhouette } from '../dessin/pantin.js';
import { plateau } from '../dessin/decor.js';
import { boite, etoile, ovale, texte } from '../dessin/outils.js';

const APPROCHE = [5.2, 3.4]; // secondes pour que le mur arrive, au début et à la fin
const APRES = 1.5;           // secondes entre l'impact et le mur suivant
const JUSTE = 0.7;
const COULEURS = ['#f0453a', '#8b5cf6', '#ff8a1f', '#e0488f'];

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.liste = melanger(posesPour('mur'));
    this.numero = -1;
    this.calque = document.createElement('canvas');
    this.#suivant();
  }

  #suivant() {
    const { partie } = this;
    this.numero++;
    const pose = this.liste[this.numero % this.liste.length];
    this.pose = Math.random() < 0.5 ? pose : miroir(pose);
    this.debut = partie.temps;
    this.duree = mix(...APPROCHE, partie.progression);
    this.impact = null;
    this.etats = new Map(partie.joueurs.map(j => [j, { note: null, score: 0, passe: null, trou: null }]));
  }

  avancer(dt) {
    const { partie } = this;
    if (this.impact !== null) {
      if (partie.temps - this.impact > APRES) this.#suivant();
      return;
    }
    const k = (partie.temps - this.debut) / this.duree;
    for (const [j, e] of this.etats) {
      if (!j.corps) continue;
      e.note = noterPose(j.corps, this.pose);
      e.score = vers(e.score, e.note.score, 12, dt);
      // Le trou suit le joueur au début, puis se fige : c'est à lui de rentrer dedans
      if (k < 0.45 || !e.trou) {
        const pied = Math.max(j.corps.chevilleG.y, j.corps.chevilleD.y), sol = Math.min(pied, partie.H - 14);
        e.trou = e.trou ? { x: vers(e.trou.x, j.hanches.x, 8, dt), sol: vers(e.trou.sol, sol, 8, dt), torse: vers(e.trou.torse, j.torse, 8, dt) }
          : { x: j.hanches.x, sol, torse: j.torse };
      }
    }
    if (k >= 1) this.#cogner();
  }

  #cogner() {
    const { partie } = this;
    this.impact = partie.temps;
    for (const [j, e] of this.etats) {
      if (!j.corps) continue;
      e.passe = e.score >= JUSTE;
      const { x, y } = j.corps.nez;
      if (e.passe) {
        partie.gagner(j, 1, { x, y: y - j.torse * 0.8, mot: e.score > 0.9 ? 'Parfait !' : 'Passé !' });
        partie.photo(j);
      } else {
        partie.perdre(j, 0, { x, y: y - j.torse * 0.8, mot: 'Bonk !', son: 'tarte' });
        partie.eclats.jeter(j.hanches.x, j.epaules.y, [this.couleur, '#fff8e7', '#8a3a2a'], { nombre: 34, force: 760, taille: 19 });
        partie.tempsFort(j);
      }
    }
  }

  get couleur() { return COULEURS[this.numero % COULEURS.length]; }

  #peindre() {
    const { L, H } = this.partie, { calque } = this;
    calque.width = L; calque.height = H;
    const c = calque.getContext('2d');
    c.fillStyle = this.couleur;
    c.fillRect(0, 0, L, H);
    const clair = 'rgba(255,255,255,.2)', motif = this.numero % 3; // briques, pois ou étoiles
    for (let r = 0; r * 75 < H; r++) for (let x = r % 2 ? -75 : 0; x < L + 75; x += 150) {
      if (motif === 0) boite(c, clair, x + 5, r * 75 + 5, 140, 65, 12);
      else if (motif === 1) ovale(c, clair, x + 75, r * 75 + 38, 27);
      else etoile(c, clair, x + 75, r * 75 + 38, 34);
    }
    c.strokeStyle = '#fffaf0';
    c.lineWidth = 16;
    c.strokeRect(8, 8, L - 16, H - 16);
    for (const e of this.etats.values()) if (e.trou) {
      const p = construire(this.pose, e.trou);
      silhouette(c, p, '#fff8e7', 2.15);
      c.globalCompositeOperation = 'destination-out';
      silhouette(c, p, '#000', 1.85);
      c.globalCompositeOperation = 'source-over';
    }
  }

  dessiner(c) {
    const { partie } = this, { L, H } = partie;
    this.#peindre();
    const k = Math.min(1, (partie.temps - this.debut) / this.duree), apres = this.impact === null ? 0 : (partie.temps - this.impact) / APRES;
    // Le mur grandit comme s'il venait du fond de la pièce
    const e = this.impact === null ? mix(0.16, 1, k ** 2.2) : 1 + apres * 0.9;
    const pied = [...this.etats.values()].find(q => q.trou)?.trou.sol ?? H * 0.9;
    c.save();
    c.globalAlpha = this.impact === null ? mix(0.75, 0.97, k) : Math.max(0, 1 - apres * 2.2);
    c.translate(L / 2, pied * 0.62);
    c.scale(e, e);
    c.drawImage(this.calque, -L / 2, -pied * 0.62);
    c.restore();
    if (this.impact !== null) return;
    for (const [j, q] of this.etats) if (j.corps && q.note) guide(c, j.corps, q.note.os, j.torse * 0.06);
    boite(c, partie.jeu.theme.encre, L / 2 - 170, 92, 340, 54, 27);
    texte(c, this.pose.nom, L / 2, 121, 32, { contour: null, largeur: 300 });
  }
}

export default {
  id: 'mur',
  nom: 'Le mur qui arrive',
  regle: 'Prends la forme du trou avant que le mur soit sur toi !',
  detection: 'corps',
  cadrage: 'pied',
  duree: 60,
  accessoire: 'casque',
  theme: { encre: '#0b3f57', accent: '#ffc43d', teinte: '#0f7f99', decor: plateau },
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { pose, debut, duree, numero } = partie.regles, k = (partie.temps - debut) / duree;
    const rate = (numero + j.numero * 2) % 4 === 3; // le robot se trompe parfois : c'est plus drôle
    m.poseVoulue = k > 0.3 + j.numero * 0.15 && !rate ? pose : null;
  }
};
