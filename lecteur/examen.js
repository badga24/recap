/* Ajouté au bac à sable quand une IA essaie sa scène, jamais dans un récap : ce que la scène montre vraiment, et ses erreurs. */
  examen = (() => {
    const soucis = [];
    let premiere = 0; // la ligne du script qui précède la scène

    /** Une erreur, et sa ligne dans le script de la scène. Rien si elle vient d'ailleurs. */
    function noter(x) {
      const lignes = [...String(x?.stack ?? "").matchAll(/srcdoc:(\d+):\d+/g)].map((m) => Number(m[1]) - premiere).filter((n) => n > 0);
      const souci = { message: String(x).slice(0, 300), ligne: lignes[0] ?? null };
      if (soucis.length < 20 && !soucis.some((s) => s.message === souci.message && s.ligne === souci.ligne)) soucis.push(souci);
    }
    console.error = (...x) => x.forEach(noter);
    addEventListener("error", (e) => noter(e.error ?? e.message));
    addEventListener("unhandledrejection", (e) => noter(e.reason));

    // Une photo dessinée sur une toile n'est nulle part dans la page : on note qu'elle a servi.
    const dessinees = new Set();
    for (const [classe, nom] of [["CanvasRenderingContext2D", "drawImage"], ["CanvasRenderingContext2D", "createPattern"], ["WebGLRenderingContext", "texImage2D"], ["WebGL2RenderingContext", "texImage2D"]]) {
      const vrai = globalThis[classe]?.prototype[nom];
      if (vrai) globalThis[classe].prototype[nom] = function (...x) {
        for (const v of x) if (v instanceof HTMLImageElement) dessinees.add(v.src);
        return vrai.apply(this, x);
      };
    }

    const croiser = (a, b) => ({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
    const parents = function* (e) { for (let p = e; p && p !== document.documentElement; p = p.parentElement) yield p; };
    /** Ce qui reste d'un rectangle une fois coupé par l'écran et par les zones qui cachent ce qui dépasse. */
    function reste(e, r) {
      let vu = croiser(r, { left: 0, top: 0, right: innerWidth, bottom: innerHeight });
      for (const p of parents(e)) if (p !== document.body && getComputedStyle(p).overflow !== "visible") vu = croiser(vu, p.getBoundingClientRect());
      return vu;
    }
    const cote = (a, b) => Math.max(0, b - a);

    function* textes() {
      const marcheur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = marcheur.nextNode());) if (!n.parentElement.closest("script, style, title, desc") && n.data.trim()) yield n;
    }

    function regarder(photos) {
      const mots = [];
      for (const n of textes()) for (const m of n.data.matchAll(/\S+/g)) {
        const zone = document.createRange();
        zone.setStart(n, m.index);
        zone.setEnd(n, m.index + m[0].length);
        const r = zone.getBoundingClientRect();
        const vu = reste(n.parentElement, r);
        const [l, h] = [r.right - r.left, r.bottom - r.top];
        mots.push({ texte: m[0], x: r.left, y: r.top, l, h, entier: l * h === 0 || (cote(vu.left, vu.right) > l * 0.96 && cote(vu.top, vu.bottom) > h * 0.75) });
      }
      const vues = new Set(dessinees);
      for (const e of document.querySelectorAll("img, image")) {
        const vu = reste(e, e.getBoundingClientRect());
        const opaque = [...parents(e)].reduce((o, p) => o * Number(getComputedStyle(p).opacity), 1);
        if (cote(vu.left, vu.right) * cote(vu.top, vu.bottom) > innerWidth * innerHeight * 0.01 && opaque > 0.15 && getComputedStyle(e).visibility === "visible") vues.add(e.src || e.href?.baseVal);
      }
      return { mots, soucis, photos: photos.flatMap(({ image }, i) => (vues.has(image.src) ? [i + 1] : [])) };
    }

    /** Efface l'encre, et rien d'autre : ce qui change à l'image est ce qu'on lisait. Répond une fois l'écran redessiné, sinon la photo montrerait encore l'ancien. */
    let effaces = [];
    function encre(visible) {
      for (const [e, avant] of effaces) e.setAttribute("style", avant);
      effaces = visible ? [] : [...new Set([...textes()].map((n) => n.parentElement))].map((e) => [e, e.getAttribute("style") ?? ""]);
      for (const [e] of effaces) {
        const s = getComputedStyle(e);
        if (s.webkitBackgroundClip === "text") e.style.setProperty("background-image", "none", "important");
        for (const quoi of ["-webkit-text-fill-color", "-webkit-text-stroke-color", "text-decoration-color"]) e.style.setProperty(quoi, "transparent", "important");
        if (e instanceof SVGElement) for (const quoi of ["fill", "stroke"]) e.style.setProperty(quoi, "transparent", "important");
      }
      return new Promise((ok) => auProchainDessin(() => auProchainDessin(() => ok(true))));
    }

    return {
      soucis, regarder, encre,
      situer: () => { premiere = Number([...new Error().stack.matchAll(/srcdoc:(\d+):\d+/g)].at(-1)?.[1]) || 0; },
    };
  })();
