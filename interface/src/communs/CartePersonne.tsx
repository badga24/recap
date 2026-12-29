import { adresseVisage } from "@/api/analyse";
import type { PersonneConnue } from "@/api/evenements";
import { classes } from "@/bibliotheque/en";
import { compter } from "@/langues";
import { nomComplet } from "./textes";

/** Le visage de quelqu'un, en rond. Sans visage reconnu, son initiale. */
export const Portrait = ({ personne: p, className }: { personne: Pick<PersonneConnue, "prenom" | "visage">; className: string }) =>
  p.visage !== null
    ? <img src={adresseVisage(p.visage)} alt="" loading="lazy" className={classes("shrink-0 rounded-full bg-surface-container object-cover", className)} />
    : <span aria-hidden="true" className={classes("grid shrink-0 place-items-center rounded-full bg-surface-container text-3xl text-on-surface titre", className)}>{[...p.prenom][0]?.toUpperCase()}</span>;

/** Quelqu'un, tous événements confondus : son visage, son nom, et à quel point on le voit. Mène à sa fiche. */
export const CartePersonne = ({ personne: p }: { personne: PersonneConnue }) => (
  <a href={`#/personnes/${p.id}`} className="flex h-full flex-col items-center gap-2 rounded-xl border border-outline-variant bg-surface p-4 text-center transition duration-150 hover:border-primary motion-safe:active:scale-98">
    <Portrait personne={p} className="size-20" />
    <span className="max-w-full">
      <span data-voyage={`personnes/${p.id}`} className="mx-auto line-clamp-2 w-fit font-medium wrap-anywhere">{nomComplet(p)}</span>
      <span className="block text-sm text-on-surface-variant">{compter(p.nb_evenements, "événement")}</span>
      <span className="block text-sm text-on-surface-variant">{compter(p.nb_images, "image")}</span>
    </span>
  </a>
);

/** Une rangée de huit sur un ordinateur. */
export const CartesPersonnes = ({ personnes }: { personnes: PersonneConnue[] }) => (
  <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
    {personnes.map((p) => <li key={p.id}><CartePersonne personne={p} /></li>)}
  </ul>
);
