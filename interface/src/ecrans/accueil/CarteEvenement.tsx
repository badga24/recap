import { adresseVignette, type Evenement } from "@/api/evenements";
import { CartePhoto } from "@/bibliotheque/CartePhoto";
import { dateCourte, periode } from "@/communs/textes";
import { compter } from "@/langues";

/** Un événement, avec sa première photo. Sans photo, sa date prend la place. */
export const CarteEvenement = ({ evenement: e, loin }: { evenement: Evenement; loin?: boolean }) => (
  <CartePhoto href={`#/evenements/${e.id}`} photo={e.couverture ? adresseVignette(e.couverture) : undefined} sansPhoto={dateCourte(e)} titre={e.nom} voyage={`evenements/${e.id}`} loin={loin}>
    <span className="mt-1 block text-sm text-on-surface-variant">{periode(e)} · {compter(e.nb_fichiers, "fichier")}</span>
  </CartePhoto>
);
