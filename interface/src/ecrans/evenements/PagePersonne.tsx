import { useCallback, useEffect, useState } from "react";
import { raison } from "@/api/client";
import { adresseVignette, api, type PersonneOuverte } from "@/api/evenements";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { nomComplet } from "@/communs/textes";
import { compter, t } from "@/langues";
import { FormulaireAnecdote } from "./FormulaireAnecdote";

/** L'album d'une personne et ses anecdotes, tous événements confondus. */
export function PagePersonne({ id }: { id: number }) {
  const [personne, setPersonne] = useState<PersonneOuverte>();
  const [erreur, setErreur] = useState("");
  const [ecrire, setEcrire] = useState(false);

  const charger = useCallback(async () => {
    try {
      setPersonne(await api.personne(id));
    } catch (e) {
      setErreur(raison(e));
    }
  }, [id]);
  useEffect(() => void charger(), [charger]);

  return (
    <main className="mt-6">
      <LienTexte en="button" onClick={() => history.back()} genre="retour">{t("← Retour")}</LienTexte>
      {erreur && <Alerte>{erreur}</Alerte>}
      {personne && (
        <>
          <h2 className="mt-4 text-xl titre wrap-anywhere">{nomComplet(personne)}</h2>
          <p className="text-sm text-on-surface-variant">
            {compter(personne.album.length, "image")}
            {personne.surnoms.length > 0 && ` · ${personne.surnoms.join(", ")}`}
          </p>

          <section aria-labelledby="album" className="mt-8">
            <h3 id="album" className="text-lg titre">{t("Album")}</h3>
            {personne.album.length === 0 && <p className="mt-2 text-sm text-on-surface-variant">{t("Rien pour l'instant. Nomme les visages, ou relève une photo.")}</p>}
            <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {personne.album.map((f) => (
                <li key={f.id}>
                  <a href={`#/evenements/${f.evenement_id}`} aria-label={f.nom}>
                    <img src={adresseVignette(f)} alt="" loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="siennes" className="mt-8">
            <h3 id="siennes" className="text-lg titre">{t("Anecdotes")}</h3>
            <ul className="mt-3 space-y-2">
              {personne.anecdotes.map((a) => (
                <Carte en="li" key={a.id}>
                  <p className="whitespace-pre-wrap wrap-anywhere">{a.texte}</p>
                  <p className="mt-1 text-sm text-on-surface-variant">{a.evenement ?? t("Sans événement")}</p>
                </Carte>
              ))}
            </ul>
            {ecrire ? (
              <FormulaireAnecdote
                participants={[personne]}
                fermer={() => setEcrire(false)}
                enregistrer={async (fiche) => {
                  await api.creerAnecdoteSur(id, fiche);
                  await charger();
                  setEcrire(false);
                }}
              />
            ) : (
              <Bouton onClick={() => setEcrire(true)} genre="discret" className="mt-2">{t("+ Une anecdote qui ne tient à aucun événement")}</Bouton>
            )}
          </section>
        </>
      )}
    </main>
  );
}
