import { useState } from "react";
import { api } from "./api";
import { CarteEvenement } from "./CarteEvenement";
import { Alerte } from "./Communs";
import { NouvelEvenement } from "./NouvelEvenement";
import { Recaps } from "./Recaps";
import { SessionsEnCours } from "./SessionsEnCours";
import { Signature } from "./Signature";
import { boutonDiscret } from "./styles";
import { useDonnees } from "./useDonnees";

/** Avec la carte d'ajout, deux rangées de trois : l'ajout et les récaps restent proches. */
const MONTRES = 5;

/** Les événements d'abord. La signature reste à côté, toujours visible sur un ordinateur. */
export function Accueil() {
  const { donnees: evenements, erreur, recharger } = useDonnees(api.evenements);
  const [tous, setTous] = useState(false);
  const visibles = tous ? evenements : evenements?.slice(0, MONTRES);

  return (
    <main className="mt-8">
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {evenements && visibles && (
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1fr_20rem] lg:grid-rows-[auto_1fr] xl:grid-cols-[1fr_22rem]">
          <section aria-labelledby="evenements" className="min-w-0">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <h2 id="evenements" className="text-2xl titre">Tes événements</h2>
              {evenements.length > MONTRES && (
                <button onClick={() => setTous(!tous)} aria-expanded={tous} className={boutonDiscret}>{tous ? "Voir moins" : `Voir les ${evenements.length}`}</button>
              )}
            </div>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibles.map((e) => <li key={e.id}><CarteEvenement evenement={e} /></li>)}
              <NouvelEvenement premier={evenements.length === 0} />
            </ul>
          </section>
          <Signature />
          <div className="min-w-0 space-y-10">
            <SessionsEnCours />
            <Recaps evenements={evenements} />
          </div>
        </div>
      )}
    </main>
  );
}
