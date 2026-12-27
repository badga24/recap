import { useState } from "react";
import { travail } from "@/api/analyse";
import { api } from "@/api/evenements";
import { recits } from "@/api/recaps";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { compter, t } from "@/langues";
import { ARelire } from "./ARelire";
import { BanniereRecap } from "./BanniereRecap";
import { DansCesRecaps } from "./DansCesRecaps";
import { Documents } from "./Documents";
import { EnTeteEvenement } from "./EnTeteEvenement";
import { anecdotesDe, FenetreAnecdotes, type Sujet } from "./FenetreAnecdotes";
import { Preparation } from "./Preparation";
import { QuiEtaitLa } from "./QuiEtaitLa";

/** Un événement en entier, sur un seul écran : de quoi en faire un récap, sa matière, ce qui prépare le récap et ce qui reste à confirmer, puis qui y était. */
export function PageEvenement({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(
    async () => {
      const [evenement, analyse, moteurs, groupes, liens, connues, recaps, possible] = await Promise.all([
        api.evenement(id), travail.analyse(id), travail.moteurs(), travail.visages(id), travail.aRelire(id), api.personnes(), recits.avecEvenement(id), recits.racontable(id)]);
      return { evenement, analyse, moteurs, groupes, liens, connues, recaps, possible: possible.racontable };
    },
    (d) => d.analyse.sessions.some((s) => s.etat === "en_cours") || d.moteurs.some((m) => typeof m.installation?.etat === "number"), 2500);
  const [ouverte, setOuverte] = useState<{ sujet: Sujet; ecrire: boolean }>();
  /** Les anecdotes n'ont pas de section à elles : chacune est sur la photo ou la personne qu'elle raconte. */
  const raconter = (sujet: Sujet) => ({
    nombre: donnees ? anecdotesDe(donnees.evenement, sujet).length : 0,
    ecrire: () => setOuverte({ sujet, ecrire: true }),
    lire: () => setOuverte({ sujet, ecrire: false }),
  });
  const seules = raconter({});

  return (
    <main className="mt-6">
      <LienTexte href="#/" genre="retour">{t("← Tes événements")}</LienTexte>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {donnees && (
        <>
          <EnTeteEvenement evenement={donnees.evenement} apres={recharger} />
          {seules.nombre > 0 && <Bouton onClick={seules.lire} genre="discret" className="-mx-3 -mt-4 mb-4">{t("Sans photo ni personne : {anecdotes}", { anecdotes: compter(seules.nombre, "anecdote") })}</Bouton>}
          <BanniereRecap evenement={donnees.evenement} possible={donnees.possible} />
          <div className="space-y-10">
            <Documents evenement={donnees.evenement} raconter={(fichier) => raconter({ fichier })} apres={recharger} />
            <Preparation evenement={id} analyse={donnees.analyse} moteurs={donnees.moteurs} apres={recharger}>
              <ARelire evenement={id} liens={donnees.liens} fichiers={donnees.evenement.fichiers} personnes={donnees.connues} apres={recharger} />
            </Preparation>
            <QuiEtaitLa evenement={donnees.evenement} groupes={donnees.groupes} connues={donnees.connues} raconter={(personne) => raconter({ personne })} apres={recharger} />
            <DansCesRecaps recaps={donnees.recaps} />
          </div>
          {ouverte && <FenetreAnecdotes {...ouverte} evenement={donnees.evenement} fermer={() => setOuverte(undefined)} apres={recharger} />}
        </>
      )}
    </main>
  );
}
