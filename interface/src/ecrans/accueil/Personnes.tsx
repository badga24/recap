import type { PersonneConnue } from "@/api/evenements";
import { Bouton } from "@/bibliotheque/Bouton";
import { CartesPersonnes } from "@/communs/CartePersonne";
import { t } from "@/langues";

/** Une rangée. */
const MONTREES = 8;

/** Celles qu'on voit le plus. Tout le monde est sur sa propre page. */
export function Personnes({ personnes }: { personnes: PersonneConnue[] }) {
  if (personnes.length === 0) return null;
  const presentes = [...personnes].sort((a, b) => b.nb_evenements - a.nb_evenements || b.nb_images - a.nb_images);
  return (
    <section aria-labelledby="personnes">
      <div className="flex min-h-10 items-center justify-between gap-3">
        <h2 id="personnes" className="text-2xl titre">{t("Les personnes")}</h2>
        <Bouton en="a" href="#/personnes" genre="discret">{t("Voir tout le monde")}</Bouton>
      </div>
      <CartesPersonnes personnes={presentes.slice(0, MONTREES)} />
    </section>
  );
}
