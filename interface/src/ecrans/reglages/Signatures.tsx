import type { useDonnees } from "@/api/useDonnees";
import type { studio } from "@/api/visuels";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Pastille } from "@/bibliotheque/Pastille";
import { t } from "@/langues";
import { Section } from "./Section";

type Props = { suivi: ReturnType<typeof useDonnees<Awaited<ReturnType<typeof studio.marques>>>> };

/** Ses signatures, et les modèles d'où partir. On les règle sur leur propre écran, avec l'aperçu. */
export function Signatures({ suivi: { donnees, erreur, recharger } }: Props) {
  const siennes = donnees?.marques.filter((m) => !m.fourni) ?? [];
  const modeles = donnees?.marques.filter((m) => m.fourni) ?? [];
  return (
    <Section
      id="signature"
      explication={t("Les couleurs, les formes et l'ambiance de tes récaps.")}
      aide={t("C'est ce qui fait qu'on reconnaît un récap de toi : rien n'y indique qu'il vient de l'app. La changer ne touche pas aux récaps déjà faits.")}
    >
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {siennes.length > 0 && (
        <ul className="mt-3 space-y-2">
          {siennes.map((m) => (
            <Carte en="li" key={m.id} className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium wrap-anywhere">{m.nom}</p>
                {m.id === donnees?.signature && <p className="text-sm text-on-surface-variant">{t("Tes nouveaux récaps la portent")}</p>}
              </div>
              <Bouton en="a" href={`#/marques/${m.id}`} genre="cadre">{t("Retoucher")}</Bouton>
            </Carte>
          ))}
        </ul>
      )}
      {modeles.length > 0 && (
        <>
          <p className="mt-3 text-sm">{siennes.length > 0 ? t("En créer une autre, à partir d'un modèle :") : t("Choisis un modèle pour commencer, tu pourras tout changer :")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {modeles.map((m) => <Pastille en="a" key={m.id} href={`#/marques/${m.id}`}>{m.nom}</Pastille>)}
          </div>
        </>
      )}
    </Section>
  );
}
