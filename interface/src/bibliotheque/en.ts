import type { ComponentPropsWithRef, ElementType } from "react";

/** Un composant qui peut prendre une autre balise : <Bouton en="a" href="…">. Il accepte alors les attributs de cette balise. */
export type En<T extends ElementType, Propres = object> = { en?: T } & Propres & Omit<ComponentPropsWithRef<T>, "en" | keyof Propres>;

export const classes = (...noms: (string | false | undefined)[]) => noms.filter(Boolean).join(" ");
