import { createElement, Fragment, type ReactNode } from "react";
import { EN } from "./en";

/** Un texte de l'app, tel qu'il s'écrit en français. Ce qui suit « | » dit de quel sens on parle, et ne s'affiche pas. */
export type Cle = keyof typeof EN;
type Textes = Record<Cle, string>;

/** Le français est dans le code : il n'a pas besoin de table. Une table à qui il manque un texte ne passe pas la vérification des types. */
const TABLES = {
  fr: { nom: "Français", locale: "fr-FR", textes: undefined },
  en: { nom: "English", locale: "en-US", textes: EN },
} satisfies Record<string, { nom: string; locale: string; textes: Textes | undefined }>;

export type Langue = keyof typeof TABLES;
export const LANGUES = Object.entries(TABLES).map(([id, { nom }]) => ({ id: id as Langue, nom }));

let langue: Langue = "fr";

/** À appeler avant de charger les écrans : ils lisent leurs textes en se chargeant. */
export function parler(choisie: string) {
  langue = choisie in TABLES ? (choisie as Langue) : "fr";
  document.documentElement.lang = langue;
}

export const langueActuelle = () => langue;
/** Pour les dates, les nombres et les listes. */
export const locale = () => TABLES[langue].locale;

/** Les trous d'un texte : « Visage {n} » demande n. */
type Trous<T extends string> = T extends `${string}{${infer N}}${infer Reste}` ? N | Trous<Reste> : never;
type Valeurs<C extends string> = [Trous<C>] extends [never] ? [] : [Record<Trous<C>, string | number>];

const remplir = (texte: string, valeurs: Record<string, string | number> = {}) =>
  texte.replace(/\{(\w+)\}/g, (trou, nom: string) => String(valeurs[nom] ?? trou));

const ecrit = (cle: Cle) => (TABLES[langue].textes as Textes | undefined)?.[cle] ?? cle.split("|")[0]!;

/** Un texte dans la langue choisie : t("Visage {n}", { n: 3 }). */
export const t = <C extends Cle>(cle: C, ...[valeurs]: Valeurs<C>) => remplir(ecrit(cle), valeurs);

/** Un texte dont une partie est un lien ou du gras : phrase("<a>Relie une IA</a> d'abord.", { a: (x) => <LienTexte …>{x}</LienTexte> }). */
export function phrase<C extends Cle>(cle: C, balises: Record<string, (contenu: string) => ReactNode>, ...[valeurs]: Valeurs<C>): ReactNode[] {
  return ecrit(cle).split(/(<(\w+)>.*?<\/\2>)/).flatMap((morceau, rang) => {
    if (rang % 3 === 2) return []; // le nom de la balise, déjà lu avec le morceau d'avant
    const [, nom, contenu] = /^<(\w+)>(.*)<\/\1>$/.exec(morceau) ?? [];
    const rendre = nom && balises[nom];
    return [createElement(Fragment, { key: rang }, rendre ? rendre(remplir(contenu!, valeurs)) : remplir(morceau, valeurs))];
  });
}

const MOTS = {
  anecdote: ["aucune anecdote", "{n} anecdote", "{n} anecdotes"],
  document: ["aucun document", "{n} document", "{n} documents"],
  échec: ["aucun échec", "{n} échec", "{n} échecs"],
  événement: ["aucun événement", "{n} événement", "{n} événements"],
  fait: ["aucun fait", "{n} fait", "{n} faits"],
  fichier: ["aucun fichier", "{n} fichier", "{n} fichiers"],
  "fichier ajouté": ["aucun fichier ajouté", "{n} fichier ajouté", "{n} fichiers ajoutés"],
  histoire: ["aucune histoire", "{n} histoire", "{n} histoires"],
  image: ["aucune image", "{n} image", "{n} images"],
  lien: ["aucun lien", "{n} lien", "{n} liens"],
  "petit décor": ["aucun petit décor", "{n} petit décor", "{n} petits décors"],
  photo: ["aucune photo", "{n} photo", "{n} photos"],
  texte: ["aucun texte", "{n} texte", "{n} textes"],
  vidéo: ["aucune vidéo", "{n} vidéo", "{n} vidéos"],
  "visage sans nom": ["aucun visage sans nom", "{n} visage sans nom", "{n} visages sans nom"],
  version: ["aucune version", "{n} version", "{n} versions"],
} as const satisfies Record<string, readonly [Cle, Cle, Cle]>;

/** « aucun fichier », « 1 fichier », « 3 fichiers ». */
export const compter = (n: number, mot: keyof typeof MOTS) => {
  const [aucun, un, plusieurs] = MOTS[mot];
  return remplir(ecrit(n === 0 ? aucun : new Intl.PluralRules(locale()).select(n) === "one" ? un : plusieurs), { n });
};
