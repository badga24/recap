import type { Marque } from "@/api/visuels";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { t } from "@/langues";

/** Ce que l'IA vient de remplacer d'un coup, et de quoi revenir en arrière. */
export type Remplacement = { texte: string; gardes?: string; avant: Partial<Marque> };

type Props = { remplacement?: Remplacement; annuler: () => void; toutRevoir?: () => void };

export function Remplace({ remplacement: r, annuler, toutRevoir }: Props) {
  return (
    <div role="status">
      {r && (
        <div className="mt-3 rounded-lg bg-surface-container px-4 py-3 text-sm wrap-anywhere">
          <p>{r.texte}{r.gardes && ` ${t("Elle a gardé ce que tu avais choisi toi-même : {gardes}.", { gardes: r.gardes })}`}</p>
          <p className="mt-1 flex flex-wrap gap-x-4">
            <LienTexte en="button" type="button" onClick={annuler}>{t("Annuler")}</LienTexte>
            {r.gardes && toutRevoir && <LienTexte en="button" type="button" onClick={toutRevoir}>{t("Lui laisser revoir ces choix aussi")}</LienTexte>}
          </p>
        </div>
      )}
    </div>
  );
}
