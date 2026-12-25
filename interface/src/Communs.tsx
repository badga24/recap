import type { ReactNode } from "react";
import { alerte, attention } from "./styles";

/** Une erreur, ou un simple point d'attention quand rien n'a échoué. */
export function Alerte({ children, reessayer, style = alerte }: { children: ReactNode; reessayer?: () => void; style?: typeof alerte | typeof attention }) {
  if (!children) return null;
  return (
    <p role="alert" className={`mt-4 wrap-anywhere ${style}`}>
      {children} {reessayer && <button onClick={reessayer} className="underline">Réessayer</button>}
    </p>
  );
}

export function Avancement({ part, nom }: { part: number; nom: string }) {
  const cent = Math.round(Math.min(1, Math.max(0, part)) * 100);
  return (
    <div role="progressbar" aria-label={nom} aria-valuenow={cent} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-surface-container">
      <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${cent}%` }} />
    </div>
  );
}

/** Les étapes d'un événement, dans l'ordre où on les fait. */
export function Etapes({ evenement, ici }: { evenement: number; ici: "" | "analyse" | "visages" | "relecture" }) {
  const etapes = [["", "Matière"], ["analyse", "Analyse"], ["visages", "Personnes"], ["relecture", "Relecture"]] as const;
  return (
    <nav aria-label="Étapes" className="mt-4 mb-6 flex gap-1 overflow-x-auto border-b border-outline-variant">
      {etapes.map(([chemin, nom]) => (
        <a
          key={chemin}
          href={`#/evenements/${evenement}${chemin && `/${chemin}`}`}
          aria-current={chemin === ici ? "page" : undefined}
          className={`-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap ${chemin === ici ? "border-primary font-medium text-primary" : "border-transparent text-on-surface-variant hover:text-on-surface"}`}
        >
          {nom}
        </a>
      ))}
    </nav>
  );
}
