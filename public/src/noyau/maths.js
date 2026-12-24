export const RAD = Math.PI / 180;
export const mix = (a, b, k) => a + (b - a) * k;
export const borner = (v, min, max) => Math.min(max, Math.max(min, v));
export const hasard = (a, b) => a + Math.random() * (b - a);
export const auHasard = liste => liste[Math.floor(Math.random() * liste.length)];
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const milieu = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
// Rapprochement régulier, quel que soit le nombre d'images par seconde
export const vers = (a, b, vitesse, dt) => mix(a, b, 1 - Math.exp(-vitesse * dt));
// Écart entre deux angles en degrés, ramené entre -180 et 180
export const ecartAngle = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
export const melanger = liste => {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
};
