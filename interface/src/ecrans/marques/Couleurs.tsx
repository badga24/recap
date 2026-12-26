import type { ChangeEvent } from "react";
import { raison } from "@/api/client";
import type { Marque, Roles } from "@/api/visuels";
import { Carte } from "@/bibliotheque/Carte";
import { Pastille } from "@/bibliotheque/Pastille";
import { couleursDe, estSombre } from "@/communs/palette";
import { t } from "@/langues";
import { choisir } from "./choix";
import { Ligne, LigneReglage } from "./LigneReglage";

const NOUVELLE = "#B93A0B";
const PLACES = [t("Principale"), t("Deuxième"), t("Troisième")];
const NUANCIER = "h-5 w-6 cursor-pointer bg-transparent";

type Props = { marque: Marque; roles: Roles; possibles: Record<string, string[]>; modifier: (x: Partial<Marque>) => void; dire: (message: string) => void };

/** Tout ce qui touche aux couleurs : les siennes, le fond, puis la palette que l'app en tire. */
export function Couleurs({ marque: m, roles, possibles, modifier, dire }: Props) {
  const { accent, ...autresRoles } = m.roles_imposes;
  const couleurs = accent ? [accent, ...m.couleurs.slice(1)] : m.couleurs; // un accent fixé avant tient lieu de couleur principale
  const colorer = (nouvelles: string[]) => modifier({ couleurs: nouvelles, roles_imposes: autresRoles });
  const fondFixe = m.roles_imposes.fond !== undefined;

  const depuisPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      colorer(await couleursDe(f));
      dire("");
    } catch (x) {
      dire(x instanceof DOMException ? t("Cette image ne s'ouvre pas dans le navigateur. Essaie un JPEG ou un PNG.") : raison(x));
    }
  };
  const fixerFond = (fond: string) => modifier({ ...choisir(m, "mode", estSombre(fond) ? "sombre" : "clair"), roles_imposes: { ...m.roles_imposes, fond } });

  return (
    <Carte>
      <h3 className="titre">{t("Couleurs")}</h3>
      <div className="mt-3 space-y-3">
        <Ligne titre={t("Les tiennes")}>
          <div className="flex flex-wrap items-center gap-1.5">
            {couleurs.map((c, n) => (
              <span key={n} className="flex items-center rounded-full border border-outline-variant pl-3">
                <label className="flex cursor-pointer items-center gap-2 py-1.5">
                  <input type="color" value={c} onChange={(e) => colorer(couleurs.map((x, i) => (i === n ? e.target.value : x)))} className={NUANCIER} />
                  {PLACES[n]}
                </label>
                <button type="button" aria-label={t("Retirer la couleur {place}", { place: PLACES[n]!.toLowerCase() })} onClick={() => colorer(couleurs.filter((_, i) => i !== n))} className="px-3 py-1.5 text-on-surface-variant">×</button>
              </span>
            ))}
            {couleurs.length < 3 && <Pastille type="button" etat="proposee" onClick={() => colorer([...couleurs, NOUVELLE])}>{t("+ Ajouter")}</Pastille>}
            <Pastille en="label" etat="proposee" className="cursor-pointer">{t("Prendre celles d'une photo")}<input type="file" accept="image/*" onChange={depuisPhoto} className="sr-only" /></Pastille>
          </div>
        </Ligne>

        <LigneReglage
          nom="mode" marque={m} possibles={possibles} modifier={modifier}
          autre={{
            retenu: fondFixe,
            choix: (
              <Pastille en="label" etat={fondFixe ? "cochee" : "libre"} className="flex cursor-pointer items-center gap-2">
                <input type="color" aria-label={fondFixe ? t("Fond : ta couleur, retenue") : t("Fond : ta couleur")} value={roles.fond} onChange={(e) => fixerFond(e.target.value)} className={NUANCIER} />
                {t("Ta couleur")}
              </Pastille>
            ),
          }}
        />

        <LigneReglage nom="variante" marque={m} possibles={possibles} modifier={modifier} />

        <Ligne titre={t("Résultat")}>
          <div role="img" aria-label={t("Les couleurs de tes récaps")} className="flex h-8 overflow-hidden rounded-lg border border-outline-variant">
            {[roles.fond, roles.accent_doux, roles.accent, roles.accent2, roles.texte].map((c, n) => <span key={n} className="flex-1" style={{ background: c }} />)}
          </div>
        </Ligne>
      </div>
    </Carte>
  );
}
