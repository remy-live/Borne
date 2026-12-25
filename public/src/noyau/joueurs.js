// Transforme les points de la caméra (ou du simulateur) en joueurs utilisables par les jeux.
import { borner, distance, milieu, vers } from './maths.js';

export const OUBLI = 700; // ms avant de considérer qu'un joueur est parti
export const IDENTITES = [
  { nom: 'Rouge', couleur: '#f0453a', ombre: '#b3261e', clair: '#ffc9c2' },
  { nom: 'Bleu', couleur: '#2b7fff', ombre: '#1650b8', clair: '#c4dcff' }
];
const ARTICULATIONS = ['nez', 'coudeG', 'coudeD', 'poignetG', 'poignetD', 'hancheG', 'hancheD', 'genouG', 'genouD'];

function mesurerCorps(p) {
  const epaules = milieu(p.epauleG, p.epauleD), hanches = milieu(p.hancheG, p.hancheD);
  const largeur = distance(p.epauleG, p.epauleD) * 1.39; // un torse vaut environ 1,39 largeur d'épaules
  const visibles = Math.min(p.hancheG.v, p.hancheD.v) > 0.5;
  return { epaules, hanches, torse: Math.max(largeur, visibles ? distance(epaules, hanches) : 0), hanchesVisibles: visibles };
}

// Points nommés du visage -> position, inclinaison, taille et place de la bouche dans le repère du visage
export function decrireVisage({ oeilG, oeilD, front, menton, levreH, levreB, expressions }) {
  const { x, y } = milieu(oeilG, oeilD);
  const angle = Math.atan2(oeilD.y - oeilG.y, oeilD.x - oeilG.x);
  const hauteur = distance(front, menton);
  // La hauteur sert aussi d'échelle : de profil, les yeux se rapprochent
  const taille = Math.max(distance(oeilG, oeilD), hauteur * 0.42);
  const b = milieu(levreH, levreB), bx = b.x - x, by = b.y - y, cos = Math.cos(angle), sin = Math.sin(angle);
  return {
    x, y, angle, taille, hauteur, expressions,
    bx: (bx * cos + by * sin) / taille, by: (by * cos - bx * sin) / taille,
    ouverture: distance(levreH, levreB) / hauteur
  };
}

export class Joueur {
  constructor(numero) {
    this.numero = numero;
    this.habiller();
    this.oublier();
  }

  // Un jeu peut donner ses propres noms et couleurs aux deux équipes
  habiller(equipes = IDENTITES) { Object.assign(this, equipes[this.numero]); }

  oublier() {
    this.corps = this.corpsBrut = this.visage = this.visageBrut = this.repere = null;
    this.vuCorps = this.vuVisage = -1e9;
    this.torse = this.agitation = this.hauteur = 0;
    this.score = 0;
    this.portrait = null;
  }

  present(t) { return Math.max(this.vuCorps, this.vuVisage) > t - OUBLI; }
  visageVisible(t) { return this.visage !== null && this.vuVisage > t - OUBLI; }
  get epaules() { return milieu(this.corps.epauleG, this.corps.epauleD); }
  get hanches() { return milieu(this.corps.hancheG, this.corps.hancheD); }
  get mains() { return [this.corps.mainG, this.corps.mainD]; }
  // Repère de la tête, pour poser un accessoire ou tirer un portrait : milieu des yeux,
  // inclinaison, et taille = écart entre les coins extérieurs des yeux
  tete(t) {
    if (this.visageVisible(t)) return this.visage;
    if (!this.corps) return null;
    const { oeilG, oeilD, oreilleG: g, oreilleD: d } = this.corps;
    return {
      ...milieu(oeilG, oeilD), angle: Math.atan2(d.y - g.y, d.x - g.x), bx: 0, by: 0.85,
      taille: Math.max(distance(g, d) * 0.62, this.torse * 0.17) // de profil, les oreilles se rapprochent
    };
  }
  get mainsLevees() {
    const p = this.corpsBrut;
    return p !== null && Math.max(p.mainG.y, p.mainD.y) < p.nez.y - this.torse * 0.12;
  }

  recevoirCorps(points, t) {
    if (this.vuCorps < t - OUBLI) { this.corps = structuredClone(points); this.torse = mesurerCorps(points).torse; }
    this.corpsBrut = points;
    this.vuCorps = t;
  }

  recevoirVisage(points, t) {
    const v = decrireVisage(points);
    if (this.vuVisage < t - OUBLI) this.visage = { ...v };
    this.visageBrut = v;
    this.vuVisage = t;
  }

  // La hauteur « debout » se mesure pendant le décompte
  etalonner(k) {
    if (!this.corpsBrut) return;
    const { epaules, hanches, torse } = mesurerCorps(this.corpsBrut);
    const m = { epaules: epaules.y, hanches: hanches.y, torse };
    if (!this.repere) this.repere = m;
    else for (const cle in m) this.repere[cle] += (m[cle] - this.repere[cle]) * k;
  }

  avancer(dt, t) {
    if (this.corps && this.vuCorps > t - OUBLI) this.#avancerCorps(dt);
    else this.agitation = 0;
    if (this.visageVisible(t)) {
      const { visage, visageBrut } = this, ecart = visageBrut.angle - visage.angle;
      for (const cle of ['x', 'y', 'taille', 'hauteur', 'bx', 'by', 'ouverture']) visage[cle] = vers(visage[cle], visageBrut[cle], 28, dt);
      visage.angle += Math.atan2(Math.sin(ecart), Math.cos(ecart)) * (1 - Math.exp(-28 * dt));
      for (const [nom, valeur] of Object.entries(visageBrut.expressions))
        visage.expressions[nom] = vers(visage.expressions[nom] ?? 0, valeur, 18, dt);
    }
  }

  #avancerCorps(dt) {
    const mesure = mesurerCorps(this.corpsBrut);
    this.torse = vers(this.torse, mesure.torse, 6, dt);
    // Lissage : fort quand le corps est presque immobile, faible quand il bouge vite
    let chemin = 0;
    for (const nom in this.corps) {
      const p = this.corps[nom], cible = this.corpsBrut[nom], d = distance(p, cible) / this.torse;
      const k = 1 - Math.exp(-dt * borner(10 + d * 160, 10, 45));
      const dx = (cible.x - p.x) * k, dy = (cible.y - p.y) * k;
      p.x += dx; p.y += dy; p.v = cible.v;
      if (ARTICULATIONS.includes(nom)) chemin += Math.hypot(dx, dy);
    }
    // Agitation : vitesse moyenne des articulations, en torses par seconde
    if (dt > 0) this.agitation = vers(this.agitation, chemin / ARTICULATIONS.length / this.torse / dt, 8, dt);
    if (!this.repere) return;
    // Hauteur en torses : négative accroupi, positive en l'air. Lever les bras remonte un peu
    // les épaules, donc un saut doit aussi faire monter les hanches.
    const r = this.repere, epaules = (r.epaules - mesure.epaules.y) / r.torse;
    const hanches = mesure.hanchesVisibles ? (r.hanches - mesure.hanches.y) / r.torse : epaules;
    this.hauteur = vers(this.hauteur, epaules < 0 ? epaules : Math.min(epaules, hanches), 30, dt);
    if (Math.abs(this.hauteur) < 0.08) this.etalonner(1 - Math.exp(-0.4 * dt)); // suit un petit pas en avant ou en arrière
  }
}

// Donne chaque corps trouvé au bon joueur. Rouge est toujours à gauche de l'écran, Bleu à droite.
export class Equipe {
  constructor() {
    this.joueurs = [new Joueur(0), new Joueur(1)];
    this.actifs = null; // null : tout le monde est accepté (menu, placement)
  }

  presents(t) { return this.joueurs.filter(j => j.present(t)); }
  // Celui qui commande le menu : le plus proche de l'écran
  meneur(t) { return this.presents(t).filter(j => j.corpsBrut).sort((a, b) => b.torse - a.torse)[0] ?? null; }

  verrouiller(joueurs) { this.actifs = joueurs; }
  liberer() { this.actifs = null; }

  recevoir(listeCorps, t) {
    const attendus = this.actifs ?? this.joueurs;
    let corps = listeCorps.map(points => ({ points, ...mesurerCorps(points) }))
      .filter(c => c.torse > 55) // trop loin : un passant
      .sort((a, b) => b.torse - a.torse);
    // MediaPipe voit parfois deux fois la même personne
    corps = corps.filter((c, i) => !corps.slice(0, i).some(d => distance(c.epaules, d.epaules) < d.torse * 0.45));
    if (attendus.length === 1) {
      const [j] = attendus, x = j.corpsBrut && milieu(j.corpsBrut.epauleG, j.corpsBrut.epauleD).x;
      if (x !== null) corps.sort((a, b) => Math.abs(a.epaules.x - x) - Math.abs(b.epaules.x - x));
      if (corps[0]) j.recevoirCorps(corps[0].points, t);
      return;
    }
    const [a, b] = corps;
    if (a && b) {
      const [g, d] = a.epaules.x <= b.epaules.x ? [a, b] : [b, a];
      attendus[0].recevoirCorps(g.points, t);
      attendus[1].recevoirCorps(d.points, t);
    } else if (a) {
      // En pleine partie, un joueur perdu garde sa place : celui qu'on voit ne prend pas son rôle
      const ecart = j => Math.abs(milieu(j.corpsBrut.epauleG, j.corpsBrut.epauleD).x - a.epaules.x) + (j.present(t) ? 0 : a.torse * 0.5);
      const connus = attendus.filter(j => j.corpsBrut && (this.actifs || j.present(t)));
      (connus.sort((u, v) => ecart(u) - ecart(v))[0] ?? attendus[0]).recevoirCorps(a.points, t);
    }
  }
}
