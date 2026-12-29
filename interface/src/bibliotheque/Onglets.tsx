import { useEffect, useRef, type KeyboardEvent } from "react";
import { Coche } from "./Coche";
import { Defilement } from "./Defilement";
import { classes } from "./en";

export type Onglet = {
  id: number;
  titre: string;
  detail?: string;
  /** Celui qui est retenu, qu'on le regarde ou non : ce que dit sa coche, pour les lecteurs d'écran. */
  retenu?: string;
};

type Props = {
  /** Ce que la rangée fait choisir, pour les lecteurs d'écran. */
  nom: string;
  onglets: Onglet[];
  ouvert: number;
  ouvrir: (id: number) => void;
  /** L'id de ce qu'ils changent, avec role="tabpanel". */
  panneau: string;
  className?: string;
};

/** Plusieurs vues de la même chose, une seule à la fois. Au clavier, les flèches passent de l'une à l'autre. */
export function Onglets({ nom, onglets, ouvert, ouvrir, panneau, className }: Props) {
  const rangee = useRef<HTMLDivElement>(null);
  const bouton = (id: number) => rangee.current?.querySelector<HTMLElement>(`[data-onglet="${id}"]`);
  useEffect(() => void bouton(ouvert)?.scrollIntoView({ block: "nearest", inline: "nearest" }), [ouvert]);

  const auClavier = (e: KeyboardEvent) => {
    const [ici, fin] = [onglets.findIndex((o) => o.id === ouvert), onglets.length - 1];
    const vers = { ArrowRight: ici === fin ? 0 : ici + 1, ArrowLeft: ici <= 0 ? fin : ici - 1, Home: 0, End: fin }[e.key];
    if (vers === undefined) return;
    e.preventDefault();
    const { id } = onglets[vers]!;
    bouton(id)?.focus();
    ouvrir(id);
  };

  return (
    <Defilement className={className}>
      <div ref={rangee} role="tablist" aria-label={nom} onKeyDown={auClavier} className="flex border-b border-outline-variant">
        {onglets.map((o) => (
          <button
            key={o.id} type="button" role="tab" data-onglet={o.id} aria-selected={o.id === ouvert} aria-controls={panneau} tabIndex={o.id === ouvert ? 0 : -1} onClick={() => ouvrir(o.id)}
            className={classes("-mb-px max-w-72 shrink-0 rounded-t-lg border-b-2 px-4 py-2 text-left transition duration-150 hover:bg-on-surface/8", o.id === ouvert ? "border-primary text-primary" : "border-transparent text-on-surface-variant")}
          >
            <span className="flex items-center gap-2 font-medium"><span className="truncate">{o.titre}</span><Coche faite={o.retenu !== undefined} nom={o.retenu} /></span>
            {o.detail && <span className="block truncate text-sm text-on-surface-variant">{o.detail}</span>}
          </button>
        ))}
      </div>
    </Defilement>
  );
}
