import { useState, type FormEvent } from "react";
import { bouton, boutonDiscret, champ } from "@/bibliotheque/styles";
import { compter, periode } from "@/communs/textes";
import { api, type EvenementOuvert } from "@/donnees/evenements";
import { useAction } from "@/donnees/useAction";

export function EnTeteEvenement({ evenement: e, apres }: { evenement: EvenementOuvert; apres: () => Promise<void> }) {
  const [ouvert, setOuvert] = useState(false);
  const { message, setMessage, enCours, agir } = useAction();

  const enregistrer = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = (nom: string) => String(lu.get(nom) ?? "").trim();
    const [nom, debut, fin] = [texte("nom"), texte("debut") || null, texte("fin") || null];
    if (!nom) return setMessage("Donne un nom à l'événement.");
    if (debut && fin && fin < debut) return setMessage("La fin est avant le début.");
    if (await agir(async () => {
      await api.modifierEvenement(e.id, { nom, debut, fin });
      await apres();
    })) setOuvert(false);
  };

  const supprimer = () => agir(async () => {
    const { fichiers, liens, histoires } = await api.perteEvenement(e.id);
    const perdu = [compter(fichiers, "fichier"), compter(liens, "lien"), histoires > 0 && `la matière de ${compter(histoires, "histoire")}`].filter(Boolean).join(", ");
    if (!confirm(`Supprimer « ${e.nom} » ? Seront perdus : ${perdu}. Tes fichiers d'origine ne sont pas touchés.`)) return;
    await api.supprimerEvenement(e.id);
    location.hash = "#/";
  });

  if (!ouvert) {
    return (
      <div className="mt-4 mb-6 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl titre wrap-anywhere">{e.nom}</h2>
          <p className="text-sm text-on-surface-variant">{periode(e)} · {compter(e.fichiers.length, "fichier")}</p>
        </div>
        <button onClick={() => setOuvert(true)} className={boutonDiscret}>Modifier</button>
      </div>
    );
  }
  return (
    <form onSubmit={enregistrer} noValidate className="mt-4 mb-6 rounded-xl border border-outline-variant bg-surface p-5">
      <label className="block text-sm">
        Nom
        <input name="nom" defaultValue={e.nom} maxLength={120} className={champ} />
      </label>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">Début<input name="debut" type="date" defaultValue={e.debut ?? ""} className={champ} /></label>
        <label className="block text-sm">Fin<input name="fin" type="date" defaultValue={e.fin ?? ""} className={champ} /></label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button disabled={enCours} className={bouton}>Enregistrer</button>
        <button type="button" onClick={() => setOuvert(false)} className={boutonDiscret}>Annuler</button>
        <span className="grow" />
        <button type="button" disabled={enCours} onClick={supprimer} className={boutonDiscret}>Supprimer l'événement</button>
      </div>
      <p role="status" className="mt-1 text-sm text-error">{message}</p>
    </form>
  );
}
