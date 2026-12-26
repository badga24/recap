import { useState } from "react";
import { recits, type Histoire } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Liste } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { moment } from "@/communs/textes";
import { t } from "@/langues";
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
      <LienTexte href={`#/recaps/${recap.id}`} data-voyage={`recaps/${recap.id}`} genre="retour">← {recap.titre}</LienTexte>
      <p className="mt-4 text-sm text-on-surface-variant">{cible.nom}</p>
      <h2 className="text-2xl titre wrap-anywhere">{h.titre}</h2>
      <Alerte>{erreur}</Alerte>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {h.choisie ? <span className="rounded-full bg-primary-container px-3 py-1.5 text-sm text-on-primary-container">{t("Version choisie")}</span> : <Bouton disabled={enCours} onClick={garder}>{t("Garder cette version")}</Bouton>}
        <Bouton onClick={() => setMode("modifier")} genre="cadre">{t("Modifier")}</Bouton>
        <Bouton onClick={() => refaire([])} genre="cadre">{t("Tout refaire")}</Bouton>
        {h.choisie && <Bouton en="a" href={`#/recaps/${recap.id}/visuel/${h.personne_id ?? 0}`}>{t("Mettre en images")}</Bouton>}
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
      {versions.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          <label>{t("Version")}{" "}
            <Liste genre="petite" value={h.id} onChange={(e) => { location.hash = `#/histoires/${e.target.value}`; }}>
              {versions.map((v) => <option key={v.id} value={v.id}>{v.version} · {v.moteur ?? t("à la main")} · {moment(`${v.cree_le}Z`)}{v.choisie ? ` · ${t("choisie")}` : ""}</option>)}
            </Liste>
          </label>
          <label>{t("À côté de")}{" "}
            <Liste genre="petite" value={autre?.id ?? 0} onChange={(e) => comparer(Number(e.target.value))}>
              <option value={0}>{t("rien")}</option>
              {versions.filter((v) => v.id !== h.id).map((v) => <option key={v.id} value={v.id}>{t("version {n}", { n: v.version })}</option>)}
            </Liste>
          </label>
        </div>
      )}

      {mode === "refaire" && (
        <section className="mt-5">
          <h3 className="mb-2 titre">{aRefaire.length > 0 ? t("Refaire cette scène") : t("Refaire toute l'histoire")}</h3>
          <FormulaireRaconter recap={recap} depuis={{ creation: h.id, personne: h.personne_id, scenes: aRefaire }} apres={() => { location.hash = `#/recaps/${recap.id}`; }} />
          <Bouton onClick={() => setMode("lire")} genre="discret">{t("Annuler")}</Bouton>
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
