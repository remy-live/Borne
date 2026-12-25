// Où la borne range ses photos, ses textes, ses poses et le morceau du disco.
// Pendant une fête, son petit serveur les écrit dans des dossiers. En ligne, il n'y a pas de serveur :
// tout reste dans le navigateur du joueur, qui enregistre lui-même ses photos.
import { archiver } from './archive.js';

const RACINE = new URL('../../', import.meta.url); // le dossier public, où que la borne soit hébergée
const lien = chemin => new URL(chemin, RACINE);

async function lire(chemin) {
  const r = await fetch(lien(chemin));
  if (!r.ok) throw new Error(`${chemin} est introuvable`);
  return r;
}

class Serveur {
  enLigne = false;

  async #envoyer(chemin, corps) {
    const r = await fetch(lien(`api/${chemin}`), { method: 'POST', body: corps });
    if (!r.ok) throw new Error((await r.json()).erreur);
  }

  async poses() { return (await lire('poses.json')).json(); }
  rangerPose(pose) { return this.#envoyer('poses', JSON.stringify(pose)); }
  async texte(nom) { return (await lire(`api/contenu/${nom}`)).text(); }
  rangerTexte(nom, texte) { return this.#envoyer(`contenu/${nom}`, texte); }
  async morceau() { return (await lire('musique/disco')).arrayBuffer(); }
  rangerMorceau(fichier) { return this.#envoyer('musique', fichier); }
  rangerPhoto(image, jeu) { return this.#envoyer(`photos?jeu=${encodeURIComponent(jeu.id)}`, image); }
}

class Navigateur {
  enLigne = true;
  photos = []; // celles que le joueur n'a pas encore enregistrées

  #lireLocal(cle) { try { return JSON.parse(localStorage.getItem(`borne.${cle}`)); } catch { return null; } }
  #ecrireLocal(cle, valeur) { localStorage.setItem(`borne.${cle}`, JSON.stringify(valeur)); }

  async poses() { return [...await (await lire('poses.json')).json(), ...this.#lireLocal('poses') ?? []]; }
  async rangerPose(pose) { this.#ecrireLocal('poses', [...(this.#lireLocal('poses') ?? []).filter(p => p.nom !== pose.nom), pose]); }
  async texte(nom) { return this.#lireLocal(nom) || (await lire(`contenu/${nom}.txt`)).text(); }
  async rangerTexte(nom, texte) { this.#ecrireLocal(nom, texte.trim()); }

  async morceau() {
    const r = await caches.match(lien('musique/disco'));
    if (!r) throw new Error('morceau introuvable');
    return r.arrayBuffer();
  }
  async rangerMorceau(fichier) { await (await caches.open('borne')).put(lien('musique/disco'), new Response(fichier)); }

  async rangerPhoto(image, jeu) {
    const heure = new Date().toLocaleTimeString('fr-FR').replace(':', 'h').replace(':', 'm');
    const extension = image.type.split(/[/;]/)[1].replace('jpeg', 'jpg');
    this.photos.push(new File([image], `${heure}-${this.photos.length + 1}-${jeu.id}.${extension}`, { type: image.type }));
  }

  // Sur un téléphone, le partage permet de les mettre dans la galerie. Ailleurs, un seul fichier à ouvrir.
  async enregistrerPhotos() {
    const photos = [...this.photos];
    if (!photos.length) return;
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: photos })) {
      try { await navigator.share({ files: photos }); } catch (e) { if (e.name === 'AbortError') return; throw e; }
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await archiver(photos));
      a.download = `photos-borne-${new Date().toLocaleDateString('sv')}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    this.photos = this.photos.filter(p => !photos.includes(p));
  }
}

const servie = await fetch(lien('api/')).then(r => r.ok, () => false);
export const stockage = servie ? new Serveur() : new Navigateur();
