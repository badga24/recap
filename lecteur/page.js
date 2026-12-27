"use strict";
/* Le lecteur d'un récap. Tout dépend d'une seule horloge : aller(t) montre l'instant t, en direct comme pour la vidéo. */
/*COMMUNS*/
const D = JSON.parse(document.getElementById("donnees").textContent);
const R = D.marque.reglages;
const cadre = document.getElementById("cadre");
const EXPORT = D.export === true;
const CALME = R.mouvement === "aucun" || (!EXPORT && matchMedia("(prefers-reduced-motion: reduce)").matches);
const VIF = { aucun: 0, discret: 1, present: 2, spectaculaire: 3 }[R.mouvement] ?? 1;
const ALLURE = { lent: 1.35, normal: 1, rapide: 0.7 }[R.rythme] ?? 1;
const COURBE = { nette: "cubic-bezier(.2,0,0,1)", souple: "cubic-bezier(.3,.05,.15,1)", rebond: "cubic-bezier(.3,1.5,.5,1)" }[R.courbe] ?? "ease-out";
const PASSAGE = 520 * ALLURE; // le temps qu'une scène met à prendre la place de la précédente

// En musique, les scènes et les plans changent sur un temps. Sans tempo connu, chacun garde sa durée.
const BATTEMENT = D.tempo ? 60000 / D.tempo : 0;
const surLeTemps = (ms, arrondir = Math.round) => (BATTEMENT ? arrondir(ms / BATTEMENT - 1e-6) * BATTEMENT : ms);
for (const s of D.scenes) s.duree = surLeTemps(s.duree, Math.ceil);

const hasard = semer(D.graine);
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

const apparaitre = (e, debut, depuis = {}, duree = 600 * ALLURE) =>
  animer(e, [{ opacity: 0, ...depuis }, { opacity: 1, ...Object.fromEntries(Object.keys(depuis).map((k) => [k, k === "scale" ? "1" : k === "rotate" ? "0deg" : "0 0"])) }], debut, duree);

const LONGUE = 85; // au-delà, une phrase se lit en deux fois
const SORTIE = 160; // un texte s'efface avant que le suivant n'arrive

/** Coupe une phrase trop longue à la virgule la plus proche du milieu. */
function couper(phrase) {
  if (phrase.length <= LONGUE) return [phrase];
  const endroits = [...phrase.matchAll(/[,;:] /g)].map((m) => m.index + 1).filter((i) => i > 22 && i < phrase.length - 22);
  if (endroits.length === 0) return [phrase];
  const i = endroits.reduce((a, b) => (Math.abs(b - phrase.length / 2) < Math.abs(a - phrase.length / 2) ? b : a));
  return [...couper(phrase.slice(0, i)), ...couper(phrase.slice(i + 1))];
}

/** Le texte, phrase par phrase. Une citation n'est jamais coupée en deux. */
function phrases(texte) {
  const rendues = [];
  for (const p of texte.split(/(?<=[.!?…]) +/)) {
    const avant = rendues.at(-1);
    const ouverte = avant && avant.split("«").length > avant.split("»").length;
    if (avant && (ouverte || p.length < 12)) rendues[rendues.length - 1] += ` ${p}`;
    else rendues.push(p);
  }
  return rendues.flatMap(couper);
}

/** Partage la scène entre ses phrases, selon leur longueur : à chaque phrase son plan. */
function decouper(texte) {
  const liste = CALME ? [texte] : phrases(texte);
  const place = Math.max(1, Math.floor(enCours.duree / 1800));
  while (liste.length > place) {
    const poids = liste.slice(1).map((p, n) => p.length + liste[n].length);
    const n = poids.indexOf(Math.min(...poids));
    liste.splice(n, 2, `${liste[n]} ${liste[n + 1]}`);
  }
  const mots = liste.map((p) => p.split(" ").length + 3);
  const total = mots.reduce((a, b) => a + b, 0);
  let [passe, debut] = [0, 0];
  enCours.temps = liste.map((p, n) => {
    passe += mots[n];
    const fin = n === liste.length - 1 ? enCours.duree : surLeTemps((passe / total) * enCours.duree);
    const t = { texte: p, debut, fin, dernier: n === liste.length - 1 };
    debut = fin;
    return t;
  });
  return enCours.temps;
}

/** Les phrases d'une scène, l'une après l'autre au même endroit, toutes à la même taille. */
const dire = (texte, classe, debut, taille, mini) => el("div", "phrases", ...decouper(texte).map((t) => phrase(t, classe, debut, taille, mini)));

function phrase(t, classe, debut, taille, mini) {
  const e = el("div", "phrase", ecrire(t.texte, classe, Math.max(debut, t.debut), taille, mini));
  if (!t.dernier) animer(e, [{ opacity: 1 }, { opacity: 0 }], t.fin - SORTIE, SORTIE, "ease-in");
  return e;
}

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

/** Efface sans gêner l'arrivée de l'élément : elle garde la main jusque-là. */
function sortir(e, fin) {
  const a = e.animate([{ opacity: 0 }], { delay: fin - SORTIE, duration: SORTIE, easing: "ease-in", fill: "forwards" });
  a.pause();
  enCours.animations.push(a);
}

// ---- Photos ----

/** L'image n'est placée qu'à la mesure : le recadrage dépend de la forme de la zone et des visages. */
function photo(p, { petite = false, tourner = true, debut = 0, zoom = !petite, zone = [0, 0, 1, 1], venue, duree, plans, envers = false } = {}) {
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
  const montrees = { e, vue, fond, image, p, zone, zoom, plans, envers, scene: enCours, bouge: zoom && !p.video && VIF >= 1 && !CALME };
  enCours.photos.push(montrees);
  if (p.video) enCours.videos.push(image);
  venue ??= { tirage: { translate: "0 -7%", scale: "1.12" }, bordees: { scale: ".94" }, decoupees: { translate: "0 8%" } }[R.photos] ?? {};
  apparaitre(e, debut, venue, duree);
  return e;
}

/**
 * La caméra dans une photo : un plan par phrase, large, puis serré sur quelqu'un.
 * Un groupe plus large que le cadre se parcourt d'un bout à l'autre : chacun est vu, personne n'est oublié.
 */
function filmer(m, L, H) {
  const { p, scene } = m;
  const plein = Math.max(L / p.l, H / p.h);
  const [pl, ph] = [p.l * plein, p.h * plein];
  const visages = p.visages.map(([x, y, l, h]) => ({ x: (x + l / 2) * pl, y: (y + h * 0.55) * ph, l: l * pl, h: h * ph })).sort((a, b) => a.x - b.x);
  /** Met un point de la photo au centre, un peu haut, sans jamais sortir de la photo. */
  const viser = (x, y, z) => {
    const borner = (v, cadre_, total) => Math.min(0, Math.max(cadre_ - total * z, v));
    return `translate(${borner(L / 2 - x * z, L, pl).toFixed(2)}px, ${borner(H * 0.44 - y * z, H, ph).toFixed(2)}px) scale(${z.toFixed(4)})`;
  };
  const [a, b] = [visages[0], visages.at(-1)];
  const milieu = visages.length ? { x: (a.x - a.l / 2 + b.x + b.l / 2) / 2, y: visages.reduce((n, v) => n + v.y, 0) / visages.length } : { x: pl / 2, y: ph * 0.45 };
  const tiennent = !visages.length || b.x + b.l * 0.8 - (a.x - a.l * 0.8) <= L;
  const ampleur = [0, 0.06, 0.1, 0.16][VIF];
  const large = (n) => {
    if (!tiennent) return n % 2 ? [viser(b.x, b.y, 1.02), viser(a.x, a.y, 1.02)] : [viser(a.x, a.y, 1.02), viser(b.x, b.y, 1.02)];
    // Personne à cadrer : on longe la photo si elle dépasse.
    if (!visages.length && pl > L * 1.15) return [viser(pl * 0.5 - (pl - L) * 0.4, milieu.y, 1.03), viser(pl * 0.5 + (pl - L) * 0.4, milieu.y, 1.03)];
    return [viser(milieu.x, milieu.y, 1), viser(milieu.x, milieu.y, 1 + ampleur)];
  };
  const serre = (n) => {
    const v = visages.length ? visages[(scene.rang + (n >> 1)) % visages.length] : { x: pl * (n % 4 === 1 ? 0.35 : 0.65), y: ph * 0.5, h: H };
    const z = visages.length ? Math.min(1.9, Math.max(1.3, (H * 0.3) / v.h)) : 1.35;
    return [viser(v.x, v.y, z), viser(v.x, v.y, z + ampleur)];
  };
  // Discret : un seul mouvement, sans coupe. Sinon, un plan par phrase. Le bouquet final recule pour revoir tout le monde.
  const temps = m.plans ?? (VIF >= 2 ? scene.temps : null) ?? [{ debut: 0, fin: scene.duree }];
  const fin = scene.duree + PASSAGE;
  const cles = temps.flatMap((t, n) => {
    const dernier = n === temps.length - 1;
    const [de, vers] = (scene.modele === "final" && dernier) || m.envers ? large(0).reverse() : n % 2 ? serre(n) : large(n);
    return [{ transform: de, offset: t.debut / fin }, { transform: vers, offset: dernier ? 1 : t.fin / fin }];
  });
  if (m.camera) scene.animations.splice(scene.animations.indexOf(m.camera), 1);
  m.camera?.cancel();
  m.camera = m.image.animate(cles, { duration: fin, easing: "linear", fill: "both" });
  m.camera.pause();
  scene.animations.push(m.camera);
  Object.assign(m.image.style, { width: `${pl}px`, height: `${ph}px`, left: 0, top: 0, transformOrigin: "0 0" });
  m.fond.style.display = "none";
}

function placerPhoto(m) {
  const parent = m.e.parentElement;
  const [zx, zy, zl, zh] = m.zone;
  const [L, H] = [parent.clientWidth * zl, parent.clientHeight * zh];
  // Plein cadre et mosaïque remplissent leur zone ; un tirage garde à peu près la forme de sa photo.
  const remplir = (R.photos === "plein_cadre" && m.e.closest(".bord")) || m.e.classList.contains("petite");
  let [l, h] = [L, H];
  if (!remplir) {
    // Une photo large est filmée dans un cadre plus haut qu'elle : elle prend l'écran au lieu d'y flotter.
    const forme = Math.min(m.bouge ? 0.95 : 1.6, Math.max(0.72, m.p.l / m.p.h));
    [l, h] = L / H > forme ? [H * forme, H] : [L, L / forme];
    if (R.photos === "tirage") [l, h] = [l * 0.95, h * 0.95];
  }
  Object.assign(m.e.style, { width: `${l}px`, height: `${h}px`, left: `${parent.clientWidth * zx + (L - l) / 2}px`, top: `${parent.clientHeight * zy + (H - h) / 2}px` });
  if (m.bouge) {
    filmer(m, m.vue.clientWidth, m.vue.clientHeight);
    // La caméra se promène : une arche finirait par couper une tête.
    return;
  }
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

/** Les phrases d'une même scène ont la taille de la plus longue : le texte ne change pas de taille en route. */
function accorder(groupe) {
  const textes = [...groupe.querySelectorAll("[data-taille]")];
  for (const e of textes) {
    const pareils = textes.filter((x) => x.dataset.taille === e.dataset.taille); // une citation est plus grande que sa phrase
    const taille = Math.min(...pareils.map((x) => parseFloat(x.style.fontSize)));
    for (const x of pareils) x.style.fontSize = `${taille}px`;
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

/** Les motifs de la signature remplacent les formes de l'app. Chacun passe à son tour : on les voit tous. */
const MOTIFS = D.marque.motifs ?? [];
let tour = MOTIFS.length && Math.floor(hasard() * MOTIFS.length);

function decorer(fond) {
  const e = el("div", `decor${MOTIFS.length ? " motifs" : ""}`);
  if (R.decors === "aucun") return e;
  const formes = R.decors === "formes";
  const teintes = { "f-fond": ["var(--accent-doux)", "var(--accent2)", "var(--accent)"], "f-doux": ["var(--accent)", "var(--fond)"], "f-accent": ["var(--accent2)", "var(--accent-doux)"], "f-accent2": ["var(--accent)", "var(--accent-doux)"] }[fond];
  const combien = (formes ? 2 : 1) + (R.espace === "aere" ? 0 : 1) + (VIF === 3 ? 1 : 0);
  for (let n = 0; n < combien; n++) {
    // Un motif est nettoyé par l'app avant d'arriver ici, comme un dessin.
    e.insertAdjacentHTML("beforeend", MOTIFS[tour++ % MOTIFS.length] ?? SVG(un(formes ? FORMES[R.formes] ?? FORMES.doux : CRAYON).replaceAll('"C"', `"${formes ? un(teintes) : "var(--t)"}"`)));
    const s = e.lastElementChild;
    // Près des bords. La place exacte se choisit à la mesure, là où il n'y a pas de texte.
    const places = (formes ? [[-14, -8], [72, -10], [-18, 78], [70, 80], [82, 38], [-20, 40]] : [[4, 9], [78, 10], [4, 86], [78, 86], [80, 46], [3, 48]]).sort(() => hasard() - 0.5);
    enCours.decors.push({ s, places, taille: formes ? entre(34, 62) : entre(15, 22) });
    Object.assign(s.style, { rotate: `${entre(-25, 25)}deg`, opacity: formes ? ".9" : MOTIFS.length ? ".7" : ".38" });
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

// ---- Les scènes sur mesure ----

const ISOLE = "html,body{height:100%;margin:0;overflow:hidden;background:transparent}*,*::before,*::after{box-sizing:border-box;margin:0}"
  + "body{position:relative;color:var(--t);font-family:var(--police-texte),system-ui,sans-serif}"
  + ".photo{position:relative;overflow:hidden}.photo>img{position:absolute;display:block;max-width:none}"
  + ".photo>.derriere{inset:-8%;width:116%;height:116%;object-fit:cover;filter:blur(calc(4*var(--u))) brightness(.75)}"
  + ".texte{display:grid;align-items:center;line-height:1.2;font-weight:600;text-wrap:balance}.texte>p{grid-area:1/1;min-width:0}.texte span{display:inline-block;white-space:pre}";
const POLICES = document.querySelector("style").textContent.match(/@font-face\{[^}]*\}/g)?.join("") ?? "";
const DELAI = EXPORT ? 20000 : 6000; // au-delà, la scène est remplacée par un modèle de l'app
const SILENCE = 4000; // pendant la lecture : sans nouvelles d'elle, une scène est bloquée

/** Une scène écrite par une IA, dans un cadre qui n'a accès ni à la page, ni à Internet. On lui dit l'heure, elle se dessine. */
function isoler(s, scene) {
  const e = el("iframe", "bac");
  e.setAttribute("sandbox", "allow-scripts");
  e.inert = true;
  e.title = s.champs.texte ?? "";
  let [port, prete, dernier, taille] = [null, null, 0, ""];
  let [envoyes, attendue, depuis] = [0, null, 0]; // depuis : l'heure de son dernier signe de vie, si on attend une réponse

  function demarrer() {
    port?.close();
    dernier = depuis = 0;
    taille = `${cadre.clientWidth}x${cadre.clientHeight}`;
    const styles = getComputedStyle(scene.e);
    const noms = ["--b", "--t", "--a", "--sur-a", "--police-titre", "--police-texte", ...Object.keys(D.marque.roles).map((n) => `--${n.replaceAll("_", "-")}`)];
    const envoi = { photos: s.images, champs: s.champs, texte: s.champs.texte ?? "", temps: scene.temps, duree: scene.duree, battement: BATTEMENT, mouvement: VIF,
      graine: D.graine + scene.rang, suivie: scene.rang < D.scenes.length - 1, couleurs: D.marque.roles, styles: Object.fromEntries(noms.map((n) => [n, styles.getPropertyValue(n)])) };
    prete = new Promise((ok, non) => {
      const attendre = (ms) => setTimeout(() => non(new Error("La scène ne répond pas.")), ms);
      let minuterie = attendre(DELAI / 4); // un script illisible ne dit même pas qu'il est là
      const tuyau = new MessageChannel();
      port = tuyau.port1;
      port.onmessage = ({ data }) => {
        if (data.enVie) return void (depuis = performance.now());
        if (data.examen) return examine(data.examen);
        if (data.soucis) soucis[scene.rang] = data.soucis;
        if (data.bloquee) return bloquer(data.bloquee);
        if (data.fait) {
          depuis = data.fait === envoyes ? 0 : performance.now();
          if (data.fait === attendue?.n) attendue.ok();
          return;
        }
        clearTimeout(minuterie);
        if (data.vivante) return void (minuterie = attendre(DELAI));
        data.prete ? ok() : non(new Error(data.erreur));
      };
      // Une seule fois : si la scène change de page, la suivante ne reçoit rien.
      e.onload = () => {
        e.onload = null;
        e.contentWindow.postMessage({ scene: envoi }, "*", [tuyau.port2]);
      };
    });
    prete.catch(() => {});
    e.srcdoc = `<!DOCTYPE html><meta charset="utf-8"><style>${POLICES}${ISOLE}</style><style>${s.code.css}</style><body>${s.code.html}<script>${s.code.script}<\/script>`;
  }

  /** Elle ne sait qu'avancer : pour revenir en arrière, elle recommence. */
  function aller(t, precis = false) {
    if (t < dernier - 20) demarrer();
    dernier = t;
    const n = ++envoyes;
    const envoyer = prete.then(() => {
      depuis ||= performance.now();
      port.postMessage({ t, n });
    });
    if (!precis) {
      // Bloquée hors de portée de ses gardes, dans une expression régulière par exemple : on ne le sait que par son silence.
      if (depuis && performance.now() - depuis > SILENCE) bloquer("sans nouvelles");
      return envoyer.catch(() => {});
    }
    return envoyer.then(() => new Promise((ok, non) => {
      const guet = setInterval(() => performance.now() - depuis > DELAI && attendue?.non(new Error("La scène s'est bloquée.")), 250);
      const finir = (suite) => (x) => (clearInterval(guet), attendue = null, suite(x));
      attendue = { n, ok: finir(ok), non: finir(non) };
    }));
  }

  /** Pour l'essai d'une scène (examen.js) : seulement si elle a été lue pour ça. */
  let examine;
  const examiner = async (quoi, avec) => {
    const rendu = await new Promise((ok) => {
      examine = ok;
      port.postMessage({ examiner: quoi, avec });
    });
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    return rendu;
  };

  function bloquer(raison) {
    if (attendue) attendue.non(new Error(raison));
    else if (scenes[scene.rang] === scene) queueMicrotask(() => reprendreSans(scene.rang, raison));
  }

  return { e, demarrer, aller, examiner, prete: () => prete, mesurer: () => taille !== `${cadre.clientWidth}x${cadre.clientHeight}` && demarrer() };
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

/** Les photos de l'ouverture : quelques-unes du récap, une par scène, qui défilent sous le titre. */
const bandeAnnonce = () => (CALME ? [] : [...new Map(D.scenes.flatMap((s) => s.images.filter((p) => !p.video).slice(0, 1)).map((p) => [p.src, p])).values()].slice(0, 5));

const MODELES = {
  ouverture: (s) => {
    const vues = bandeAnnonce();
    // La première image de la vidéo est celle qu'une messagerie montre avant la lecture : le titre et une photo y sont déjà.
    const titre = [s.champs.pour && el("span", "sur-titre", s.champs.pour), zoneTexte(0.32, ecrire(s.champs.titre, "titre", vues.length < 2 ? 200 : -2000, 13, 7)), el("p", "petit", s.champs.sousTitre)];
    if (vues.length < 2) return corps("centre", petitDessin(s), ...titre);
    const pas = enCours.duree / vues.length;
    return corps("bord inverse", zone(...vues.map((p, n) => {
      const debut = n && surLeTemps(n * pas);
      return photo(p, { debut: n ? debut : -1000, duree: 180, plans: [{ debut, fin: enCours.duree }] });
    })), el("div", "entete", ...titre));
  },
  titre: (s) => s.images[0]
    ? corps("bord", zone(photo(s.images[0])), zoneTexte(0.32, dire(s.champs.texte, "titre", 300, 11)))
    : corps("centre", petitDessin(s), zoneTexte(s.dessin ? 0.42 : 0.7, dire(s.champs.texte, "titre", 150, 15, 5))),
  photo: (s) => corps(`bord${s.rang % 3 === 1 ? " inverse" : ""}`, zone(photo(s.images[0])),
    zoneTexte(0.26, dire(s.champs.texte, "", 350, 9), petitDessin(s))),
  mosaique: (s) => {
    const n = s.images.length;
    const rangees = RANGEES[n] ?? [n];
    const poids = rangees.map((r) => (r === 1 ? 1.35 : 1)); // une photo seule sur sa rangée est plus haute
    const total = poids.reduce((a, b) => a + b, 0);
    // Une photo par temps, tant que la série tient dans la moitié de la scène.
    const pas = Math.min(surLeTemps(Math.max(BATTEMENT, 600)), (enCours.duree * 0.5) / n);
    let haut = 0;
    const grille = rangees.flatMap((r, l) => {
      const h = poids[l] / total;
      const y = haut;
      haut += h;
      return Array.from({ length: r }, (_, c) => [c / r + 0.012, y + 0.008, 1 / r - 0.024, h - 0.016]);
    }).map((place, i) => {
      // Elle se montre en grand au milieu, puis va prendre sa place.
      const [x, y, l, h] = place;
      const venue = VIF >= 2 && { translate: `${((0.5 - x - l / 2) / l) * 100}% ${((0.5 - y - h / 2) / h) * 100}%`, scale: String(Math.min(2.2, 0.85 / Math.max(l, h))) };
      return photo(s.images[i], { petite: true, debut: i * pas, zone: place, tourner: n <= 6, ...(venue && { venue }) });
    });
    return corps("", zone(...grille), zoneTexte(0.26, dire(s.champs.texte, "", 300, 8.4), petitDessin(s)));
  },
  chiffre: (s) => {
    const fin = Number(String(s.champs.nombre).replace(/\D/g, "")) || 0;
    const nombre = el("div", "nombre", String(fin));
    const taille = s.images[0] ? Math.min(34, 84 / String(fin).length) : Math.min(62, 124 / String(fin).length);
    nombre.style.fontSize = `calc(${taille} * var(--u))`;
    apparaitre(nombre, 100, { scale: ".4", ...(VIF >= 2 && { rotate: "-8deg" }) });
    const duree = CALME ? 0 : Math.min(1500, 400 + fin * 90) * ALLURE;
    enCours.compteurs.push((t) => {
      const x = duree ? Math.min(1, Math.max(0, (t - 200) / duree)) : 1;
      nombre.textContent = String(Math.round(fin * (1 - (1 - x) ** 3)));
      return t < 240 + duree;
    });
    return s.images[0]
      ? corps("", zone(photo(s.images[0])), el("div", "compte", nombre), zoneTexte(0.25, dire(s.champs.texte, "", 500, 8.6)))
      : corps("centre", petitDessin(s), nombre, zoneTexte(0.38, dire(s.champs.texte, "", 600, 10)));
  },
  /** Deux photos à la suite, chacune en grand : la seconde arrive avec son texte et couvre la première. */
  comparaison: (s) => {
    const texte = dire(`${s.champs.gauche} ${s.champs.droite}`, "", 300, 9);
    // Le côté droit commence à la phrase qui dépasse le côté gauche.
    let lus = 0;
    const temps = enCours.temps;
    const bascule = temps.find((t) => (lus += t.texte.length + 1) > s.champs.gauche.length + 1)?.debut || surLeTemps(enCours.duree / 2);
    const sienne = (de, a) => {
      const siens = temps.filter((t) => t.debut >= de && t.debut < a);
      return siens.length ? siens.map((t) => ({ ...t, fin: Math.min(t.fin, a) })) : [{ debut: de, fin: a }];
    };
    return corps("bord", zone(photo(s.images[0], { plans: sienne(0, bascule) }),
      photo(s.images[1], { debut: bascule - 120, venue: { translate: "104% 0" }, duree: 420 * ALLURE, plans: sienne(bascule, enCours.duree) })), zoneTexte(0.26, texte));
  },
  duo: (s) => corps("", s.images.length > 1
    ? zone(photo(s.images[0], { zone: [-0.02, 0, 0.72, 0.62], venue: { translate: "-60% 0" }, plans: [{ debut: 0, fin: enCours.duree }] }), photo(s.images[1], { zone: [0.3, 0.38, 0.72, 0.62], debut: surLeTemps(500), venue: { translate: "60% 0" }, plans: [{ debut: 0, fin: enCours.duree }], envers: true }))
    : zone(photo(s.images[0])), zoneTexte(0.25, dire(s.champs.texte, "titre", 400, 9), petitDessin(s))),
  /** La citation, puis la phrase qui l'accompagne. Dans l'autre ordre si cette phrase l'annonce. */
  citation: (s) => {
    const { citation, texte } = s.champs;
    const parts = !texte ? [[citation, true]] : texte.trimEnd().endsWith(":") ? [[texte, false], [citation, true]] : [[citation, true], [texte, false]];
    const total = parts.reduce((n, [t]) => n + t.split(" ").length + 3, 0);
    const entiere = enCours.duree;
    let debut = 0;
    const temps = parts.flatMap(([t], n) => {
      const duree = n === parts.length - 1 ? entiere - debut : surLeTemps(((t.split(" ").length + 3) / total) * entiere);
      enCours.duree = duree;
      const siens = decouper(t).map((x) => ({ ...x, debut: x.debut + debut, fin: x.fin + debut, dernier: x.dernier && n === parts.length - 1, cite: parts[n][1] }));
      debut += duree;
      return siens;
    });
    enCours.duree = entiere;
    enCours.temps = CALME ? null : temps;
    const e = el("div", "phrases", ...temps.map((t) => (CALME ? ecrire(t.texte, t.cite ? "titre" : "", 0, t.cite ? 10 : 5.6) : phrase(t, t.cite ? "titre" : "", 250, t.cite ? 11 : 8.4))));
    if (CALME) e.classList.add("ensemble");
    return corps(s.images[0] ? "" : "centre", s.images[0] && zone(photo(s.images[0])), !s.images[0] && petitDessin(s), el("div", "guillemet", "“"), zoneTexte(s.images[0] ? 0.28 : 0.5, e));
  },
  extrait_video: (s) => corps("bord", zone(photo(s.images[0], { zoom: false })), zoneTexte(0.25, dire(s.champs.texte, "", 350, 8.6))),
  diplome: (s) => {
    const e = el("div", "diplome", petitDessin(s), el("p", "petit", D.mots.decerne), el("p", "titre nom", s.champs.pour), el("div", "filet"),
      zoneTexte(0.26, dire(s.champs.texte, "titre", 500, 8.6)));
    if (!s.images[0]) e.insertAdjacentHTML("beforeend", `<svg class="sceau" viewBox="0 0 100 100" aria-hidden="true"><path d="M35 60L26 98l24-13 24 13-9-38z" fill="var(--accent2)"/><path d="${etoile(16, 46, 40)}" fill="var(--accent)"/><circle cx="50" cy="46" r="26" fill="none" stroke="var(--sur-accent)" stroke-width="2.5"/><path d="M39 46l8 8 15-16" fill="none" stroke="var(--sur-accent)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
    apparaitre(e, 0, { scale: ".95" });
    if (e.lastElementChild.classList.contains("sceau")) animer(e.lastElementChild, [{ opacity: 0, scale: "2.2", rotate: "-25deg" }, { opacity: 1, scale: "1", rotate: "-8deg" }], 1100 * ALLURE, 380);
    return corps("", s.images[0] && zone(photo(s.images[0], { debut: 200 })), e);
  },
  sur_mesure: (s) => {
    decouper(s.champs.texte ?? "");
    enCours.bac = isoler(s, enCours);
    return enCours.bac.e;
  },
  final: (s) => corps("bord", zone(photo(s.images[0])), zoneTexte(0.28, dire(s.champs.texte, "titre", 350, 9.6), petitDessin(s))),
};

/** Combien de photos par rangée, selon leur nombre : jamais de bande étroite qui couperait un groupe. */
const RANGEES = { 3: [1, 2], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3] };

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
  glisser: [{ opacity: 1, translate: "100% 0" }, { opacity: 1, translate: "0 0" }],
  poser: [{ opacity: 0, scale: "1.12" }, { opacity: 1, scale: "1" }],
  zoom: [{ opacity: 0, scale: ".6" }, { opacity: 1, scale: "1" }],
  volet: [{ opacity: 1, clipPath: "inset(100% 0 0 0)" }, { opacity: 1, clipPath: "inset(0 0 0 0)" }],
  eclat: [{ opacity: 1, clipPath: "circle(0% at 50% 60%)" }, { opacity: 1, clipPath: "circle(125% at 50% 60%)" }],
};

/** Et comment la précédente s'en va : elle bouge aussi, sinon la nouvelle a l'air posée dessus. */
const DEPARTS = { glisser: [{ translate: "0 0" }, { translate: "-32% 0" }], volet: [{ translate: "0 0" }, { translate: "0 -14%" }], zoom: [{ scale: "1" }, { scale: "1.14" }], poser: [{ scale: "1" }, { scale: ".92" }] };

function construireScene(s, rang, debut) {
  if (s.code && CALME) Object.assign(s, s.repli, { code: null }); // rien ne doit bouger : l'app s'en charge
  enCours = { animations: [], photos: [], videos: [], compteurs: [], decors: [], temps: null, modele: s.modele, debut, duree: s.duree, rang };
  const fond = FOND_DEMANDE[s.fond] ?? FOND_DE[s.modele] ?? FONDS[rang % FONDS.length];
  const contenu = MODELES[s.modele]({ ...s, rang });
  enCours.e = el("section", `scene modele-${s.modele} ${fond}`, !enCours.bac && decorer(fond), contenu);
  // Jamais de rebond ici : il découvrirait le bord de l'écran.
  if (rang > 0) animer(enCours.e, ENTREES[s.entree] ?? ENTREES.fondu, 0, PASSAGE, "cubic-bezier(.3,.05,.15,1)");
  const suivante = D.scenes[rang + 1];
  if (suivante) {
    // Le texte part d'abord : deux textes ne se lisent pas l'un sur l'autre.
    for (const e of contenu.querySelectorAll(".zone-texte, .sur-titre, .petit, .nombre, .guillemet")) sortir(e, s.duree);
    if (!CALME && DEPARTS[suivante.entree]) animer(contenu, DEPARTS[suivante.entree], s.duree, PASSAGE, "cubic-bezier(.3,.05,.15,1)");
  }
  return enCours;
}

function construire() {
  let debut = 0;
  D.scenes.forEach((s, rang) => {
    scenes.push(construireScene(s, rang, debut));
    cadre.append(scenes[rang].e);
    scenes[rang].bac?.demarrer();
    debut += s.duree;
  });
}

/** Une scène sur mesure qui ne démarre pas laisse sa place à un modèle de l'app. */
const attendreLesBacs = () => Promise.all(scenes.map((s, rang) => s.bac?.prete().catch((e) => {
  console.warn(`Scène ${rang} remplacée : ${e.message}`);
  remplacer(rang);
})));

const remplacees = [];
const soucis = {}; // les erreurs d'une scène à l'essai, si elle s'est arrêtée
function remplacer(rang) {
  const s = scenes[rang];
  if (!s.bac) return;
  remplacees.push(rang);
  Object.assign(D.scenes[rang], D.scenes[rang].repli, { code: null });
  scenes[rang] = construireScene(D.scenes[rang], rang, s.debut);
  s.e.replaceWith(scenes[rang].e);
}

/** Pendant la lecture : le modèle de l'app reprend là où la scène s'est arrêtée. */
function reprendreSans(rang, raison) {
  if (!scenes[rang].bac) return;
  console.warn(`Scène ${rang} remplacée : ${raison}`);
  remplacer(rang);
  mesurer();
  aller(instant);
}

/** Avant de filmer : la scène se joue jusqu'au bout, car une boucle peut n'arriver qu'en cours de route. Son temps est le nôtre, elle refera donc la même chose. */
async function eprouver(rang) {
  const s = scenes[rang];
  await s.bac?.aller(s.duree - 1, true).catch((e) => {
    console.warn(`Scène ${rang} remplacée : ${e.message}`);
    remplacer(rang);
    mesurer();
  });
}

function mesurer() {
  for (const e of cadre.querySelectorAll("[data-taille]")) ajuster(e);
  cadre.querySelectorAll(".phrases").forEach(accorder);
  for (const s of scenes) {
    s.e.querySelectorAll(".corps, .diplome").forEach(contenir);
    s.photos.forEach(placerPhoto);
    placerDecors(s);
    s.bac?.mesurer();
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

function aller(t, precis = false) {
  instant = Math.min(DUREE - 1, Math.max(0, t));
  const rang = rangA(instant);
  scenes.forEach((s, n) => {
    const local = instant - s.debut;
    const vue = n === rang || (n === rang - 1 && instant - scenes[rang].debut < PASSAGE);
    s.e.classList.toggle("vue", vue);
    if (!vue) return;
    for (const a of s.animations) a.currentTime = local;
    for (const f of s.compteurs) f(local);
    if (!precis) s.bac?.aller(local);
  });
  courante = rang;
}

/** Pour la vidéo : attend que les extraits soient à la bonne image. Rend 0 si rien ne bouge, 1 si c'est très lent, 2 sinon. */
async function allerPrecisement(t) {
  aller(t, true);
  const s = scenes[courante];
  const bacs = scenes.filter((x) => x.bac && x.e.classList.contains("vue"));
  await Promise.all(bacs.map((x) => x.bac.aller(instant - x.debut, true)));
  // C'est la page qui attend l'affichage : le navigateur endort un cadre tant qu'il est hors de l'écran.
  if (bacs.length > 0) await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  await Promise.all(s.videos.map((v) => new Promise((fini) => {
    const vise = ((t - s.debut) / 1000) % (v.duration || 1);
    if (Math.abs(v.currentTime - vise) < 0.001) return fini();
    v.onseeked = fini;
    v.currentTime = vise;
  })));
  if (bacs.length > 0 || s.videos.length > 0 || s.compteurs.some((f) => f(t - s.debut))) return 2;
  if (scenes.some((x) => x.e.classList.contains("vue") && x.photos.some((m) => m.camera))) return 2; // une image sur deux ferait saccader la caméra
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

/** Un instant où la phrase est entièrement écrite : c'est là qu'on s'arrête pour montrer une scène. */
function lisible(s) {
  const vise = s.duree * 0.6;
  const t = s.temps?.find((x) => vise < x.fin);
  return s.debut + (t ? Math.min(t.fin - SORTIE - 40, Math.max(vise, t.debut + (t.fin - t.debut) * 0.75)) : Math.min(s.duree - SORTIE - 40, Math.max(vise, 2500 * ALLURE)));
}

function sauter(de) {
  const s = scenes[courante];
  // Revenir : au début de la scène, ou à la précédente si on y est déjà.
  const vers = de < 0 && instant - s.debut > 1200 ? courante : Math.min(scenes.length - 1, Math.max(0, courante + de));
  if (de > 0 && courante === scenes.length - 1) return;
  aller(joue ? scenes[vers].debut : lisible(scenes[vers]));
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
      aller(lisible(s));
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
  await attendreLesBacs();
  await poserMatiere();
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
  await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  await Promise.all([...document.querySelectorAll("video")].map((v) => v.readyState >= 2 || new Promise((ok) => { v.onloadeddata = v.onerror = ok; v.load(); })));
  mesurer();
  aller(EXPORT || D.lance ? 0 : lisible(scenes[0]));
  if (!EXPORT) {
    brancher();
    direDessinee();
    if (D.lance) setTimeout(commencer, 200); // le temps que l'aperçu précédent s'efface
  }
})();
globalThis.recap = { duree: DUREE, pret, aller: allerPrecisement, eprouver, soucis, surMesure: () => scenes.flatMap((s, n) => (s.bac ? [n] : [])), remplacees, remplacer: (rang) => {
  remplacer(rang);
  mesurer();
} };
