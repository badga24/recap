import { useState } from "react";
import { api } from "@/api/evenements";
import { recits, type ResumeRecap } from "@/api/recaps";
import { useDonnees } from "@/api/useDonnees";
import { Bouton } from "@/bibliotheque/Bouton";
import { animer } from "@/bibliotheque/mouvement";
import { DepuisCeRecap } from "@/communs/DepuisCeRecap";
import { FormulaireRecap } from "@/communs/FormulaireRecap";
import { faireRire } from "@/communs/rire";
import { t } from "@/langues";
import { CarteLien } from "./CarteLien";

/** Les récaps qui racontent cet événement, et de quoi en faire un nouveau où il est déjà coché. */
export function DansCesRecaps({ evenement, recaps }: { evenement: number; recaps: ResumeRecap[] }) {
  const [nouveau, setNouveau] = useState(false);
  const { donnees: evenements } = useDonnees(api.evenements);

  return (
    <section aria-labelledby="recaps">
      <h3 id="recaps" className="text-lg titre">{t("Dans ces récaps")}</h3>
      {recaps.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {recaps.map((r) => (
            <CarteLien key={r.id} vers={`recaps/${r.id}`} titre={r.titre} detail={r.evenements}><DepuisCeRecap nouveau={r.nouveau} /></CarteLien>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-on-surface-variant">{t("Aucun récap ne raconte encore cet événement.")}</p>
      )}
      {nouveau && evenements ? (
        <FormulaireRecap
          evenements={evenements}
          depart={{ titre: "", evenements: [evenement] }}
          annuler={() => animer(() => setNouveau(false))}
          valider={async (r) => {
            location.hash = `#/recaps/${(await recits.creer(r)).id}`;
            faireRire();
          }}
        />
      ) : (
        <Bouton onClick={() => animer(() => setNouveau(true))} genre="cadre" className="mt-3">{t("Faire un récap")}</Bouton>
      )}
    </section>
  );
}
