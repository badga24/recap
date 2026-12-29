import { useEffect, useState } from "react";
import { travail } from "@/api/analyse";
import { scenes } from "@/api/scenes";
import { useAction } from "@/api/useAction";
import { useDonnees } from "@/api/useDonnees";
import { studio } from "@/api/visuels";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { IconeGarder } from "@/bibliotheque/Icones";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Pastille } from "@/bibliotheque/Pastille";
import { CarteSession } from "@/communs/CarteSession";
import { enChoix } from "@/communs/modeles";
import { compter, t } from "@/langues";
import { ApercuScene } from "./ApercuScene";
import { DemanderScene } from "./DemanderScene";

/** Une scène : la voir avec ses photos, la faire retoucher, la garder. */
export function PageScene({ id }: { id: number }) {
  const [choisie, setChoisie] = useState<number>();
  const { message, enCours, agir } = useAction();
  const { donnees, erreur, recharger } = useDonnees(async () => {
    const [siennes, sessions, moteurs, { marques, signature }] = await Promise.all([scenes.lister(), travail.actives(), travail.moteurs(), studio.marques()]);
    return {
      scene: siennes.find((s) => s.id === id), sessions: sessions.filter((s) => s.type === "ecrire_scene" && s.scene_id === id),
      ias: enChoix(moteurs).filter((c) => c.travaux.includes("decorer")), marque: marques.find((m) => m.id === signature) ?? marques[0],
    };
  }, (d) => d.sessions.some((s) => s.etat === "en_cours"));
  const versions = donnees?.scene?.versions ?? [];
  useEffect(() => setChoisie(undefined), [versions.length]); // une retouche qui arrive se montre
  const v = versions.find((x) => x.id === choisie) ?? versions.at(-1);
  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    await recharger();
  });
  const supprimer = () => confirm(t("Supprimer cette scène et toutes ses versions ? Les récaps qui la montrent la gardent.")) && agir(async () => {
    await scenes.supprimer(id);
    location.hash = "#/scenes";
  });

  return (
    <main className="mt-6">
      <LienTexte href="#/scenes" genre="retour">{t("← Tes scènes")}</LienTexte>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {donnees && !v && <Alerte genre="attention">{t("Cette scène n'existe plus.")}</Alerte>}
      {donnees && v && (
        <>
          <div className="mt-4 flex min-h-10 flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h2 data-voyage={`scenes/${id}`} className="min-w-0 flex-1 basis-72 text-2xl titre wrap-anywhere">{v.nom}</h2>
            {v.gardee
              ? <p className="text-sm text-on-surface-variant">{t("Gardée : tes récaps peuvent s'en servir")}</p>
              : <Bouton Icone={IconeGarder} disabled={enCours} onClick={() => faire(() => scenes.garder(v.id))}>{t("Garder pour mes récaps")}</Bouton>}
          </div>
          <div className="mt-6 grid gap-8 md:grid-cols-[18rem_minmax(0,1fr)]">
            <div className="self-start md:sticky md:top-6">{donnees.marque && <ApercuScene version={v} marque={donnees.marque} />}</div>
            <div className="space-y-6">
              <div>
                <p className="wrap-anywhere">{v.phrase}</p>
                <p className="mt-1 text-sm text-on-surface-variant">
                  {v.photos[1] === 0 ? t("Sans photo") : v.photos[0] === v.photos[1] ? compter(v.photos[0], "photo") : t("De {mini} à {maxi} photos", { mini: v.photos[0], maxi: v.photos[1] })}
                </p>
                {v.doute && <Alerte genre="attention">{t("L'essai a laissé un doute : regarde si tout le texte se lit et si chaque photo se voit, sinon demande une retouche.")}</Alerte>}
              </div>
              {versions.length > 1 && (
                <div role="group" aria-label={t("Version")}>
                  <div className="flex flex-wrap gap-2">
                    {versions.map((x, n) => (
                      <Pastille key={x.id} type="button" aria-pressed={x.id === v.id} etat={x.id === v.id ? "cochee" : "libre"} onClick={() => setChoisie(x.id)}>
                        {t("Version {n}", { n: n + 1 })}{x.gardee && ` · ${t("gardée")}`}
                      </Pastille>
                    ))}
                  </div>
                </div>
              )}
              <p className="text-sm text-on-surface-variant wrap-anywhere">{t("Tu avais demandé : « {voulue} »", { voulue: v.voulue })}</p>
              <Carte>
                <h3 className="titre">{t("La retoucher")}</h3>
                {donnees.sessions.length > 0
                  ? <ul className="mt-3 space-y-2">{donnees.sessions.map((s) => <CarteSession key={s.id} session={s} apres={recharger} />)}</ul>
                  : (
                    <DemanderScene
                      nom={t("Ce qu'il faut changer")}
                      exemple={t("Le texte plus grand, et les photos qui arrivent une par une")}
                      idees={[t("Plus lent"), t("Plus grand"), t("Plus sobre")]}
                      bouton={t("Retoucher")}
                      ias={donnees.ias}
                      envoyer={async (voulue, a) => {
                        await scenes.retoucher(v.id, voulue, a);
                        await recharger();
                      }}
                    />
                  )}
              </Carte>
              <Bouton genre="discret" disabled={enCours} onClick={supprimer}>{t("Supprimer cette scène")}</Bouton>
              <p role="status" className="text-sm text-error">{message}</p>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
