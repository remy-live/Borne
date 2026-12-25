import { reglages } from './reglages.js';
import { MiniVideo } from './noyau/mini-video.js';
import { Borne } from './noyau/borne.js';
import { Bus } from './noyau/bus.js';
import { chargerContenu } from './noyau/contenu.js';
import { Equipe } from './noyau/joueurs.js';
import { Photographe } from './noyau/photo.js';
import { chargerPoses } from './noyau/poses.js';
import { Scene } from './noyau/scene.js';
import { Son } from './noyau/son.js';
import { stockage } from './noyau/stockage.js';
import { Vision } from './noyau/vision.js';
import { accueillir } from './accueil.js';
import { Debug } from './debug.js';

const bus = new Bus(), scene = new Scene(document.getElementById('scene')), equipe = new Equipe();
const vision = new Vision({ scene, equipe, video: document.getElementById('video') });
await Promise.all([chargerPoses(), chargerContenu(), document.fonts.load('800 40px "Baloo 2"'), document.fonts.load('600 40px "Baloo 2"')]);

const borne = new Borne({ scene, vision, equipe, bus, son: new Son(bus), photographe: new Photographe(scene), miniVideo: new MiniVideo(scene) });
const debug = new Debug(borne);
window.borne = borne; // pour explorer depuis la console
document.getElementById('demarrage').remove();

// Un gros bouton d'arcade USB se comporte comme un clavier : ces touches suffisent
const TOUCHES = { ArrowRight: 'suivant', ArrowLeft: 'precedent', Enter: 'valider', Space: 'valider' };
addEventListener('keydown', e => {
  borne.son.reveiller();
  if (e.target.matches('input, select, button, textarea')) return;
  if (e.code === 'KeyD') debug.basculer();
  else if (e.code === 'Escape') borne.menu();
  else if (e.code === 'KeyF') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  else if (e.code === 'KeyP') bus.annoncer('photo', { manuelle: true });
  else if (TOUCHES[e.code] && !e.repeat) borne.commander(TOUCHES[e.code]);
  else return;
  e.preventDefault();
});
scene.canvas.addEventListener('click', e => { borne.son.reveiller(); borne.cliquer(scene.convertir(e)); });
let molette = 0;
scene.canvas.addEventListener('wheel', e => {
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (Math.abs(d) < 12 || e.timeStamp - molette < 450) return;
  molette = e.timeStamp;
  borne.commander(d > 0 ? 'suivant' : 'precedent');
}, { passive: true });

// Empêche l'écran de s'éteindre pendant la soirée
const veiller = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); };
document.addEventListener('visibilitychange', veiller);
veiller();

let precedent = performance.now();
function boucle() {
  requestAnimationFrame(boucle);
  const t = performance.now(), ecart = t - precedent;
  precedent = t;
  borne.avancer(Math.min(0.05, ecart / 1000), t);
  debug.dessiner(borne.dessiner(t), t);
  debug.avancer(t, ecart);
}
requestAnimationFrame(boucle);

if (new URLSearchParams(location.search).has('debug')) debug.basculer(true);
const allumerSon = () => { borne.son.reveiller(); borne.son.chargerMorceau().catch(e => console.warn('Disco :', e.message)); };
const allumer = () => { allumerSon(); vision.allumer(reglages.camera); };
document.body.classList.toggle('en-ligne', stockage.enLigne);
if (stockage.enLigne) accueillir({ camera: allumer, souris: () => { allumerSon(); debug.simuler('souris', 1); } });
else allumer();
