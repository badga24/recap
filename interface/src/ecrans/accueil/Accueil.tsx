import { useState } from "react";
import { api } from "@/api/evenements";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { CarteEvenement } from "./CarteEvenement";
import { NouvelEvenement } from "./NouvelEvenement";
import { Options } from "./Options";
import { Recaps } from "./Recaps";
import { SessionsEnCours } from "./SessionsEnCours";
import { Signature } from "./Signature";

/** Avec la carte d'ajout, deux rangées de quatre : les récaps restent proches. */
const MONTRES = 7;

/** Des rangées sur toute la largeur : les options en une ligne, les événements, la signature en dernier, car elle ne sert qu'au moment de faire un récap. */
export function Accueil() {
  const { donnees: evenements, erreur, recharger } = useDonnees(api.evenements);
  const [tous, setTous] = useState(false);
  const visibles = tous ? evenements : evenements?.slice(0, MONTRES);

  return (
    <main className="mt-8">
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {evenements && visibles && (
        <div className="space-y-10">
          <Options />
          <section aria-labelledby="evenements">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <h2 id="evenements" className="text-2xl titre">Tes événements</h2>
              {evenements.length > MONTRES && (
                <Bouton onClick={() => setTous(!tous)} aria-expanded={tous} genre="discret">{tous ? "Voir moins" : `Voir les ${evenements.length}`}</Bouton>
              )}
            </div>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {visibles.map((e) => <li key={e.id}><CarteEvenement evenement={e} /></li>)}
              <NouvelEvenement premier={evenements.length === 0} />
            </ul>
          </section>
          <SessionsEnCours />
          <Recaps evenements={evenements} />
          <Signature />
        </div>
      )}
    </main>
  );
}
