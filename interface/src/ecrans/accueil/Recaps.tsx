import { useState } from "react";
import { boutonCadre } from "@/bibliotheque/styles";
import { FormulaireRecap } from "@/communs/FormulaireRecap";
import type { Evenement } from "@/donnees/evenements";
import { recits } from "@/donnees/recaps";
import { useDonnees } from "@/donnees/useDonnees";

export function Recaps({ evenements }: { evenements: Evenement[] }) {
  const { donnees = [] } = useDonnees(recits.lister);
  const [nouveau, setNouveau] = useState(false);
  if (evenements.length === 0) return null;

  return (
    <section aria-labelledby="recaps">
      <div className="flex items-center justify-between">
        <h2 id="recaps" className="text-2xl titre">Tes récaps</h2>
        {!nouveau && <button onClick={() => setNouveau(true)} className={boutonCadre}>Nouveau récap</button>}
      </div>
      {nouveau && (
        <FormulaireRecap
          evenements={evenements}
          annuler={() => setNouveau(false)}
          valider={async (r) => { location.hash = `#/recaps/${(await recits.creer(r)).id}`; }}
        />
      )}
      {!nouveau && donnees.length === 0 && <p className="mt-3 text-on-surface-variant">Quand la matière est prête, crée un récap pour en faire des histoires.</p>}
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
