import type { ComponentPropsWithRef } from "react";
import { classes } from "./en";

const CHAMP = "mt-1 w-full rounded-lg border border-outline bg-surface px-4 py-2";

/** Le nom d'un champ, avec le champ dedans : cliquer sur le nom y amène. Sans elle, donner un aria-label au champ. */
export const Etiquette = ({ className, ...reste }: ComponentPropsWithRef<"label">) => <label {...reste} className={classes("block text-sm", className)} />;

const SAISIES = {
  champ: CHAMP,
  petite: "w-full rounded-lg border border-outline bg-surface px-3 py-1.5 text-sm",
  discrete: "w-full rounded-lg border border-transparent bg-transparent px-3 py-1.5 text-sm font-medium hover:border-outline focus:border-outline",
};

/** Une ligne de texte, une date, un nombre. petite : sous une photo, dans une rangée. discrete : un texte déjà écrit, qu'on corrige sur place. */
export const Saisie = ({ genre = "champ", className, ...reste }: ComponentPropsWithRef<"input"> & { genre?: keyof typeof SAISIES }) => (
  <input {...reste} className={classes(SAISIES[genre], className)} />
);

/** Un texte de plusieurs lignes. */
export const Zone = ({ className, ...reste }: ComponentPropsWithRef<"textarea">) => <textarea {...reste} className={classes(CHAMP, className)} />;

const LISTES = {
  champ: CHAMP,
  petite: "rounded-lg border border-outline bg-surface px-4 py-2 text-sm",
  discrete: "rounded-full bg-transparent px-2 py-2 text-sm text-on-surface-variant hover:bg-on-surface/8",
};

/** Un choix dans une liste, avec des <option>. petite : hors d'un formulaire. discrete : au milieu de boutons discrets. */
export const Liste = ({ genre = "champ", className, ...reste }: ComponentPropsWithRef<"select"> & { genre?: keyof typeof LISTES }) => (
  <select {...reste} className={classes(LISTES[genre], className)} />
);

/** Une case à cocher et son texte. */
export const Case = ({ className, children, ...reste }: ComponentPropsWithRef<"input">) => (
  <label className={classes("flex items-center gap-2", className)}>
    <input {...reste} type="checkbox" />
    {children}
  </label>
);
