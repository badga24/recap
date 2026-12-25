import { useState, type FormEvent } from "react";
import { IconePlus } from "@/bibliotheque/Icones";
import { bouton, boutonDiscret, champ } from "@/bibliotheque/styles";
import { api } from "@/donnees/evenements";

/** La carte d'ajout, à plat parmi les événements. Le formulaire s'ouvre à sa place. */
export function NouvelEvenement({ premier }: { premier: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const [message, setMessage] = useState("");
  const [envoi, setEnvoi] = useState(false);

  const creer = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = (nom: string) => String(lu.get(nom) ?? "").trim();
    const [nom, debut, fin] = [texte("nom"), texte("debut"), texte("fin")];
    if (!nom) return setMessage("Donne un nom à l'événement.");
    if (debut && fin && fin < debut) return setMessage("La fin est avant le début.");
    setEnvoi(true);
    try {
      const { id } = await api.creerEvenement({ nom, debut: debut || null, fin: fin || null });
      location.hash = `#/evenements/${id}`;
    } catch {
      setMessage("L'événement n'a pas pu être créé. Réessaie.");
      setEnvoi(false);
    }
  };

  if (!ouvert) {
    return (
      <li className={premier ? "col-span-full" : ""}>
        <button
          onClick={() => setOuvert(true)}
          className={`${premier ? "min-h-96" : "min-h-60"} group flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-primary-container bg-primary-container p-5 text-center text-on-primary-container hover:border-primary`}
        >
          <span className="mb-3 grid size-14 place-items-center rounded-full bg-primary text-on-primary transition-transform group-hover:scale-110 motion-reduce:transition-none"><IconePlus className="size-7" /></span>
          <span className="text-lg titre">{premier ? "Ajoute ton premier événement" : "Ajouter un événement"}</span>
          <span className="text-sm">{premier ? "Une sortie, une fête, une réunion : commence par là." : "Une sortie, une fête, une réunion"}</span>
        </button>
      </li>
    );
  }
  return (
    <li className="col-span-full">
      <form onSubmit={creer} noValidate className="rounded-xl border border-outline-variant bg-surface p-5">
        <h3 className="text-lg titre">Nouvel événement</h3>
        <label className="mt-4 block text-sm">
          Nom
          <input name="nom" autoFocus maxLength={120} placeholder="Sortie de juin" className={champ} />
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
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button disabled={envoi} className={bouton}>Créer</button>
          <button type="button" onClick={() => { setOuvert(false); setMessage(""); }} className={boutonDiscret}>Annuler</button>
          <p role="status" className="text-sm text-error">{message}</p>
        </div>
      </form>
    </li>
  );
}
