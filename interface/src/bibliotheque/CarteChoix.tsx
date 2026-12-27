import type { ComponentPropsWithRef, ReactNode } from "react";
import { CaseRonde } from "./Champs";
import { classes } from "./en";

type Props = Omit<ComponentPropsWithRef<"input">, "type" | "children"> & {
  /** checkbox : on peut en garder plusieurs. radio : un seul, avec le même « name » sur toutes les cartes. */
  type?: "checkbox" | "radio";
  /** Ce qu'elle montre. Sa pastille est dans le coin en haut à droite : lui laisser la place. */
  children: ReactNode;
};

/** Un choix qu'on fait en le regardant : toute la carte se coche. Pour choisir d'après une photo, voir CartePhoto. */
export const CarteChoix = ({ className, children, ...reste }: Props) => (
  <label className={classes("relative flex h-full cursor-pointer flex-col rounded-xl border border-outline-variant bg-surface p-4 transition duration-150 hover:border-primary has-checked:border-primary has-checked:bg-primary-container has-checked:text-on-primary-container motion-safe:active:scale-98", className)}>
    <CaseRonde {...reste} className="absolute top-3 right-3" />
    {children}
  </label>
);
