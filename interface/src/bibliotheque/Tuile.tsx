import type { ComponentType, ElementType } from "react";
import { classes, type En } from "./en";

const GENRES = {
  couchee: "flex items-center gap-3 px-4 py-3",
  debout: "flex flex-col items-start gap-3 p-5",
};

type Propres = {
  Icone: ComponentType<{ className?: string }>;
  titre: string;
  detail?: string;
  /** couchee : l'icône à gauche, dans une liste. debout : l'icône au-dessus, dans une rangée de choix. */
  genre?: keyof typeof GENRES;
  className?: string;
};

/** Une carte qui s'ouvre d'un clic, avec son icône. C'est un bouton ; pour aller à un écran : en="a". */
export function Tuile<T extends ElementType = "button">({ en, Icone, titre, detail, genre = "couchee", className, ...reste }: En<T, Propres>) {
  const Balise: ElementType = en ?? "button";
  return (
    <Balise {...reste} className={classes("h-full w-full rounded-xl border border-outline-variant bg-surface text-left transition duration-150 hover:border-primary motion-safe:active:scale-98", GENRES[genre], className)}>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-container text-on-primary-container"><Icone className="size-5" /></span>
      <span className="min-w-0">
        <span className="block font-medium">{titre}</span>
        {detail && <span className="block text-sm text-on-surface-variant">{detail}</span>}
      </span>
    </Balise>
  );
}
