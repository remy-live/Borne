// Trouve les corps des joueurs, même collés l'un à l'autre.
// MediaPipe regarde d'abord toute l'image. Mais il est fait pour une seule personne : quand deux joueurs
// sont proches, il n'en voit souvent qu'un, tantôt l'un, tantôt l'autre. On cherche alors le manquant de près,
// avec un second détecteur, en cachant celui qu'on a déjà.
const LARGEUR = 640;     // le modèle travaille en 256 x 256 : lui donner plus grand coûte sans rien apporter
const COTE = 384;        // côté du carré regardé de près
const MEMOIRE = 1500;    // ms pendant lesquelles on cherche un joueur perdu là où il était
const CONFIRMER = 3;     // images de suite avant de croire à un nouveau joueur vu de près : une erreur ne dure pas
const PETIT = 0.5;       // en dessous de cette part du plus grand torse, c'est un passant au fond
const DOUBLON = 0.45;    // deux corps plus proches que cela, en torses, sont la même personne

const ecart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const memes = (a, b) => ecart(a, b) < Math.max(a.torse, b.torse) * DOUBLON;

// Place des épaules et longueur du torse, en pixels de l'image
function mesurer(points, l, h) {
  const p = i => [points[i].x * l, points[i].y * h], milieu = ([a, b], [c, d]) => [(a + c) / 2, (b + d) / 2];
  const [x, y] = milieu(p(11), p(12)), [bx, by] = milieu(p(23), p(24)), [[ax, ay], [cx, cy]] = [p(11), p(12)];
  const bassinVu = Math.min(points[23].v, points[24].v) > 0.5;
  return { x, y, torse: Math.max(Math.hypot(ax - cx, ay - cy) * 1.39, bassinVu ? Math.hypot(x - bx, y - by) : 0) };
}

export class ChercheurDeCorps {
  // ensemble : deux personnes, mode vidéo. pres : une personne, mode image, car la zone regardée change sans cesse.
  constructor(ensemble, pres) {
    Object.assign(this, { ensemble, pres, memoire: [], essai: null, sens: 1, masques: false });
    this.vue = new OffscreenCanvas(LARGEUR, 1).getContext('2d');
    this.zone = new OffscreenCanvas(COTE, COTE).getContext('2d');
  }

  // Renvoie au plus deux corps, chacun avec ses points et son masque, en fractions de l'image. aDeux : on attend deux joueurs.
  async chercher(image, t, { decouper, aDeux }) {
    if (decouper !== this.masques) { // changer cette option relance le modèle : seulement quand il le faut
      await Promise.all([this.ensemble, this.pres].map(d => d.setOptions({ outputSegmentationMasks: decouper })));
      this.masques = decouper;
    }
    let trouves = this.#regarderTout(image, t).sort((a, b) => b.torse - a.torse);
    trouves = trouves.filter((c, i) => !trouves.slice(0, i).some(d => memes(c, d)) && c.torse > trouves[0].torse * PETIT);
    if (aDeux && trouves.length < 2) {
      const autre = this.#rattraper(image, t, trouves[0]);
      if (autre) trouves.push({ ...autre, dePres: true });
    } else this.essai = null;
    this.#retenir(trouves, t);
    return trouves;
  }

  #lire(r, image, { x, y, l, h }) {
    const corps = r.landmarks.map((points, i) => {
      const p = points.map(q => ({ x: (x + q.x * l) / image.width, y: (y + q.y * h) / image.height, v: q.visibility ?? 1 }));
      const m = this.masques ? r.segmentationMasks?.[i] : null;
      const masque = m && { l: m.width, h: m.height, valeurs: m.getAsFloat32Array(), cadre: { x: x / image.width, y: y / image.height, l: l / image.width, h: h / image.height } };
      return { points: p, masque, ...mesurer(p, image.width, image.height) };
    });
    // Il existe une version avec fonction de rappel, plus économe, mais sur carte graphique
    // elle rend des masques vides : on prend celle qui copie, et on libère les copies.
    r.close();
    return corps;
  }

  #regarderTout(image, t) {
    const { canvas } = this.vue, h = Math.round(LARGEUR * image.height / image.width);
    if (canvas.height !== h) canvas.height = h;
    this.vue.drawImage(image, 0, 0, LARGEUR, h);
    return this.#lire(this.ensemble.detectForVideo(canvas, t), image, { x: 0, y: 0, l: image.width, h: image.height });
  }

  // cadre : carré à regarder. gauche et droite : on cache ce qui est au-delà.
  #regarderPres(image, { x, y, l }, gauche, droite) {
    const { zone } = this, e = COTE / l, g = Math.max(0, (gauche - x) * e), d = Math.min(COTE, (droite - x) * e);
    if (d - g < COTE * 0.15) return null;
    zone.fillStyle = '#777';
    zone.fillRect(0, 0, COTE, COTE);
    zone.save();
    zone.beginPath();
    zone.rect(g, 0, d - g, COTE);
    zone.clip();
    zone.drawImage(image, -x * e, -y * e, image.width * e, image.height * e);
    zone.restore();
    return this.#lire(this.pres.detect(zone.canvas), image, { x, y, l, h: l })[0] ?? null;
  }

  #rattraper(image, t, trouve) {
    const connus = this.memoire.filter(m => t - m.t < MEMOIRE && !(trouve && memes(m, trouve)));
    // De deux joueurs connus, il manque celui qui est le plus loin de celui qu'on a
    const perdu = connus.sort((a, b) => (trouve ? ecart(b, trouve) - ecart(a, trouve) : b.t - a.t))[0] ?? this.essai;
    if (!perdu && !trouve) return null;
    const v = perdu ? this.#autour(image, perdu, trouve) : this.#aCote(image, trouve);
    if (!v || (trouve && (memes(v, trouve) || v.torse < trouve.torse * PETIT))) { this.essai = null; return null; }
    if (perdu && perdu !== this.essai) return v; // on le connaissait déjà
    this.essai = { ...v, fois: this.essai && memes(v, this.essai) ? this.essai.fois + 1 : 1 };
    return this.essai.fois >= CONFIRMER ? v : null;
  }

  // Là où il était, jusqu'à mi-chemin de l'autre joueur
  #autour(image, perdu, trouve) {
    const { width: l, height: h } = image, cote = Math.min(h * 1.1, Math.max(perdu.torse * 4.4, h * 0.45));
    const cadre = { x: perdu.x - cote / 2, y: Math.max(-cote * 0.1, Math.min(h - cote * 0.9, perdu.y + perdu.torse * 0.85 - cote / 2)), l: cote };
    const mi = trouve && (perdu.x + trouve.x) / 2, aDroite = trouve && perdu.x > trouve.x;
    return this.#regarderPres(image, cadre, Math.max(0, trouve && aDroite ? mi : 0), Math.min(l, trouve && !aDroite ? mi : l));
  }

  // D'un côté puis de l'autre, une image sur deux
  #aCote(image, { x, torse }) {
    const { width: l, height: h } = image, s = this.sens = -this.sens, bord = x + s * torse * 0.4;
    return this.#regarderPres(image, { x: s > 0 ? Math.min(bord - h * 0.05, l - h * 0.85) : Math.max(bord - h * 0.95, -h * 0.15), y: 0, l: h },
      s > 0 ? bord : 0, s > 0 ? l : bord);
  }

  #retenir(trouves, t) {
    const absents = this.memoire.filter(m => t - m.t < MEMOIRE && !trouves.some(c => memes(c, m)));
    this.memoire = [...trouves.map(({ x, y, torse }) => ({ x, y, torse, t })), ...absents].slice(0, 2);
  }
}
