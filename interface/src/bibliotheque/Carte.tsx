import type { ElementType } from "react";
import { classes, type En } from "./en";

/** Un bloc à part. Dans une liste : en="li" ; pour un formulaire : en="form". */
export function Carte<T extends ElementType = "div">({ en, className, ...reste }: En<T, { className?: string }>) {
  const Balise: ElementType = en ?? "div";
  return <Balise {...reste} className={classes("rounded-xl border border-outline-variant bg-surface p-5", className)} />;
}
