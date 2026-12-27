import { adresseVignette } from "@/api/evenements";
import type { ResumeRecap } from "@/api/recaps";
import { CartePhoto } from "@/bibliotheque/CartePhoto";
import { Coche } from "@/bibliotheque/Coche";
import { DepuisCeRecap } from "@/communs/DepuisCeRecap";
import { compter, t } from "@/langues";

/** Un récap : une image de ses événements, combien il en raconte, et où en sont ses histoires. */
export const CarteRecap = ({ recap: r, loin }: { recap: ResumeRecap; loin?: boolean }) => (
  <CartePhoto href={`#/recaps/${r.id}`} photo={r.couverture ? adresseVignette(r.couverture) : undefined} sansPhoto={t("Sans photo")} titre={r.titre} voyage={`recaps/${r.id}`} loin={loin}>
    <span className="mt-1 block text-sm text-on-surface-variant">
      {compter(r.nb_evenements, "événement")} · {t("{histoires} sur {total}", { histoires: compter(r.histoires_faites, "histoire"), total: r.histoires })} <Coche faite={r.histoires_faites >= r.histoires} />
    </span>
    <DepuisCeRecap nouveau={r.nouveau} />
  </CartePhoto>
);
