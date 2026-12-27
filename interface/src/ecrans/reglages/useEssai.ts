import { useState } from "react";
import { travail, type Moteur } from "@/api/analyse";
import type { Evenement } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { locale, t } from "@/langues";

const SUR_IMAGE = ["visages", "expressions", "postures", "scene"];

export const verdict = (ms: number) => (ms < 2500 ? t("rapide") : ms < 30_000 ? t("lent mais possible") : t("trop lourd"));
export const secondes = (ms: number) => `${(ms / 1000).toLocaleString(locale(), { maximumFractionDigits: 1 })} s`;

/** Un essai sur trois photos, pour savoir combien de temps prend ce modèle. « essayer » est vide s'il ne regarde pas les photos, ou s'il n'y en a pas. */
export function useEssai(moteur: Moteur, { nom, libelle, en_ligne, travaux }: Moteur["modeles"][number], evenements: Evenement[], apres: () => Promise<void>) {
  const [resultat, setResultat] = useState("");
  const { message, enCours, agir } = useAction();
  const famille = SUR_IMAGE.find((f) => travaux.includes(f));
  const avecPhotos = evenements.find((e) => e.nb_fichiers > 0);
  const essayer = () => {
    if (en_ligne && !confirm(t("Envoyer trois photos de « {evenement} » à {nom} pour cet essai ?", { evenement: avecPhotos!.nom, nom: `${moteur.nom} (${libelle})` }))) return;
    void agir(async () => {
      const r = await travail.essayer({ moteur_id: moteur.id, modele: nom }, famille!, avecPhotos!.id);
      setResultat(t("{temps} par photo : {verdict}.", { temps: secondes(r.ms_par_unite), verdict: verdict(r.ms_par_unite) }));
      await apres();
    });
  };
  return { essayer: moteur.pret && famille && avecPhotos ? essayer : undefined, resultat, message, enCours };
}
