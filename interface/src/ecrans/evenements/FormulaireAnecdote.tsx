import type { FormEvent } from "react";
import type { Anecdote, FicheAnecdote, Nomme, Personne } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Liste, Zone } from "@/bibliotheque/Champs";
import { nomComplet } from "@/communs/textes";
import { t } from "@/langues";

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
    if (!texte) return setMessage(t("L'anecdote est vide."));
    void agir(() => enregistrer({
      texte,
      auteur_id: Number(lu.get("auteur")) || null,
      personnes: lu.getAll("personnes").map(Number),
    }));
  };

  return (
    <Carte en="form" onSubmit={envoyer} noValidate className="mt-3">
      <Etiquette>
        {t("Ce qui s'est passé")}
        <Zone
          name="texte"
          rows={4}
          maxLength={10000}
          autoFocus
          defaultValue={anecdote?.texte}
          placeholder={t("Karim devait garder les clés. Léa les a retrouvées dans le frigo.")}
        />
      </Etiquette>
      {personnes.length > 0 ? (
        <>
          <fieldset className="mt-3 text-sm">
            <legend>{t("Qui est concerné")}</legend>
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
          <Etiquette className="mt-3">
            {t("Racontée par")}
            <Liste name="auteur" defaultValue={anecdote?.auteur?.id ?? ""}>
              <option value="">{t("Moi")}</option>
              {personnes.map((p) => <option key={p.id} value={p.id}>{nomComplet(p)}</option>)}
            </Liste>
          </Etiquette>
        </>
      ) : (
        <p className="mt-2 text-sm text-on-surface-variant">{t("Ajoute d'abord les participants pour dire qui est concerné. Tu peux aussi le faire après.")}</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Bouton disabled={enCours}>{t("Enregistrer")}</Bouton>
        <Bouton type="button" onClick={fermer} genre="discret">{t("Annuler")}</Bouton>
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
    </Carte>
  );
}
