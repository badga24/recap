import { useEffect, useRef } from "react";
import { travail } from "@/api/analyse";
import { scenes, versionMontree } from "@/api/scenes";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Carte } from "@/bibliotheque/Carte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { CarteSession } from "@/communs/CarteSession";
import { enChoix } from "@/communs/modeles";
import { t } from "@/langues";
import { DemanderScene } from "./DemanderScene";

/** Les scènes du créateur : en demander une, et retrouver les siennes. */
export function PageScenes() {
  const { donnees, erreur, recharger } = useDonnees(async () => {
    const [siennes, sessions, moteurs] = await Promise.all([scenes.lister(), travail.actives(), travail.moteurs()]);
    return { siennes, sessions: sessions.filter((s) => s.type === "ecrire_scene" && s.scene_id === null), ias: enChoix(moteurs).filter((c) => c.travaux.includes("decorer")) };
  }, (d) => d.sessions.some((s) => s.etat === "en_cours"));

  // Celle qu'on vient de demander ici s'ouvre dès qu'elle est prête : on attend de la voir.
  const connues = useRef<number[]>(undefined);
  useEffect(() => {
    const nouvelle = connues.current && donnees?.siennes.find((s) => !connues.current!.includes(s.id));
    if (nouvelle) location.hash = `#/scenes/${nouvelle.id}`;
  }, [donnees]);

  return (
    <main className="mt-6">
      <LienTexte href="#/reglages/scenes" genre="retour">{t("← Réglages")}</LienTexte>
      <h2 className="mt-4 text-2xl titre">{t("Tes scènes")}</h2>
      <p className="mt-1 text-on-surface-variant">{t("Décris un moment animé : une IA l'écrit, tu le regardes avec tes photos, et tes récaps peuvent s'en servir.")}</p>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {donnees && (
        <div className="mt-6 space-y-8">
          <Carte>
            <h3 className="titre">{t("Demander une scène")}</h3>
            <DemanderScene
              nom={t("Ce que tu veux voir")}
              exemple={t("Mes photos tournent sur une boule à facettes, puis l'une d'elles s'approche")}
              idees={[t("Une boule à facettes"), t("Un générique de film"), t("Un album qu'on feuillette")]}
              bouton={t("Demander")}
              ias={donnees.ias}
              envoyer={async (voulue, a) => {
                await scenes.demander(voulue, a);
                connues.current = donnees.siennes.map((s) => s.id);
                await recharger();
              }}
            />
          </Carte>
          {donnees.sessions.length > 0 && <ul className="space-y-2">{donnees.sessions.map((s) => <CarteSession key={s.id} session={s} apres={recharger} />)}</ul>}
          {donnees.siennes.length > 0 && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {donnees.siennes.map((s) => {
                const v = versionMontree(s);
                return (
                  <Carte en="li" key={s.id} cliquable>
                    <LienTexte href={`#/scenes/${s.id}`} genre="carte" data-voyage={`scenes/${s.id}`} className="font-medium wrap-anywhere">{v.nom}</LienTexte>
                    <p className="mt-1 text-sm wrap-anywhere">{v.phrase}</p>
                    <p className="mt-2 text-sm text-on-surface-variant">{v.gardee ? t("Gardée pour tes récaps") : t("À regarder")}</p>
                  </Carte>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </main>
  );
}
