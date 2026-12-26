import { adresseVignette, type Evenement } from "@/api/evenements";
import { jourEtMois, periode } from "@/communs/textes";
import { compter, t } from "@/langues";

/** Un événement, avec sa première photo. Sans photo, sa date prend la place. */
export function CarteEvenement({ evenement: e }: { evenement: Evenement }) {
  const jour = e.debut ?? e.fin;
  return (
    <a href={`#/evenements/${e.id}`} className="flex h-full flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface transition duration-150 hover:border-primary motion-safe:active:scale-98">
      {e.couverture
        ? <img src={adresseVignette(e.couverture)} alt="" className="aspect-3/2 w-full object-cover" />
        : <span aria-hidden="true" className="grid aspect-3/2 w-full place-items-center bg-surface-container text-2xl titre">{jour ? jourEtMois(jour) : t("Sans photo")}</span>}
      <span className="block p-4">
        <span data-voyage={`evenements/${e.id}`} className="line-clamp-2 w-fit text-lg/snug titre wrap-anywhere">{e.nom}</span>
        <span className="mt-1 block text-sm text-on-surface-variant">{periode(e)} · {compter(e.nb_fichiers, "fichier")}</span>
      </span>
    </a>
  );
}
