import { useState } from "react";
import { travail } from "@/api/analyse";
import { api, type Anecdote } from "@/api/evenements";
import { recits } from "@/api/recaps";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { t } from "@/langues";
import { Analyse } from "./Analyse";
import { Anecdotes } from "./Anecdotes";
import { ARelire } from "./ARelire";
import { DansCesRecaps } from "./DansCesRecaps";
import { Documents } from "./Documents";
import { EnTeteEvenement } from "./EnTeteEvenement";
import { FenetreAnecdote } from "./FenetreAnecdote";
import { QuiEtaitLa } from "./QuiEtaitLa";

/** Ce que raconte l'anecdote qu'on écrit : une déjà là, un fichier ou une personne. */
type Sujet = { anecdote: Anecdote } | { fichier: number } | { personne: number };

/** Un événement en entier, sur un seul écran : sa matière, qui y était, ce qui reste à confirmer, puis ce qu'on en raconte. */
export function PageEvenement({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(
    async () => {
      const [evenement, analyse, groupes, liens, connues, recaps] = await Promise.all([
        api.evenement(id), travail.analyse(id), travail.visages(id), travail.aRelire(id), api.personnes(), recits.avecEvenement(id)]);
      return { evenement, analyse, groupes, liens, connues, recaps };
    },
    (d) => d.analyse.sessions.some((s) => s.etat === "en_cours"), 2500);
  const [sujet, setSujet] = useState<Sujet>();

  return (
    <main className="mt-6">
      <LienTexte href="#/" genre="retour">{t("← Tes événements")}</LienTexte>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {donnees && (
        <>
          <EnTeteEvenement evenement={donnees.evenement} apres={recharger} />
          <div className="space-y-10">
            <div>
              <Documents evenement={donnees.evenement} raconter={(fichier) => setSujet({ fichier })} apres={recharger} />
              <Analyse evenement={id} analyse={donnees.analyse} apres={recharger} />
            </div>
            <QuiEtaitLa evenement={donnees.evenement} groupes={donnees.groupes} connues={donnees.connues} raconter={(personne) => setSujet({ personne })} apres={recharger} />
            <ARelire evenement={id} liens={donnees.liens} fichiers={donnees.evenement.fichiers} personnes={donnees.connues} apres={recharger} />
            <Anecdotes evenement={donnees.evenement} modifier={(anecdote) => setSujet({ anecdote })} apres={recharger} />
            <DansCesRecaps recaps={donnees.recaps} />
          </div>
          {sujet && (
            <FenetreAnecdote
              {...sujet}
              fichiers={donnees.evenement.fichiers}
              participants={donnees.evenement.participants}
              fermer={() => setSujet(undefined)}
              enregistrer={async (fiche) => {
                await ("anecdote" in sujet ? api.modifierAnecdote(sujet.anecdote.id, fiche) : api.creerAnecdote(id, fiche));
                await recharger();
              }}
            />
          )}
        </>
      )}
    </main>
  );
}
