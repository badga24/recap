"use strict";
// Le seul chemin vers Internet que les règles de la page ne ferment pas. En premier, et dans le même script que la scène :
// une copie de ce script, dans un autre cadre, repasse toujours par ici.
delete this.RTCPeerConnection;
delete this.webkitRTCPeerConnection;
delete this.WebTransport;

/*COMMUNS*/

/* Joue une scène sur mesure, dans un cadre isolé. Elle vit dans le temps de l'app : horloge, minuteries et hasard sont les nôtres. */
const jouerScene = (() => {
  const PAS = 1000 / 60;
  const images = new Map();
  const minuteries = new Map();
  const departs = new WeakMap();
  const PATIENCE = 2000; // le temps réel qu'un instant de la scène peut prendre. Au-delà, elle tourne en rond
  let [maintenant, fait, vise, numero, enRoute] = [0, 0, 0, 0, false];

  // ---- Les boucles ----

  const heure = performance.now.bind(performance); // la vraie : une scène qui boucle arrête aussi la nôtre
  let [depuis, tours, bloquee] = [heure(), 0, null];
  /** Un instant commence : la scène a de nouveau tout son temps. */
  const souffleNeuf = (patience = PATIENCE) => (depuis = heure() + patience - PATIENCE);
  /** L'app l'ajoute à la condition de chaque boucle de la scène (boucles.py). */
  globalThis.__tour = () => {
    if (!bloquee && (++tours & 15) === 0 && heure() - depuis > PATIENCE) bloquee = new Error("Une boucle ne finit pas.");
    if (bloquee) throw bloquee;
    return true;
  };

  // ---- Le temps ----

  const auProchainDessin = window.requestAnimationFrame.bind(window); // le vrai
  window.requestAnimationFrame = (f) => (images.set(++numero, f), numero);
  window.cancelAnimationFrame = (n) => void images.delete(n);
  const minuter = (repete) => (f, delai = 0, ...args) => {
    const duree = Math.max(1, Number(delai) || 0);
    minuteries.set(++numero, { f, args, quand: maintenant + duree, tous: repete && duree });
    return numero;
  };
  const [patienter, oublier] = [window.setTimeout.bind(window), window.clearTimeout.bind(window)]; // les vraies minuteries, pour nous seulement
  window.setTimeout = minuter(false);
  window.setInterval = minuter(true);
  window.clearTimeout = window.clearInterval = (n) => void minuteries.delete(n);
  performance.now = () => maintenant;
  const ORIGINE = Date.UTC(2026, 0, 1);
  window.Date = class extends Date {
    constructor(...args) { super(...(args.length ? args : [ORIGINE + maintenant])); }
    static now() { return ORIGINE + maintenant; }
  };

  function essayer(f, args) {
    try {
      f(...args);
    } catch (e) {
      console.error(e); // la scène s'arrête là où elle en est, le récap continue
    }
  }

  function avancer(t) {
    maintenant = t;
    souffleNeuf();
    for (const [n, m] of [...minuteries].sort((a, b) => a[1].quand - b[1].quand || a[0] - b[0])) {
      if (m.quand > t || !minuteries.has(n)) continue;
      if (m.tous) m.quand += m.tous;
      else minuteries.delete(n);
      essayer(m.f, m.args);
    }
    const dues = [...images.values()];
    images.clear();
    for (const f of dues) essayer(f, [t]);
    for (const a of document.getAnimations()) {
      if (!departs.has(a)) {
        departs.set(a, t);
        a.pause();
      }
      a.currentTime = t - departs.get(a);
    }
  }

  const souffle = new MessageChannel();
  /** Laisse passer les promesses de la scène avant l'instant d'après : sauter ou avancer pas à pas donne la même image. */
  const souffler = () => new Promise((ok) => {
    souffle.port1.onmessage = ok;
    souffle.port2.postMessage(0);
  });

  /** « signe » : appelé de temps en temps, un long rattrapage n'est pas une scène bloquée. */
  async function rattraper(signe) {
    enRoute = true;
    let dernier = heure();
    while (fait < vise && !bloquee) {
      avancer(++fait * PAS);
      await souffler();
      if (heure() - dernier > 500) {
        dernier = heure();
        signe();
      }
    }
    enRoute = false;
  }

  // ---- La boîte à outils ----

  function boiteAOutils(d) {
    const u = Math.min(innerWidth / 100, (innerHeight * 0.5625) / 100);

    /** Une photo qui remplit sa zone sans couper personne. */
    function photo(n, zone = document.createElement("div")) {
      const p = d.photos[n - 1];
      if (!p) return zone.remove();
      zone.classList.add("photo");
      const [fond, image] = [p.image.cloneNode(), p.image.cloneNode()];
      fond.className = "derriere";
      zone.prepend(fond, image);
      const placer = () => {
        const c = cadrer({ p }, zone.clientWidth, zone.clientHeight);
        Object.assign(image.style, { width: `${c.l}px`, height: `${c.h}px`, left: `${c.x}px`, top: `${c.y}px` });
        fond.style.display = c.entier ? "" : "none";
      };
      zone.isConnected ? placer() : new MutationObserver((_, o) => zone.isConnected && (o.disconnect(), placer())).observe(document.body, { childList: true, subtree: true });
      return zone;
    }

    /** Le texte de la scène, phrase après phrase, à la plus grande taille qui tient dans la zone. */
    function ecrire(zone, { taille = Number(zone.dataset.taille) || 10, mini = 4 } = {}) {
      zone.classList.add("texte");
      const phrases = d.temps.map((t) => {
        const e = document.createElement("p");
        t.texte.split(/(?<= )/).forEach((m, n, mots) => {
          const mot = document.createElement("span");
          mot.textContent = m;
          e.append(mot);
          mot.animate([{ opacity: 0, translate: "0 .4em" }, { opacity: 1, translate: "0 0" }],
            { delay: Math.max(250, t.debut) + n * Math.min(70, 900 / mots.length), duration: 450, easing: "cubic-bezier(.2,0,0,1)", fill: "both" });
        });
        if (!t.dernier || d.suivie) e.animate([{ opacity: 1 }, { opacity: 0 }], { delay: t.fin - 160, duration: 160, fill: "forwards" });
        return e;
      });
      zone.replaceChildren(...phrases);
      const deborde = () => phrases.some((e) => e.offsetHeight > zone.clientHeight || e.scrollWidth > zone.clientWidth + 1);
      let t = taille;
      do zone.style.fontSize = `${t * u}px`; while (deborde() && (t *= 0.94) > mini);
      return zone;
    }

    /** Une toile de la taille de l'écran, nette sur un téléphone. On y dessine dans les mêmes unités que la page. */
    function toile(zone = document.body) {
      const e = document.createElement("canvas");
      const nettete = Math.min(2, devicePixelRatio);
      const [l, h] = [zone.clientWidth, zone.clientHeight];
      Object.assign(e, { width: l * nettete, height: h * nettete });
      Object.assign(e.style, { position: "absolute", inset: 0, width: "100%", height: "100%" });
      zone.append(e);
      const x = e.getContext("2d");
      x.scale(nettete, nettete);
      return x;
    }

    return {
      u, largeur: innerWidth, hauteur: innerHeight, duree: d.duree, battement: d.battement, mouvement: d.mouvement, couleurs: d.couleurs,
      texte: d.texte, champs: d.champs, phrases: d.temps.map(({ texte, debut, fin }) => ({ texte, debut, fin })), photos: d.photos.map(({ image, l, h, visages }) => ({ image, l, h, visages })),
      photo, ecrire, toile, cadrer: (n, l, h) => cadrer({ p: d.photos[n - 1] }, l, h),
    };
  }

  /** Il arrive à Chrome de ne jamais répondre à decode() dans un cadre isolé. La photo est là quand même : il la décodera en la dessinant. */
  function decoder(image) {
    let minuterie;
    const chargee = new Promise((ok) => {
      image.onload = () => {
        minuterie = patienter(() => {
          image.decoding = "sync";
          ok();
        }, 1000);
      };
    });
    return Promise.race([image.decode().finally(() => {
      image.onload = null;
      oublier(minuterie);
    }), chargee]);
  }

  async function preparer(d) {
    Math.random = semer(d.graine);
    for (const [nom, valeur] of Object.entries(d.styles)) document.documentElement.style.setProperty(nom, valeur);
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
    await Promise.all(d.photos.map(async (p) => {
      p.image = Object.assign(new Image(), { src: p.affiche ?? p.src, alt: "" });
      await decoder(p.image);
    }));
    const outils = boiteAOutils(d);
    document.documentElement.style.setProperty("--u", `${outils.u}px`);
    for (const e of document.querySelectorAll("[data-photo]")) outils.photo(Number(e.dataset.photo), e);
    for (const e of document.querySelectorAll("[data-texte]")) outils.ecrire(e);
    return outils;
  }

  let examen = null;
/*EXAMEN*/

  return (scene) => examen?.situer() || addEventListener("message", async (e) => {
    if (e.source !== parent || !e.data?.scene) return;
    let outils;
    const port = e.ports[0];
    port.postMessage({ vivante: true });
    try {
      outils = await preparer(e.data.scene);
      souffleNeuf(2 * PATIENCE); // elle prépare souvent beaucoup de choses d'un coup
      await scene(outils);
      avancer(0);
      if (bloquee) throw bloquee;
    } catch (x) {
      if (examen) console.error(x);
      return port.postMessage({ erreur: String(x), soucis: examen?.soucis });
    }
    port.onmessage = async ({ data: { t, n, examiner, avec } }) => {
      if (examiner) return port.postMessage({ examen: await examen[examiner](avec ?? outils.photos) });
      vise = Math.max(vise, Math.round(t / PAS));
      if (!enRoute) await rattraper(() => port.postMessage({ enVie: true }));
      port.postMessage(bloquee ? { bloquee: String(bloquee), soucis: examen?.soucis } : { fait: n });
    };
    port.postMessage({ prete: true });
  }, { once: true });
})();

jouerScene((recap) => {
__SCENE__
});
