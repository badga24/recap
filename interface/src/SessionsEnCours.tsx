import { travail } from "./analyse";
import { CarteSession } from "./CarteSession";
import { useDonnees } from "./useDonnees";

export function SessionsEnCours() {
  const { donnees = [], recharger } = useDonnees(travail.actives, (s) => s.some((x) => x.etat === "en_cours"));
  if (donnees.length === 0) return null;
  return (
    <section aria-labelledby="actives">
      <h2 id="actives" className="text-lg font-semibold">En ce moment</h2>
      <ul className="mt-3 space-y-2">
        {donnees.map((s) => (
          <CarteSession key={s.id} session={s} lien={s.evenement_id ? `#/evenements/${s.evenement_id}/analyse` : s.recap_id ? `#/recaps/${s.recap_id}` : undefined} apres={recharger} />
        ))}
      </ul>
    </section>
  );
}
