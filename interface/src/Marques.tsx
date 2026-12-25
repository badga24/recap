import { palette } from "./palette";
import { useDonnees } from "./useDonnees";
import { studio } from "./visuels";

/** Les marques, avec leurs couleurs. */
export function Marques() {
  const { donnees } = useDonnees(studio.marques);
  return (
    <section aria-labelledby="marques">
      <h3 id="marques" className="text-lg font-semibold">Marques</h3>
      <ul className="mt-3 space-y-2">
        {donnees?.marques.map((m) => {
          const r = palette(m);
          return (
            <li key={m.id}>
              <a href={`#/marques/${m.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface p-4 hover:border-primary">
                <span className="font-medium wrap-anywhere">{m.nom}</span>
                <span aria-hidden="true" className="flex overflow-hidden rounded-full border border-outline-variant">{[r.fond, r.accent_doux, r.accent, r.accent2].map((c, n) => <span key={n} className="size-5" style={{ background: c }} />)}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
