import type { ReactNode } from "react";
import { Avancement } from "@/bibliotheque/Avancement";
import { Carte } from "@/bibliotheque/Carte";
import { Coche } from "@/bibliotheque/Coche";

type Props = {
  titre: string;
  /** Ce qu'elle apporte au récap, en une phrase. */
  detail: string;
  faite: boolean;
  /** Où elle en est : « Fait », « 12 sur 28 ». */
  etat: ReactNode;
  /** De 0 à 1, pendant qu'elle avance. */
  part?: number;
  children?: ReactNode;
};

/** Une étape pour préparer le récap, dans une boîte : à quoi elle sert, où elle en est, et le bouton pour la faire. */
export const Tache = ({ titre, detail, faite, etat, part, children }: Props) => (
  <Carte en="li" className="flex w-72 shrink-0 flex-col gap-3">
    <div>
      <h4 className="titre wrap-anywhere">{titre} <Coche faite={faite} /></h4>
      <p className="mt-1 text-sm text-on-surface-variant">{detail}</p>
    </div>
    <div className="mt-auto space-y-3 text-sm">
      <div className="text-on-surface-variant">{etat}</div>
      {part !== undefined && <Avancement part={part} nom={titre} />}
      {children}
    </div>
  </Carte>
);
