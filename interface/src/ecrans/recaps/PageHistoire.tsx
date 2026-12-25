import { useState } from "react";
import { Alerte } from "@/bibliotheque/Alerte";
import { bouton, boutonCadre, boutonDiscret } from "@/bibliotheque/styles";
import { moment } from "@/communs/textes";
import { recits, type Histoire } from "@/donnees/recaps";
import { useAction } from "@/donnees/useAction";
import { useDonnees } from "@/donnees/useDonnees";
import { EditionHistoire } from "./EditionHistoire";
import { FormulaireRaconter } from "./FormulaireRaconter";
import { SceneHistoire } from "./SceneHistoire";

/** Relire avant de partager : chaque phrase avec ses sources, et ce qui mérite un coup d'œil. */
export function PageHistoire({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(async () => {
    const histoire = await recits.histoire(id);
    const recap = await recits.ouvrir(histoire.recap_id);
    return { histoire, recap, cible: recap.histoires.find((h) => h.personne_id === histoire.personne_id)! };
  });
  const [mode, setMode] = useState<"lire" | "modifier" | "refaire">("lire");
  const [aRefaire, setARefaire] = useState<string[]>([]);
  const [autre, setAutre] = useState<Histoire>();
  const { message, enCours, agir } = useAction();
  if (!donnees) return <main className="mt-6"><Alerte reessayer={recharger}>{erreur}</Alerte></main>;

  const { histoire: h, recap, cible } = donnees;
  const versions = cible.versions.filter((v) => v.faite);
  const garder = () => agir(async () => {
    await recits.garder(h.id);
    await recharger();
  });
  const comparer = async (version: number) => setAutre(version ? await recits.histoire(version) : undefined);
  const refaire = (scenes: string[]) => {
    setARefaire(scenes);
    setMode("refaire");
    scrollTo({ top: 0 });
  };

  return (
    <main className="mt-6">
      <a href={`#/recaps/${recap.id}`} className="text-sm text-on-surface-variant hover:underline">← {recap.titre}</a>
      <p className="mt-4 text-sm text-on-surface-variant">{cible.nom}</p>
      <h2 className="text-2xl titre wrap-anywhere">{h.titre}</h2>
      <Alerte>{erreur}</Alerte>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {h.choisie ? <span className="rounded-full bg-primary-container px-3 py-1.5 text-sm text-on-primary-container">Version choisie</span> : <button disabled={enCours} onClick={garder} className={bouton}>Garder cette version</button>}
        <button onClick={() => setMode("modifier")} className={boutonCadre}>Modifier</button>
        <button onClick={() => refaire([])} className={boutonCadre}>Tout refaire</button>
        {h.choisie && <a href={`#/recaps/${recap.id}/visuel/${h.personne_id ?? 0}`} className={bouton}>Mettre en images</a>}
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
      {versions.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          <label>Version{" "}
            <select value={h.id} onChange={(e) => { location.hash = `#/histoires/${e.target.value}`; }} className="rounded-lg border border-outline bg-surface px-2 py-1.5">
              {versions.map((v) => <option key={v.id} value={v.id}>{v.version} · {v.moteur ?? "à la main"} · {moment(`${v.cree_le}Z`)}{v.choisie ? " · choisie" : ""}</option>)}
            </select>
          </label>
          <label>À côté de{" "}
            <select value={autre?.id ?? 0} onChange={(e) => comparer(Number(e.target.value))} className="rounded-lg border border-outline bg-surface px-2 py-1.5">
              <option value={0}>rien</option>
              {versions.filter((v) => v.id !== h.id).map((v) => <option key={v.id} value={v.id}>version {v.version}</option>)}
            </select>
          </label>
        </div>
      )}

      {mode === "refaire" && (
        <section className="mt-5">
          <h3 className="mb-2 titre">{aRefaire.length > 0 ? "Refaire cette scène" : "Refaire toute l'histoire"}</h3>
          <FormulaireRaconter recap={recap} depuis={{ creation: h.id, personne: h.personne_id, scenes: aRefaire }} apres={() => { location.hash = `#/recaps/${recap.id}`; }} />
          <button onClick={() => setMode("lire")} className={boutonDiscret}>Annuler</button>
        </section>
      )}
      {mode === "modifier" ? (
        <EditionHistoire histoire={h} annuler={() => setMode("lire")} />
      ) : (
        <div className={autre ? "mt-6 grid gap-6 sm:grid-cols-2" : "mt-6"}>
          <ol className="space-y-4">
            {h.scenes.map((s, n) => <SceneHistoire key={s.id} rang={n + 1} scene={s} refaire={() => refaire([s.id])} />)}
          </ol>
          {autre && (
            <div>
              <ol className="space-y-4">{autre.scenes.map((s, n) => <SceneHistoire key={s.id} rang={n + 1} scene={s} />)}</ol>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
