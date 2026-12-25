// Première page en ligne : le navigateur attend un clic avant d'ouvrir la caméra et le son.
import { reglages } from './reglages.js';

const HTML = `
<h1></h1>
<p>Mets-toi à deux mètres de l’écran, seul ou à deux. Ton visage et ton corps servent de manette.</p>
<div class="boutons"><button id="a-camera">Jouer avec la caméra</button><button id="a-souris">Essayer à la souris</button></div>
<p class="aide">Les images de la caméra restent sur ton appareil. Au premier lancement, la borne charge 24 Mo.</p>
<p class="aide">Touche F : plein écran. À la souris : elle guide ta main, un clic ouvre la bouche, les flèches haut et bas font sauter et s’accroupir.</p>`;

export function accueillir({ camera, souris }) {
  const page = document.createElement('main');
  page.id = 'accueil';
  page.innerHTML = HTML;
  page.querySelector('h1').textContent = reglages.titre;
  document.body.append(page);
  const choisir = suite => () => { page.remove(); suite(); };
  page.querySelector('#a-camera').onclick = choisir(camera);
  page.querySelector('#a-souris').onclick = choisir(souris);
  page.querySelector('#a-camera').focus();
}
