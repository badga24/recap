import { api } from "@/api/evenements";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { CartesPersonnes } from "@/communs/CartePersonne";
import { t } from "@/langues";

/** Tout le monde, par ordre alphabétique. */
export function PagePersonnes() {
  const { donnees: personnes, erreur, recharger } = useDonnees(api.personnes);
  return (
    <main className="mt-6">
      <LienTexte href="#/" genre="retour">{t("← Accueil")}</LienTexte>
      <h2 className="mt-4 text-xl titre">{t("Les personnes")}</h2>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {personnes?.length === 0 && <p className="mt-2 text-on-surface-variant">{t("Personne pour l'instant. Ajoute quelqu'un depuis un événement, ou nomme les visages de ses photos.")}</p>}
      {personnes && <CartesPersonnes personnes={personnes} />}
    </main>
  );
}
