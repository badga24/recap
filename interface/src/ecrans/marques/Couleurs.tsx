import type { ChangeEvent } from "react";
import { raison } from "@/api/client";
import type { Marque, Roles } from "@/api/visuels";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Case } from "@/bibliotheque/Champs";
import { couleursDe } from "@/communs/palette";

const NOUVELLE = "#B93A0B";

type Props = { marque: Marque; roles: Roles; modifier: (x: Partial<Marque>) => void; dire: (message: string) => void };

/** Une à trois couleurs, la palette que l'app en tire, et le fond ou l'accent s'il veut les fixer. */
export function Couleurs({ marque: { couleurs, roles_imposes, verrouilles }, roles, modifier, dire }: Props) {
  const depuisPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      modifier({ couleurs: await couleursDe(f) });
      dire("");
    } catch (x) {
      dire(x instanceof DOMException ? "Cette image ne s'ouvre pas dans le navigateur. Essaie un JPEG ou un PNG." : raison(x));
    }
  };
  /** Fixer le fond, c'est aussi choisir s'il est clair ou sombre : l'IA n'y touche plus. */
  const fixer = (role: "fond" | "accent", couleur: string) =>
    modifier({ roles_imposes: { ...roles_imposes, [role]: couleur }, ...(role === "fond" && { verrouilles: [...new Set([...verrouilles, "mode"])] }) });
  return (
    <Carte>
      <h3 className="titre">Couleurs</h3>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {couleurs.map((c, n) => (
          <span key={n} className="flex items-center rounded-lg border border-outline-variant">
            <input type="color" aria-label={`Couleur ${n + 1}`} value={c} onChange={(e) => modifier({ couleurs: couleurs.map((x, i) => (i === n ? e.target.value : x)) })} className="size-10 cursor-pointer rounded-lg bg-transparent p-1" />
            <button type="button" aria-label={`Retirer la couleur ${n + 1}`} onClick={() => modifier({ couleurs: couleurs.filter((_, i) => i !== n) })} className="px-2 text-on-surface-variant">×</button>
          </span>
        ))}
        {couleurs.length < 3 && <Bouton type="button" onClick={() => modifier({ couleurs: [...couleurs, NOUVELLE] })} genre="cadre">Ajouter</Bouton>}
        <Bouton en="label" genre="cadre" className="cursor-pointer">Prendre celles d'une photo<input type="file" accept="image/*" onChange={depuisPhoto} className="sr-only" /></Bouton>
      </div>
      <div aria-hidden="true" className="mt-3 flex h-6 overflow-hidden rounded-lg border border-outline-variant">
        {[roles.fond, roles.accent_doux, roles.accent, roles.accent2, roles.texte].map((c, n) => <span key={n} className="flex-1" style={{ background: c }} />)}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {(["fond", "accent"] as const).map((r) => (
          <Case key={r} checked={r in roles_imposes} onChange={(e) => {
              const { [r]: _, ...reste } = roles_imposes;
              if (e.target.checked) fixer(r, roles[r]);
              else modifier({ roles_imposes: reste });
            }}>
            Choisir {r === "fond" ? "le fond" : "l'accent"}
            {roles_imposes[r] && <input type="color" aria-label={`Couleur imposée : ${r}`} value={roles_imposes[r]} onChange={(e) => fixer(r, e.target.value)} className="size-8 cursor-pointer bg-transparent" />}
          </Case>
        ))}
      </div>
    </Carte>
  );
}
