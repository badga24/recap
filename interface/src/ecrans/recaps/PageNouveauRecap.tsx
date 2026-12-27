import { api } from "@/api/evenements";
import { recits } from "@/api/recaps";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { faireRire } from "@/communs/rire";
import { t } from "@/langues";
import { FormulaireRecap } from "./FormulaireRecap";

/** Créer un récap. Venu d'un événement, il est déjà coché et son nom proposé comme titre ; on y revient en annulant. */
export function PageNouveauRecap({ evenement }: { evenement?: number }) {
  const { donnees: evenements, erreur, recharger } = useDonnees(api.evenements);
  const origine = evenements?.find((e) => e.id === evenement);
  const retour = origine ? `#/evenements/${origine.id}` : "#/";

  return (
    <main className="mt-6">
      <LienTexte href={retour} genre="retour">{origine ? `← ${origine.nom}` : t("← Accueil")}</LienTexte>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {evenements && (
        <>
          <h2 className="my-4 text-2xl titre">{t("Nouveau récap")}</h2>
          {evenements.length === 0
            ? <Alerte genre="attention">{t("Il faut d'abord ajouter un événement.")}{" "}<a href="#/" className="underline">{t("Y aller")}</a></Alerte>
            : (
              <FormulaireRecap
                evenements={evenements}
                depart={origine && { titre: origine.nom, evenements: [origine.id], a_taire: [] }}
                annuler={() => { location.hash = retour; }}
                valider={async (r) => {
                  // À la place de cet écran : le bouton retour du navigateur ne doit pas rouvrir un formulaire déjà envoyé.
                  location.replace(`#/recaps/${(await recits.creer(r)).id}`);
                  faireRire();
                }}
              />
            )}
        </>
      )}
    </main>
  );
}
