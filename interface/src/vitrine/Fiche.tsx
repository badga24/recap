import type { ReactNode } from "react";
import { DOMAINES, portee } from "./portee";

type Props = {
  /** Son chemin depuis src/, sans extension : communs/Etapes. */
  fichier: string;
  /** Quand s'en servir. */
  children: ReactNode;
  exemples: [string, ReactNode][];
};

export const ancre = (fichier: string) => fichier.replace("/", "-");

/** Un composant : à quoi il sert, ce qu'il touche, et ses variantes. */
export function Fiche({ fichier, children, exemples }: Props) {
  const touches = portee(fichier);
  return (
    <section id={ancre(fichier)} className="scroll-mt-6 border-t border-outline-variant py-8">
      <h3 className="text-xl titre">{fichier.split("/").pop()}</h3>
      <p className="mt-1">{children}</p>
      <p className="mt-1 text-sm text-on-surface-variant">
        <code>src/{fichier}</code> · Le modifier touche {touches.length === DOMAINES.length ? "toute l'app" : touches.join(", ") || "rien pour l'instant"}
      </p>
      <div className="mt-5 grid items-start gap-6 sm:grid-cols-2">
        {exemples.map(([nom, exemple]) => (
          <div key={nom} className="min-w-0">
            <p className="mb-2 text-sm text-on-surface-variant"><code>{nom}</code></p>
            {exemple}
          </div>
        ))}
      </div>
    </section>
  );
}
