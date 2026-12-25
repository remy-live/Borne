// Caméra et détection. Traduit l'image de la webcam en points de la scène, vue en miroir.
const NOMS = {
  nez: 0, oeilG: 2, oeilD: 5, oreilleG: 7, oreilleD: 8, epauleG: 11, epauleD: 12, coudeG: 13, coudeD: 14, poignetG: 15, poignetD: 16,
  hancheG: 23, hancheD: 24, genouG: 25, genouD: 26, chevilleG: 27, chevilleD: 28
};
const INDEX = { mainG: [15, 19], mainD: [16, 20] };
const CORPS_TOUTES_LES = 6;  // en jeu de visage sans détourage, le corps ne sert qu'à retrouver les têtes
const DECOUPE_VIEILLE = 1200; // ms : au-delà, on remontre l'image normale
const TROP_LONG = 6000;      // ms sans réponse avant de relancer la détection

export class Vision {
  constructor({ scene, equipe, video }) {
    Object.assign(this, { scene, equipe, video });
    this.etat = 'eteinte'; // eteinte, camera, modeles, prete, erreur
    this.message = '';
    this.charge = 0;          // part du moteur de détection déjà téléchargée
    this.stats = { parSeconde: 0, msCorps: 0, msVisages: 0, msDecoupe: 0, retard: 0, calcul: '', vus: 0, dePres: 0 };
    this.decoupe = null;      // les joueurs détourés, sur fond transparent
    this.decoupeLe = -1e9;
    this.dernierTemps = -1;
    this.numero = 0;
    this.occupeeDepuis = 0;
    this.recus = [];
  }

  allumer(camera) { return this.#demarrer(() => this.#ouvrirCamera(camera)); }

  // Pour le debug : une vidéo filmée remplace la caméra et tourne en boucle
  rejouer(fichier) {
    return this.#demarrer(async () => {
      this.#fermer();
      this.video.src = URL.createObjectURL(fichier);
      this.video.loop = true;
      await this.video.play();
    });
  }

  #fermer() {
    this.video.srcObject?.getTracks().forEach(p => { p.onended = null; p.stop(); });
    this.video.srcObject = null;
    if (this.video.src) { URL.revokeObjectURL(this.video.src); this.video.removeAttribute('src'); }
  }

  async #demarrer(ouvrir) {
    this.etat = 'camera';
    try {
      await ouvrir();
      this.etat = 'modeles';
      if (!this.travailleur) await this.#lancerDetection();
      this.etat = 'prete';
    } catch (e) {
      this.etat = 'erreur';
      this.message = {
        NotAllowedError: 'La caméra est refusée. Autorise-la dans le navigateur, et dans les réglages de confidentialité de l’ordinateur.',
        NotFoundError: 'Aucune caméra trouvée. Branche-la, la borne la prendra toute seule.',
        NotReadableError: 'La caméra est déjà utilisée par une autre application.'
      }[e.name] ?? `La détection n'a pas démarré : ${e.message}`;
    }
  }

  async #ouvrirCamera(camera) {
    this.#fermer();
    const demande = id => navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, ...(id && { deviceId: { exact: id } }) }
    });
    // La webcam choisie peut avoir été débranchée : on prend alors celle qui reste
    const flux = await demande(camera).catch(e => {
      if (camera && e.name !== 'NotAllowedError') return demande('');
      throw e;
    });
    this.video.srcObject = flux;
    await this.video.play();
    flux.getVideoTracks()[0].onended = () => { this.etat = 'erreur'; this.message = 'La caméra a été débranchée.'; };
  }

  #lancerDetection() {
    this.travailleur?.terminate();
    this.occupeeDepuis = 0;
    return new Promise((ok, rate) => {
      // Lancé depuis un blob, le processus hérite de la règle de sécurité de index.html : lui non plus ne parle à personne
      const depart = `import ${JSON.stringify(new URL('./vision.worker.js', import.meta.url).href)};`;
      const lien = URL.createObjectURL(new Blob([depart], { type: 'text/javascript' }));
      const w = this.travailleur = new Worker(lien, { type: 'module' });
      const echec = message => { this.travailleur = null; w.terminate(); rate(new Error(message)); };
      w.onerror = e => echec(e.message || 'fichiers de détection introuvables');
      w.onmessage = ({ data }) => {
        if (data.type === 'erreur') return echec(data.message);
        if (data.type === 'charge') this.charge = data.part;
        if (data.type === 'pret') { URL.revokeObjectURL(lien); this.stats.calcul = data.calcul; w.onmessage = m => this.#recevoir(m.data); ok(); }
      };
      w.postMessage({ type: 'demarrer' });
    });
  }

  get utilisable() { return this.video.videoWidth > 0; }

  // Rectangle de la vidéo dans la scène : elle remplit l'écran, quitte à dépasser un peu
  get cadre() {
    const { L, H } = this.scene, { videoWidth: l, videoHeight: h } = this.video, e = Math.max(L / l, H / h);
    return { x: (L - l * e) / 2, y: (H - h * e) / 2, l: l * e, h: h * e };
  }

  // Sans découpe récente alors que quelqu'un est là, mieux vaut l'image normale qu'un décor vide
  detourageFiable(t) { return t - this.decoupeLe < DECOUPE_VIEILLE || this.equipe.presents(t).length === 0; }

  dessiner(c, image = this.video) {
    const k = this.cadre;
    c.save();
    c.translate(this.scene.L, 0);
    c.scale(-1, 1);
    c.drawImage(image, k.x, k.y, k.l, k.h);
    c.restore();
  }

  dessinerJoueurs(c, t) { if (this.decoupe && t - this.decoupeLe < DECOUPE_VIEILLE) this.dessiner(c, this.decoupe); }

  // Envoie la dernière image si la précédente est traitée : jamais de file d'attente, donc peu de retard
  // aDeux : on attend deux joueurs, il faut insister si l'un d'eux manque
  chercher(t, { visages, decouper, contour, aDeux }) {
    if (this.etat !== 'prete') return;
    if (this.occupeeDepuis) {
      if (t - this.occupeeDepuis > TROP_LONG) {
        this.etat = 'modeles';
        this.#lancerDetection().then(() => { this.etat = 'prete'; }, e => { this.etat = 'erreur'; this.message = e.message; });
      }
      return;
    }
    if (this.video.readyState < 2 || this.video.currentTime === this.dernierTemps) return;
    this.dernierTemps = this.video.currentTime;
    this.occupeeDepuis = t;
    const chercherCorps = !visages || decouper || this.numero++ % CORPS_TOUTES_LES === 0;
    const tetes = visages ? this.equipe.joueurs.map(j => this.#tete(j, t)) : [];
    createImageBitmap(this.video).then(
      image => this.travailleur.postMessage({ type: 'image', image, t, chercherCorps, tetes, decouper, contour, aDeux }, [image]),
      () => { this.occupeeDepuis = 0; });
  }

  // Carré à regarder autour de la tête, en fractions de l'image non retournée
  #tete(j, t) {
    const k = this.cadre;
    let x, y, cote;
    if (j.visageVisible(t - 400)) { // le visage déjà trouvé guide la suite
      const v = j.visageBrut;
      ({ x, y } = v);
      y += v.hauteur * 0.15;
      cote = v.hauteur * 2.4;
    } else if (j.corpsBrut && j.vuCorps > t - 1000) {
      ({ x, y } = j.corpsBrut.nez);
      cote = j.torse * 1.05;
    } else return null;
    return { x: 1 - (x - k.x) / k.l, y: (y - k.y) / k.h, cote: cote / k.h };
  }

  #recevoir(r) {
    const t = performance.now(), k = this.cadre, s = this.stats;
    this.occupeeDepuis = 0;
    if (r.erreur) console.warn('Détection :', r.erreur);
    const placer = p => ({ x: k.x + (1 - p.x) * k.l, y: k.y + p.y * k.h, v: p.v });
    if (r.corps) {
      this.equipe.recevoir(r.corps.map(points => {
        const corps = {};
        for (const [nom, i] of Object.entries(NOMS)) corps[nom] = placer(points[i]);
        for (const [nom, [poignet, index]] of Object.entries(INDEX)) {
          const a = placer(points[poignet]), b = placer(points[index]);
          corps[nom] = { x: a.x * 0.4 + b.x * 0.6, y: a.y * 0.4 + b.y * 0.6, v: a.v };
        }
        return corps;
      }), t);
      s.msCorps = s.msCorps * 0.9 + r.msCorps * 0.1;
      s.vus = s.vus * 0.95 + r.corps.length * 0.05;       // corps par image, en moyenne
      s.dePres = s.dePres * 0.95 + (r.dePres ? 0.05 : 0); // part des images où le second a été rattrapé
    }
    if (r.decoupe) {
      this.decoupe?.close();
      this.decoupe = r.decoupe;
      this.decoupeLe = t;
    }
    s.msDecoupe = s.msDecoupe * 0.9 + r.msDecoupe * 0.1;
    r.visages.forEach((v, i) => {
      if (!v) return;
      const { expressions, ...points } = v;
      for (const nom in points) points[nom] = placer(points[nom]);
      this.equipe.joueurs[i].recevoirVisage({ ...points, expressions }, t);
    });
    s.msVisages = s.msVisages * 0.9 + r.msVisages * 0.1;
    s.retard = s.retard * 0.9 + (t - r.t) * 0.1;
    this.recus = this.recus.filter(x => x > t - 1000);
    this.recus.push(t);
    s.parSeconde = this.recus.length;
  }
}
