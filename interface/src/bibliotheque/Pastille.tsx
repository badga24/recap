import type { ElementType } from "react";
import { classes, type En } from "./en";

/** Un seul état à la fois : deux couleurs de fond sur le même élément se contredisent. */
const ETATS = {
  libre: "border-outline-variant bg-surface",
  ouverte: "border-primary bg-surface-container",
  cochee: "border-primary bg-primary-container text-on-primary-container",
  proposee: "border-dashed border-outline-variant bg-surface text-on-surface-variant",
  eteinte: "border-outline-variant bg-surface text-on-surface-variant line-through",
};

type Propres = {
  /** ouverte : son détail est affiché. cochee : elle est retenue. proposee : un clic l'ajoute. eteinte : mise de côté, un clic l'ouvre. */
  etat?: keyof typeof ETATS;
  className?: string;
};

/** Un choix court parmi plusieurs. L'état se dit aussi : aria-pressed, aria-expanded ou aria-current. */
export function Pastille<T extends ElementType = "button">({ en, etat = "libre", className, ...reste }: En<T, Propres>) {
  const Balise: ElementType = en ?? "button";
  return <Balise {...reste} className={classes("rounded-full border transition duration-150 motion-safe:not-disabled:active:scale-95 px-3 py-1.5 text-sm wrap-anywhere hover:border-primary", ETATS[etat], className)} />;
}
