import { useState, type FormEvent } from "react";
import { api } from "./api";

const champ = "mt-1 w-full rounded-lg border border-trait bg-carte px-3 py-2";

export function NouvelEvenement({ apres }: { apres: () => Promise<void> }) {
  const [message, setMessage] = useState("");
  const [envoi, setEnvoi] = useState(false);

  const creer = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const formulaire = evt.currentTarget;
    const lu = new FormData(formulaire);
    const texte = (nom: string) => String(lu.get(nom) ?? "").trim();
    const [nom, debut, fin] = [texte("nom"), texte("debut"), texte("fin")];
    if (!nom) return setMessage("Donne un nom à l'événement.");
    if (debut && fin && fin < debut) return setMessage("La fin est avant le début.");
    setEnvoi(true);
    try {
      await api.creerEvenement({ nom, debut: debut || null, fin: fin || null });
      formulaire.reset();
      setMessage("");
      await apres();
    } catch {
      setMessage("L'événement n'a pas pu être créé. Réessaie.");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <form onSubmit={creer} noValidate className="rounded-xl border border-trait bg-carte p-5">
      <h2 className="text-lg font-semibold">Nouvel événement</h2>
      <label className="mt-4 block text-sm">
        Nom
        <input name="nom" maxLength={120} placeholder="Sortie de juin" className={champ} />
      </label>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Début (facultatif)
          <input name="debut" type="date" className={champ} />
        </label>
        <label className="block text-sm">
          Fin (facultatif)
          <input name="fin" type="date" className={champ} />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button disabled={envoi} className="rounded-lg bg-accent px-4 py-2 font-medium text-white disabled:opacity-60">
          Créer
        </button>
        <p role="status" className="text-sm text-accent">{message}</p>
      </div>
    </form>
  );
}
