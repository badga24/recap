import type { Evenement } from "@/api/evenements";
import type { ResumeRecap } from "@/api/recaps";
import type { MarqueGardee } from "@/api/visuels";
import { Bouton } from "@/bibliotheque/Bouton";
import { Defilement } from "@/bibliotheque/Defilement";
import { t } from "@/langues";
import { CarteRecap } from "./CarteRecap";

/** Ce qui se voit de la ligne avant de la faire défiler. */
const PREMIERS = 5;

type Props = { evenements: Evenement[]; recaps: ResumeRecap[]; signature?: MarqueGardee };

/** Tous les récaps sur une ligne, le dernier créé en premier. */
export function Recaps({ evenements, recaps, signature }: Props) {
  if (evenements.length === 0) return null;

  return (
    <section aria-labelledby="recaps">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="recaps" className="text-2xl titre">{t("Tes récaps")}</h2>
        <Bouton en="a" href="#/recaps/nouveau" genre="cadre">{t("Nouveau récap")}</Bouton>
      </div>
      {recaps.length === 0
        ? <p className="mt-3 text-on-surface-variant">{t("Quand la matière est prête, crée un récap pour en faire des histoires.")}</p>
        : (
          <Defilement cle="recaps" className="mt-4">
            <ul className="flex gap-4">
              {recaps.map((r, i) => <li key={r.id} className="w-68 shrink-0"><CarteRecap recap={r} signature={signature} loin={i >= PREMIERS} /></li>)}
            </ul>
          </Defilement>
        )}
    </section>
  );
}
