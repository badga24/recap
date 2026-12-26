import { useState } from "react";
import { api, type Anecdote, type FicheAnecdote, type Personne } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { useNaissances } from "@/bibliotheque/mouvement";
import { enListe, nomComplet, relever } from "@/communs/textes";
import { t } from "@/langues";
import { FormulaireAnecdote } from "./FormulaireAnecdote";

type Props = { evenement: number; anecdotes: Anecdote[]; participants: Personne[]; apres: () => Promise<void> };

const contexte = (a: Anecdote) =>
  [
    a.personnes.length > 0 && t("Sur {noms}", { noms: enListe(a.personnes.map(nomComplet)) }),
    a.auteur && t("racontée par {nom}", { nom: nomComplet(a.auteur) }),
  ].filter(Boolean).join(" · ");

export function Anecdotes({ evenement, anecdotes, participants, apres }: Props) {
  const [ouverte, setOuverte] = useState<number | "nouvelle">();
  const { message, enCours, agir } = useAction();
  const naissance = useNaissances(anecdotes.map((a) => a.id));
  const fermer = () => setOuverte(undefined);

  const enregistrer = async (fiche: FicheAnecdote, id?: number) => {
    await (id === undefined ? api.creerAnecdote(evenement, fiche) : api.modifierAnecdote(id, fiche));
    await apres();
    fermer();
  };

  const supprimer = (a: Anecdote) => {
    if (!confirm(t("Supprimer cette anecdote ? Ce qui a été relevé dessus sera perdu."))) return;
    void agir(async () => {
      await api.supprimerAnecdote(a.id);
      await apres();
    });
  };

  return (
    <section aria-labelledby="anecdotes">
      <h3 id="anecdotes" className="text-lg titre">{t("Anecdotes")}</h3>
      {ouverte === "nouvelle" ? (
        <FormulaireAnecdote participants={participants} enregistrer={(f) => enregistrer(f)} fermer={fermer} />
      ) : (
        <Carte en="button"
          onClick={() => setOuverte("nouvelle")}
          className="mt-3 w-full text-left text-on-surface-variant hover:border-primary"
        >
          {t("Un moment drôle, une phrase culte, un imprévu : raconte…")}
        </Carte>
      )}
      <p role="status" className="text-sm text-error">{message}</p>
      <ul className="mt-3 space-y-2">
        {anecdotes.map((a) => (
          <li key={a.id} {...naissance(a.id)}>
            {ouverte === a.id ? (
              <FormulaireAnecdote anecdote={a} participants={participants} enregistrer={(f) => enregistrer(f, a.id)} fermer={fermer} />
            ) : (
              <article className="rounded-xl border border-outline-variant bg-surface p-5">
                <p className="whitespace-pre-wrap wrap-anywhere">{a.texte}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-on-surface-variant wrap-anywhere">{contexte(a)}</p>
                  <div>
                    <a href={`#/evenements/${evenement}/liens/${a.extrait_id}`} className="rounded-full px-3 py-2 text-sm font-medium text-tertiary hover:bg-on-surface/8">
                      {relever(a.nb_liens)}
                    </a>
                    <Bouton onClick={() => setOuverte(a.id)} genre="discret">{t("Modifier")}</Bouton>
                    <Bouton disabled={enCours} onClick={() => supprimer(a)} genre="discret">{t("Supprimer")}</Bouton>
                  </div>
                </div>
              </article>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
