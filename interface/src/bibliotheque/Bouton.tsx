import type { ComponentType, ElementType, ReactNode } from "react";
import { classes, type En } from "./en";

const GENRES = {
  principal: "bg-primary px-5 py-2 font-medium text-on-primary disabled:opacity-60",
  cadre: "border px-4 py-2 text-sm hover:border-primary disabled:opacity-60",
  discret: "px-3 py-2 text-sm text-on-surface-variant hover:bg-on-surface/8 disabled:opacity-60",
  icone: "grid size-10 place-items-center text-on-surface-variant hover:bg-on-surface/8",
  pose: "grid size-9 place-items-center bg-inverse-surface/80 text-inverse-on-surface hover:bg-inverse-surface",
};

/** Un seul des deux à la fois : deux couleurs de fond sur le même élément se contredisent. */
const CADRE = "border-outline-variant bg-secondary-container text-on-secondary-container";
const CHOISI = "border-primary bg-primary-container text-on-primary-container";

type Propres = {
  /** principal : l'action de l'écran, une seule à la fois. cadre : les autres. discret : ce qui annule ou retire. icone : donner un aria-label. pose : une icône posée sur une photo. */
  genre?: keyof typeof GENRES;
  /** Avec « cadre » : celui qui est retenu parmi plusieurs. */
  choisi?: boolean;
  /** Devant le texte. Pour une icône seule : genre="icone". */
  Icone?: ComponentType<{ className?: string }>;
  children?: ReactNode;
};

/** Dans un formulaire, un bouton l'envoie : ajouter type="button" à ceux qui font autre chose. */
export function Bouton<T extends ElementType = "button">({ en, genre = "principal", choisi = false, Icone, className, children, ...reste }: En<T, Propres & { className?: string }>) {
  const Balise: ElementType = en ?? "button";
  return (
    <Balise {...reste} className={classes("rounded-full transition duration-150 motion-safe:not-disabled:active:scale-95", GENRES[genre], genre === "cadre" && (choisi ? CHOISI : CADRE), Icone && "inline-flex items-center gap-2", className)}>
      {Icone && <Icone className="-ml-1 size-5 shrink-0" />}
      {children}
    </Balise>
  );
}
