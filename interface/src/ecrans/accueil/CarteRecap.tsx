import { adresseVignette } from "@/api/evenements";
import type { ResumeRecap } from "@/api/recaps";
import type { MarqueGardee } from "@/api/visuels";
import { CartePhoto } from "@/bibliotheque/CartePhoto";
import { Coche } from "@/bibliotheque/Coche";
import { Composition } from "@/bibliotheque/Composition";
import { DepuisCeRecap } from "@/communs/DepuisCeRecap";
import { palette } from "@/communs/palette";
import { compter, t } from "@/langues";

type Props = { recap: ResumeRecap; /** Celle du moment, pour un récap qui n'a pas encore de visuel. */ signature?: MarqueGardee; loin?: boolean };

/** Un récap : quelques-unes de ses photos aux couleurs du créateur, combien d'événements il raconte, et où en sont ses histoires. */
export function CarteRecap({ recap: r, signature, loin }: Props) {
  const allure = r.allure ?? (signature && { roles: palette(signature), reglages: signature.reglages });
  return (
    <CartePhoto
      href={`#/recaps/${r.id}`}
      composition={r.photos.length > 0 && (
        <Composition
          photos={r.photos.map(adresseVignette)}
          genre={allure?.reglages.photos}
          coins={allure?.reglages.formes}
          couleurs={allure && { fond: allure.roles.accent, bord: allure.roles.accent_doux }}
          loin={loin}
        />
      )}
      sansPhoto={t("Sans photo")}
      titre={r.titre}
      voyage={`recaps/${r.id}`}
    >
      <span className="mt-1 block text-sm text-on-surface-variant">
        {compter(r.nb_evenements, "événement")} · {t("{histoires} sur {total}", { histoires: compter(r.histoires_faites, "histoire"), total: r.histoires })} <Coche faite={r.histoires_faites >= r.histoires} />
      </span>
      <DepuisCeRecap nouveau={r.nouveau} />
    </CartePhoto>
  );
}
