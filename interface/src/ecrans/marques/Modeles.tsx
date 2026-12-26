import type { Marque } from "@/api/visuels";
import { Carte } from "@/bibliotheque/Carte";
import { palette } from "@/communs/palette";
import { Remplace, type Remplacement } from "./Remplace";

type Props = { marque: Marque; modeles: Marque[]; choisir: (m: Marque) => void; remplacement?: Remplacement; annuler: () => void };

const style = (m: Marque) => JSON.stringify([m.couleurs, m.roles_imposes, m.reglages]);

/** Les modèles livrés. Un clic remplace tout le style, sauf le nom. */
export function Modeles({ marque, modeles, choisir, remplacement, annuler }: Props) {
  return (
    <Carte>
      <h3 className="titre">Pars d'un modèle</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {modeles.map((m) => {
          const r = palette(m);
          const pareil = style(m) === style(marque);
          return (
            <button
              key={m.id} type="button" aria-pressed={pareil} onClick={() => !pareil && choisir(m)}
              className={`flex flex-col rounded-lg border p-3 text-left hover:border-primary ${pareil ? "border-primary bg-primary-container text-on-primary-container" : "border-outline-variant bg-surface"}`}
            >
              <span aria-hidden="true" className="flex h-16 w-full items-end gap-1.5 rounded-lg border border-outline-variant p-2" style={{ background: r.fond }}>
                {[r.accent, r.accent2, r.accent_doux].map((c, n) => <span key={n} className="h-full flex-1 rounded-lg" style={{ background: c }} />)}
              </span>
              <span className="mt-2 font-medium">{m.nom}</span>
              <span className="line-clamp-2 text-sm">{m.texte}</span>
            </button>
          );
        })}
      </div>
      <Remplace remplacement={remplacement?.par === "modele" ? remplacement : undefined} annuler={annuler} />
    </Carte>
  );
}
