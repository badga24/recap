import { useState } from "react";
import type { Evenement } from "@/api/evenements";
import { recits, type ResumeRecap } from "@/api/recaps";
import { Bouton } from "@/bibliotheque/Bouton";
import { animer } from "@/bibliotheque/mouvement";
import { FormulaireRecap } from "@/communs/FormulaireRecap";
import { faireRire } from "@/communs/rire";
import { t } from "@/langues";
import { CarteRecap } from "./CarteRecap";

/** Une rangée. */
const MONTRES = 4;

type Props = { evenements: Evenement[]; recaps: ResumeRecap[] };

export function Recaps({ evenements, recaps }: Props) {
  const [nouveau, setNouveau] = useState(false);
  const [tous, setTous] = useState(false);
  if (evenements.length === 0) return null;

  return (
    <section aria-labelledby="recaps">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="recaps" className="text-2xl titre">{t("Tes récaps")}</h2>
        <div className="flex items-center gap-2">
          {recaps.length > MONTRES && (
            <Bouton onClick={() => setTous(!tous)} aria-expanded={tous} genre="discret">{tous ? t("Voir moins") : t("Voir les {n}", { n: recaps.length })}</Bouton>
          )}
          {!nouveau && <Bouton onClick={() => animer(() => setNouveau(true))} genre="cadre">{t("Nouveau récap")}</Bouton>}
        </div>
      </div>
      {nouveau && (
        <FormulaireRecap
          evenements={evenements}
          annuler={() => animer(() => setNouveau(false))}
          valider={async (r) => {
            location.hash = `#/recaps/${(await recits.creer(r)).id}`;
            faireRire();
          }}
        />
      )}
      {!nouveau && recaps.length === 0 && <p className="mt-3 text-on-surface-variant">{t("Quand la matière est prête, crée un récap pour en faire des histoires.")}</p>}
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(tous ? recaps : recaps.slice(0, MONTRES)).map((r) => <li key={r.id}><CarteRecap recap={r} /></li>)}
      </ul>
    </section>
  );
}
