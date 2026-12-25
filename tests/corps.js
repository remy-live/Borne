// Le chercheur de corps, avec de faux détecteurs qui ont les défauts des vrais :
// de deux personnes proches ils n'en voient qu'une, et de temps en temps ils inventent quelqu'un.
let echecs = 0;
const verifier = (nom, bon, detail = '') => { if (!bon) echecs++; console.log(bon ? 'ok   ' : 'ECHEC', nom, detail); };

// Une toile qui retient seulement ce qu'on y dessine
globalThis.OffscreenCanvas = class {
  constructor(l, h) { this.width = l; this.height = h; }
  getContext() { return { canvas: this, save() {}, restore() {}, beginPath() {}, clip() {}, fillRect() {}, rect: (g, y, l) => { this.bande = [g, g + l]; }, drawImage: (_, x, y, l) => { this.image = { x, y, e: l }; } }; }
};
const { ChercheurDeCorps } = await import('../public/src/noyau/corps.js');
const IMAGE = { width: 1280, height: 720 }, TORSE = 160;

// Points MediaPipe d'une personne debout, dont les épaules sont en x, y ; vers place un point dans la vue
function personne({ x, y = 200, torse = TORSE }, vers) {
  const p = Array.from({ length: 33 }, () => ({ ...vers(x, y), visibility: 1 })), e = torse * 0.36;
  [[11, e, 0], [12, -e, 0], [23, e / 2, torse], [24, -e / 2, torse]].forEach(([i, dx, dy]) => { p[i] = { ...vers(x + dx, y + dy), visibility: 1 }; });
  return p;
}
const reponse = landmarks => ({ landmarks, close() {} });

function essai(images, gens, { voir, fantome = () => null }) {
  let n = 0;
  const ensemble = { setOptions: async () => {}, detectForVideo: () => reponse(voir(gens(n), n).map(g => personne(g, (x, y) => ({ x: x / IMAGE.width, y: y / IMAGE.height })))) };
  const pres = { setOptions: async () => {}, detect: ({ width, image, bande }) => {
    const e = image.e / IMAGE.width, vers = (x, y) => ({ x: (x * e + image.x) / width, y: (y * e + image.y) / width });
    const visible = g => { const x = g.x * e + image.x; return x > bande[0] && x < bande[1]; };
    const vus = gens(n).filter(visible), f = fantome(n);
    return reponse([...vus, ...(f && visible(f) ? [f] : [])].slice(0, 1).map(g => personne(g, vers)));
  } };
  const chercheur = new ChercheurDeCorps(ensemble, pres);
  return (async () => {
    const vus = [];
    for (; n < images; n++) vus.push((await chercheur.chercher(IMAGE, n * 33, { decouper: false, aDeux: true })).map(c => Math.round(c.x)).sort((a, b) => a - b));
    return vus;
  })();
}

const colles = [{ x: 500 }, { x: 720 }];
let vus = await essai(60, () => colles, { voir: (g, n) => [g[n % 2]] });
verifier('collés, vus à tour de rôle : les deux restent suivis', vus.slice(8).every(v => v.join() === '500,720'), `${vus.filter(v => v.length === 2).length}/60`);
vus = await essai(60, () => colles, { voir: g => [g[0]] });
verifier('collés, un seul vu : l’autre est rattrapé', vus.slice(8).every(v => v.join() === '500,720'));
vus = await essai(60, n => [{ x: 500 + n * 4 }, { x: 760 + n * 4 }], { voir: g => [g[1]] });
verifier('ils bougent ensemble : personne n’est perdu', vus.slice(8).every(v => v.length === 2 && v[1] - v[0] === 260));
vus = await essai(60, () => [{ x: 640 }], { voir: g => g, fantome: n => (n % 5 === 0 ? { x: 900 } : null) });
verifier('seul, une fausse détection isolée ne crée pas de joueur', vus.every(v => v.length === 1));
vus = await essai(60, () => [{ x: 400 }, { x: 800, torse: 60 }], { voir: g => g });
verifier('un passant au fond est ignoré', vus.every(v => v.join() === '400'));
vus = await essai(120, n => (n < 40 ? colles : [colles[0]]), { voir: g => [g[0]] });
verifier('celui qui part est oublié', vus.slice(45).every(v => v.length === 1));
console.log(echecs ? `${echecs} problème(s)` : 'Les deux joueurs restent suivis');
process.exit(echecs ? 1 : 0);
