import { CarteSession } from "@/communs/CarteSession";
import { travail } from "@/donnees/analyse";
import { useDonnees } from "@/donnees/useDonnees";

export function SessionsEnCours() {
  const { donnees = [], recharger } = useDonnees(travail.actives, (s) => s.some((x) => x.etat === "en_cours"));
  if (donnees.length === 0) return null;
  return (
    <section aria-labelledby="actives">
      <h2 id="actives" className="text-2xl titre">En ce moment</h2>
      <ul className="mt-3 space-y-2">
        {donnees.map((s) => (
          <CarteSession key={s.id} session={s} lien={s.evenement_id ? `#/evenements/${s.evenement_id}/analyse` : s.recap_id ? `#/recaps/${s.recap_id}` : undefined} apres={recharger} />
        ))}
      </ul>
    </section>
  );
}
