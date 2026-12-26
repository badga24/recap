import { useState } from "react";
import { travail } from "@/api/analyse";
import { api } from "@/api/evenements";
import { recits } from "@/api/recaps";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { t } from "@/langues";
import { CarteEvenement } from "./CarteEvenement";
import { NouvelEvenement } from "./NouvelEvenement";
import { lireOptions, Options } from "./Options";
import { Personnes } from "./Personnes";
import { Recaps } from "./Recaps";
import { SessionsEnCours } from "./SessionsEnCours";

/** Avec la carte d'ajout, deux rangées de quatre : les récaps restent proches. */
const MONTRES = 7;

/** Des rangées sur toute la largeur : les options qui restent à remplir, les événements, les récaps, puis les personnes. */
export function Accueil() {
  const { donnees: evenements, erreur, recharger } = useDonnees(api.evenements);
  const options = useDonnees(lireOptions);
  // Lus ici, en même temps que le reste, et non quand leur rangée s'affiche : l'accueil arrive entier.
  const recaps = useDonnees(recits.lister);
  const personnes = useDonnees(api.personnes);
  const sessions = useDonnees(travail.actives, (s) => s.some((x) => x.etat === "en_cours"));
  // On attend de savoir quelles options montrer : elles pousseraient le reste en arrivant. Sans réponse, l'accueil s'en passe.
  const pret = options.donnees || options.erreur;
  const [tous, setTous] = useState(false);
  const visibles = tous ? evenements : evenements?.slice(0, MONTRES);

  return (
    <main className="mt-8">
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {pret && evenements && visibles && (
        <div className="space-y-10">
          <Options options={options.donnees ?? []} />
          <section aria-labelledby="evenements">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <h2 id="evenements" className="text-2xl titre">{t("Tes événements")}</h2>
              {evenements.length > MONTRES && (
                <Bouton onClick={() => setTous(!tous)} aria-expanded={tous} genre="discret">{tous ? t("Voir moins") : t("Voir les {n}", { n: evenements.length })}</Bouton>
              )}
            </div>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {visibles.map((e) => <li key={e.id}><CarteEvenement evenement={e} /></li>)}
              <NouvelEvenement premier={evenements.length === 0} />
            </ul>
          </section>
          <Recaps evenements={evenements} recaps={recaps.donnees ?? []} />
          <SessionsEnCours suivi={sessions} />
          <Personnes personnes={personnes.donnees ?? []} />
        </div>
      )}
    </main>
  );
}
