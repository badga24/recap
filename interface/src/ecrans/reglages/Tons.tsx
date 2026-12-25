import { useState, type FormEvent } from "react";
import { bouton, boutonDiscret, carte, champ } from "@/bibliotheque/styles";
import { recits, type Ton } from "@/donnees/recaps";
import { useAction } from "@/donnees/useAction";
import { useDonnees } from "@/donnees/useDonnees";

/** Les façons de raconter. Celles de l'app se copient, les tiennes se modifient. */
export function Tons() {
  const { donnees = [], recharger } = useDonnees(recits.tons);
  const [ouvert, setOuvert] = useState<{ id: number | null; nom: string; contenu: string }>();
  const { message, enCours, agir } = useAction();

  const enregistrer = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const t = { nom: String(lu.get("nom") ?? "").trim(), contenu: String(lu.get("contenu") ?? "").trim() };
    if (await agir(async () => {
      await (ouvert!.id === null ? recits.ajouterTon(t) : recits.modifierTon(ouvert!.id, t));
      await recharger();
    })) setOuvert(undefined);
  };
  const supprimer = (t: Ton) => confirm(`Supprimer le ton « ${t.nom} » ? Les histoires déjà écrites restent.`) && agir(async () => {
    await recits.supprimerGuide(t.id);
    await recharger();
  });

  return (
    <section aria-labelledby="tons">
      <h3 id="tons" className="text-lg titre">Tons</h3>
      <ul className="mt-3 space-y-2">
        {donnees.map((t) => (
          <li key={t.id} className={`flex flex-wrap items-center justify-between gap-2 ${carte}`}>
            <span className="font-medium wrap-anywhere">{t.nom}</span>
            <span>
              <button onClick={() => setOuvert(t.fourni ? { id: null, nom: `${t.nom} (copie)`, contenu: t.contenu } : t)} className={boutonDiscret}>{t.fourni ? "Copier" : "Modifier"}</button>
              {!t.fourni && <button disabled={enCours} onClick={() => supprimer(t)} className={boutonDiscret}>Supprimer</button>}
            </span>
          </li>
        ))}
      </ul>
      {ouvert && (
        <form key={ouvert.id ?? "nouveau"} onSubmit={enregistrer} className={`mt-3 ${carte}`}>
          <label className="block text-sm">Nom<input name="nom" required defaultValue={ouvert.nom} maxLength={60} className={champ} /></label>
          <label className="mt-3 block text-sm">Comment raconter<textarea name="contenu" required minLength={20} defaultValue={ouvert.contenu} rows={16} className={`${champ} font-mono text-sm`} /></label>
          <div className="mt-3 flex items-center gap-2">
            <button disabled={enCours} className={bouton}>Enregistrer</button>
            <button type="button" onClick={() => setOuvert(undefined)} className={boutonDiscret}>Annuler</button>
          </div>
        </form>
      )}
      <p role="status" className="text-sm text-error">{message}</p>
    </section>
  );
}
