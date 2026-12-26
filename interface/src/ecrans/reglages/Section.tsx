import type { ReactNode } from "react";
import { SECTIONS } from "./MenuReglages";

type Props = { id: keyof typeof SECTIONS; explication?: ReactNode; children: ReactNode };

/** Une section des réglages. La dernière garde la hauteur de l'écran : son titre peut donc monter en haut, comme les autres. */
export function Section({ id, explication, children }: Props) {
  return (
    <section id={id} tabIndex={-1} aria-labelledby={`titre-${id}`} className="scroll-mt-6 outline-none last:min-h-[calc(100vh-1.5rem)]">
      <h3 id={`titre-${id}`} className="text-lg titre">{SECTIONS[id]}</h3>
      {/* Un seul retrait, pour tout sauf le grand titre. Les sous-titres n'en ajoutent pas. */}
      <div className="pl-3 sm:pl-6">
        {explication && <p className="mt-1 text-sm text-on-surface-variant">{explication}</p>}
        {children}
      </div>
    </section>
  );
}
