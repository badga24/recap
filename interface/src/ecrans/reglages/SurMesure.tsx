import { useState } from "react";
import type { Moteur } from "@/api/analyse";
import { api, type Evenement, type LienSurMesure } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import type { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { t } from "@/langues";
import { FenetreSurMesure } from "./FenetreSurMesure";
import { Section } from "./Section";

type Props = { suivi: ReturnType<typeof useDonnees<LienSurMesure[]>>; moteurs: Moteur[]; evenements: Evenement[] };

/** Ce que le créateur fait chercher en plus, avec ses mots. Se lance ensuite depuis l'analyse d'un événement. */
export function SurMesure({ suivi: { donnees = [], erreur, recharger }, moteurs, evenements }: Props) {
  const [ouvert, setOuvert] = useState<LienSurMesure | "nouveau">();
  const { message, enCours, agir } = useAction();

  const supprimer = (l: LienSurMesure) =>
    confirm(t("Supprimer « {nom} » ? Ce qui a été trouvé ne comptera plus, et les histoires qui s'en servent seront à revoir.", { nom: l.libelle })) && agir(async () => {
      await api.supprimerSurMesure(l.id);
      await recharger();
    });

  return (
    <Section
      id="reperer"
      explication={t("Ce que l'IA doit chercher en plus, avec tes mots.")}
      aide={<>{t("Décris ce qu'il faut repérer, par exemple qui porte un déguisement. Chaque demande s'ajoute à l'analyse de tes événements, où tu choisis de la lancer ou non. Sur des photos déjà analysées, elle seule est cherchée. Ce que l'IA trouve est compté, et peut entrer dans les histoires.")}{" "}{t("Il faut une IA qui regarde les photos, ou qui lit les textes : la reconnaissance des visages ne lit pas tes demandes.")}</>}
    >
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {donnees.length > 0 && (
        <ul className="mt-3 space-y-2">
          {donnees.map((l) => (
            <Carte en="li" key={l.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:flex-nowrap">
              <div className="min-w-0">
                <p className="font-medium wrap-anywhere first-letter:uppercase">{l.libelle}</p>
                <p className="line-clamp-2 text-sm text-on-surface-variant wrap-anywhere">{l.regle}</p>
                <p className="text-sm text-on-surface-variant">
                  {l.source === "image" ? t("Sur les photos") : t("Dans les textes")} · {l.confiance ? t("Utilisé sans relecture") : t("À confirmer dans la relecture")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Bouton disabled={enCours} onClick={() => supprimer(l)} genre="discret" aria-label={t("Supprimer {nom}", { nom: l.libelle })}>{t("Supprimer")}</Bouton>
                <Bouton onClick={() => setOuvert(l)} genre="cadre" aria-label={t("Modifier {nom}", { nom: l.libelle })}>{t("Modifier")}</Bouton>
              </div>
            </Carte>
          ))}
        </ul>
      )}
      <Bouton onClick={() => setOuvert("nouveau")} genre="cadre" className="mt-3">{t("Ajouter")}</Bouton>
      <p role="status" className="text-sm text-error">{message}</p>
      {ouvert && <FenetreSurMesure lien={ouvert === "nouveau" ? undefined : ouvert} moteurs={moteurs} evenements={evenements} fermer={() => setOuvert(undefined)} recharger={recharger} />}
    </Section>
  );
}
