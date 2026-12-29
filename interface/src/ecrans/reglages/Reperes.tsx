import { useState } from "react";
import type { Moteur } from "@/api/analyse";
import type { FicheSurMesure, GroupeListe, LienListe, LienSurMesure } from "@/api/evenements";
import type { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Pastille } from "@/bibliotheque/Pastille";
import { t } from "@/langues";
import { FenetreLien } from "./FenetreLien";
import { FenetreSurMesure } from "./FenetreSurMesure";
import { Section } from "./Section";
import { TestSurMesure } from "./TestSurMesure";

type Reperes = { groupes: GroupeListe[]; siens: LienSurMesure[] };
type Props = { suivi: ReturnType<typeof useDonnees<Reperes>>; moteurs: Moteur[]; relireMoteurs: () => Promise<void> };

/** Ce qui est ouvert : un lien de l'app, une de ses demandes, ou une nouvelle, vide ou déjà commencée. */
type Ouvert = { livre: LienListe; groupe: GroupeListe } | { sien: LienSurMesure } | { depuis: Partial<FicheSurMesure> };

/** Tout ce que l'app cherche sur les photos et dans les textes, le sien comme celui du créateur. Un clic pour changer, renommer ou désactiver. */
export function Reperes({ suivi: { donnees = { groupes: [], siens: [] }, erreur, recharger }, moteurs, relireMoteurs }: Props) {
  const [ouvert, setOuvert] = useState<Ouvert>();
  const [test, setTest] = useState(false);

  /** L'IA qui vient de servir est proposée la fois suivante. */
  const fermer = (cacher: () => void) => {
    cacher();
    void relireMoteurs();
  };
  const ouvrir = (lien: LienListe, groupe: GroupeListe) => {
    const sien = donnees.siens.find((s) => s.id === lien.id);
    setOuvert(sien ? { sien } : { livre: lien, groupe });
  };
  /** Un groupe de l'app dit déjà où chercher, et de qui ou de quoi on parle. */
  const dansGroupe = (g: GroupeListe): Partial<FicheSurMesure> =>
    ({ groupe: g.id.startsWith("sur_mesure") ? null : g.id, source: g.type_extrait, concerne: g.id === "scene" ? "extrait" : "personne" });

  return (
    <Section
      id="reperer"
      explication={t("Touche un mot pour le renommer, le préciser ou ne plus le repérer. Ajoute les tiens.")}
      action={donnees.siens.length > 0 && <Bouton onClick={() => setTest(true)} genre="cadre" aria-haspopup="dialog" aria-label={t("Tester tes demandes")}>{t("Tester")}</Bouton>}
      aide={<>{t("Ce que tu ajoutes se lance depuis l'analyse d'un événement. Sur des photos déjà analysées, rien d'autre n'est cherché de nouveau. Ce que l'IA trouve est compté, et peut entrer dans les histoires.")}{" "}{t("Il faut une IA qui regarde les photos, ou qui lit les textes : la reconnaissance des visages ne lit pas tes demandes.")}</>}
    >
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {donnees.groupes.map((g) => (
        <div key={g.id} role="group" aria-labelledby={`groupe-${g.id}`} className="mt-4">
          <h4 id={`groupe-${g.id}`} className="text-sm text-on-surface-variant">{g.nom}</h4>
          <div className="mt-2 flex flex-wrap gap-2">
            {g.types.map((l) => (
              <Pastille key={l.id} type="button" aria-haspopup="dialog" onClick={() => ouvrir(l, g)} etat={l.ecarte ? "eteinte" : l.livre === null ? "cochee" : "libre"}>
                {l.libelle}{l.ecarte && <span className="sr-only"> {t("(désactivé)")}</span>}
              </Pastille>
            ))}
            {g.id !== "positions" && (
              <Pastille type="button" aria-haspopup="dialog" etat="proposee" onClick={() => setOuvert({ depuis: dansGroupe(g) })} aria-label={t("Ajouter dans {groupe}", { groupe: g.nom })}>
                {t("+ Ajouter")}
              </Pastille>
            )}
          </div>
        </div>
      ))}
      <Bouton onClick={() => setOuvert({ depuis: {} })} genre="cadre" className="mt-4">{t("Repérer autre chose")}</Bouton>
      {ouvert && "livre" in ouvert && (
        <FenetreLien
          lien={ouvert.livre}
          fermer={() => setOuvert(undefined)}
          recharger={recharger}
          preciser={() => setOuvert({ depuis: { ...dansGroupe(ouvert.groupe), libelle: ouvert.livre.libelle, concerne: ouvert.livre.concerne, remplace: ouvert.livre.id, regle: PRECISIONS[ouvert.livre.precise] } })}
        />
      )}
      {ouvert && !("livre" in ouvert) && (
        <FenetreSurMesure
          lien={"sien" in ouvert ? ouvert.sien : undefined}
          depuis={"depuis" in ouvert ? ouvert.depuis : undefined}
          moteurs={moteurs}
          fermer={() => fermer(() => setOuvert(undefined))}
          recharger={recharger}
        />
      )}
      {test && <TestSurMesure demandes={donnees.siens} moteurs={moteurs} fermer={() => fermer(() => setTest(false))} />}
    </Section>
  );
}

/** Ce que le lien de l'app demandait de préciser : sans le redire dans sa règle, le créateur perdrait ce détail. */
const PRECISIONS: Record<LienListe["precise"], string> = { rien: "", personne: t("Précise avec qui."), texte: t("Précise quoi.") };
