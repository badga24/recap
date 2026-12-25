import { useState } from "react";
import type { Evenement } from "./api";
import { FormulaireRecap } from "./FormulaireRecap";
import { recits } from "./recits";
import { boutonCadre } from "./styles";
import { useDonnees } from "./useDonnees";

export function Recaps({ evenements }: { evenements: Evenement[] }) {
  const { donnees = [] } = useDonnees(recits.lister);
  const [nouveau, setNouveau] = useState(false);
  if (evenements.length === 0) return null;

  return (
    <section aria-labelledby="recaps">
      <div className="flex items-center justify-between">
        <h2 id="recaps" className="text-lg font-semibold">Tes récaps</h2>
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
      <ul className="mt-3 space-y-2">
        {donnees.map((r) => (
          <li key={r.id}>
            <a href={`#/recaps/${r.id}`} className="block rounded-xl border border-outline-variant bg-surface p-4 hover:border-primary">
              <span className="block font-medium wrap-anywhere">{r.titre}</span>
              <span className="block text-sm text-on-surface-variant wrap-anywhere">{r.evenements}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
