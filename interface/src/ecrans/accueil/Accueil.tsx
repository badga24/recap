import { travail } from "@/api/analyse";
import { api } from "@/api/evenements";
import { recits } from "@/api/recaps";
import { useDonnees } from "@/api/useDonnees";
import { studio } from "@/api/visuels";
import { Alerte } from "@/bibliotheque/Alerte";
import { t } from "@/langues";
import { CarteEvenement } from "./CarteEvenement";
import { NouvelEvenement } from "./NouvelEvenement";
import { lireOptions, Options } from "./Options";
import { Personnes } from "./Personnes";
import { Recaps } from "./Recaps";
import { SessionsEnCours } from "./SessionsEnCours";

/** Avec la carte d'ajout, deux rangées de quatre : ce qui se voit dès l'ouverture. Les photos des suivants attendent qu'on descende. */
const PREMIERS = 7;

/** Les récaps sur une ligne qui défile, puis tous les événements en grille. Entre les deux, ce qui ne reste pas : ce qui est en cours, les options à remplir. */
export function Accueil() {
  const { donnees: evenements, erreur, recharger } = useDonnees(api.evenements);
  const options = useDonnees(lireOptions);
  // Lus ici, en même temps que le reste, et non quand leur rangée s'affiche : l'accueil arrive entier.
  const recaps = useDonnees(recits.lister);
  const marques = useDonnees(studio.marques);
  const personnes = useDonnees(api.personnes);
  const sessions = useDonnees(travail.actives, (s) => s.some((x) => x.etat === "en_cours"));
  // On attend les récaps et les options : ils pousseraient les événements en arrivant. La signature aussi : les récaps changeraient de couleur. Sans réponse, l'accueil s'en passe.
  const pret = [options, recaps, marques].every((x) => x.donnees || x.erreur);
  const signature = marques.donnees?.marques.find((m) => m.id === marques.donnees?.signature);

  return (
    <main className="mt-8">
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {pret && evenements && (
        <div className="space-y-10">
          <Recaps evenements={evenements} recaps={recaps.donnees ?? []} signature={signature} />
          <SessionsEnCours suivi={sessions} />
          <Options options={options.donnees ?? []} />
          <section aria-labelledby="evenements">
            <h2 id="evenements" className="text-2xl titre">{t("Tes événements")}</h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <NouvelEvenement premier={evenements.length === 0} />
              {evenements.map((e, i) => <li key={e.id}><CarteEvenement evenement={e} loin={i >= PREMIERS} /></li>)}
            </ul>
          </section>
          <Personnes personnes={personnes.donnees ?? []} />
        </div>
      )}
    </main>
  );
}
