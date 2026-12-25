import { useEffect, useState } from "react";
import { alerte, boutonDiscret } from "@/bibliotheque/styles";
import { duree } from "@/communs/textes";
import { raison } from "@/donnees/client";
import { adresseFichier, adresseImage, api, type EvenementOuvert, type Famille, type Source } from "@/donnees/evenements";
import { Releve } from "./Releve";

type Props = { evenement: number; extrait: number };

/** Une source à la fois : photos, images de vidéo et passages de document, puis les anecdotes. */
export function PageLiens({ evenement: id, extrait }: Props) {
  const [evenement, setEvenement] = useState<EvenementOuvert>();
  const [sources, setSources] = useState<Source[]>([]);
  const [familles, setFamilles] = useState<Famille[]>([]);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    Promise.all([api.evenement(id), api.familles(), api.sources(id)]).then(
      ([e, f, s]) => {
        setEvenement(e);
        setSources(s);
        setFamilles(f);
      },
      (e) => setErreur(raison(e)),
    );
  }, [id]);

  const rang = sources.findIndex((s) => s.id === extrait);
  const avant = rang > 0 ? sources[rang - 1]?.id : undefined;
  const apres = rang >= 0 ? sources[rang + 1]?.id : undefined;
  const source = sources[rang];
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
      <a href={`#/evenements/${id}`} className="text-sm text-on-surface-variant hover:underline">← {evenement?.nom ?? "L'événement"}</a>
      {erreur && <p role="alert" className={`mt-4 ${alerte}`}>{erreur}</p>}
      {evenement && rang < 0 && (
        <p role="alert" className={`mt-4 ${alerte}`}>Cette source n'existe plus.</p>
      )}
      {evenement && rang >= 0 && (
        <>
          <nav aria-label="Photos et anecdotes" className="mt-4 flex items-center justify-between">
            {avant !== undefined ? <a href={adresse(avant)} className={boutonDiscret}>← Précédente</a> : <span />}
            <span className="text-sm text-on-surface-variant">{rang + 1} sur {sources.length}</span>
            {apres !== undefined ? <a href={adresse(apres)} className={boutonDiscret}>Suivante →</a> : <span />}
          </nav>
          {source?.nom && (
            <p className="mt-2 text-center text-sm text-on-surface-variant wrap-anywhere">
              {source.nom}{source.debut_ms !== null && ` · à ${duree(source.debut_ms)}`}
            </p>
          )}
          {source?.type === "image" && (
            <a href={adresseFichier({ id: source.fichier_id!, marque: source.marque! })} target="_blank" rel="noreferrer" aria-label={`Ouvrir ${source.nom}`}>
              <img src={adresseImage(source.id, 1600, source.marque!)} alt={source.nom ?? ""} className="mt-3 max-h-[60vh] w-full rounded-xl bg-surface-container object-contain" />
            </a>
          )}
          <Releve key={extrait} id={extrait} participants={evenement.participants} familles={familles} />
        </>
      )}
    </main>
  );
}
