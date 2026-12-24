// Panneau de debug (touche D) : mesures en direct, joueurs simulés, lancement direct, réglages.
import { JEUX } from './jeux/index.js';
import { reglages, regler } from './reglages.js';
import { AMBRE, ovale, trait } from './dessin/outils.js';
import { enregistrerPose } from './noyau/poses.js';
import { mesurerPose } from './noyau/squelette.js';

const LIAISONS = [['epauleG', 'epauleD'], ['hancheG', 'hancheD'], ['epauleG', 'hancheG'], ['epauleD', 'hancheD'],
  ['epauleG', 'coudeG'], ['coudeG', 'poignetG'], ['epauleD', 'coudeD'], ['coudeD', 'poignetD'],
  ['hancheG', 'genouG'], ['genouG', 'chevilleG'], ['hancheD', 'genouD'], ['genouD', 'chevilleD']];
const JOURNAL = 14, LARGEUR = 390;

const HTML = `
<header><h2>Debug</h2><button id="d-fermer" title="Fermer (D)">Fermer</button></header>
<section><h3>Mesures</h3><pre id="d-mesures"></pre></section>
<section><h3>Joueurs</h3>
  <label>Source <select id="d-source"><option value="camera">Caméra</option><option value="souris">Souris et clavier</option><option value="robots">Robots</option></select></label>
  <label>Joueurs simulés <select id="d-simules"><option>1</option><option selected>2</option></select></label>
  <p class="aide">Souris : elle guide la main droite (Maj bloque la gauche). Clic : ouvrir la bouche. Bas : s’accroupir. Haut : sauter. R maintenu : le robot joue à ta place.</p>
  <pre id="d-joueurs"></pre>
  <label><input type="checkbox" id="d-squelette"> Afficher le squelette</label></section>
<section><h3>Partie</h3>
  <label>Jeu <select id="d-jeu"></select></label>
  <div class="boutons"><button id="d-lancer">Lancer tout de suite</button><button id="d-placer">Avec placement</button><button id="d-finir">Terminer</button><button id="d-menu">Menu</button><button id="d-photo">Photo</button></div>
  <label>Vitesse <select id="d-vitesse"><option value="0.25">x 0,25</option><option value="0.5">x 0,5</option><option value="1" selected>x 1</option><option value="3">x 3</option></select></label>
  <label>Durée des parties <select id="d-duree"><option value="0.25">x 0,25</option><option value="0.5">x 0,5</option><option value="1">normale</option><option value="1.5">x 1,5</option></select></label></section>
<section><h3>Réglages</h3>
  <label>Titre de la soirée <input type="text" id="d-titre" maxlength="60"></label>
  <label>Caméra <select id="d-camera"></select></label>
  <label>Rejouer une vidéo <input type="file" id="d-video" accept="video/*"></label>
  <label>Volume <input type="range" id="d-volume" min="0" max="1" step="0.05"></label>
  <label>Opacité du masque <input type="range" id="d-transparence" min="0.2" max="1" step="0.05"></label>
  <label>Ouverture de bouche <input type="range" id="d-seuil" min="0.05" max="0.2" step="0.01"></label></section>
<section><h3>Enregistrer une pose</h3>
  <label>Nom <input type="text" id="d-pose-nom" maxlength="30"></label>
  <label><input type="checkbox" id="d-pose-yoga" checked> Yoga</label> <label><input type="checkbox" id="d-pose-mur" checked> Mur</label>
  <div class="boutons"><button id="d-pose">Enregistrer dans 5 s</button></div><p class="aide" id="d-pose-etat"></p></section>
<section><h3>Annonces</h3><pre id="d-journal"></pre></section>`;

export class Debug {
  constructor(borne) {
    this.borne = borne;
    this.ouvert = false;
    this.squelette = false;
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
    $('source').onchange = $('simules').onchange = () => { borne.simuler($('source').value, Number($('simules').value)); if (borne.partie) borne.menu(); };
    $('squelette').onchange = e => { this.squelette = e.target.checked; };
    $('lancer').onclick = () => { if (!borne.lancerDirect(jeu())) this.#ecrire('Personne devant la caméra : choisis « Souris » ou « Robots ».'); };
    $('placer').onclick = () => borne.placer(jeu());
    $('finir').onclick = () => { if (borne.partie) borne.conclure(borne.partie); };
    $('menu').onclick = () => borne.menu();
    $('photo').onclick = () => borne.bus.annoncer('photo', { manuelle: true });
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
    if (visage) { m.xVoulu = souris.x; return true; }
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
      `Calcul      corps ${s.msCorps.toFixed(0)} ms, visages ${s.msVisages.toFixed(0)} ms (${s.calcul || 'pas prêt'})`,
      `Retard      ${s.retard.toFixed(0)} ms`,
      `Caméra      ${vision.etat}${video.videoWidth ? `, ${video.videoWidth} x ${video.videoHeight}` : ''}`,
      ...(vision.etat === 'erreur' ? [vision.message] : []),
      `Écran       ${ecran.constructor.name.replace('Ecran', '')}, ${scene.canvas.width} x ${scene.canvas.height}`,
      ...(partie ? [`Partie      ${partie.jeu.id}, ${partie.temps.toFixed(1)} / ${partie.duree} s`] : [])
    ].join('\n');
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

  dessiner(c, t) {
    if (!this.squelette) return;
    for (const j of this.borne.equipe.presents(t)) {
      if (j.corpsBrut) {
        const p = j.corpsBrut;
        for (const [a, b] of LIAISONS) { c.globalAlpha = Math.min(p[a].v, p[b].v) > 0.5 ? 1 : 0.3; trait(c, j.clair, 5, [p[a], p[b]]); }
        c.globalAlpha = 1;
        for (const q of Object.values(p)) ovale(c, AMBRE, q.x, q.y, 7);
        if (j.repere) trait(c, '#fff', 3, [{ x: p.epauleG.x - 60, y: j.repere.epaules }, { x: p.epauleD.x + 60, y: j.repere.epaules }]);
      }
      if (j.visageVisible(t)) {
        const v = j.visageBrut;
        c.strokeStyle = AMBRE; c.lineWidth = 4;
        c.strokeRect(v.x - v.hauteur * 0.6, v.y - v.hauteur * 0.55, v.hauteur * 1.2, v.hauteur * 1.4);
      }
    }
  }
}
