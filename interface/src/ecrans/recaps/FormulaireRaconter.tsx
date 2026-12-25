import { useState, type FormEvent } from "react";
import { bouton, carte, champ } from "@/bibliotheque/styles";
import { travail } from "@/donnees/analyse";
import { recits, type RecapOuvert } from "@/donnees/recaps";
import { useAction } from "@/donnees/useAction";
import { useDonnees } from "@/donnees/useDonnees";

type Props = {
  recap: Pick<RecapOuvert, "id" | "histoires">;
  apres: () => Promise<void> | void;
  depuis?: { creation: number; personne: number | null; scenes: string[] }; // refaire une version : tout, ou ces scènes
};

/** Choisir qui raconter, le ton et le modèle, puis lancer. */
export function FormulaireRaconter({ recap, apres, depuis }: Props) {
  const { donnees } = useDonnees(async () => {
    const [tons, moteurs] = await Promise.all([recits.tons(), travail.moteurs()]);
    return { tons, moteurs: moteurs.filter((m) => "raconter" in m.travaux) };
  });
  const possibles = recap.histoires.filter((h) => h.assez);
  const [cibles, setCibles] = useState(depuis ? [depuis.personne] : possibles.filter((h) => !h.versions.some((v) => v.faite)).map((h) => h.personne_id));
  const [moteur, setMoteur] = useState(0);
  const { message, setMessage, enCours, agir } = useAction();
  if (!donnees) return null;
  const choisi = donnees.moteurs.find((m) => m.id === moteur);

  const lancer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = (n: string) => String(lu.get(n) ?? "").trim() || null;
    if (cibles.length === 0) return setMessage("Choisis au moins une histoire.");
    if (!choisi) return setMessage("Choisis un modèle.");
    void agir(async () => {
      await recits.raconter(recap.id, {
        cibles, moteur_id: moteur, modele: texte("modele"), guide_id: Number(lu.get("ton")), indications: texte("indications"),
        ...(depuis && { depuis: depuis.creation, ...(depuis.scenes.length > 0 && { a_refaire: depuis.scenes }) }),
      });
      await apres();
    });
  };
  const basculer = (p: number | null) => setCibles(cibles.includes(p) ? cibles.filter((x) => x !== p) : [...cibles, p]);

  return (
    <form onSubmit={lancer} className={carte}>
      {!depuis && (
        <fieldset>
          <legend className="titre">Écrire les histoires</legend>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
            {possibles.map((h) => (
              <label key={h.personne_id ?? 0} className="flex items-center gap-2 py-1">
                <input type="checkbox" checked={cibles.includes(h.personne_id)} onChange={() => basculer(h.personne_id)} />{h.nom}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">Ton<select name="ton" className={champ}>{donnees.tons.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}</select></label>
        <label className="block text-sm">
          Modèle
          <select value={moteur} onChange={(e) => setMoteur(Number(e.target.value))} className={champ}>
            <option value={0}>À choisir</option>
            {donnees.moteurs.map((m) => <option key={m.id} value={m.id} disabled={!m.pret}>{m.nom}{m.en_ligne ? " (en ligne)" : ""}{m.pret ? "" : ` : ${m.detail.toLowerCase()}`}</option>)}
          </select>
        </label>
      </div>
      <label className="mt-3 block text-sm">Indications, si tu en as<input name="indications" maxLength={1000} placeholder="Plus court, moins moqueur…" className={champ} /></label>
      {choisi?.en_ligne && (
        <>
          <label className="mt-3 block text-sm">Modèle exact, si tu veux en imposer un<input name="modele" maxLength={120} placeholder={choisi.modele ?? "Celui par défaut"} className={champ} /></label>
          <p className="mt-3 text-sm text-on-surface-variant">
            Partent vers {choisi.nom} : les faits chiffrés, tes anecdotes et le guide de ton, avec des numéros à la place des noms. Aucune photo.
          </p>
        </>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button disabled={enCours} className={bouton}>{enCours ? "Lancement…" : depuis ? "Refaire" : "Écrire"}</button>
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
    </form>
  );
}
