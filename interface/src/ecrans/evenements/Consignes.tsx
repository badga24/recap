import type { FormEvent } from "react";
import { bouton, champ } from "@/bibliotheque/styles";
import { nomComplet } from "@/communs/textes";
import { api, type Consigne, type Personne } from "@/donnees/evenements";
import { useAction } from "@/donnees/useAction";

const GENRES: Record<Consigne["type"], string> = { eviter: "À éviter", habitude: "Habitude du groupe", info: "Bon à savoir" };

type Props = { evenement: number; consignes: Consigne[]; participants: Personne[]; apres: () => Promise<void> };

/** Passe avant le ton choisi : ce que l'histoire ne doit pas dire, ou doit savoir. */
export function Consignes({ evenement, consignes, participants, apres }: Props) {
  const { message, enCours, agir } = useAction();

  const ajouter = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const formulaire = evt.currentTarget;
    const lu = new FormData(formulaire);
    const texte = String(lu.get("texte") ?? "").trim();
    if (!texte) return;
    if (await agir(async () => {
      await api.creerConsigne(evenement, {
        type: lu.get("type") as Consigne["type"], texte, personne_id: Number(lu.get("personne")) || null });
      await apres();
    })) formulaire.reset();
  };

  return (
    <section aria-labelledby="consignes">
      <h3 id="consignes" className="text-lg titre">À savoir avant de raconter</h3>
      <p className="mt-1 text-sm text-on-surface-variant">Un sujet à éviter, une habitude du groupe. L'histoire en tiendra compte avant tout le reste.</p>
      <ul className="mt-3 space-y-2">
        {consignes.map((c) => {
          const qui = participants.find((p) => p.id === c.personne_id);
          return (
            <li key={c.id} className="flex items-start justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-4 py-3 text-sm">
              <span className="wrap-anywhere"><span className="text-on-surface-variant">{GENRES[c.type]}{qui && `, ${nomComplet(qui)}`} : </span>{c.texte}</span>
              <button
                disabled={enCours}
                onClick={() => agir(async () => {
                  await api.supprimerConsigne(c.id);
                  await apres();
                })}
                aria-label={`Retirer « ${c.texte} »`}
                className="text-on-surface-variant hover:text-on-surface hover:underline"
              >
                Retirer
              </button>
            </li>
          );
        })}
      </ul>
      <form onSubmit={ajouter} className="mt-3 flex flex-wrap items-end gap-2">
        <select name="type" aria-label="Genre" className={`${champ} sm:w-auto`}>
          {Object.entries(GENRES).map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
        </select>
        <select name="personne" aria-label="Qui" className={`${champ} sm:w-auto`}>
          <option value="">Tout le monde</option>
          {participants.map((p) => <option key={p.id} value={p.id}>{nomComplet(p)}</option>)}
        </select>
        <input name="texte" aria-label="Consigne" maxLength={500} placeholder="Ne pas parler du retard" autoComplete="off" className={`${champ} min-w-48 flex-1`} />
        <button disabled={enCours} className={bouton}>Ajouter</button>
      </form>
      <p role="status" className="text-sm text-error">{message}</p>
    </section>
  );
}
