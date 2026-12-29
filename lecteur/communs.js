/* Ce qui sert à la page et aux scènes sur mesure (bac-a-sable.js). */

/** Du hasard qui se répète : le même récap a toujours la même allure. */
function semer(depart) {
  let graine = depart >>> 0;
  return () => {
    graine = (graine + 0x6d2b79f5) >>> 0;
    let x = Math.imul(graine ^ (graine >>> 15), 1 | graine);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** La partie de l'image à montrer : elle garde tous les visages, sinon l'image entre en entier. */
function cadrer({ p, zoom }, L, H) {
  const plein = Math.max(L / p.l, H / p.h);
  const [vl, vh] = [L / plein, H / plein];
  let [x0, y0, x1, y1] = [p.l * 0.5, p.h * 0.42, p.l * 0.5, p.h * 0.42];
  if (p.visages.length > 0) {
    x0 = Math.min(...p.visages.map((v) => (v[0] - v[2] * 0.2) * p.l));
    x1 = Math.max(...p.visages.map((v) => (v[0] + v[2] * 1.2) * p.l));
    y0 = Math.min(...p.visages.map((v) => (v[1] - v[3] * 0.45) * p.h));
    y1 = Math.max(...p.visages.map((v) => (v[1] + v[3] * 1.2) * p.h));
    [x0, y0, x1, y1] = [Math.max(0, x0), Math.max(0, y0), Math.min(p.l, x1), Math.min(p.h, y1)];
  }
  const jeu = zoom ? 1.06 : 1;
  if ((x1 - x0) * jeu > vl || (y1 - y0) * jeu > vh) {
    const entier = Math.min(L / p.l, H / p.h) / jeu;
    return { l: p.l * entier, h: p.h * entier, x: (L - p.l * entier) / 2, y: (H - p.h * entier) / 2, entier: true, origine: "50% 50%" };
  }
  const placer = (a, b, visible, total) => Math.min(total - visible, Math.max(0, (a + b) / 2 - visible / 2));
  const [x, y] = [placer(x0, x1, vl, p.l), placer(y0, y1, vh, p.h)];
  return { l: p.l * plein, h: p.h * plein, x: -x * plein, y: -y * plein, entier: false, origine: `${(((x0 + x1) / 2) / p.l) * 100}% ${(((y0 + y1) / 2) / p.h) * 100}%` };
}
