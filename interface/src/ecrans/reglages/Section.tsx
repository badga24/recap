import type { ReactNode } from "react";
import { SECTIONS } from "./MenuReglages";

type Props = { id: keyof typeof SECTIONS; explication?: ReactNode; children: ReactNode };

/**
 * Une section des réglages, séparée de la précédente par un trait. En y allant, c'est son titre qui monte en haut de l'écran, pas le trait.
 * La dernière garde la hauteur de l'écran : son titre peut donc y monter aussi.
 */
export function Section({ id, explication, children }: Props) {
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={`titre-${id}`}
      className="scroll-mt-6 outline-none not-first:-scroll-mt-4 not-first:border-t not-first:border-outline-variant not-first:pt-10 last:min-h-[calc(100vh+1rem)]"
    >
      <h3 id={`titre-${id}`} className="text-lg titre">{SECTIONS[id]}</h3>
      {explication && <p className="mt-1 text-sm text-on-surface-variant">{explication}</p>}
      {children}
    </section>
  );
}
