import type { ElementType } from "react";
import { classes, type En } from "./en";

const GENRES = {
  texte: "text-tertiary underline",
  retour: "text-sm text-on-surface-variant hover:underline",
};

type Propres = {
  /** texte : au milieu d'une phrase. retour : en haut d'un écran, vers celui d'avant. */
  genre?: keyof typeof GENRES;
  className?: string;
};

export function LienTexte<T extends ElementType = "a">({ en, genre = "texte", className, ...reste }: En<T, Propres>) {
  const Balise: ElementType = en ?? "a";
  return <Balise {...reste} className={classes(GENRES[genre], className)} />;
}
