// Panneau de debug (touche D) : mesures en direct, joueurs simulés, lancement direct, réglages.
import { JEUX } from './jeux/index.js';
import { reglages, regler } from './reglages.js';
import { AMBRE, ovale, trait } from './dessin/outils.js';
import { contenu, enregistrerContenu } from './noyau/contenu.js';
import { enregistrerPose } from './noyau/poses.js';
import { stockage } from './noyau/stockage.js';
import { mesurerPose } from './noyau/squelette.js';

const LIAISONS = [['epauleG', 'epauleD'], ['hancheG', 'hancheD'], ['epauleG', 'hancheG'], ['epauleD', 'hancheD'],
  ['epauleG', 'coudeG'], ['coudeG', 'poignetG'], ['epauleD', 'coudeD'], ['coudeD', 'poignetD'],
  ['hancheG', 'genouG'], ['genouG', 'chevilleG'], ['hancheD', 'genouD'], ['genouD', 'chevilleD']];
const JOURNAL = 14, LARGEUR = 390;

const interrupteur = (nom, mot) => `<label><input type="checkbox" data-reglage="${nom}"> ${mot}</label>`;

const HTML = `
<header><h2>Debug</h2><button id="d-copier" title="Copie les mesures, l'état et le journal, à coller dans un message">Copier le rapport</button><button id="d-fermer" title="Fermer (D)">Fermer</button></header>
<details open><summary>Mesures</summary><p class="alerte" id="d-alerte" hidden></p><pre id="d-mesures"></pre></details>
<details open><summary>Partie</summary>
  <label>Jeu <select id="d-jeu"></select></label>
  <div class="boutons"><button id="d-lancer">Lancer tout de suite</button><button id="d-placer">Avec placement</button><button id="d-menu">Menu</button><button id="d-finir">Terminer</button></div>
  <div class="boutons"><button id="d-photo">Photo</button><button id="d-fort">Temps fort</button><button id="d-avancer">+ 10 s</button><button id="d-point0">+1 Rouge</button><button id="d-point1">+1 Bleu</button></div>
  <label>Vitesse <select id="d-vitesse"><option value="0.25">x 0,25</option><option value="0.5">x 0,5</option><option value="1" selected>x 1</option><option value="3">x 3</option></select></label>
  <label>Durée des parties <select id="d-duree"><option value="0.25">x 0,25</option><option value="0.5">x 0,5</option><option value="1">normale</option><option value="1.5">x 1,5</option></select></label>
  <h4>État du jeu</h4><pre id="d-etat"></pre></details>
<details open><summary>Joueurs</summary>
  <label>Source <select id="d-source"><option value="camera">Caméra</option><option value="souris">Souris et clavier</option><option value="robots">Robots</option></select></label>
  <label>Joueurs simulés <select id="d-simules"><option>1</option><option selected>2</option></select></label>
  <p class="aide">Souris : elle guide la main droite (Maj bloque la gauche). Clic : ouvrir la bouche. S : sourire. Bas : s’accroupir. Haut : sauter. R maintenu : le robot joue à ta place.</p>
  <label><input type="checkbox" id="d-squelette"> Squelette, tête et repère debout</label>
  <pre id="d-joueurs"></pre></details>
<details open><summary>Effets</summary>
  ${interrupteur('detourage', 'Poser les joueurs dans le décor')}
  ${interrupteur('contour', 'Liseré blanc autour des joueurs')}
  ${interrupteur('accessoires', 'Chapeaux et lunettes')}
  ${interrupteur('ralenti', 'Ralenti et zoom sur les temps forts')}
  ${interrupteur('versus', 'Écran « Rouge contre Bleu »')}
  ${interrupteur('miniVideo', 'Mini-vidéo de fin')}
  <label><input type="checkbox" id="d-voir-decoupe"> Montrer la découpe seule, sur fond vert</label></details>
<details><summary>Caméra et réglages</summary>
  <label>Titre de la soirée <input type="text" id="d-titre" maxlength="60"></label>
  <label>Caméra <select id="d-camera"></select></label>
  <label>Rejouer une vidéo <input type="file" id="d-video" accept="video/*"></label>
  <label>Volume <input type="range" id="d-volume" min="0" max="1" step="0.05"></label>
  <label>Opacité du masque <input type="range" id="d-transparence" min="0.2" max="1" step="0.05"></label>
  <label>Ouverture de bouche <input type="range" id="d-seuil" min="0.05" max="0.2" step="0.01"></label></details>
<details><summary>Jeux au menu</summary><p class="aide">Décoche ceux qui ne vont pas avec la fête.</p><div id="d-jeux"></div></details>
<details><summary>Questions et blagues</summary>
  <label>Texte <select id="d-texte-nom"><option value="questions">Qui de nous deux ?</option><option value="blagues">Ne ris pas !</option></select></label>
  <p class="aide" id="d-texte-aide"></p><textarea id="d-texte" rows="9" spellcheck="true"></textarea>
  <div class="boutons"><button id="d-texte-garder">Enregistrer</button><button id="d-texte-origine">Revenir à l’origine</button></div><p class="aide" id="d-texte-etat"></p></details>
<details><summary>Morceau du disco</summary>
  <label>Fichier <input type="file" id="d-morceau" accept="audio/*"></label>
  <label>Tempo <input type="number" id="d-tempo" min="60" max="200" step="0.1"></label>
  <label>Premier temps (s) <input type="number" id="d-depart" min="0" max="60" step="0.01"></label>
  <div class="boutons"><button id="d-ecouter">Écouter</button><button id="d-taper">Taper le tempo</button><button id="d-morceau-non">Rythme de la borne</button></div><p class="aide" id="d-morceau-etat"></p></details>
<details><summary>Enregistrer une pose</summary>
  <label>Nom <input type="text" id="d-pose-nom" maxlength="30"></label>
  <label><input type="checkbox" id="d-pose-yoga" checked> Yoga</label> <label><input type="checkbox" id="d-pose-mur" checked> Mur</label>
  <div class="boutons"><button id="d-pose">Enregistrer dans 5 s</button></div><p class="aide" id="d-pose-etat"></p></details>
<details open><summary>Annonces</summary><p class="aide">Ce que recevra l’Arduino des lumières.</p><pre id="d-journal"></pre></details>`;

const AIDES = {
  questions: 'Une question par ligne. Mets les vôtres : « Qui a fait le premier pas ? »',
  blagues: 'Une blague par ligne : la question, une barre droite |, puis la chute.'
};

export class Debug {
  constructor(borne) {
    this.borne = borne;
    this.ouvert = false;
    this.squelette = false;
    this.voirDecoupe = false;
    this.frappes = []; // instants où l'on tape le tempo
    this.souris = { x: 0, y: 0, appui: false };
    this.touches = new Set();
    this.elan = 0;
    this.lignes = [];
    this.rendu = { images: 0, depuis: performance.now(), parSeconde: 0, pire: 0 };
    this.panneau = document.createElement('aside');
    this.panneau.id = 'debug';
    this.panneau.hidden = true;
    this.panneau.innerHTML = HTML;
    document.body.append(this.panneau);
    this.#brancher();
    borne.pilote = (m, j, b, dt) => this.#piloter(m, j, b, dt);
    borne.bus.ecouter('*', (detail, nom) => this.#noter(nom, detail));
  }

  $(id) { return this.panneau.querySelector(`#d-${id}`); }

  basculer(ouvert = !this.ouvert) {
    this.ouvert = ouvert;
    this.panneau.hidden = !ouvert;
    document.body.classList.toggle('en-debug', ouvert);
    this.#cadrer();
    if (ouvert) this.#listerCameras();
  }

  // La scène se réduit à côté du panneau, sans changer de forme
  #cadrer() {
    this.borne.scene.canvas.style.transform = this.ouvert ? `scale(${Math.max(0.3, 1 - LARGEUR / innerWidth)})` : '';
  }

  #brancher() {
    const { borne } = this, $ = id => this.$(id);
    const jeu = () => JEUX.find(j => j.id === $('jeu').value);
    $('jeu').append(...JEUX.map(j => new Option(j.nom, j.id)));
    $('fermer').onclick = () => this.basculer(false);
    $('source').onchange = $('simules').onchange = () => this.simuler($('source').value, Number($('simules').value));
    $('squelette').onchange = e => { this.squelette = e.target.checked; };
    $('lancer').onclick = () => { if (!borne.lancerDirect(jeu())) this.#ecrire('Personne devant la caméra : choisis « Souris » ou « Robots ».'); };
    $('placer').onclick = () => borne.placer(jeu());
    $('finir').onclick = () => { if (borne.partie) borne.conclure(borne.partie); };
    $('menu').onclick = () => borne.menu();
    $('photo').onclick = () => borne.bus.annoncer('photo', { manuelle: true });
    $('fort').onclick = () => { if (borne.partie) { borne.photographe.recommencer(); borne.partie.tempsFort(borne.partie.joueurs[0]); } };
    $('avancer').onclick = () => { if (borne.partie) borne.partie.temps = Math.min(borne.partie.duree, borne.partie.temps + 10); };
    for (const i of [0, 1]) $(`point${i}`).onclick = () => { const j = borne.partie?.joueurs.find(q => q.numero === i); if (j) borne.partie.gagner(j, 1); };
    $('copier').onclick = () => this.#copierRapport();
    for (const e of this.panneau.querySelectorAll('[data-reglage]')) {
      e.checked = reglages[e.dataset.reglage];
      e.onchange = () => regler(e.dataset.reglage, e.checked);
    }
    $('voir-decoupe').onchange = e => { this.voirDecoupe = e.target.checked; };
    this.#brancherJeux();
    this.#brancherTextes();
    this.#brancherMorceau();
    $('vitesse').onchange = e => { borne.vitesse = Number(e.target.value); borne.son.arreterRythme(); };
    $('duree').value = String(reglages.dureePartie);
    $('duree').onchange = e => regler('dureePartie', Number(e.target.value));
    for (const [id, nom] of [['volume', 'volume'], ['transparence', 'transparence'], ['seuil', 'seuilBouche'], ['titre', 'titre']]) {
      $(id).value = reglages[nom];
      $(id).oninput = e => { regler(nom, e.target.type === 'range' ? Number(e.target.value) : e.target.value); borne.son.regler(); };
    }
    $('camera').onchange = e => { regler('camera', e.target.value); borne.vision.allumer(e.target.value); };
    $('video').onchange = e => { if (e.target.files[0]) borne.vision.rejouer(e.target.files[0]); };
    $('pose').onclick = () => this.#capturerPose();
    addEventListener('resize', () => this.#cadrer());
    addEventListener('mousemove', e => Object.assign(this.souris, borne.scene.convertir(e)));
    addEventListener('mousedown', e => { if (e.target === borne.scene.canvas) this.souris.appui = true; });
    addEventListener('mouseup', () => { this.souris.appui = false; });
    addEventListener('keydown', e => this.touches.add(e.code));
    addEventListener('keyup', e => this.touches.delete(e.code));
    addEventListener('blur', () => { this.touches.clear(); this.souris.appui = false; });
  }

  // Joue sans caméra : 'souris' ou 'robots' ; 'camera' y revient
  simuler(source, nombre) {
    const { borne } = this;
    this.$('source').value = source;
    this.$('simules').value = nombre;
    borne.simuler(source, nombre);
    if (borne.partie) borne.menu();
    if (source === 'camera' && borne.vision.etat === 'eteinte') borne.vision.allumer(reglages.camera);
  }

  #brancherJeux() {
    this.$('jeux').append(...JEUX.map(j => {
      const label = document.createElement('label'), e = document.createElement('input');
      e.type = 'checkbox';
      e.checked = !reglages.jeuxCaches.includes(j.id);
      e.onchange = () => regler('jeuxCaches', e.checked ? reglages.jeuxCaches.filter(id => id !== j.id) : [...reglages.jeuxCaches, j.id]);
      label.append(e, ` ${j.nom}`);
      return label;
    }));
  }

  #brancherTextes() {
    const nom = this.$('texte-nom'), zone = this.$('texte'), etat = this.$('texte-etat');
    const montrer = () => { zone.value = contenu(nom.value).join('\n'); this.$('texte-aide').textContent = AIDES[nom.value]; etat.textContent = ''; };
    const garder = async texte => {
      try {
        await enregistrerContenu(nom.value, texte);
        montrer();
        etat.textContent = `${contenu(nom.value).length} lignes, prises en compte à la prochaine partie.`;
      } catch (e) { etat.textContent = `Échec : ${e.message}`; }
    };
    nom.onchange = montrer;
    this.$('texte-garder').onclick = () => garder(zone.value);
    this.$('texte-origine').onclick = () => garder('');
    montrer();
  }

  #brancherMorceau() {
    const { son } = this.borne, $ = id => this.$(id), etat = $('morceau-etat');
    const montrer = mot => { etat.textContent = mot ?? (reglages.morceau ? `Le disco joue « ${reglages.morceau} ».` : 'Le disco joue le rythme de la borne.'); };
    $('tempo').value = reglages.tempo;
    $('depart').value = reglages.departMorceau;
    $('tempo').onchange = e => regler('tempo', Math.min(200, Math.max(60, Number(e.target.value) || 120)));
    $('depart').onchange = e => regler('departMorceau', Math.max(0, Number(e.target.value) || 0));
    $('morceau').onchange = async e => {
      const fichier = e.target.files[0], avant = reglages.morceau;
      if (!fichier) return;
      montrer('Envoi…');
      try {
        await stockage.rangerMorceau(fichier);
        regler('morceau', fichier.name);
        await son.chargerMorceau();
        montrer(`« ${fichier.name} » est chargé. Règle son tempo : lance l’écoute, puis tape en rythme.`);
      } catch (erreur) { regler('morceau', avant); montrer(`Échec : ${erreur.message}`); }
    };
    $('morceau-non').onclick = () => { regler('morceau', ''); son.arreterRythme(); $('morceau').value = ''; montrer(); };
    $('ecouter').onclick = e => {
      const joue = son.lecture !== null || son.boucle !== null;
      if (joue) son.arreterRythme(); else son.lancerRythme(reglages.morceau ? reglages.tempo : 112);
      e.target.textContent = joue ? 'Écouter' : 'Arrêter';
    };
    $('taper').onclick = () => {
      const t = performance.now();
      if (t - this.frappes.at(-1) > 2000) this.frappes = [];
      this.frappes.push(t);
      const n = this.frappes.length;
      if (n < 4) return montrer(`Continue à taper en rythme… ${n}`);
      const tempo = Math.round(600000 * (n - 1) / (t - this.frappes[0])) / 10;
      $('tempo').value = tempo;
      regler('tempo', tempo);
      montrer(`Tempo : ${String(tempo).replace('.', ',')}. Plus tu tapes, plus c’est précis.`);
    };
    montrer();
  }

  async #copierRapport() {
    const texte = ['Mesures', this.$('mesures').textContent, '', 'État du jeu', this.$('etat').textContent, '', 'Joueurs', this.$('joueurs').textContent, '', 'Annonces', this.$('journal').textContent].join('\n');
    const bouton = this.$('copier');
    await navigator.clipboard.writeText(texte).then(() => { bouton.textContent = 'Copié'; }, () => { bouton.textContent = 'Copie refusée'; });
    setTimeout(() => { bouton.textContent = 'Copier le rapport'; }, 1500);
  }

  async #listerCameras() {
    const appareils = await navigator.mediaDevices?.enumerateDevices() ?? [], liste = this.$('camera');
    liste.replaceChildren(new Option('Par défaut', ''), ...appareils.filter(a => a.kind === 'videoinput').map((a, i) => new Option(a.label || `Caméra ${i + 1}`, a.deviceId)));
    liste.value = reglages.camera;
  }

  // La souris et le clavier commandent la première marionnette. Renvoie false pour laisser faire le robot.
  #piloter(m, j, borne, dt) {
    if (this.touches.has('KeyR')) return false;
    const { souris, touches } = this, visage = borne.jeu?.detection === 'visage', auMenu = !borne.partie;
    m.bouche = souris.appui ? 1 : 0;
    m.accroupi = touches.has('ArrowDown') ? 1 : 0;
    this.elan = touches.has('ArrowUp') && !this.haut ? 0.4 : Math.max(0, this.elan - dt);
    this.haut = touches.has('ArrowUp');
    m.saut = Math.sin(Math.min(1, this.elan / 0.4) * Math.PI) * 0.45;
    m.gigote = touches.has('ArrowLeft') || touches.has('ArrowRight') ? 1 : 0;
    if (auMenu && !souris.appui) return true; // au menu, la main ne suit que bouton appuyé
    if (visage) {
      const sourire = touches.has('KeyS') ? 0.9 : 0.1;
      m.expressions = { mouthSmileLeft: sourire, mouthSmileRight: sourire };
      m.xVoulu = souris.x;
      return true;
    }
    if (!j.corps || auMenu && borne.ecran !== borne.accueil) return true;
    const x = j.epaules.x, y = j.epaules.y, ecart = souris.x - x;
    if (Math.abs(ecart) > j.torse * 1.2) m.xVoulu = m.x + (Math.abs(ecart) - j.torse * 1.2) * Math.sign(ecart);
    m.cibleD = { x: souris.x, y: souris.y };
    m.cibleG = touches.has('ShiftLeft') || touches.has('ShiftRight')
      ? { x: x - j.torse * 0.72, y: y + j.torse * 0.3 } : { x: 2 * x - souris.x, y: souris.y };
    if (m.cibleD.x < m.cibleG.x) [m.cibleG, m.cibleD] = [m.cibleD, m.cibleG];
    return true;
  }

  #noter(nom, detail) {
    const d = Object.entries(detail).map(([k, v]) => `${k}=${v?.nom ?? v}`).join(' ');
    this.#ecrire(`${nom} ${d}`);
  }

  #ecrire(ligne) {
    this.lignes.push(`${new Date().toLocaleTimeString('fr-FR')}  ${ligne}`);
    this.lignes = this.lignes.slice(-JOURNAL);
    if (this.ouvert) this.$('journal').textContent = this.lignes.join('\n');
  }

  #capturerPose() {
    const nom = this.$('pose-nom').value.trim(), etat = this.$('pose-etat');
    const jeux = ['yoga', 'mur'].filter(id => this.$(`pose-${id}`).checked);
    if (!nom || !jeux.length) { etat.textContent = 'Donne un nom et choisis au moins un jeu.'; return; }
    let reste = 5;
    const compter = async () => {
      if (reste > 0) { etat.textContent = `Prends la pose… ${reste--}`; setTimeout(compter, 1000); return; }
      const j = this.borne.equipe.meneur(performance.now());
      if (!j) { etat.textContent = 'Personne devant la caméra.'; return; }
      try {
        await enregistrerPose({ nom, jeux, ...mesurerPose(j.corps) });
        etat.textContent = `« ${nom} » est enregistrée et déjà dans le jeu.`;
      } catch (e) { etat.textContent = `Échec : ${e.message}`; }
    };
    compter();
  }

  avancer(t, dtReel) {
    const r = this.rendu;
    r.images++;
    r.pire = Math.max(r.pire, dtReel);
    if (t - r.depuis < 500) return;
    r.parSeconde = Math.round(r.images * 1000 / (t - r.depuis));
    if (this.ouvert) this.#afficher(t);
    Object.assign(r, { images: 0, depuis: t, pire: 0 });
  }

  #afficher(t) {
    const { vision, equipe, scene, ecran, partie, source } = this.borne, s = vision.stats, { video } = vision;
    this.$('mesures').textContent = [
      `Affichage   ${this.rendu.parSeconde} images/s (pire ${Math.round(this.rendu.pire)} ms)`,
      `Détection   ${source === 'camera' ? `${s.parSeconde} par seconde` : 'simulée'}`,
      `Calcul      corps ${s.msCorps.toFixed(0)} ms, visages ${s.msVisages.toFixed(0)} ms, découpe ${s.msDecoupe.toFixed(0)} ms (${s.calcul || 'pas prêt'})`,
      `Détourage   ${!reglages.detourage ? 'coupé' : t - vision.decoupeLe < 1200 ? 'actif' : 'en attente d’une partie'}`,
      `Retard      ${s.retard.toFixed(0)} ms`,
      `Corps vus   ${s.vus.toFixed(1)} par image, second joueur rattrapé ${Math.round(s.dePres * 100)} % du temps`,
      `Caméra      ${vision.etat}${video.videoWidth ? `, ${video.videoWidth} x ${video.videoHeight}` : ''}`,
      ...(vision.etat === 'erreur' ? [vision.message] : []),
      `Écran       ${ecran.constructor.name.replace('Ecran', '')}, ${scene.canvas.width} x ${scene.canvas.height}`,
      ...(partie ? [`Partie      ${partie.jeu.id}, ${partie.temps.toFixed(1)} / ${partie.duree} s`] : [])
    ].join('\n');
    // Trop peu de détections : le détourage est ce qui coûte le plus
    const lent = source === 'camera' && partie && vision.etat === 'prete' && s.parSeconde < 15, alerte = this.$('alerte');
    alerte.hidden = !lent;
    if (lent) alerte.textContent = `Seulement ${s.parSeconde} détections par seconde. ${reglages.detourage ? 'Coupe « Poser les joueurs dans le décor » pour gagner en fluidité.' : 'Ferme les autres applications ou baisse la résolution de la caméra.'}`;
    this.$('etat').textContent = this.#etatDuJeu(partie, ecran);
    this.$('joueurs').textContent = equipe.joueurs.map(j => {
      if (!j.present(t)) return `${j.nom} : absent`;
      const lignes = [`${j.nom} : score ${j.score}`];
      if (j.corps) lignes.push(`  torse ${j.torse.toFixed(0)}, hauteur ${j.hauteur.toFixed(2)}, agitation ${j.agitation.toFixed(2)}${j.mainsLevees ? ', bras levés' : ''}`);
      if (j.visageVisible(t)) {
        const fortes = Object.entries(j.visage.expressions).filter(([n]) => n !== '_neutral').sort((a, b) => b[1] - a[1]).slice(0, 3);
        lignes.push(`  bouche ${j.visage.ouverture.toFixed(3)}`, `  ${fortes.map(([n, v]) => `${n} ${v.toFixed(2)}`).join(', ')}`);
      }
      return lignes.join('\n');
    }).join('\n');
    this.$('journal').textContent = this.lignes.join('\n');
  }

  // Tous les champs simples des règles en cours, sans que les jeux aient à s'en occuper
  #etatDuJeu(partie, ecran) {
    if (!partie) return 'aucune partie';
    const court = v => (typeof v === 'number' ? (Number.isInteger(v) ? v : v.toFixed(2)) : v);
    const lignes = Object.entries(partie.regles).flatMap(([nom, v]) => {
      if (['number', 'string', 'boolean'].includes(typeof v)) return `${nom} : ${court(v)}`;
      if (Array.isArray(v)) return `${nom} : ${v.length} élément${v.length > 1 ? 's' : ''}`;
      if (v instanceof Map) return [...v].filter(([j]) => j?.nom).map(([j, e]) => `${nom} ${j.nom} : ${typeof e === 'object' && e ? Object.entries(e).filter(([, x]) => ['number', 'boolean', 'string'].includes(typeof x)).map(([k, x]) => `${k} ${court(x)}`).join(', ') : court(e)}`);
      return [];
    });
    if (ecran.fort) lignes.unshift('temps fort en cours');
    return lignes.join('\n');
  }

  dessiner(c, t) {
    const { vision, scene } = this.borne;
    if (this.voirDecoupe && this.borne.source === 'camera') {
      c.fillStyle = '#12b45a';
      c.fillRect(0, 0, scene.L, scene.H);
      vision.dessinerJoueurs(c, t);
    }
    if (!this.squelette) return;
    for (const j of this.borne.equipe.presents(t)) {
      if (j.corpsBrut) {
        const p = j.corpsBrut;
        for (const [a, b] of LIAISONS) { c.globalAlpha = Math.min(p[a].v, p[b].v) > 0.5 ? 1 : 0.3; trait(c, j.clair, 5, [p[a], p[b]]); }
        c.globalAlpha = 1;
        for (const q of Object.values(p)) ovale(c, AMBRE, q.x, q.y, 7);
        if (j.repere) trait(c, '#fff', 3, [{ x: p.epauleG.x - 60, y: j.repere.epaules }, { x: p.epauleD.x + 60, y: j.repere.epaules }]);
      }
      const tete = j.tete(t);
      if (tete) { // repère qui porte les accessoires
        c.strokeStyle = '#38c6d9'; c.lineWidth = 4;
        c.beginPath(); c.arc(tete.x, tete.y, tete.taille, tete.angle, tete.angle + Math.PI * 2); c.lineTo(tete.x, tete.y); c.stroke();
      }
      if (j.visageVisible(t)) {
        const v = j.visageBrut;
        c.strokeStyle = AMBRE; c.lineWidth = 4;
        c.strokeRect(v.x - v.hauteur * 0.6, v.y - v.hauteur * 0.55, v.hauteur * 1.2, v.hauteur * 1.4);
      }
    }
  }
}
