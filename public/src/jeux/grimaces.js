import { borner, melanger, vers } from '../noyau/maths.js';
import { tete } from '../dessin/ecureuil.js';
import { AMBRE, CREME, NUIT, VERT, anneau, boite, texte } from '../dessin/outils.js';

const PAR_GRIMACE = 8, TENUE = 1; // secondes
const JUSTE = 0.75;
const part = (valeur, plein) => borner((valeur ?? 0) / plein, 0, 1);
const paire = (e, nom) => ((e[`${nom}Left`] ?? 0) + (e[`${nom}Right`] ?? 0)) / 2;

// « note » : ressemblance de 0 à 1 d'après les expressions MediaPipe.
// « modele » : ce que fait l'écureuil. « simule » : ce que font les robots.
const GRIMACES = [
  { nom: 'La surprise', modele: { ouverture: 0.8, sourcils: 1 }, simule: { jawOpen: 0.7, browInnerUp: 0.8 },
    note: e => 0.65 * part(e.jawOpen, 0.45) + 0.35 * part(Math.max(e.browInnerUp ?? 0, paire(e, 'browOuterUp')), 0.4) },
  { nom: 'Le grand sourire', modele: { sourire: 1.3, ouverture: 0 }, simule: { mouthSmileLeft: 0.9, mouthSmileRight: 0.9 },
    note: e => part(paire(e, 'mouthSmile'), 0.7) * (1 - part(e.jawOpen, 1)) },
  { nom: 'Le gros bisou', modele: { bisou: 1 }, simule: { mouthPucker: 0.95 }, note: e => part(e.mouthPucker, 0.85) },
  { nom: 'Le clin d’œil', modele: { clinD: 1, sourire: 0.8 }, simule: { eyeBlinkRight: 0.9, mouthSmileLeft: 0.4, mouthSmileRight: 0.4 },
    note: e => part(Math.abs((e.eyeBlinkLeft ?? 0) - (e.eyeBlinkRight ?? 0)), 0.35) },
  { nom: 'La grosse colère', modele: { sourcils: -1, sourire: 0 }, simule: { browDownLeft: 0.8, browDownRight: 0.8 },
    note: e => part(paire(e, 'browDown'), 0.5) },
  { nom: 'La bouche tordue', modele: { tordue: 1, sourire: 0 }, simule: { mouthRight: 0.8 },
    note: e => part(Math.max(e.mouthLeft ?? 0, e.mouthRight ?? 0), 0.4) }
];

class Regles {
  constructor(partie) {
    this.partie = partie;
    this.liste = melanger(GRIMACES);
    this.numero = -1;
    this.#suivante();
  }

  #suivante() {
    this.numero++;
    this.grimace = this.liste[this.numero % this.liste.length];
    this.debut = this.partie.temps;
    this.finiA = null;
    this.arrivees = 0;
    this.etats = new Map(this.partie.joueurs.map(j => [j, { note: 0, tenue: 0, fini: false }]));
  }

  avancer(dt) {
    const { partie } = this, passe = partie.temps - this.debut;
    for (const [j, e] of this.etats) {
      if (e.fini || !j.visageVisible(partie.t)) continue;
      e.note = vers(e.note, this.grimace.note(j.visage.expressions), 14, dt);
      if (passe > 0.8) e.tenue = Math.max(0, e.tenue + (e.note > JUSTE ? dt : -dt * 0.6));
      if (e.tenue < TENUE) continue;
      e.fini = true;
      const points = this.arrivees++ === 0 ? 3 : 1, { x, y, taille } = j.visage;
      partie.gagner(j, points, { x, y: y - taille * 1.9 });
      partie.eclats.jeter(x, y - taille, [AMBRE, CREME, j.poil], { nombre: 22, force: 560, taille: 10 });
      partie.photo(j);
    }
    if ([...this.etats.values()].every(e => e.fini)) this.finiA ??= partie.temps;
    if ((this.finiA && partie.temps - this.finiA > 1.3) || passe > PAR_GRIMACE) this.#suivante();
  }

  dessiner(c) {
    const { partie } = this, { L } = partie;
    for (const [j, e] of this.etats) {
      if (!j.visageVisible(partie.t)) continue;
      const { x, y, taille } = j.visage, r = taille * 1.7, cy = y + taille * 0.25;
      anneau(c, 'rgba(23,48,31,.6)', x, cy, r, 26);
      anneau(c, e.fini ? VERT : e.note > JUSTE ? VERT : AMBRE, x, cy, r, 18, e.fini ? 1 : e.note);
      anneau(c, CREME, x, cy, r, 6, e.fini ? 0 : e.tenue / TENUE);
      if (e.fini) texte(c, 'Bravo !', x, cy + r + 44, 46, { couleur: VERT });
    }
    const x = partie.solo ? L - 240 : L / 2, l = 320, y = 112, reste = 1 - (partie.temps - this.debut) / PAR_GRIMACE;
    boite(c, NUIT, x - l / 2, y, l, 356, 30);
    boite(c, 'rgba(255,248,231,.25)', x - l / 2 + 24, y + 18, l - 48, 8, 4);
    boite(c, AMBRE, x - l / 2 + 24, y + 18, (l - 48) * Math.max(0, reste), 8, 4);
    tete(c, { x, y: y + 172, taille: 60, angle: Math.sin(partie.temps * 3) * 0.05 }, { poil: '#e8a33d', ombre: '#b87418' }, this.grimace.modele);
    texte(c, this.grimace.nom, x, y + 322, 34, { contour: null, largeur: l - 30 });
  }
}

export default {
  id: 'grimaces',
  nom: 'Le duel de grimaces',
  regle: 'Fais la même tête que l’écureuil et tiens-la. Le plus rapide gagne !',
  detection: 'visage',
  cadrage: 'visage',
  duree: 54,
  creer: partie => new Regles(partie),
  robot(m, j, partie) {
    const { grimace, debut } = partie.regles, k = borner((partie.temps - debut - 1.2 - j.numero * 0.9) / 0.7, 0, 1);
    m.expressions = Object.fromEntries(Object.entries(grimace.simule).map(([nom, v]) => [nom, v * k]));
    m.bouche = (grimace.simule.jawOpen ?? 0) * k;
  }
};
