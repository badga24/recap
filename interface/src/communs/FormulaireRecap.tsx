import { useState, type FormEvent } from "react";
import { bouton, boutonDiscret, champ } from "@/bibliotheque/styles";
import type { Evenement } from "@/donnees/evenements";
import { useAction } from "@/donnees/useAction";

type Props = {
  evenements: Pick<Evenement, "id" | "nom">[];
  depart?: { titre: string; evenements: number[] };
  valider: (r: { titre: string; evenements: number[] }) => Promise<unknown>;
  annuler: () => void;
};

/** Un titre et les événements couverts : une seule soirée, ou toute l'année. */
export function FormulaireRecap({ evenements, depart, valider, annuler }: Props) {
  const [choisis, setChoisis] = useState(depart?.evenements ?? (evenements.length === 1 ? [evenements[0]!.id] : []));
  const { message, setMessage, enCours, agir } = useAction();

  const envoyer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const titre = String(new FormData(evt.currentTarget).get("titre") ?? "").trim();
    if (!titre) return setMessage("Donne un titre au récap.");
    if (choisis.length === 0) return setMessage("Choisis au moins un événement.");
    void agir(() => valider({ titre, evenements: choisis }));
  };

  return (
    <form onSubmit={envoyer} noValidate className="mt-3 rounded-xl border border-outline-variant bg-surface p-5">
      <label className="block text-sm">Titre<input name="titre" defaultValue={depart?.titre} autoFocus maxLength={120} placeholder="Notre année 2026" className={champ} /></label>
      <fieldset className="mt-3">
        <legend className="text-sm">Événements racontés</legend>
        <div className="mt-1 max-h-60 overflow-y-auto">
          {evenements.map((e) => (
            <label key={e.id} className="flex items-center gap-2 py-1">
              <input type="checkbox" checked={choisis.includes(e.id)} onChange={() => setChoisis(choisis.includes(e.id) ? choisis.filter((x) => x !== e.id) : [...choisis, e.id])} />
              <span className="wrap-anywhere">{e.nom}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-3 flex items-center gap-2">
        <button disabled={enCours} className={bouton}>Enregistrer</button>
        <button type="button" onClick={annuler} className={boutonDiscret}>Annuler</button>
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
    </form>
  );
}
