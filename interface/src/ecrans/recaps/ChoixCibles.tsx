import type { PersonneConnue } from "@/api/evenements";
import type { Cible } from "@/api/recaps";
import { Bouton } from "@/bibliotheque/Bouton";
import { CarteChoix } from "@/bibliotheque/CarteChoix";
import { Portrait } from "@/communs/CartePersonne";
import { t } from "@/langues";

/** Assez pour dire « le groupe », sans devenir trop petits. */
const VISAGES = 3;

type Props = { possibles: Cible[]; connues: PersonneConnue[]; cibles: (number | null)[]; changer: (cibles: (number | null)[]) => void };

/** Pour qui écrire : le groupe et chacun, reconnus à leur visage. */
export function ChoixCibles({ possibles, connues, cibles, changer }: Props) {
  const portrait = (h: Cible) => connues.find((p) => p.id === h.personne_id) ?? { prenom: h.nom, visage: null };
  // Ceux dont on a le visage d'abord : une initiale ne montre personne.
  const membres = possibles.filter((h) => h.personne_id !== null).map(portrait).sort((a, b) => Number(b.visage !== null) - Number(a.visage !== null));
  const tous = possibles.every((h) => cibles.includes(h.personne_id));
  const basculer = (p: number | null) => changer(cibles.includes(p) ? cibles.filter((x) => x !== p) : [...cibles, p]);

  return (
    <fieldset>
      <legend className="sr-only">{t("Pour qui ?")}</legend>
      <div className="flex min-h-10 items-center justify-between gap-3">
        <p aria-hidden="true" className="text-lg titre">{t("Pour qui ?")}</p>
        {possibles.length > 1 && <Bouton type="button" genre="discret" onClick={() => changer(tous ? [] : possibles.map((h) => h.personne_id))}>{tous ? t("Ne choisir personne") : t("Choisir tout le monde")}</Bouton>}
      </div>
      <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(9rem,45%),1fr))] gap-3">
        {possibles.map((h) => (
          <li key={h.personne_id ?? 0}>
            <CarteChoix className="items-center gap-2 text-center" checked={cibles.includes(h.personne_id)} onChange={() => basculer(h.personne_id)}>
              {h.personne_id === null && membres.length > 0
                ? <span className="flex h-20 items-center -space-x-6">{membres.slice(0, VISAGES).map((p, n) => <Portrait key={n} personne={p} className="size-12 ring-2 ring-surface" />)}</span>
                : <Portrait personne={portrait(h)} className="size-20" />}
              <span className="max-w-full">
                <span className="line-clamp-2 font-medium wrap-anywhere">{h.nom}</span>
                {h.versions.some((v) => v.faite) && <span className="block text-xs">{t("Déjà écrite")}</span>}
              </span>
            </CarteChoix>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
