import type { FormEvent } from "react";
import { bouton, boutonDiscret, champ } from "@/bibliotheque/styles";
import { nomComplet } from "@/communs/textes";
import { api, type FichePersonne, type Personne } from "@/donnees/evenements";
import { useAction } from "@/donnees/useAction";

type Props = { personne: Personne; evenement: number; apres: () => Promise<void>; fermer: () => void };

export function FormulairePersonne({ personne: p, evenement, apres, fermer }: Props) {
  const { message, setMessage, enCours, agir } = useAction();

  const faire = async (action: () => Promise<unknown>) => {
    const fait = await agir(async () => {
      await action();
      await apres();
    });
    if (fait) fermer();
  };

  const enregistrer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = (nom: string) => String(lu.get(nom) ?? "").trim();
    const surnoms = texte("surnoms").split(",").map((s) => s.trim()).filter(Boolean);
    if (!texte("prenom")) return setMessage("Le prénom est vide.");
    if (surnoms.length > 20 || surnoms.some((s) => s.length > 80)) {
      return setMessage("20 surnoms au plus, de 80 caractères chacun.");
    }
    void faire(() => api.modifierPersonne(p.id, {
      prenom: texte("prenom"),
      nom: texte("nom") || null,
      accord: (texte("accord") || null) as FichePersonne["accord"],
      surnoms,
    }));
  };

  const supprimer = () => {
    if (!confirm(`Supprimer ${nomComplet(p)} de tous les événements ? Sa fiche et ce qui a été relevé sur cette personne seront perdus. Les anecdotes de l'événement restent, sans son nom à côté.`)) return;
    void faire(() => api.supprimerPersonne(p.id));
  };

  return (
    <form onSubmit={enregistrer} noValidate aria-label={`Fiche de ${nomComplet(p)}`} className="mt-3 rounded-xl border border-outline-variant bg-surface p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Prénom
          <input name="prenom" defaultValue={p.prenom} maxLength={80} autoComplete="off" className={champ} />
        </label>
        <label className="block text-sm">
          Nom (facultatif)
          <input name="nom" defaultValue={p.nom ?? ""} maxLength={80} autoComplete="off" className={champ} />
        </label>
        <label className="block text-sm">
          Surnoms, séparés par des virgules
          <input name="surnoms" defaultValue={p.surnoms.join(", ")} autoComplete="off" className={champ} />
        </label>
        <label className="block text-sm">
          Accord dans les textes
          <select name="accord" defaultValue={p.accord ?? ""} className={champ}>
            <option value="">Tournures neutres</option>
            <option value="feminin">Féminin : tu es arrivée</option>
            <option value="masculin">Masculin : tu es arrivé</option>
          </select>
        </label>
      </div>
      <p className="mt-2 text-xs text-on-surface-variant">Les surnoms servent à reconnaître la personne dans les textes, et à cacher son nom aux modèles.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button disabled={enCours} className={bouton}>Enregistrer</button>
        <button type="button" onClick={fermer} className={boutonDiscret}>Annuler</button>
        <a href={`#/personnes/${p.id}`} className={boutonDiscret}>Album</a>
        <span className="grow" />
        <button type="button" disabled={enCours} onClick={() => faire(() => api.desinscrire(evenement, p.id))} className={boutonDiscret}>
          Retirer de l'événement
        </button>
        <button type="button" disabled={enCours} onClick={supprimer} className={boutonDiscret}>Supprimer</button>
      </div>
      <p role="status" className="mt-1 text-sm text-error">{message}</p>
    </form>
  );
}
