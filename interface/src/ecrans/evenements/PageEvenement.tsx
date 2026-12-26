import { useCallback, useEffect, useState } from "react";
import { raison, Refus } from "@/api/client";
import { travail, type Analyse } from "@/api/analyse";
import { api, type EvenementOuvert, type Fichier } from "@/api/evenements";
import { recits, type ResumeRecap } from "@/api/recaps";
import { Alerte } from "@/bibliotheque/Alerte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { useNaissances } from "@/bibliotheque/mouvement";
import { Suite } from "@/bibliotheque/Suite";
import { Etapes } from "@/communs/Etapes";
import { t } from "@/langues";
import { Anecdotes } from "./Anecdotes";
import { CarteFichier } from "./CarteFichier";
import { Consignes } from "./Consignes";
import { DansCesRecaps } from "./DansCesRecaps";
import { Depot } from "./Depot";
import { EnTeteEvenement } from "./EnTeteEvenement";
import { Participants } from "./Participants";

/** Un événement en entier : quand, qui, dans quels récaps, puis sa matière. */
export function PageEvenement({ id }: { id: number }) {
  const [evenement, setEvenement] = useState<EvenementOuvert>();
  const [analyse, setAnalyse] = useState<Analyse>();
  const [recaps, setRecaps] = useState<ResumeRecap[]>([]);
  const [erreur, setErreur] = useState("");

  const charger = useCallback(async () => {
    try {
      const [e, a, r] = await Promise.all([api.evenement(id), travail.analyse(id), recits.avecEvenement(id)]);
      setEvenement(e);
      setAnalyse(a);
      setRecaps(r);
      setErreur("");
    } catch (e) {
      setErreur(raison(e));
    }
  }, [id]);

  useEffect(() => void charger(), [charger]);

  const supprimer = async (f: Fichier) => {
    if (!confirm(t("Supprimer « {nom} » de Recap ? Ce qui a été relevé dessus sera perdu. Ton fichier d'origine n'est pas touché.", { nom: f.nom }))) return;
    try {
      await api.supprimerFichier(f.id);
    } catch (e) {
      if (!(e instanceof Refus && e.statut === 404)) return setErreur(t("Le fichier n'a pas pu être supprimé. Réessaie."));
    }
    await charger();
  };

  return (
    <main className="mt-6">
      <LienTexte href="#/" genre="retour">{t("← Tes événements")}</LienTexte>
      {erreur && (
        <Alerte>
          {erreur} <button onClick={charger} className="underline">{t("Réessayer")}</button>
        </Alerte>
      )}
      {evenement && (
        <>
          <EnTeteEvenement evenement={evenement} apres={charger} />
          <Etapes evenement={id} ici="" analyse={analyse} />
          <div className="space-y-10">
            <div className="grid gap-10 lg:grid-cols-2">
              <Participants evenement={id} participants={evenement.participants} sansNom={analyse?.visages_sans_nom ?? 0} apres={charger} />
              <DansCesRecaps evenement={id} recaps={recaps} />
            </div>
            <Anecdotes evenement={id} anecdotes={evenement.anecdotes} participants={evenement.participants} apres={charger} />
            <Consignes evenement={id} consignes={evenement.consignes} participants={evenement.participants} apres={charger} />
            <section aria-labelledby="fichiers">
              <h3 id="fichiers" className="mb-3 text-lg titre">{t("Photos, vidéos et documents")}</h3>
              <Depot evenement={id} apres={charger} />
              {analyse?.familles.some((f) => f.faits < f.total) && <Suite href={`#/evenements/${id}/analyse`} className="mt-4">{t("La matière est là : passer à l'analyse")}</Suite>}
              <Fichiers evenement={id} fichiers={evenement.fichiers} supprimer={supprimer} />
            </section>
          </div>
        </>
      )}
    </main>
  );
}

function Fichiers({ evenement, fichiers, supprimer }: { evenement: number; fichiers: Fichier[]; supprimer: (f: Fichier) => void }) {
  const naissance = useNaissances(fichiers.map((f) => f.id));
  return (
    <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {fichiers.map((f) => <CarteFichier key={f.id} evenement={evenement} fichier={f} supprimer={() => supprimer(f)} naissance={naissance(f.id)} />)}
    </ul>
  );
}
