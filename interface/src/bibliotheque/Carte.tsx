import type { ElementType } from "react";
import { classes, type En } from "./en";

type Propres = {
  /** Toute la carte mène au même endroit : y mettre un <LienTexte genre="carte">. Ses autres liens prennent className="relative" pour rester au-dessus. */
  cliquable?: boolean;
  className?: string;
};

/** Un bloc à part. Dans une liste : en="li" ; pour un formulaire : en="form". */
export function Carte<T extends ElementType = "div">({ en, cliquable = false, className, ...reste }: En<T, Propres>) {
  const Balise: ElementType = en ?? "div";
  return <Balise {...reste} className={classes("rounded-xl border border-outline-variant bg-surface p-5", cliquable && "relative transition duration-150 hover:border-primary", className)} />;
}
