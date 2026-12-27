import { useEffect, useState, type ReactNode } from "react";
import { recits, type Histoire, type Version } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Liste } from "@/bibliotheque/Champs";
import { IconeComparer, IconeCrayon, IconeFermer, IconeGarder, IconeImage, IconeRefaire } from "@/bibliotheque/Icones";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Onglets } from "@/bibliotheque/Onglets";
import { moment, nomVersion } from "@/communs/textes";
import { t } from "@/langues";
import { EditionHistoire } from "./EditionHistoire";
import { FormulaireRaconter } from "./FormulaireRaconter";
import { SceneHistoire } from "./SceneHistoire";

/** Ce qu'on fait de la version ouverte. En ouvrir une autre revient à la lecture. */
type Vue = { mode: "lire" | "modifier" } | { mode: "refaire"; scenes: string[] } | { mode: "comparer"; autre: Histoire };

const signee = (v: Version) => `${v.moteur ?? t("à la main")} · ${moment(`${v.cree_le}Z`)}`;

/** Relire avant de partager : chaque phrase avec ses sources, et ce qui mérite un coup d'œil. Un onglet par version, s'il y en a plusieurs. */
export function PageHistoire({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(async () => {
    const histoire = await recits.histoire(id);
    const recap = await recits.ouvrir(histoire.recap_id);
    return { histoire, recap, cible: recap.histoires.find((h) => h.personne_id === histoire.personne_id)! };
  });
  useEffect(() => {
    if (donnees && donnees.histoire.id !== id) void recharger();
  }, [id, donnees, recharger]);
  const [choix, setChoix] = useState<{ id: number; vue: Vue }>();
  const { message, enCours, agir } = useAction();
  if (!donnees) return <main className="mt-6"><Alerte reessayer={recharger}>{erreur}</Alerte></main>;

  const { histoire: h, recap, cible } = donnees;
  const vue: Vue = choix?.id === h.id ? choix.vue : { mode: "lire" };
  const setVue = (v: Vue) => setChoix({ id: h.id, vue: v });
  const lire = () => setVue({ mode: "lire" });
  const versions = cible.versions.filter((v) => v.faite);
  const garder = (version: number) => agir(async () => {
    await recits.garder(version);
    await recharger();
  });
  const comparer = (version: number) => agir(async () => setVue({ mode: "comparer", autre: await recits.histoire(version) }));
  const refaire = (scenes: string[]) => {
    setVue({ mode: "refaire", scenes });
    scrollTo({ top: 0 });
  };
  // À côté de celle qu'on lit : celle qui est choisie, sinon la plus récente.
  const enFace = versions.find((v) => v.choisie && v.id !== h.id) ?? versions.find((v) => v.id !== h.id);
  const estChoisie = (version: number) => versions.some((v) => v.id === version && v.choisie);
  const boutonGarder = (version: number) => !estChoisie(version) && <Bouton Icone={IconeGarder} disabled={enCours} onClick={() => garder(version)}>{t("Garder cette version")}</Bouton>;

  return (
    <main className="mt-6">
      <LienTexte href={`#/recaps/${recap.id}`} data-voyage={`recaps/${recap.id}`} genre="retour">← {recap.titre}</LienTexte>
      <p className="mt-4 text-sm text-on-surface-variant">{cible.nom}</p>
      {/* Pas pendant une correction : changer de version la perdrait. */}
      {versions.length > 1 && vue.mode !== "modifier" && (
        <Onglets
          className="mt-2 mb-4" nom={t("Versions")} panneau="version" ouvert={id}
          onglets={versions.map((v) => ({ id: v.id, titre: nomVersion(v), detail: signee(v), retenu: v.choisie ? t("choisie") : undefined }))}
          ouvrir={(v) => location.replace(`#/histoires/${v}`)} // sans étape de plus : « retour » mène au récap
        />
      )}
      <Alerte>{erreur}</Alerte>

      <div id="version" role={versions.length > 1 ? "tabpanel" : undefined} aria-label={versions.length > 1 ? h.titre : undefined}>
        {vue.mode === "comparer" ? (
          <div className="flex justify-end"><Bouton Icone={IconeFermer} onClick={lire} genre="cadre">{t("Fermer la comparaison")}</Bouton></div>
        ) : (
          <EnTeteVersion titre={h.titre} choisie={h.choisie}>
            <Bouton Icone={IconeCrayon} onClick={() => setVue({ mode: "modifier" })} genre="cadre">{t("Modifier")}</Bouton>
            <Bouton Icone={IconeRefaire} onClick={() => refaire([])} genre="cadre">{t("Tout refaire")}</Bouton>
            {enFace && vue.mode === "lire" && <Bouton Icone={IconeComparer} disabled={enCours} onClick={() => comparer(enFace.id)} genre="cadre">{t("Comparer")}</Bouton>}
            {boutonGarder(h.id)}
            {h.choisie && <Bouton Icone={IconeImage} en="a" href={`#/recaps/${recap.id}/visuel/${h.personne_id ?? 0}`}>{t("Mettre en images")}</Bouton>}
          </EnTeteVersion>
        )}
        <p role="status" className="text-sm text-error">{message}</p>

        {vue.mode === "refaire" && (
          <section className="mt-5">
            <h3 className="mb-2 titre">{vue.scenes.length > 0 ? t("Refaire cette scène") : t("Refaire toute l'histoire")}</h3>
            <FormulaireRaconter recap={recap} depuis={{ creation: h.id, personne: h.personne_id, scenes: vue.scenes }} annuler={lire} apres={() => { location.hash = `#/recaps/${recap.id}`; }} />
          </section>
        )}
        {vue.mode === "modifier" ? <EditionHistoire key={h.id} histoire={h} annuler={lire} /> : vue.mode === "comparer" ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {[h, vue.autre].map((x, cote) => {
              const v = versions.find((y) => y.id === x.id);
              return (
                <section key={cote} className="min-w-0">
                  {cote === 1 && versions.length > 2 ? (
                    <Liste genre="petite" className="max-w-full" aria-label={t("Version à comparer")} value={x.id} onChange={(e) => comparer(Number(e.target.value))}>
                      {versions.filter((y) => y.id !== h.id).map((y) => <option key={y.id} value={y.id}>{nomVersion(y)} · {signee(y)}</option>)}
                    </Liste>
                  ) : v && <p className="text-sm text-on-surface-variant wrap-anywhere">{nomVersion(v)} · {signee(v)}</p>}
                  <EnTeteVersion colonne titre={x.titre} choisie={estChoisie(x.id)}>{boutonGarder(x.id)}</EnTeteVersion>
                  <ol className="mt-4 space-y-4">{x.scenes.map((s, n) => <SceneHistoire key={s.id} rang={n + 1} scene={s} />)}</ol>
                </section>
              );
            })}
          </div>
        ) : (
          <ol className="mt-6 space-y-4">
            {h.scenes.map((s, n) => <SceneHistoire key={s.id} rang={n + 1} scene={s} refaire={() => refaire([s.id])} />)}
          </ol>
        )}
      </div>
    </main>
  );
}

/** Le titre et ce qu'il en est à gauche, les actions à droite. Sans assez de place, elles passent dessous. */
function EnTeteVersion({ titre, choisie, colonne = false, children }: { titre: string; choisie: boolean; colonne?: boolean; children: ReactNode }) {
  return (
    <div className="mt-1 flex min-h-10 flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className={`flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 ${colonne ? "basis-40" : "basis-72"}`}>
        <h2 className={`titre wrap-anywhere ${colonne ? "text-xl" : "text-2xl"}`}>{titre}</h2>
        {choisie && <span className="shrink-0 rounded-full bg-primary-container px-3 py-1 text-sm text-on-primary-container">{t("Version choisie")}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
