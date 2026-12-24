import { melanger, vers } from '../noyau/maths.js';
import { noterPose, posesPour } from '../noyau/poses.js';
import { construire } from '../noyau/squelette.js';
import { guide, silhouette } from '../dessin/pantin.js';
import { AMBRE, CREME, NUIT, anneau, boite, texte } from '../dessin/outils.js';

const PAR_POSE = 13;   // secondes au plus pour chaque pose
const TENUE = 2.5;     // secondes à tenir
const JUSTE = 0.78;    // ressemblance à atteindre

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.liste = melanger(posesPour('yoga'));
    this.numero = -1;
    this.#suivante();
  }

  #suivante() {
    this.numero++;
    this.pose = this.liste[this.numero % this.liste.length];
    this.debut = this.partie.temps;
    this.etats = new Map(this.partie.joueurs.map(j => [j, { tenue: 0, note: null, meilleure: 0, fini: false }]));
    this.finiA = null;
  }

  avancer(dt) {
    const { partie } = this;
    for (const [j, e] of this.etats) {
      if (e.fini || !j.corps) continue;
      e.note = noterPose(j.corps, this.pose);
      e.score = vers(e.score ?? 0, e.note.score, 10, dt);
      // Un petit tremblement ne fait pas tout perdre : le cercle redescend doucement
      if (partie.temps - this.debut > 1) e.tenue = Math.max(0, e.tenue + (e.score > JUSTE ? dt : -dt * 0.7));
      e.meilleure = Math.max(e.meilleure, e.score);
      if (e.tenue < TENUE) continue;
      e.fini = true;
      const points = Math.round(4 + 6 * Math.min(1, (e.meilleure - JUSTE) / (0.97 - JUSTE)));
      partie.gagner(j, points, { x: j.corps.nez.x, y: j.corps.nez.y - j.torse * 0.7 });
      partie.eclats.jeter(j.corps.nez.x, j.corps.nez.y, [AMBRE, CREME, '#7ed957'], { nombre: 24, force: 520 });
      partie.photo(j);
    }
    const tousFinis = [...this.etats.values()].every(e => e.fini);
    if (tousFinis) this.finiA ??= partie.temps;
    if ((this.finiA && partie.temps - this.finiA > 1.4) || partie.temps - this.debut > PAR_POSE) this.#suivante();
  }

  dessiner(c) {
    const { partie } = this, { L } = partie;
    for (const [j, e] of this.etats) {
      if (!j.corps || !e.note) continue;
      if (!e.fini) guide(c, j.corps, e.note.os, j.torse * 0.09);
      const { x, y } = j.corps.nez, r = j.torse * 0.5;
      anneau(c, 'rgba(23,48,31,.55)', x, y, r, 18);
      anneau(c, e.fini ? '#7ed957' : AMBRE, x, y, r, 12, e.fini ? 1 : e.tenue / TENUE);
    }
    // Modèle à imiter : au milieu à deux, sur le côté tout seul
    const x = partie.solo ? L - 250 : L / 2, l = 270, y = 118;
    boite(c, NUIT, x - l / 2, y, l, 356, 28);
    const p = construire(this.pose, { x, sol: y + 286, torse: 62 });
    const gauche = Math.min(...Object.values(p).map(q => q.x)), droite = Math.max(...Object.values(p).map(q => q.x));
    for (const q of Object.values(p)) q.x += x - (gauche + droite) / 2;
    silhouette(c, p, CREME, 0.85);
    texte(c, this.pose.nom, x, y + 322, 34, { contour: null, largeur: l - 30 });
    const reste = 1 - (partie.temps - this.debut) / PAR_POSE;
    boite(c, 'rgba(255,248,231,.25)', x - l / 2 + 24, y + 18, l - 48, 8, 4);
    boite(c, AMBRE, x - l / 2 + 24, y + 18, (l - 48) * Math.max(0, reste), 8, 4);
  }
}

export default {
  id: 'yoga',
  nom: 'Le yoga des écureuils',
  regle: 'Prends la pose du modèle et tiens-la jusqu’à la photo.',
  detection: 'corps',
  cadrage: 'pied',
  duree: 66,
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { pose, debut } = partie.regles;
    m.poseVoulue = partie.temps - debut > 1 + j.numero * 1.2 ? pose : null;
  }
};
