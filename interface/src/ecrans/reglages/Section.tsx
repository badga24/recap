import type { ReactNode } from "react";
import { Infobulle } from "@/bibliotheque/Infobulle";
import { SECTIONS } from "./MenuReglages";

type Props = {
  id: keyof typeof SECTIONS;
  /** À quoi elle sert, en une phrase courte : ce que le titre ne dit pas. */
  explication: ReactNode;
  /** Comment ça marche, pour qui veut le savoir : dans une bulle, à côté du titre. */
  aide?: ReactNode;
  /** Un bouton au bout de la ligne du titre. */
  action?: ReactNode;
  children: ReactNode;
};

/**
 * Une section des réglages, séparée de la précédente par un trait. En y allant, c'est son titre qui monte en haut de l'écran, pas le trait.
 * La dernière garde la hauteur de l'écran : son titre peut donc y monter aussi.
 */
export function Section({ id, explication, aide, action, children }: Props) {
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={`titre-${id}`}
      className="scroll-mt-6 outline-none not-first:-scroll-mt-4 not-first:border-t not-first:border-outline-variant not-first:pt-10 last:min-h-[calc(100vh+1rem)]"
    >
      <div className="relative flex items-center gap-1">
        <h3 id={`titre-${id}`} className="text-lg titre">{SECTIONS[id]}</h3>
        {aide && <Infobulle sujet={SECTIONS[id]}>{aide}</Infobulle>}
        {action && <div className="ml-auto">{action}</div>}
      </div>
      <p className="text-sm text-on-surface-variant">{explication}</p>
      {children}
    </section>
  );
}
