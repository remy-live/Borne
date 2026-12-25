import { JEUX, CADRAGES } from '../jeux/index.js';
import { reglages } from '../reglages.js';
import { CREME, melerCouleurs, ovale, texte, voiler } from '../dessin/outils.js';
import { gant } from '../dessin/pantin.js';
import { Apercu } from '../noyau/apercu.js';
import { Gestes } from '../noyau/gestes.js';
import { vers } from '../noyau/maths.js';
import { consigneBalayer, consigneLever, etiquette, voile } from './commun.js';

const DEFILE = 7;     // secondes entre deux jeux quand personne n'est là
const APERCU = { l: 960, h: 540 };

export class EcranMenu {
  constructor(borne) {
    this.borne = borne;
    this.choisi = 0;      // augmente ou diminue sans limite : le carrousel tourne en rond
    this.position = 0;
    this.gestes = new Gestes();
    this.cartes = new Map();
  }

  // Les jeux retirés dans le debug ne se voient plus ; s'ils le sont tous, on les remet
  get jeux() { const l = JEUX.filter(j => !reglages.jeuxCaches.includes(j.id)); return l.length ? l : JEUX; }
  get jeu() { return this.#jeu(this.choisi); }
  #jeu(i) { const { jeux } = this, n = jeux.length; return jeux[((i % n) + n) % n]; }

  entrer() {
    this.gestes.remettre();
    this.seul = 0;
    this.borne.equipe.liberer();
    for (const j of this.borne.equipe.joueurs) j.habiller();
  }

  #carte(i) {
    const jeu = this.#jeu(i);
    if (!this.cartes.has(jeu.id)) {
      const image = document.createElement('canvas');
      image.width = APERCU.l; image.height = APERCU.h;
      const carte = { jeu, image, c: image.getContext('2d', { alpha: false }), apercu: new Apercu(jeu) };
      carte.apercu.avancer(4); // entre directement dans l'action
      this.#peindre(carte);
      this.cartes.set(jeu.id, carte);
    }
    return this.cartes.get(jeu.id);
  }

  #peindre({ c, apercu }) {
    c.setTransform(APERCU.l / 1600, 0, 0, APERCU.h / 900, 0, 0);
    apercu.dessiner(c);
  }

  avancer(dt, t) {
    const { borne } = this, meneur = borne.equipe.meneur(t);
    this.seul = meneur ? 0 : this.seul + dt;
    if (this.seul > DEFILE) { this.seul = 0; this.choisi++; }
    const geste = this.gestes.lire(meneur, t, dt);
    if (geste) this.commander(geste);
    this.position = vers(this.position, this.choisi, 9, dt);
    const carte = this.#carte(this.choisi);
    carte.apercu.avancer(dt);
    if (carte.apercu.partie.temps > 25) carte.apercu.recommencer();
    this.#peindre(carte);
  }

  commander(ordre) {
    if (ordre === 'valider') return this.borne.placer(this.jeu);
    if (ordre !== 'suivant' && ordre !== 'precedent') return;
    this.choisi += ordre === 'suivant' ? 1 : -1;
    this.seul = 0;
    this.borne.bus.annoncer('balayage', { jeu: this.jeu.id });
  }

  cliquer({ x, y }) {
    const { l, h, haut } = this.#mesures, L = this.borne.scene.L;
    if (Math.abs(x - L / 2) < l / 2 && y > haut && y < haut + h) this.commander('valider');
    else if (y < haut + h) this.commander(x > L / 2 ? 'suivant' : 'precedent');
    else if (y > 780) this.commander(x > L / 2 ? 'valider' : 'suivant');
  }

  get #mesures() {
    const l = Math.min(864, this.borne.scene.L * 0.56);
    return { l, h: l * 9 / 16, haut: 118 };
  }

  dessiner(c, t) {
    const { scene, equipe, vision, source } = this.borne, { L, H } = scene, { l, h, haut } = this.#mesures;
    // Le menu prend la couleur du jeu : elle glisse de l'une à l'autre avec le carrousel
    const base = Math.round(this.position), gauche = Math.floor(this.position), k = this.position - gauche;
    const [a, b] = [gauche, gauche + 1].map(i => this.#jeu(i).theme);
    const theme = Object.fromEntries(['teinte', 'encre', 'accent'].map(nom => [nom, melerCouleurs(a[nom], b[nom], k)]));
    voile(c, L, H, source === 'camera' && vision.utilisable ? 0.62 : 1, theme.teinte);
    for (const [x, y, r] of [[0.06, 0.94, 330], [0.97, 0.06, 300], [0.9, 1.02, 210], [0.12, 0.02, 180]]) ovale(c, voiler(theme.accent, 0.16), L * x, H * y, r + Math.sin(t / 1600 + x * 9) * 16);
    texte(c, reglages.titre, L / 2, 62, 54, { largeur: L * 0.6, contour: theme.encre });
    for (const i of [base - 2, base + 2, base - 1, base + 1, base]) {
      const d = i - this.position, k = Math.max(0, 1 - Math.abs(d)), e = 0.7 + 0.3 * k;
      const x = L / 2 + Math.sign(d) * (Math.min(1, Math.abs(d)) * l * 0.91 + Math.max(0, Math.abs(d) - 1) * l * 0.76);
      if (x < -l / 2 || x > L + l / 2) continue;
      c.save();
      c.translate(x, haut + h / 2);
      c.scale(e, e);
      c.beginPath();
      c.roundRect(-l / 2, -h / 2, l, h, 34);
      c.save();
      c.clip();
      c.drawImage(this.#carte(i).image, -l / 2, -h / 2, l, h);
      c.fillStyle = voiler(theme.encre, 0.55 * (1 - k));
      c.fillRect(-l / 2, -h / 2, l, h);
      c.restore();
      c.strokeStyle = k > 0.5 ? CREME : 'rgba(255,250,240,.55)';
      c.lineWidth = 10;
      c.stroke();
      c.restore();
    }
    this.#remplir(c, L / 2 - l / 2, haut, l, h, theme.accent);
    const { jeu } = this, y = haut + h;
    etiquette(c, `${jeu.detection === 'visage' ? 'Avec le visage' : 'Avec le corps'}, à ${CADRAGES[jeu.cadrage].metres}. ${jeu.deux ? 'À deux' : '1 ou 2 joueurs'}`, L / 2, y + 2, { taille: 25, fond: theme.encre });
    texte(c, jeu.nom, L / 2, y + 72, 70, { largeur: L * 0.8, contour: theme.encre });
    texte(c, jeu.regle, L / 2, y + 130, 33, { graisse: 600, largeur: L * 0.9, contour: theme.encre });
    const absent = !equipe.meneur(t);
    if (source === 'camera' && vision.etat !== 'prete') this.#etatCamera(c, L, vision, theme);
    else if (absent) texte(c, 'Approche-toi pour jouer !', L / 2, 826 + Math.sin(t / 260) * 7, 60, { couleur: theme.accent, contour: theme.encre });
    else {
      consigneBalayer(c, L / 2 - 262, 826, 'pour voir un autre jeu', t, theme);
      consigneLever(c, L / 2 + 262, 826, 'pour jouer à celui-ci', t, theme, this.gestes.progression);
    }
    for (const j of equipe.presents(t)) if (j.corps) {
      const hanches = j.hanches.y;
      for (const m of j.mains) if (m.v > 0.4 && m.y < hanches) gant(c, m, j, 30);
    }
  }

  // Le contour de la carte se remplit pendant que les bras restent levés
  #remplir(c, x, y, l, h, couleur) {
    const k = this.gestes.progression;
    if (!k) return;
    const tour = 2 * (l + h) - 8 * 34 + 2 * Math.PI * 34;
    c.save();
    c.strokeStyle = couleur;
    c.lineWidth = 18;
    c.lineCap = 'round';
    c.setLineDash([tour * k, tour]);
    c.beginPath();
    c.roundRect(x, y, l, h, 34);
    c.stroke();
    c.restore();
  }

  #etatCamera(c, L, { etat, message, charge }, { encre, accent }) {
    const s = { camera: 'Autorise la caméra pour jouer', modeles: `La borne se réveille… ${Math.round(charge * 100)} %`, erreur: message }[etat] ?? '';
    texte(c, s, L / 2, 826, 40, { couleur: accent, contour: encre, largeur: L * 0.92 });
  }
}
