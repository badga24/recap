import { Alerte } from "@/bibliotheque/Alerte";
import { Carte } from "@/bibliotheque/Carte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { travail } from "@/donnees/analyse";
import { api } from "@/donnees/evenements";
import { useDonnees } from "@/donnees/useDonnees";
import { Connexions } from "./Connexions";
import { LigneMoteur } from "./LigneMoteur";
import { NouveauService } from "./NouveauService";
import { Tons } from "./Tons";

export function PageReglages() {
  const { donnees, erreur, recharger } = useDonnees(
    async () => {
      const [appareil, moteurs, evenements] = await Promise.all([travail.appareil(), travail.moteurs(), api.evenements()]);
      return { appareil, moteurs, evenements };
    },
    (d) => d.moteurs.some((m) => typeof m.installation?.etat === "number"), 700);
  const a = donnees?.appareil;
  const parGenre = (enLigne: boolean) => donnees?.moteurs.filter((m) => m.en_ligne === enLigne && m.genre !== "mcp") ?? [];

  return (
    <main className="mt-6">
      <LienTexte href="#/" genre="retour">← Accueil</LienTexte>
      <h2 className="mt-4 text-xl titre">Réglages</h2>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {a && donnees && (
        <div className="mt-6 space-y-10">
          <section aria-labelledby="appareil">
            <h3 id="appareil" className="text-lg titre">Cet ordinateur</h3>
            <Carte en="p" className="mt-3 text-sm">
              {a.systeme} · {a.coeurs} cœurs · {a.memoire_go} Go de mémoire · {a.disque_libre_go} Go libres
              {a.carte_graphique && ` · ${a.carte_graphique}`}
            </Carte>
          </section>
          {[false, true].map((enLigne) => (
            <section key={String(enLigne)}>
              <h3 className="text-lg titre">{enLigne ? "Modèles en ligne" : "Modèles sur cet ordinateur"}</h3>
              <p className="mt-1 text-sm text-on-surface-variant">
                {enLigne
                  ? "Ils savent tout faire, mais ta matière leur est envoyée. Les prénoms sont toujours remplacés par des numéros."
                  : "Rien ne sort de chez toi. Un essai mesure le temps réel sur trois de tes photos."}
              </p>
              <ul className="mt-3 space-y-2">
                {parGenre(enLigne).map((m) => <LigneMoteur key={m.id} moteur={m} evenements={donnees.evenements} apres={recharger} />)}
              </ul>
            </section>
          ))}
          <NouveauService apres={recharger} />
          <Connexions />
          <Tons />
        </div>
      )}
    </main>
  );
}
