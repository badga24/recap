import { useState } from "react";
import type { Evenement } from "@/api/evenements";
import { recits } from "@/api/recaps";
import { useDonnees } from "@/api/useDonnees";
import { Bouton } from "@/bibliotheque/Bouton";
import { FormulaireRecap } from "@/communs/FormulaireRecap";
import { t } from "@/langues";

export function Recaps({ evenements }: { evenements: Evenement[] }) {
  const { donnees = [] } = useDonnees(recits.lister);
  const [nouveau, setNouveau] = useState(false);
  if (evenements.length === 0) return null;

  return (
    <section aria-labelledby="recaps">
      <div className="flex items-center justify-between">
        <h2 id="recaps" className="text-2xl titre">{t("Tes récaps")}</h2>
        {!nouveau && <Bouton onClick={() => setNouveau(true)} genre="cadre">{t("Nouveau récap")}</Bouton>}
      </div>
      {nouveau && (
        <FormulaireRecap
          evenements={evenements}
          annuler={() => setNouveau(false)}
          valider={async (r) => { location.hash = `#/recaps/${(await recits.creer(r)).id}`; }}
        />
      )}
      {!nouveau && donnees.length === 0 && <p className="mt-3 text-on-surface-variant">{t("Quand la matière est prête, crée un récap pour en faire des histoires.")}</p>}
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {donnees.map((r) => (
          <li key={r.id}>
            <a href={`#/recaps/${r.id}`} className="block h-full rounded-xl border border-outline-variant bg-surface p-5 hover:border-primary">
              <span className="block text-lg titre wrap-anywhere">{r.titre}</span>
              <span className="block text-sm text-on-surface-variant wrap-anywhere">{r.evenements}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
