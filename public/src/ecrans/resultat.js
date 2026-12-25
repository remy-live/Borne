import { CREME, Eclats, POLICE, forme, ovale, texte } from '../dessin/outils.js';
import { medaillon } from '../dessin/pantin.js';
import { reglages } from '../reglages.js';
import { Gestes } from '../noyau/gestes.js';
import { hasard } from '../noyau/maths.js';
import { stockage } from '../noyau/stockage.js';
import { IDENTITES } from '../noyau/joueurs.js';
import { consigneBalayer, consigneLever, polaroid, voile } from './commun.js';

const RETOUR = 25; // secondes avant de revenir au menu
const CLE = 'borne.records';

// Records du jour, gardés sur la machine
function record(id, score) {
  const jour = new Date().toDateString();
  let tout = {};
  try { tout = JSON.parse(localStorage.getItem(CLE)) ?? {}; } catch { /* rien d'enregistré */ }
  if (tout.jour !== jour) tout = { jour };
  const ancien = tout[id] ?? 0;
  if (score > ancien) {
    tout[id] = score;
    try { localStorage.setItem(CLE, JSON.stringify(tout)); } catch { /* navigation privée */ }
  }
  return { battu: score > ancien, valeur: Math.max(score, ancien) };
}

export class EcranResultat {
  constructor(borne, partie) { Object.assign(this, { borne, partie, jeu: partie.jeu }); }

  entrer() {
    const { partie, borne } = this, { joueurs, jeu, regles } = partie, u = jeu.unite ? ` ${jeu.unite}` : '';
    this.temps = 0;
    this.gestes = new Gestes();
    this.eclats = new Eclats();
    const meilleur = Math.max(...joueurs.map(j => j.score)), r = record(jeu.id, meilleur), adversaire = regles.adversaire;
    this.vainqueurs = joueurs.filter(j => j.score === meilleur);
    if (regles.bilan) Object.assign(this, regles.bilan);
    else if (joueurs.length === 2) {
      this.titre = this.vainqueurs.length === 2 ? 'Égalité parfaite !' : `${this.vainqueurs[0].nom} gagne !`;
      this.detail = joueurs.map(j => `${j.nom} ${j.score}${u}`).join('   ');
    } else if (adversaire) {
      const [a, b] = [meilleur, adversaire.score];
      this.titre = a > b ? 'Tu as battu la borne !' : a < b ? 'La borne gagne !' : 'Égalité parfaite !';
      this.detail = `Toi ${a}   ${adversaire.nom} ${b}`;
      if (a < b) this.vainqueurs = [];
    } else {
      this.titre = `${meilleur}${u || (meilleur > 1 ? ' points' : ' point')} !`;
      this.detail = r.battu && meilleur ? 'Nouveau record de la soirée' : `Record de la soirée : ${r.valeur}${u}`;
    }
    if (this.vainqueurs.length === 1) borne.bus.annoncer('victoire', { joueur: this.vainqueurs[0] });
    // Chacun à sa place autour du titre. Seule contre un joueur, la borne prend l'autre couleur.
    const borneJoueuse = adversaire && { numero: 1 - joueurs[0].numero, ...IDENTITES[1 - joueurs[0].numero] };
    this.podium = borneJoueuse ? [joueurs[0], borneJoueuse] : joueurs;
    this.couronnes = this.vainqueurs.length ? this.vainqueurs : [borneJoueuse];
    borne.equipe.liberer();
    // Trois photos et la mini-vidéo tiennent mieux que quatre photos
    const { miniVideo, photographe } = borne, film = reglages.miniVideo && miniVideo.pret;
    this.images = photographe.photos.slice(film ? -3 : -4).map(p => () => p.image);
    if (film) { this.images.push(t => miniVideo.image(t)); miniVideo.enregistrer(jeu); }
  }

  avancer(dt, t) {
    this.temps += dt;
    this.eclats.avancer(dt);
    if (this.vainqueurs.length && this.temps < 4 && Math.random() < dt * 9) {
      const { L, H } = this.borne.scene;
      this.eclats.jeter(hasard(0, L), hasard(0, H * 0.4), ['#ffc43d', '#f0453a', '#38c6d9', '#fffaf0', '#7ed957'], { nombre: 16, force: 420, taille: 11 });
    }
    const geste = this.temps > 1.5 && this.gestes.lire(this.borne.equipe.meneur(t), t, dt);
    if (geste) this.commander(geste);
    else if (this.temps > RETOUR) this.borne.menu();
  }

  commander(ordre) {
    if (ordre === 'valider') this.borne.placer(this.partie.jeu);
    else if (ordre === 'suivant' || ordre === 'precedent') this.borne.menu(ordre);
  }

  cliquer({ x, y }) {
    if (y > 760) this.commander(x > this.borne.scene.L / 2 ? 'valider' : 'suivant');
    else if (y > 300 && stockage.enLigne) stockage.enregistrerPhotos().catch(e => console.warn('Photos :', e.message));
  }

  // En ligne, les photos ne sont que dans la page : c'est au joueur de les garder
  get #sortDesPhotos() {
    if (!stockage.enLigne) return 'Tes photos sont dans l’album de la soirée';
    const n = stockage.photos.length;
    return n ? `Clique ici pour garder ${n > 1 ? `tes ${n} photos` : 'ta photo'}` : 'Tes photos sont enregistrées';
  }

  // Portrait d'un joueur. Le vainqueur porte la couronne et saute de joie.
  #portrait(c, j, x, y, r, t) {
    const gagne = this.couronnes.includes(j);
    if (gagne) y -= Math.abs(Math.sin(t / 220)) * r * 0.19; else r *= 0.8;
    medaillon(c, j, this.jeu, x, y, r, gagne ? { sourire: 1.2, ouverture: 0.4 } : { sourire: 0.3 });
    if (!gagne) return;
    const h = y - r * 1.02, l = r * 0.62;
    forme(c, '#ffc43d', () => { c.moveTo(x - l, h); c.lineTo(x - l * 1.12, h - r * 0.62); c.lineTo(x - l * 0.5, h - r * 0.3); c.lineTo(x, h - r * 0.74); c.lineTo(x + l * 0.5, h - r * 0.3); c.lineTo(x + l * 1.12, h - r * 0.62); c.lineTo(x + l, h); });
    for (const [dx, dy, couleur] of [[-1.12, 0.62, '#f0453a'], [0, 0.74, '#38c6d9'], [1.12, 0.62, '#f0453a']]) ovale(c, couleur, x + dx * l, h - dy * r, r * 0.08);
  }

  dessiner(c, t) {
    const { L, H } = this.borne.scene, { photos } = this.borne.photographe, { images, jeu } = this, { theme } = jeu;
    voile(c, L, H, 0.72, theme.teinte);
    c.font = `800 88px ${POLICE}`;
    const l = Math.min(L * 0.7, c.measureText(this.titre).width);
    texte(c, this.titre, L / 2, 160, 88, { couleur: theme.accent, largeur: L * 0.7 });
    this.podium.forEach((j, i) => this.#portrait(c, j, L / 2 + (i ? 1 : -1) * (l / 2 + 112), 172, 74, t));
    texte(c, this.detail, L / 2, 240, 46);
    if (images.length) {
      const place = Math.min((L - 120) / images.length, 460), largeur = Math.min(place * 0.9, 420);
      images.forEach((image, i) => {
        const k = Math.min(1, Math.max(0, (this.temps - 0.25 - i * 0.22) * 4)), x = L / 2 + (i - (images.length - 1) / 2) * place;
        c.globalAlpha = k;
        polaroid(c, image(t), x, 510 + (1 - k) * 130, largeur, [-0.05, 0.035, -0.025, 0.05][i % 4]);
        c.globalAlpha = 1;
      });
      const perdues = photos.some(p => p.rangee === false);
      texte(c, perdues ? 'Certaines photos n’ont pas pu être rangées' : this.#sortDesPhotos, L / 2, 712, 30, { graisse: 600, couleur: perdues ? '#ff9c8f' : CREME });
    } else this.#portrait(c, this.couronnes[0], L / 2, 555, 140, t);
    this.eclats.dessiner(c);
    consigneBalayer(c, L / 2 - 262, 818, 'pour un autre jeu', t, theme);
    consigneLever(c, L / 2 + 262, 818, 'pour rejouer', t, theme, this.gestes.progression);
  }
}
