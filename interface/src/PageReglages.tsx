import { api } from "./api";
import { travail } from "./analyse";
import { Alerte } from "./Communs";
import { Connexions } from "./Connexions";
import { LigneMoteur } from "./LigneMoteur";
import { NouveauService } from "./NouveauService";
import { carte } from "./styles";
import { Marques } from "./Marques";
import { Tons } from "./Tons";
import { useDonnees } from "./useDonnees";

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
      <a href="#/" className="text-sm text-on-surface-variant hover:underline">← Accueil</a>
      <h2 className="mt-4 text-xl font-semibold">Réglages</h2>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {a && donnees && (
        <div className="mt-6 space-y-10">
          <section aria-labelledby="appareil">
            <h3 id="appareil" className="text-lg font-semibold">Cet ordinateur</h3>
            <p className={`mt-3 text-sm ${carte}`}>
              {a.systeme} · {a.coeurs} cœurs · {a.memoire_go} Go de mémoire · {a.disque_libre_go} Go libres
              {a.carte_graphique && ` · ${a.carte_graphique}`}
            </p>
          </section>
          {[false, true].map((enLigne) => (
            <section key={String(enLigne)}>
              <h3 className="text-lg font-semibold">{enLigne ? "Modèles en ligne" : "Modèles sur cet ordinateur"}</h3>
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
          <Marques />
        </div>
      )}
    </main>
  );
}
