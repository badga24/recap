import { compter, jourEtMois, periode } from "@/communs/textes";
import { adresseVignette, type Evenement } from "@/donnees/evenements";

/** Un événement, avec sa première photo. Sans photo, sa date prend la place. */
export function CarteEvenement({ evenement: e }: { evenement: Evenement }) {
  const jour = e.debut ?? e.fin;
  return (
    <a href={`#/evenements/${e.id}`} className="flex h-full flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface hover:border-primary">
      {e.couverture
        ? <img src={adresseVignette(e.couverture)} alt="" className="aspect-3/2 w-full object-cover" />
        : <span aria-hidden="true" className="grid aspect-3/2 w-full place-items-center bg-surface-container text-2xl titre">{jour ? jourEtMois(jour) : "Sans photo"}</span>}
      <span className="block p-4">
        <span className="line-clamp-2 text-lg/snug titre wrap-anywhere">{e.nom}</span>
        <span className="mt-1 block text-sm text-on-surface-variant">{periode(e)} · {compter(e.nb_fichiers, "fichier")}</span>
      </span>
    </a>
  );
}
