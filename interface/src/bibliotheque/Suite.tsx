import type { ReactNode } from "react";
import { classes } from "./en";

/** L'étape d'après, quand elle devient possible. Une seule par écran : c'est le chemin. */
export const Suite = ({ href, className, children }: { href: string; className?: string; children: ReactNode }) => (
  <a href={href} className={classes("arrive group flex items-center justify-between gap-3 rounded-xl border border-primary-container bg-primary-container p-5 font-medium text-on-primary-container hover:border-primary", className)}>
    <span className="min-w-0 wrap-anywhere">{children}</span>
    <span aria-hidden="true" className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none">→</span>
  </a>
);
