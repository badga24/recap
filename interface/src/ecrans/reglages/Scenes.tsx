import { versionMontree, type Scene } from "@/api/scenes";
import type { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Pastille } from "@/bibliotheque/Pastille";
import { t } from "@/langues";
import { Section } from "./Section";

/** Les scènes écrites par une IA. On les demande et on les regarde sur leur propre écran. */
export function Scenes({ suivi: { donnees = [], erreur, recharger } }: { suivi: ReturnType<typeof useDonnees<Scene[]>> }) {
  return (
    <Section
      id="scenes"
      explication={t("Des moments animés à toi, écrits par une IA avec tes mots.")}
      aide={t("Tu décris ce que tu veux voir, tu regardes le résultat avec tes photos, et tu gardes ce qui te plaît. Tes récaps peuvent alors s'en servir comme des présentations de l'app.")}
    >
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {donnees.map((s) => <Pastille en="a" key={s.id} href={`#/scenes/${s.id}`}>{versionMontree(s).nom}</Pastille>)}
        <Bouton en="a" href="#/scenes" genre="cadre">{t("Demander une scène")}</Bouton>
      </div>
    </Section>
  );
}
