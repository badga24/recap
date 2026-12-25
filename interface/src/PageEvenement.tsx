import { useCallback, useEffect, useState } from "react";
import { Anecdotes } from "./Anecdotes";
import { api, raison, Refus, type EvenementOuvert, type Fichier } from "./api";
import { CarteFichier } from "./CarteFichier";
import { Etapes } from "./Communs";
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
    if (!confirm(`Supprimer « ${f.nom} » de Recap ? Ce qui a été relevé dessus sera perdu. Ton fichier d'origine n'est pas touché.`)) return;
    try {
      await api.supprimerFichier(f.id);
    } catch (e) {
      if (!(e instanceof Refus && e.statut === 404)) return setErreur("Le fichier n'a pas pu être supprimé. Réessaie.");
    }
    await charger();
  };

  return (
    <main className="mt-6">
      <a href="#/" className="text-sm text-discret hover:underline">← Tes événements</a>
      {erreur && (
        <p role="alert" className="mt-4 rounded-lg border border-accent/30 bg-carte p-4">
          {erreur} <button onClick={charger} className="text-accent underline">Réessayer</button>
        </p>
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
              <h3 id="fichiers" className="mb-3 text-lg font-semibold">Photos, vidéos et documents</h3>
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
