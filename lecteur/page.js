"use strict";
/* Le lecteur d'un récap. Tout dépend d'une seule horloge : aller(t) montre l'instant t, en direct comme pour la vidéo. */
const D = JSON.parse(document.getElementById("donnees").textContent);
const R = D.marque.reglages;
const cadre = document.getElementById("cadre");
const EXPORT = D.export === true;
const CALME = R.mouvement === "aucun" || (!EXPORT && matchMedia("(prefers-reduced-motion: reduce)").matches);
const VIF = { aucun: 0, discret: 1, present: 2, spectaculaire: 3 }[R.mouvement] ?? 1;
const ALLURE = { lent: 1.35, normal: 1, rapide: 0.7 }[R.rythme] ?? 1;
const COURBE = { nette: "cubic-bezier(.2,0,0,1)", souple: "cubic-bezier(.3,.05,.15,1)", rebond: "cubic-bezier(.3,1.5,.5,1)" }[R.courbe] ?? "ease-out";
const PASSAGE = 520 * ALLURE; // le temps qu'une scène met à prendre la place de la précédente

/** Du hasard qui se répète : le même récap a toujours la même allure. */
let graine = D.graine >>> 0;
const hasard = () => {
  graine = (graine + 0x6d2b79f5) >>> 0;
  let x = Math.imul(graine ^ (graine >>> 15), 1 | graine);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const entre = (a, b) => a + (b - a) * hasard();
const un = (liste) => liste[Math.floor(hasard() * liste.length)];

const el = (nom, classe = "", ...enfants) => {
  const e = document.createElement(nom);
  if (classe) e.className = classe;
  e.append(...enfants.filter(Boolean));
  return e;
};
const dessin = (svg) => {
  const e = el("div", "dessin");
  e.innerHTML = svg; // nettoyé par l'app avant d'arriver ici
  return e;
};

// ---- Animations : toutes en pause, l'horloge les place ----

const scenes = [];
let enCours; // la scène qu'on construit

function animer(e, images, debut, duree, courbe = COURBE) {
  if (CALME) {
    images = images.filter((i) => "opacity" in i).map(({ opacity }) => ({ opacity }));
    if (images.length < 2) return;
  }
  const a = e.animate(images, { delay: debut, duration: duree, easing: courbe, fill: "both" });
  a.pause();
  enCours.animations.push(a);
}

const apparaitre = (e, debut, depuis = {}) =>
  animer(e, [{ opacity: 0, ...depuis }, { opacity: 1, ...Object.fromEntries(Object.keys(depuis).map((k) => [k, k === "scale" ? "1" : k === "rotate" ? "0deg" : "0 0"])) }], debut, 600 * ALLURE);

/** Écrit un texte. Mot après mot si la marque est animée, d'un bloc sinon. */
function ecrire(texte, classe, debut, taille, mini = 4) {
  const e = el("p", `mots ${classe}`);
  e.dataset.taille = taille;
  e.dataset.mini = mini;
  if (VIF >= 2 && !CALME) {
    const mots = texte.split(/(?<= )/);
    const pas = Math.min(70, 900 / mots.length) * ALLURE;
    mots.forEach((m, n) => {
      const mot = el("span", "mot", m);
      e.append(mot);
      apparaitre(mot, debut + n * pas, { translate: `0 ${VIF === 3 ? 0.9 : 0.4}em`, ...(VIF === 3 && { rotate: "4deg" }) });
    });
  } else {
    e.textContent = texte;
    apparaitre(e, debut, { translate: "0 .35em" });
  }
  return e;
}

// ---- Photos ----

/** L'image n'est placée qu'à la mesure : le recadrage dépend de la forme de la zone et des visages. */
function photo(p, { petite = false, tourner = true, debut = 0, zoom = !petite, zone = [0, 0, 1, 1] } = {}) {
  const vue = el("div", "vue-photo");
  const fond = el("img", "derriere");
  const image = p.video ? el("video") : el("img");
  if (p.video) Object.assign(image, { muted: true, playsInline: true, preload: "auto", loop: true });
  image.src = p.src;
  fond.src = p.affiche ?? p.src;
  image.alt = fond.alt = "";
  vue.append(fond, image);
  const e = el("div", `cadre-photo${petite ? " petite" : ""}`, vue);
  if (R.photos === "tirage" && tourner) e.style.rotate = `${entre(-3, 3).toFixed(2)}deg`;
  const montrees = { e, vue, fond, image, p, zone, zoom };
  enCours.photos.push(montrees);
  if (p.video) enCours.videos.push(image);
  if (zoom && VIF >= 1) animer(image, [{ scale: "1" }, { scale: "1.05" }], 0, enCours.duree + PASSAGE, "linear");
  const venue = { tirage: { translate: "0 -7%", scale: "1.12" }, bordees: { scale: ".94" }, decoupees: { translate: "0 8%" } }[R.photos] ?? {};
  apparaitre(e, debut, venue);
  return e;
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

function placerPhoto(m) {
  const parent = m.e.parentElement;
  const [zx, zy, zl, zh] = m.zone;
  const [L, H] = [parent.clientWidth * zl, parent.clientHeight * zh];
  // Plein cadre et mosaïque remplissent leur zone ; un tirage garde à peu près la forme de sa photo.
  const remplir = (R.photos === "plein_cadre" && m.e.closest(".bord")) || m.e.classList.contains("petite");
  let [l, h] = [L, H];
  if (!remplir) {
    const forme = Math.min(1.6, Math.max(0.72, m.p.l / m.p.h));
    [l, h] = L / H > forme ? [H * forme, H] : [L, L / forme];
    if (R.photos === "tirage") [l, h] = [l * 0.95, h * 0.95];
  }
  Object.assign(m.e.style, { width: `${l}px`, height: `${h}px`, left: `${parent.clientWidth * zx + (L - l) / 2}px`, top: `${parent.clientHeight * zy + (H - h) / 2}px` });
  const c = cadrer(m, m.vue.clientWidth, m.vue.clientHeight);
  Object.assign(m.image.style, { width: `${c.l}px`, height: `${c.h}px`, left: `${c.x}px`, top: `${c.y}px`, transformOrigin: c.origine });
  m.fond.style.display = c.entier ? "" : "none";
  // Une arche coupe les coins du haut : seulement si aucun visage n'y est.
  const libre = m.p.visages.every((v) => c.x + v[0] * c.l > m.vue.clientWidth * 0.2 && c.x + (v[0] + v[2]) * c.l < m.vue.clientWidth * 0.8);
  m.e.classList.toggle("arche", !remplir && !c.entier && libre);
}

/** Dernier recours : si tout ne tient pas ensemble, les textes rapetissent encore. */
function contenir(bloc) {
  const textes = [...bloc.querySelectorAll("[data-taille]")];
  for (let n = 0; n < 8 && textes.length > 0 && bloc.scrollHeight > bloc.clientHeight + 1; n++) {
    for (const e of textes) e.style.fontSize = `${parseFloat(e.style.fontSize) * 0.93}px`;
  }
}

/** La plus grande taille qui tient. */
function ajuster(e) {
  const zone = e.closest("[data-hauteur]");
  const u = Math.min(cadre.clientWidth / 100, (cadre.clientHeight * 0.5625) / 100);
  const maximum = cadre.clientHeight * Number(zone?.dataset.hauteur ?? 0.4);
  for (let t = Number(e.dataset.taille); ; t *= 0.94) {
    e.style.fontSize = `${t * u}px`;
    if (t <= Number(e.dataset.mini) || (e.offsetHeight <= maximum && e.scrollWidth <= e.clientWidth + 1)) return;
  }
}

// ---- Décors ----

const SVG = (contenu, l = 100, h = 100) => `<svg viewBox="0 0 ${l} ${h}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${contenu}</svg>`;
const FORMES = {
  anguleux: ['<path d="M50 4L96 96H4z" fill="C"/>', '<path d="M8 8h84v84H8z" fill="C"/>', '<path d="M5 50h90" stroke="C" stroke-width="16"/>'],
  doux: ['<rect x="6" y="6" width="88" height="88" rx="16" fill="C"/>', '<circle cx="50" cy="50" r="40" stroke="C" stroke-width="14"/>', '<path d="M10 70Q50 0 90 70" stroke="C" stroke-width="14"/>'],
  arrondi: ['<circle cx="50" cy="50" r="46" fill="C"/>', '<circle cx="50" cy="50" r="38" stroke="C" stroke-width="16"/>', '<path d="M4 60c12-30 24-30 36 0s24 30 56-14" stroke="C" stroke-width="13"/>'],
  pilule: ['<rect x="2" y="30" width="96" height="40" rx="20" fill="C"/>', '<rect x="30" y="2" width="40" height="96" rx="20" fill="C"/>', '<circle cx="50" cy="50" r="30" fill="C"/>'],
};
const CRAYON = [
  '<path d="M8 60c10-26 18-26 26 0s16 26 26 0 16-26 30-4" stroke="C" stroke-width="3"/>', '<path d="M50 12l9 27 29 1-23 17 8 28-23-17-23 17 8-28-23-17 29-1z" stroke="C" stroke-width="3"/>',
  '<path d="M50 50c4-6 14-2 12 7-2 12-22 13-27-1-5-17 15-30 32-22 20 10 21 40 0 52" stroke="C" stroke-width="3"/>', '<path d="M12 82C30 40 52 28 86 22M66 12l21 9-13 19" stroke="C" stroke-width="3"/>',
  '<path d="M50 80C10 52 18 24 36 24c9 0 13 8 14 13 1-5 6-13 15-13 18 0 25 28-15 56z" stroke="C" stroke-width="3"/>'];

function decorer(fond) {
  const e = el("div", "decor");
  if (R.decors === "aucun") return e;
  const formes = R.decors === "formes";
  const teintes = { "f-fond": ["var(--accent-doux)", "var(--accent2)", "var(--accent)"], "f-doux": ["var(--accent)", "var(--fond)"], "f-accent": ["var(--accent2)", "var(--accent-doux)"], "f-accent2": ["var(--accent)", "var(--accent-doux)"] }[fond];
  const combien = (formes ? 2 : 1) + (R.espace === "aere" ? 0 : 1) + (VIF === 3 ? 1 : 0);
  for (let n = 0; n < combien; n++) {
    e.insertAdjacentHTML("beforeend", SVG(un(formes ? FORMES[R.formes] ?? FORMES.doux : CRAYON).replaceAll('"C"', `"${formes ? un(teintes) : "var(--t)"}"`)));
    const s = e.lastElementChild;
    // Près des bords. La place exacte se choisit à la mesure, là où il n'y a pas de texte.
    const places = (formes ? [[-14, -8], [72, -10], [-18, 78], [70, 80], [82, 38], [-20, 40]] : [[4, 9], [78, 10], [4, 86], [78, 86], [80, 46], [3, 48]]).sort(() => hasard() - 0.5);
    enCours.decors.push({ s, places, taille: formes ? entre(34, 62) : entre(15, 22) });
    Object.assign(s.style, { rotate: `${entre(-25, 25)}deg`, opacity: formes ? ".9" : ".38" });
    if (VIF >= 2) animer(s, [{ translate: "0 0" }, { translate: `${entre(-9, 9)}% ${entre(-12, 12)}%` }], 0, enCours.duree + PASSAGE, "linear");
    if (VIF === 3 && formes) animer(s, [{ scale: "0" }, { scale: "1" }], entre(0, 350), 700 * ALLURE);
  }
  return e;
}

/** Sa place dans la scène, sans tenir compte des animations. */
function boite(e, scene) {
  let [x, y] = [0, 0];
  for (let p = e; p && p !== scene; p = p.offsetParent) [x, y] = [x + p.offsetLeft, y + p.offsetTop];
  return [x, y, x + e.offsetWidth, y + e.offsetHeight];
}

/** Aucun décor derrière un texte : il change de coin, rapetisse, ou disparaît. */
function placerDecors(scene) {
  const [L, H] = [cadre.clientWidth, cadre.clientHeight];
  const u = Math.min(L / 100, (H * 0.5625) / 100);
  const pris = [...scene.e.querySelectorAll(".mots, .petit, .sur-titre, .nombre, .diplome")].map((e) => boite(e, scene.e));
  for (const { s, places, taille } of scene.decors) {
    let trouve;
    for (const part of [1, 0.7, 0.45]) {
      const cote = taille * part * u;
      for (const [px, py] of places) {
        const [x, y, jeu] = [(px / 100) * L, (py / 100) * H, cote * 0.16];
        const b = [x - jeu, y - jeu, x + cote + jeu, y + cote + jeu];
        if (pris.every((p) => b[2] < p[0] || b[0] > p[2] || b[3] < p[1] || b[1] > p[3])) trouve ??= { x, y, cote, b };
      }
      if (trouve) break;
    }
    s.style.display = trouve ? "" : "none";
    if (!trouve) continue;
    pris.push(trouve.b);
    Object.assign(s.style, { width: `${trouve.cote}px`, height: `${trouve.cote}px`, left: `${trouve.x}px`, top: `${trouve.y}px` });
  }
}

// ---- Les modèles de scène ----

const corps = (classe, ...enfants) => el("div", `corps ${classe}`, ...enfants);
const zone = (...photos) => el("div", "zone-photo", ...photos);
const zoneTexte = (hauteur, ...enfants) => {
  const z = el("div", "zone-texte", ...enfants);
  z.dataset.hauteur = hauteur;
  return z;
};
/** Le dessin a sa place à côté ou au-dessus du texte. */
const petitDessin = (s) => s.dessin && dessin(s.dessin);

const MODELES = {
  ouverture: (s) => corps("centre", petitDessin(s), s.champs.pour && el("span", "sur-titre", s.champs.pour),
    zoneTexte(0.5, ecrire(s.champs.titre, "titre", 200, 15, 7)), el("p", "petit", s.champs.sousTitre)),
  titre: (s) => s.images[0]
    ? corps("bord", zone(photo(s.images[0])), zoneTexte(0.36, ecrire(s.champs.texte, "titre", 300, 9.5)))
    : corps("centre", petitDessin(s), zoneTexte(s.dessin ? 0.42 : 0.7, ecrire(s.champs.texte, "titre", 150, 12.5, 5))),
  photo: (s) => corps(`bord${s.rang % 3 === 1 ? " inverse" : ""}`, zone(photo(s.images[0])),
    zoneTexte(0.32, ecrire(s.champs.texte, "", 450, 6.8), petitDessin(s))),
  mosaique: (s) => {
    const n = s.images.length;
    const colonnes = n <= 3 ? 1 : n <= 6 ? 2 : 3;
    const lignes = Math.ceil(n / colonnes);
    const pas = Math.min(420, (enCours.duree * 0.45) / n);
    const grille = s.images.map((p, i) => {
      const [c, l] = [i % colonnes, Math.floor(i / colonnes)];
      const seule = l === lignes - 1 && n % colonnes ? n - l * colonnes : colonnes; // la dernière ligne s'étale
      return photo(p, { petite: true, debut: 200 + i * pas, zone: [c / seule + 0.012, l / lignes + 0.008, 1 / seule - 0.024, 1 / lignes - 0.016], tourner: n <= 6 });
    });
    return corps("", zone(...grille), zoneTexte(0.28, ecrire(s.champs.texte, "", 500, 6.4), petitDessin(s)));
  },
  chiffre: (s) => {
    const fin = Number(String(s.champs.nombre).replace(/\D/g, "")) || 0;
    const nombre = el("div", "nombre", String(fin));
    nombre.style.fontSize = `calc(${Math.min(52, 118 / String(fin).length)} * var(--u))`;
    apparaitre(nombre, 100, { scale: ".7" });
    const duree = CALME ? 0 : Math.min(1500, 400 + fin * 90) * ALLURE;
    enCours.compteurs.push((t) => {
      const x = duree ? Math.min(1, Math.max(0, (t - 200) / duree)) : 1;
      nombre.textContent = String(Math.round(fin * (1 - (1 - x) ** 3)));
      return t < 240 + duree;
    });
    return s.images[0]
      ? corps("", el("div", "", nombre), zone(photo(s.images[0], { debut: 350 })), zoneTexte(0.27, ecrire(s.champs.texte, "", 600, 6.4)))
      : corps("centre", petitDessin(s), nombre, zoneTexte(0.38, ecrire(s.champs.texte, "", 700, 8)));
  },
  comparaison: (s) => corps("", zone(photo(s.images[0])), zoneTexte(0.15, ecrire(s.champs.gauche, "", 250, 6)),
    zone(photo(s.images[1], { debut: enCours.duree * 0.32 })), zoneTexte(0.15, ecrire(s.champs.droite, "", enCours.duree * 0.32 + 200, 6))),
  duo: (s) => corps("", s.images.length > 1
    ? zone(photo(s.images[0], { zone: [0, 0, 0.74, 0.56] }), photo(s.images[1], { zone: [0.26, 0.44, 0.74, 0.56], debut: 400 }))
    : zone(photo(s.images[0])), zoneTexte(0.32, ecrire(s.champs.texte, "titre", 500, 7.6), petitDessin(s))),
  citation: (s) => corps(s.images[0] ? "" : "centre", s.images[0] && zone(photo(s.images[0])), !s.images[0] && petitDessin(s),
    el("div", "guillemet", "“"), zoneTexte(0.36, ecrire(s.champs.citation, "titre", 250, 10)),
    s.champs.texte && zoneTexte(0.18, ecrire(s.champs.texte, "", 900, 5.6))),
  extrait_video: (s) => corps("bord", zone(photo(s.images[0], { zoom: false })), zoneTexte(0.28, ecrire(s.champs.texte, "", 400, 6.4))),
  diplome: (s) => {
    const e = el("div", "diplome", petitDessin(s), el("p", "petit", D.mots.decerne), el("p", "titre nom", s.champs.pour), el("div", "filet"),
      zoneTexte(0.34, ecrire(s.champs.texte, "titre", 500, 7.6)));
    if (!s.images[0]) e.insertAdjacentHTML("beforeend", `<svg class="sceau" viewBox="0 0 100 100" aria-hidden="true"><path d="M35 60L26 98l24-13 24 13-9-38z" fill="var(--accent2)"/><path d="${etoile(16, 46, 40)}" fill="var(--accent)"/><circle cx="50" cy="46" r="26" fill="none" stroke="var(--sur-accent)" stroke-width="2.5"/><path d="M39 46l8 8 15-16" fill="none" stroke="var(--sur-accent)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
    apparaitre(e, 0, { scale: ".95" });
    if (e.lastElementChild.classList.contains("sceau")) animer(e.lastElementChild, [{ opacity: 0, scale: "2.2", rotate: "-25deg" }, { opacity: 1, scale: "1", rotate: "-8deg" }], 1100 * ALLURE, 380);
    return corps("", s.images[0] && zone(photo(s.images[0], { debut: 200 })), e);
  },
  final: (s) => corps("bord", zone(photo(s.images[0])), zoneTexte(0.36, ecrire(s.champs.texte, "titre", 500, 8), petitDessin(s))),
};

function etoile(pointes, r1, r2) {
  return Array.from({ length: pointes * 2 }, (_, i) => {
    const [a, r] = [(i * Math.PI) / pointes, i % 2 ? r2 : r1];
    return `${i ? "L" : "M"}${(50 + r * Math.sin(a)).toFixed(1)} ${(46 - r * Math.cos(a)).toFixed(1)}`;
  }).join("") + "z";
}

const FONDS = ["vif", "expressif"].includes(R.variante) ? ["f-accent", "f-fond", "f-doux", "f-accent2"] : ["f-fond", "f-doux"];
const FOND_DEMANDE = { fond: "f-fond", accent_doux: "f-doux" }; // un exemple choisit la couleur qu'il montre
const FOND_DE = { ouverture: "f-accent", diplome: "f-doux" };

/** Comment une scène prend la place de la précédente. */
const ENTREES = {
  fondu: [{ opacity: 0 }, { opacity: 1 }],
  glisser: [{ opacity: 0.6, translate: "100% 0" }, { opacity: 1, translate: "0 0" }],
  poser: [{ opacity: 0, scale: "1.12" }, { opacity: 1, scale: "1" }],
  zoom: [{ opacity: 0, scale: ".6" }, { opacity: 1, scale: "1" }],
  volet: [{ opacity: 1, clipPath: "inset(100% 0 0 0)" }, { opacity: 1, clipPath: "inset(0 0 0 0)" }],
  eclat: [{ opacity: 1, clipPath: "circle(0% at 50% 60%)" }, { opacity: 1, clipPath: "circle(125% at 50% 60%)" }],
};

function construire() {
  let debut = 0;
  D.scenes.forEach((s, rang) => {
    enCours = { animations: [], photos: [], videos: [], compteurs: [], decors: [], debut, duree: s.duree, rang };
    const fond = FOND_DEMANDE[s.fond] ?? FOND_DE[s.modele] ?? FONDS[rang % FONDS.length];
    const contenu = MODELES[s.modele]({ ...s, rang });
    enCours.e = el("section", `scene modele-${s.modele} ${fond}`, decorer(fond), contenu);
    if (rang > 0) animer(enCours.e, ENTREES[s.entree] ?? ENTREES.fondu, 0, PASSAGE, R.courbe === "rebond" && s.entree !== "volet" ? COURBE : "cubic-bezier(.3,.05,.15,1)");
    cadre.append(enCours.e);
    scenes.push(enCours);
    debut += s.duree;
  });
}

function mesurer() {
  for (const e of cadre.querySelectorAll("[data-taille]")) ajuster(e);
  for (const s of scenes) {
    s.e.querySelectorAll(".corps, .diplome").forEach(contenir);
    s.photos.forEach(placerPhoto);
    placerDecors(s);
  }
}

/** La matière du fond, dessinée une fois pour toutes : recalculée à chaque image, elle ferait ramer un téléphone. */
async function poserMatiere() {
  const filtre = {
    papier: '<feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .45 0 0 0 0 .36 0 0 0 0 .26 0 0 0 .5 -.12"/>',
    grain: '<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/>',
  }[R.matiere];
  if (!filtre) return;
  let adresse = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420"><filter id="m" x="0" y="0" width="100%" height="100%">${filtre}</filter><rect width="100%" height="100%" filter="url(#m)"/></svg>`)}`;
  try {
    const image = Object.assign(new Image(), { src: adresse });
    await image.decode();
    const toile = Object.assign(document.createElement("canvas"), { width: 420, height: 420 });
    toile.getContext("2d").drawImage(image, 0, 0);
    adresse = toile.toDataURL();
  } catch { /* le dessin d'origine convient aussi */ }
  corpsPage.style.setProperty("--matiere", `url("${adresse}")`);
}

// ---- L'horloge ----

const DUREE = D.scenes.reduce((n, s) => n + s.duree, 0);
let instant = 0;
let courante = -1;

const rangA = (t) => Math.max(0, scenes.findLastIndex((s) => t >= s.debut));

function aller(t) {
  instant = Math.min(DUREE - 1, Math.max(0, t));
  const rang = rangA(instant);
  scenes.forEach((s, n) => {
    const local = instant - s.debut;
    const vue = n === rang || (n === rang - 1 && instant - scenes[rang].debut < PASSAGE);
    s.e.classList.toggle("vue", vue);
    if (!vue) return;
    for (const a of s.animations) a.currentTime = local;
    for (const f of s.compteurs) f(local);
  });
  courante = rang;
}

/** Pour la vidéo : attend que les extraits soient à la bonne image. Rend 0 si rien ne bouge, 1 si c'est très lent, 2 sinon. */
async function allerPrecisement(t) {
  aller(t);
  const s = scenes[courante];
  await Promise.all(s.videos.map((v) => new Promise((fini) => {
    const vise = ((t - s.debut) / 1000) % (v.duration || 1);
    if (Math.abs(v.currentTime - vise) < 0.001) return fini();
    v.onseeked = fini;
    v.currentTime = vise;
  })));
  if (s.videos.length > 0 || s.compteurs.some((f) => f(t - s.debut))) return 2;
  const vives = scenes.filter((x) => x.e.classList.contains("vue")).flatMap((x) => x.animations).map((a) => {
    const { delay, duration, easing } = a.effect.getTiming();
    return a.currentTime < delay || a.currentTime > delay + duration + 40 ? 0 : easing === "linear" ? 1 : 2;
  });
  return Math.max(0, ...vives);
}

// ---- Lecture ----

const corpsPage = document.body;
const barres = document.getElementById("barres");
const musique = D.musique && !EXPORT ? Object.assign(new Audio(D.musique), { loop: true, volume: 0.6 }) : null;
let lancee = false;
let joue = false;
let avant = 0;

const suivreVideos = () => scenes.forEach((s, n) => s.videos.forEach((v) => (joue && n === courante ? v.play().catch(() => {}) : v.pause())));

function jouer(oui) {
  joue = oui;
  corpsPage.classList.toggle("arretee", !oui);
  document.getElementById("pause").setAttribute("aria-label", oui ? D.mots.pause : D.mots.reprendre);
  if (musique) oui ? musique.play().catch(() => {}) : musique.pause();
  suivreVideos();
  if (oui) {
    avant = performance.now();
    requestAnimationFrame(tourner);
  }
}

function tourner(maintenant) {
  if (!joue) return;
  const rang = courante;
  aller(instant + Math.min(100, Math.max(0, maintenant - avant)));
  avant = maintenant;
  if (rang !== courante) suivreVideos();
  avancerBarres();
  if (instant >= DUREE - 1) return jouer(false);
  requestAnimationFrame(tourner);
}

const avancerBarres = () => scenes.forEach((s, n) => {
  barres.children[n].firstChild.style.transform = `scaleX(${Math.min(1, Math.max(0, (instant - s.debut) / s.duree))})`;
});

function sauter(de) {
  const s = scenes[courante];
  // Revenir : au début de la scène, ou à la précédente si on y est déjà.
  const vers = de < 0 && instant - s.debut > 1200 ? courante : Math.min(scenes.length - 1, Math.max(0, courante + de));
  if (de > 0 && courante === scenes.length - 1) return;
  aller(scenes[vers].debut + (joue ? 0 : Math.min(scenes[vers].duree - 1, 2600 * ALLURE)));
  avancerBarres();
  suivreVideos();
}

function commencer() {
  lancee = true;
  corpsPage.classList.add("lancee");
  if (instant >= DUREE - 2) aller(0);
  jouer(true);
}

function brancher() {
  const sur = (id, f) => document.getElementById(id).addEventListener("click", f);
  scenes.forEach(() => barres.append(el("i", "", el("b"))));
  sur("debut", commencer);
  sur("avant", () => (lancee ? sauter(-1) : commencer()));
  sur("apres", () => (lancee ? (instant >= DUREE - 2 ? commencer() : sauter(1)) : commencer()));
  sur("pause", () => (joue ? jouer(false) : commencer()));
  if (musique) {
    document.getElementById("son").hidden = false;
    sur("son", () => {
      musique.muted = !musique.muted;
      corpsPage.classList.toggle("muet", musique.muted);
    });
  }
  addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") sauter(1);
    if (e.key === "ArrowLeft") sauter(-1);
    if (e.key === " " && e.target === document.body) joue ? jouer(false) : commencer();
  });
  document.addEventListener("visibilitychange", () => document.hidden && joue && jouer(false));
  new ResizeObserver(() => {
    mesurer();
    aller(instant);
  }).observe(cadre);
  // L'aperçu de l'app demande une scène précise. On lui dit quand elle est à l'écran.
  addEventListener("message", (e) => {
    if (e.source === parent && Number.isInteger(e.data?.scene) && scenes[e.data.scene]) {
      lancee = true;
      corpsPage.classList.add("lancee");
      jouer(false);
      const s = scenes[e.data.scene];
      aller(s.debut + s.duree * 0.75);
      avancerBarres();
      direDessinee(e.data.scene);
    }
  });
}

/** Deux images plus tard, ce qu'on vient de placer est vraiment affiché. */
const direDessinee = (scene) => parent !== window
  && requestAnimationFrame(() => requestAnimationFrame(() => parent.postMessage({ dessinee: true, scene }, "*")));

const pret = (async () => {
  for (const [nom, valeur] of Object.entries(D.marque.roles)) document.documentElement.style.setProperty(`--${nom.replaceAll("_", "-")}`, valeur);
  const coin = { anguleux: 0, doux: 2.4, arrondi: 6, pilule: 10 }[R.formes] ?? 2.4;
  corpsPage.style.setProperty("--arrondi", coin);
  corpsPage.classList.add(`photos-${R.photos}`, `espace-${R.espace}`, `matiere-${R.matiere}`, `police-${R.titres}`, ...(EXPORT ? ["export", "lancee"] : D.fige ? ["fige"] : []));
  construire();
  await poserMatiere();
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
  await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  await Promise.all([...document.querySelectorAll("video")].map((v) => v.readyState >= 2 || new Promise((ok) => { v.onloadeddata = v.onerror = ok; v.load(); })));
  mesurer();
  aller(EXPORT || D.lance ? 0 : Math.min(2500 * ALLURE, scenes[0].duree - 1));
  if (!EXPORT) {
    brancher();
    direDessinee();
    if (D.lance) setTimeout(commencer, 200); // le temps que l'aperçu précédent s'efface
  }
})();
globalThis.recap = { duree: DUREE, pret, aller: allerPrecisement };
