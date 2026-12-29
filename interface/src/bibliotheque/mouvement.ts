import { useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";

/** Ce que les mouvements veulent dire : docs/image-de-marque.md, « Le mouvement ». Leur dessin est dans theme.css. */
type Options = {
  /** avant : plus loin dans l'app. arriere : vers l'accueil. Sans lui, un simple fondu. */
  sens?: "avant" | "arriere";
  /** Les data-voyage du titre qui passe d'un écran à l'autre, du plus voulu au moins voulu. */
  titres?: string[];
};

/** Ces éléments gardent leur nom d'un écran à l'autre : data-voyage="formulaire". */
const FIXES = ["entete", "formulaire"];

let enCours: ViewTransition | undefined;
let nommes: HTMLElement[] = [];
let enMouvement = false;

/**
 * Pendant une transition, Chrome donne les clics à la page entière, pas à ce qui est dessous.
 * Appuyer termine donc le mouvement, et le clic est rendu à l'élément visé.
 */
let aRendre = false;
addEventListener("pointerdown", (e) => {
  aRendre = enMouvement && e.target === document.documentElement;
  if (aRendre) enCours?.skipTransition();
}, true);
addEventListener("click", (e) => {
  if (!aRendre || e.target !== document.documentElement) return;
  aRendre = false;
  const vise = document.elementFromPoint(e.clientX, e.clientY);
  if (!vise || vise === document.documentElement) return;
  vise.closest<HTMLElement>("a, button, input, select, textarea")?.focus({ preventScroll: true });
  vise.dispatchEvent(new MouseEvent("click", e));
}, true);

function denommer() {
  for (const e of nommes) e.style.viewTransitionName = "";
  nommes = [];
}

/** Nomme ce qui voyage. Seulement ce qui se voit : venu de hors de l'écran, il traverserait toute la page. */
function nommer(titres: string[]) {
  denommer();
  const visible = (cle: string) => [...document.querySelectorAll<HTMLElement>(`[data-voyage="${CSS.escape(cle)}"]`)].find((e) => {
    const { top, bottom, left, right } = e.getBoundingClientRect();
    const cadre = e.closest("[data-cadre]")?.getBoundingClientRect(); // une rangée qui défile cache ce qui en dépasse
    return bottom > 0 && top < innerHeight && right > (cadre?.left ?? 0) && left < (cadre?.right ?? innerWidth);
  });
  const poser = (nom: string, e?: HTMLElement) => {
    if (!e) return;
    e.style.viewTransitionName = nom;
    nommes.push(e);
  };
  for (const nom of FIXES) poser(nom, visible(nom));
  poser("titre", titres.map(visible).find(Boolean));
}

/**
 * Change l'écran en l'animant. L'animation ne retarde rien : on peut déjà cliquer sur ce qui arrive.
 * Sans animation si le système demande de les réduire, ou si le navigateur ne sait pas faire.
 */
export function animer(changer: () => void | Promise<void>, { sens, titres = [] }: Options = {}) {
  const jouer = () => flushSync(changer as () => void) as void | Promise<void>;
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return void jouer();

  enCours?.skipTransition();
  document.documentElement.dataset.sens = sens ?? "";
  nommer(titres);
  const celle = document.startViewTransition(async () => {
    await jouer();
    nommer(titres);
  });
  enCours = celle;
  enMouvement = false;
  // Refusée quand elle est passée : une autre commence, ou l'onglet est caché.
  celle.ready.then(() => { enMouvement = enCours === celle; }, () => undefined);
  void celle.finished.catch(() => undefined).then(() => {
    if (enCours !== celle) return;
    enCours = undefined;
    enMouvement = false;
    delete document.documentElement.dataset.sens;
    denommer();
  });
}

/** Ce qui s'ajoute à une liste sous les yeux du créateur y arrive en rebondissant ; ce qui y était déjà ne bouge pas. À donner à chaque élément. */
export function useNaissances(cles: number[]) {
  const [rangs] = useState(() => new Map(cles.map((c) => [c, -1])));
  let rang = 0;
  for (const c of cles) if (!rangs.has(c)) rangs.set(c, rang++);
  return (cle: number): { className?: string; style?: CSSProperties } => {
    const sien = rangs.get(cle) ?? -1;
    return sien < 0 ? {} : { className: "nait", style: { "--rang": Math.min(sien, 8) } as CSSProperties };
  };
}
