import { useEffect, useState } from "react";
import { adresseFichier, api, raison, type EvenementOuvert, type Famille } from "./api";
import { Releve } from "./Releve";
import { boutonDiscret } from "./styles";

type Props = { evenement: number; extrait: number };

/** Une photo ou une anecdote à la fois : d'abord les photos, puis les anecdotes, comme sur la page de l'événement. */
export function PageLiens({ evenement: id, extrait }: Props) {
  const [evenement, setEvenement] = useState<EvenementOuvert>();
  const [familles, setFamilles] = useState<Famille[]>([]);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    Promise.all([api.evenement(id), api.familles()]).then(
      ([e, f]) => {
        setEvenement(e);
        setFamilles(f);
      },
      (e) => setErreur(raison(e)),
    );
  }, [id]);

  const suite = evenement
    ? [...evenement.fichiers.flatMap((f) => f.extrait_id ?? []), ...evenement.anecdotes.map((a) => a.extrait_id)]
    : [];
  const rang = suite.indexOf(extrait);
  const avant = rang > 0 ? suite[rang - 1] : undefined;
  const apres = rang >= 0 ? suite[rang + 1] : undefined;
  const photo = evenement?.fichiers.find((f) => f.extrait_id === extrait);
  const adresse = (e: number) => `#/evenements/${id}/liens/${e}`;

  useEffect(() => {
    const clavier = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest("input, textarea, select")) return;
      const vers = e.key === "ArrowLeft" ? avant : e.key === "ArrowRight" ? apres : undefined;
      if (vers !== undefined) location.hash = adresse(vers);
    };
    addEventListener("keydown", clavier);
    return () => removeEventListener("keydown", clavier);
  });

  return (
    <main className="mt-6">
      <a href={`#/evenements/${id}`} className="text-sm text-discret hover:underline">← {evenement?.nom ?? "L'événement"}</a>
      {erreur && <p role="alert" className="mt-4 rounded-lg border border-accent/30 bg-carte p-4">{erreur}</p>}
      {evenement && rang < 0 && (
        <p role="alert" className="mt-4 rounded-lg border border-accent/30 bg-carte p-4">Cette photo ou cette anecdote n'existe plus.</p>
      )}
      {evenement && rang >= 0 && (
        <>
          <nav aria-label="Photos et anecdotes" className="mt-4 flex items-center justify-between">
            {avant !== undefined ? <a href={adresse(avant)} className={boutonDiscret}>← Précédente</a> : <span />}
            <span className="text-sm text-discret">{rang + 1} sur {suite.length}</span>
            {apres !== undefined ? <a href={adresse(apres)} className={boutonDiscret}>Suivante →</a> : <span />}
          </nav>
          {photo && (
            <a href={adresseFichier(photo)} target="_blank" rel="noreferrer" aria-label={`Ouvrir ${photo.nom} en grand`}>
              <img src={adresseFichier(photo)} alt={photo.nom} className="mt-3 max-h-[60vh] w-full rounded-xl bg-trait/40 object-contain" />
            </a>
          )}
          <Releve key={extrait} id={extrait} participants={evenement.participants} familles={familles} />
        </>
      )}
    </main>
  );
}
