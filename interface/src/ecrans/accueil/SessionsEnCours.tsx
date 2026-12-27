import type { Session } from "@/api/analyse";
import type { useDonnees } from "@/api/useDonnees";
import { CarteSession } from "@/communs/CarteSession";
import { t } from "@/langues";

const lienDe = (s: Session) =>
  s.evenement_id ? `#/evenements/${s.evenement_id}` : s.recap_id ? `#/recaps/${s.recap_id}` : s.type === "dessiner_motifs" && s.guide_id ? `#/marques/${s.guide_id}`
  : s.type === "ecrire_scene" ? (s.scene_id ? `#/scenes/${s.scene_id}` : "#/scenes") : undefined;

/** Ce que le créateur a lancé. La détection automatique n'y est pas : elle se suit sur l'écran de son événement. */
export function SessionsEnCours({ suivi: { donnees = [], recharger } }: { suivi: ReturnType<typeof useDonnees<Session[]>> }) {
  const siennes = donnees.filter((s) => !s.auto);
  if (siennes.length === 0) return null;
  return (
    <section aria-labelledby="actives">
      <h2 id="actives" className="text-2xl titre">{t("En ce moment")}</h2>
      <ul className="mt-3 space-y-2">
        {siennes.map((s) => (
          <CarteSession key={s.id} session={s} lien={lienDe(s)} apres={recharger} />
        ))}
      </ul>
    </section>
  );
}
