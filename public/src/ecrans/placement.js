import { CADRAGES } from '../jeux/index.js';
import { CREME, VERT, boite, texte, trait, voiler } from '../dessin/outils.js';
import { silhouette } from '../dessin/pantin.js';
import { Apercu } from '../noyau/apercu.js';
import { REPOS, construire } from '../noyau/squelette.js';
import { etiquette, voile } from './commun.js';

const TENIR = { 1: 3.2, 2: 1.6 };  // seul, on laisse à un ami le temps d'arriver
const ABANDON = 15;                // secondes sans personne avant de revenir au menu
const ECART_X = { 1: 0.1, 2: 0.15 }; // décalage accepté, en part de la largeur
const ARRIVEE = 0.25, DEPART = 2;  // secondes avant de compter un joueur en plus, ou en moins
const POSE = { ...REPOS, brasG: [-32, -18], brasD: [32, 18] };

export class EcranPlacement {
  constructor(borne, jeu) {
    this.borne = borne;
    this.jeu = jeu;
    this.cadrage = CADRAGES[jeu.cadrage];
    this.apercu = new Apercu(jeu);
    this.apercu.avancer(3);
  }

  entrer() {
    this.borne.equipe.liberer();
    this.nombre = this.jeu.deux ? 2 : 1;
    this.hesite = 0;
    this.tenu = 0;
    this.absence = 0;
    this.avis = [];
    this.calque = document.createElement('canvas');
    this.borne.bus.annoncer('placement', { jeu: this.jeu.id, cadrage: this.jeu.cadrage });
  }

  avancer(dt, t) {
    const { equipe } = this.borne;
    this.apercu.avancer(dt);
    const presents = equipe.presents(t).filter(j => j.corps), grand = Math.max(...presents.map(j => j.torse));
    const places = presents.filter(j => j.torse > grand * 0.5); // un passant au fond ne compte pas
    this.absence = places.length ? 0 : this.absence + dt;
    if (this.absence > ABANDON) return this.borne.menu();
    // Une détection qui clignote ne doit pas faire changer le nombre de joueurs
    this.hesite = !this.jeu.deux && places.length && places.length !== this.nombre ? this.hesite + dt : 0;
    if (this.hesite > (places.length > this.nombre ? ARRIVEE : DEPART)) { this.nombre = places.length; this.hesite = 0; this.tenu = 0; }
    const joueurs = places.slice(0, this.nombre);
    // Seul devant un jeu à deux : on lui donne la silhouette la plus proche
    const rang = (j, i) => (joueurs.length < this.nombre ? Number(j.epaules.x > this.borne.scene.L / 2) : i);
    this.avis = joueurs.map((j, i) => ({ j, i: rang(j, i), ...this.#juger(j, this.#centre(rang(j, i))) }));
    const bon = this.avis.length === this.nombre && this.avis.every(a => a.bon);
    this.tenu = bon ? this.tenu + dt : Math.max(0, this.tenu - dt);
    if (this.tenu > TENIR[this.nombre]) this.borne.jouer(this.jeu, joueurs);
  }

  #centre(i) { return this.borne.scene.L * (this.nombre === 1 ? 0.5 : i ? 0.73 : 0.27); }

  #juger(j, x) {
    const { torse, marge: [min, max] } = this.cadrage, taille = j.torse / torse, dx = (j.epaules.x - x) / this.borne.scene.L;
    const pieds = Math.max(j.corps.chevilleG.y, j.corps.chevilleD.y);
    if (taille > max) return { mot: 'Recule', vers: 'arriere' };
    if (this.jeu.cadrage === 'pied' && pieds > this.borne.scene.H * 1.02) return { mot: 'Recule, on ne voit pas tes pieds', vers: 'arriere' };
    if (taille < min) return { mot: 'Avance', vers: 'avant' };
    if (Math.abs(dx) > ECART_X[this.nombre]) return dx > 0 ? { mot: 'Va vers la gauche', vers: 'gauche' } : { mot: 'Va vers la droite', vers: 'droite' };
    return { bon: true, mot: 'Parfait, ne bouge plus' };
  }

  commander(ordre) {
    if (ordre !== 'valider') return;
    const joueurs = this.borne.equipe.presents(performance.now()).slice(0, this.nombre);
    if (joueurs.length >= (this.jeu.deux ? 2 : 1)) this.borne.jouer(this.jeu, joueurs);
  }

  cliquer() { this.commander('valider'); }

  dessiner(c, t) {
    const { L, H } = this.borne.scene, { encre, accent } = this.jeu.theme, { torse, nez } = this.cadrage, sol = nez + (0.46 + 1 + 1.62) * torse;
    // Voile percé à la forme des joueurs attendus
    const { calque } = this, k = calque.getContext('2d');
    calque.width = L; calque.height = H;
    voile(k, L, H, 0.66, encre);
    const formes = Array.from({ length: this.nombre }, (_, i) => construire(POSE, { x: this.#centre(i), sol, torse }));
    formes.forEach((p, i) => silhouette(k, p, this.avis.find(a => a.i === i)?.bon ? VERT : CREME, 1.62));
    k.globalCompositeOperation = 'destination-out';
    formes.forEach(p => silhouette(k, p, '#000', 1.5));
    c.drawImage(calque, 0, 0);

    boite(c, voiler(encre, 0.95), 0, 0, L, 128);
    texte(c, this.jeu.nom, 44, 46, 50, { align: 'left', contour: null, largeur: L * 0.5 });
    texte(c, this.jeu.regle, 44, 95, 30, { align: 'left', contour: null, graisse: 600, largeur: L - 88 });
    texte(c, `Place-toi ${this.cadrage.ou}, à ${this.cadrage.metres}`, L - 44, 46, 32, { align: 'right', contour: null, couleur: accent, largeur: L * 0.42 });

    const l = 380, h = l * 9 / 16, x = this.nombre === 1 ? 44 : L / 2 - l / 2, y = H - h - 40;
    c.save();
    c.beginPath(); c.roundRect(x, y, l, h, 20); c.clip();
    c.translate(x, y); c.scale(l / 1600, l / 1600);
    this.apercu.dessiner(c);
    c.restore();
    c.strokeStyle = CREME; c.lineWidth = 6;
    c.beginPath(); c.roundRect(x, y, l, h, 20); c.stroke();

    if (!this.avis.length) texte(c, 'Viens te placer dans la silhouette', L / 2, H * 0.5 + Math.sin(t / 260) * 7, 56, { couleur: accent });
    for (const a of this.avis) this.#conseil(c, a, this.#centre(a.i), t, this.jeu.theme);
    if (this.nombre === 2 && this.avis.length === 1) texte(c, 'Il faut être deux !', this.#centre(1 - this.avis[0].i), H * 0.5 + Math.sin(t / 260) * 7, 52, { couleur: accent });
    if (this.nombre === 1 && this.avis.length) etiquette(c, 'À deux ? Il suffit d’entrer dans l’image', L - 300, H - 62, { taille: 27, fond: encre });
    if (this.tenu) boite(c, VERT, 0, 122, L * Math.min(1, this.tenu / TENIR[this.nombre]), 16);
  }

  #conseil(c, { bon, mot, vers: sens }, x, t, { encre, accent }) {
    const y = this.cadrage.nez + this.cadrage.torse * 0.75, elan = Math.sin(t / 170) * 16;
    if (!bon) {
      const pointe = { gauche: [-1, 0], droite: [1, 0], avant: [0, 1], arriere: [0, -1] }[sens], [dx, dy] = pointe;
      const o = { x: x + dx * elan, y: y - 118 + dy * elan };
      const fleche = (couleur, e) => trait(c, couleur, e, [{ x: o.x - dx * 52, y: o.y - dy * 52 }, { x: o.x + dx * 52, y: o.y + dy * 52 },
        { x: o.x + dx * 14 + dy * 36, y: o.y + dy * 14 + dx * 36 }, { x: o.x + dx * 52, y: o.y + dy * 52 }, { x: o.x + dx * 14 - dy * 36, y: o.y + dy * 14 - dx * 36 }]);
      fleche(encre, 34);
      fleche(accent, 20);
    }
    etiquette(c, mot, x, y, { taille: 42, fond: encre, couleur: bon ? VERT : CREME });
  }
}
