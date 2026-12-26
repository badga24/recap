import type { Marque } from "@/api/visuels";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { palette } from "@/communs/palette";
import { t } from "@/langues";

type Props = { marque: Marque; modeles: Marque[]; choisir: (m: Marque) => void; fermer: () => void };

const contenu = ({ couleurs, roles_imposes, reglages, texte, univers, consigne_decors, interdits }: Marque) =>
  JSON.stringify([couleurs, roles_imposes, reglages, texte, univers, consigne_decors, interdits]);

/** Les modèles livrés. En choisir un remplit toute la signature, sauf son nom. */
export function FenetreModeles({ marque, modeles, choisir, fermer }: Props) {
  return (
    <Fenetre large titre={t("Partir d'un modèle")} fermer={fermer}>
      <p className="mt-2 text-sm text-on-surface-variant">{t("Il remplit toute la page : ambiance, mise en scène, couleurs et style. Tu changes ensuite ce que tu veux.")}</p>
      <ul className="mt-4 space-y-2">
        {modeles.map((m) => {
          const r = palette(m);
          const pareil = contenu(m) === contenu(marque);
          return (
            <li key={m.id}>
              <button
                type="button" aria-pressed={pareil}
                onClick={() => {
                  if (!pareil) choisir(m);
                  fermer();
                }}
                className={`flex w-full items-center gap-4 rounded-lg border p-3 text-left hover:border-primary ${pareil ? "border-primary bg-primary-container text-on-primary-container" : "border-outline-variant bg-surface"}`}
              >
                <span aria-hidden="true" className="flex h-16 w-24 shrink-0 gap-1.5 rounded-lg border border-outline-variant p-2" style={{ background: r.fond }}>
                  {[r.accent, r.accent2, r.accent_doux].map((c, n) => <span key={n} className="h-full flex-1 rounded-lg" style={{ background: c }} />)}
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{m.nom}</span>
                  <span className="line-clamp-2 text-sm">{m.texte}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Fenetre>
  );
}
