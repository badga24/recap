import { useCallback, useEffect, useState, type FormEvent } from "react";
import { bouton, champ, pastille, pastilleOuverte } from "@/bibliotheque/styles";
import { nomComplet } from "@/communs/textes";
import { api, type Personne } from "@/donnees/evenements";
import { useAction } from "@/donnees/useAction";
import { FormulairePersonne } from "./FormulairePersonne";

type Props = { evenement: number; participants: Personne[]; apres: () => Promise<void> };

export function Participants({ evenement, participants, apres }: Props) {
  const [prenom, setPrenom] = useState("");
  const [connues, setConnues] = useState<Personne[]>([]);
  const [ouverte, setOuverte] = useState<number>();
  const { message, setMessage, enCours, agir } = useAction();

  const chargerConnues = useCallback(async () => setConnues(await api.personnes()), []);
  // Sans cette liste on peut encore ajouter quelqu'un : pas la peine d'afficher une erreur.
  useEffect(() => void chargerConnues().catch(() => undefined), [chargerConnues]);
  const recharger = async () => void (await Promise.all([apres(), chargerConnues()]));

  const ailleurs = connues.filter((c) => !participants.some((p) => p.id === c.id));
  const choisie = participants.find((p) => p.id === ouverte);

  const ajouter = async (evt: FormEvent) => {
    evt.preventDefault();
    const nouveau = prenom.trim();
    if (!nouveau) return setMessage("Écris un prénom.");
    const homonyme = [...participants, ...ailleurs].some((p) => p.prenom.toLowerCase() === nouveau.toLowerCase());
    if (homonyme && !confirm(`« ${nouveau} » est déjà dans Recap. Ajouter une autre personne du même prénom ?`)) return;
    await agir(async () => {
      await api.creerParticipant(evenement, { prenom: nouveau, nom: null, accord: null, surnoms: [] });
      setPrenom("");
      await recharger();
    });
  };

  return (
    <section aria-labelledby="participants">
      <h3 id="participants" className="text-lg titre">Qui était là</h3>
      {participants.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {participants.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => setOuverte(p.id === ouverte ? undefined : p.id)}
                aria-expanded={p.id === ouverte}
                className={p.id === ouverte ? pastilleOuverte : pastille}
              >
                {nomComplet(p)}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-on-surface-variant">Ajoute les personnes du groupe : le récap parlera d'elles.</p>
      )}

      {choisie && (
        <FormulairePersonne
          key={choisie.id}
          personne={choisie}
          evenement={evenement}
          apres={recharger}
          fermer={() => setOuverte(undefined)}
        />
      )}

      <form onSubmit={ajouter} className="mt-3 flex items-end gap-2">
        <label className="block grow text-sm">
          Prénom
          <input value={prenom} onChange={(e) => setPrenom(e.target.value)} maxLength={80} autoComplete="off" className={champ} />
        </label>
        <button disabled={enCours} className={bouton}>Ajouter</button>
      </form>
      <p role="status" className="text-sm text-error">{message}</p>

      {ailleurs.length > 0 && (
        <div className="mt-3">
          <p className="text-sm text-on-surface-variant">Déjà dans Recap :</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {ailleurs.map((p) => (
              <li key={p.id}>
                <button
                  disabled={enCours}
                  onClick={() => agir(async () => {
                    await api.inscrire(evenement, p.id);
                    await recharger();
                  })}
                  aria-label={`Ajouter ${nomComplet(p)} à l'événement`}
                  className={`${pastille} border-dashed text-on-surface-variant`}
                >
                  + {nomComplet(p)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
