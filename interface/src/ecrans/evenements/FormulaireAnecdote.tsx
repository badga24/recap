import type { FormEvent } from "react";
import { bouton, boutonDiscret, champ } from "@/bibliotheque/styles";
import { nomComplet } from "@/communs/textes";
import type { Anecdote, FicheAnecdote, Nomme, Personne } from "@/donnees/evenements";
import { useAction } from "@/donnees/useAction";

type Props = {
  anecdote?: Anecdote;
  participants: Personne[];
  enregistrer: (fiche: FicheAnecdote) => Promise<void>;
  fermer: () => void;
};

export function FormulaireAnecdote({ anecdote, participants, enregistrer, fermer }: Props) {
  const { message, setMessage, enCours, agir } = useAction();

  // Quelqu'un retiré de l'événement depuis reste proposé s'il est déjà dans l'anecdote.
  const proposees = new Map<number, Nomme>();
  for (const p of [...participants, ...(anecdote?.personnes ?? []), ...(anecdote?.auteur ? [anecdote.auteur] : [])]) {
    if (!proposees.has(p.id)) proposees.set(p.id, p);
  }
  const personnes = [...proposees.values()];

  const envoyer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = String(lu.get("texte") ?? "").trim();
    if (!texte) return setMessage("L'anecdote est vide.");
    void agir(() => enregistrer({
      texte,
      auteur_id: Number(lu.get("auteur")) || null,
      personnes: lu.getAll("personnes").map(Number),
    }));
  };

  return (
    <form onSubmit={envoyer} noValidate className="mt-3 rounded-xl border border-outline-variant bg-surface p-5">
      <label className="block text-sm">
        Ce qui s'est passé
        <textarea
          name="texte"
          rows={4}
          maxLength={10000}
          autoFocus
          defaultValue={anecdote?.texte}
          placeholder="Karim devait garder les clés. Léa les a retrouvées dans le frigo."
          className={champ}
        />
      </label>
      {personnes.length > 0 ? (
        <>
          <fieldset className="mt-3 text-sm">
            <legend>Qui est concerné</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {personnes.map((p) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-full border border-outline-variant px-3 py-1.5 hover:border-primary has-checked:border-primary has-checked:bg-primary-container">
                  <input
                    type="checkbox"
                    name="personnes"
                    value={p.id}
                    defaultChecked={anecdote?.personnes.some((q) => q.id === p.id)}
                  />
                  <span className="wrap-anywhere">{nomComplet(p)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="mt-3 block text-sm">
            Racontée par
            <select name="auteur" defaultValue={anecdote?.auteur?.id ?? ""} className={champ}>
              <option value="">Moi</option>
              {personnes.map((p) => <option key={p.id} value={p.id}>{nomComplet(p)}</option>)}
            </select>
          </label>
        </>
      ) : (
        <p className="mt-2 text-sm text-on-surface-variant">Ajoute d'abord les participants pour dire qui est concerné. Tu peux aussi le faire après.</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button disabled={enCours} className={bouton}>Enregistrer</button>
        <button type="button" onClick={fermer} className={boutonDiscret}>Annuler</button>
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
    </form>
  );
}
