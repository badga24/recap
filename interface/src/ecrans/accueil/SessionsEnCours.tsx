import type { Session } from "@/api/analyse";
import type { useDonnees } from "@/api/useDonnees";
import { CarteSession } from "@/communs/CarteSession";
import { t } from "@/langues";

/** Ce que le créateur a lancé. La détection automatique n'y est pas : elle se suit sur l'écran de son événement. */
export function SessionsEnCours({ suivi: { donnees = [], recharger } }: { suivi: ReturnType<typeof useDonnees<Session[]>> }) {
  const siennes = donnees.filter((s) => !s.auto);
  if (siennes.length === 0) return null;
  return (
    <section aria-labelledby="actives">
      <h2 id="actives" className="text-2xl titre">{t("En ce moment")}</h2>
      <ul className="mt-3 space-y-2">
        {siennes.map((s) => (
          <CarteSession key={s.id} session={s} lien={s.evenement_id ? `#/evenements/${s.evenement_id}` : s.recap_id ? `#/recaps/${s.recap_id}` : undefined} apres={recharger} />
        ))}
      </ul>
    </section>
  );
}
