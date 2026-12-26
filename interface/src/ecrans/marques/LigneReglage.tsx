import type { ReactNode } from "react";
import { REGLAGES, type Marque } from "@/api/visuels";
import { Pastille } from "@/bibliotheque/Pastille";
import { t } from "@/langues";
import { choisir } from "./choix";

/** Un nom à gauche, ses choix à droite. Dans une colonne étroite, ils vont dessous. */
export const Ligne = ({ titre, etroite, children }: { titre: string; etroite?: boolean; children: ReactNode }) => (
  <div role="group" aria-label={titre} className={`text-sm ${etroite ? "" : "sm:grid sm:grid-cols-[6rem_1fr] sm:gap-x-4"}`}>
    <p aria-hidden="true" className="py-1.5 font-medium">{titre}</p>
    <div>{children}</div>
  </div>
);

type Props = {
  nom: string;
  marque: Marque;
  possibles: Record<string, string[]>;
  modifier: (x: Partial<Marque>) => void;
  etroite?: boolean;
  /** Un choix de plus, après ceux de la liste. S'il est retenu, aucun autre ne l'est. */
  autre?: { choix: ReactNode; retenu: boolean };
};

/** Un réglage, avec tous ses choix visibles, et le passage du texte d'où l'IA l'a tiré. */
export function LigneReglage({ nom, marque: m, possibles, modifier, etroite, autre }: Props) {
  const [titre, valeurs] = REGLAGES[nom]!;
  const ordre = Object.keys(valeurs);
  const o = m.verrouilles.includes(nom) || autre?.retenu ? undefined : m.origines[nom];
  return (
    <Ligne titre={titre} etroite={etroite}>
      <div className="flex flex-wrap gap-1.5">
        {[...possibles[nom]!].sort((a, b) => ordre.indexOf(a) - ordre.indexOf(b)).map((v) => {
          const retenu = !autre?.retenu && m.reglages[nom] === v;
          return <Pastille key={v} type="button" aria-pressed={retenu} etat={retenu ? "cochee" : "libre"} onClick={() => modifier(choisir(m, nom, v))}>{valeurs[v] ?? v}</Pastille>;
        })}
        {autre?.choix}
      </div>
      {o?.d_apres ? <p className="mt-1 text-on-surface-variant">{t("D'après « {passage} »", { passage: o.d_apres })}</p> : o?.origine === "deduit" && <p className="mt-1 text-on-surface-variant">{t("Interprété par l'IA")}</p>}
    </Ligne>
  );
}
