import { useCallback, useEffect, useState } from "react";
import { raison, Refus } from "@/api/client";
import { api, type EvenementOuvert, type Fichier } from "@/api/evenements";
import { Alerte } from "@/bibliotheque/Alerte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Etapes } from "@/communs/Etapes";
import { t } from "@/langues";
import { Anecdotes } from "./Anecdotes";
import { CarteFichier } from "./CarteFichier";
import { Consignes } from "./Consignes";
import { Depot } from "./Depot";
import { EnTeteEvenement } from "./EnTeteEvenement";
import { Participants } from "./Participants";

export function PageEvenement({ id }: { id: number }) {
  const [evenement, setEvenement] = useState<EvenementOuvert>();
  const [erreur, setErreur] = useState("");

  const charger = useCallback(async () => {
    try {
      setEvenement(await api.evenement(id));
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
          <Etapes evenement={id} ici="" />
          <div className="space-y-10">
            <Participants evenement={id} participants={evenement.participants} apres={charger} />
            <Anecdotes evenement={id} anecdotes={evenement.anecdotes} participants={evenement.participants} apres={charger} />
            <Consignes evenement={id} consignes={evenement.consignes} participants={evenement.participants} apres={charger} />
            <section aria-labelledby="fichiers">
              <h3 id="fichiers" className="mb-3 text-lg titre">{t("Photos, vidéos et documents")}</h3>
              <Depot evenement={id} apres={charger} />
              <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {evenement.fichiers.map((f) => (
                  <CarteFichier key={f.id} evenement={id} fichier={f} supprimer={() => supprimer(f)} />
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </main>
  );
}
