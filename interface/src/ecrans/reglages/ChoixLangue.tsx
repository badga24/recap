import { reglageLangue } from "@/api/langue";
import { useAction } from "@/api/useAction";
import { Pastille } from "@/bibliotheque/Pastille";
import { langueActuelle, LANGUES, t, type Langue } from "@/langues";
import { Section } from "./Section";

/** Chaque langue est écrite dans sa langue : on retrouve la sienne même si l'app en parle une autre. */
export function ChoixLangue() {
  const { message, enCours, agir } = useAction();

  const choisir = (langue: Langue) => agir(async () => {
    await reglageLangue.changer(langue);
    // Tous les textes changent d'un coup, et la page revient ici.
    history.replaceState(null, "", "#/reglages/langue");
    location.reload();
  });

  return (
    <Section
      id="langue"
      explication={t("Celle de l'app, et celle des prochaines histoires.")}
      aide={t("Ce que tu as écrit reste tel quel, et les histoires déjà écrites gardent leur langue. Pour en avoir une dans une autre langue, choisis « Tout refaire ».")}
    >
      <div role="group" aria-label={t("Langue")} className="mt-3 flex flex-wrap gap-2">
        {LANGUES.map(({ id, nom }) => (
          <Pastille key={id} type="button" lang={id} disabled={enCours} aria-pressed={id === langueActuelle()} etat={id === langueActuelle() ? "cochee" : "libre"} onClick={() => id !== langueActuelle() && choisir(id)}>{nom}</Pastille>
        ))}
      </div>
      <p role="status" className="mt-1 text-sm text-error">{message}</p>
    </Section>
  );
}
