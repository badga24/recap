import { useState } from "react";
import { travail, type Analyse as Suivi } from "@/api/analyse";
import { useDonnees } from "@/api/useDonnees";
import { Bouton } from "@/bibliotheque/Bouton";
import { Coche } from "@/bibliotheque/Coche";
import { CarteSession } from "@/communs/CarteSession";
import { useRireSiMonte } from "@/communs/rire";
import { enListe } from "@/communs/textes";
import { compter, t } from "@/langues";
import { FenetreAnalyse } from "./FenetreAnalyse";

type Props = { evenement: number; analyse: Suivi; apres: () => Promise<void> };

/** Où en est l'analyse des photos et des textes, juste sous eux. Les choix sont dans une fenêtre : ils ne servent qu'au moment de lancer. */
export function Analyse({ evenement, analyse: { familles, sessions }, apres }: Props) {
  const [ouverte, setOuverte] = useState(false);
  const { donnees: moteurs = [], recharger: relireModeles } = useDonnees(travail.moteurs);

  // Une famille laissée de côté ne compte pas ; une famille commencée se finit, et redevient à faire si des photos s'ajoutent.
  const commencees = familles.filter((f) => f.faits > 0);
  const aFaire = (commencees.length > 0 ? commencees : familles).filter((f) => f.faits < f.total);
  const actives = sessions.filter((s) => s.etat === "en_cours" || s.etat === "pause");
  const faite = commencees.length > 0 && aFaire.length === 0 && actives.length === 0;
  useRireSiMonte(Number(faite));
  if (familles.every((f) => f.total === 0)) return null; // rien à analyser

  const combien = (type: string) => Math.max(0, ...aFaire.filter((f) => f.type_extrait === type).map((f) => f.total - f.faits));
  const reste = enListe([["image", combien("image")] as const, ["texte", combien("texte")] as const].flatMap(([mot, n]) => (n > 0 ? [compter(n, mot)] : [])));

  return (
    <section aria-label={t("Analyse")} className="mt-3">
      {actives.length > 0 && (
        <>
          <ul className="space-y-2">
            {actives.map((s) => <CarteSession key={s.id} session={s} noms={new Map(familles.map((f) => [f.id, f.nom]))} moteurs={moteurs} apres={apres} />)}
          </ul>
          <p className="mt-2 text-sm text-on-surface-variant">{t("Garde l'ordinateur allumé et sorti de veille. Si ça coupe, rien n'est perdu : le travail reprendra où il en était.")}</p>
        </>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="text-sm text-on-surface-variant">
          {aFaire.length > 0 ? t("À analyser : {reste}, pour trouver les visages et ce qui s'y passe.", { reste }) : faite && t("Analyse faite")} <Coche faite={faite} />
        </p>
        <Bouton onClick={() => setOuverte(true)} genre={aFaire.length > 0 && actives.length === 0 ? "cadre" : "discret"}>
          {aFaire.length > 0 && actives.length === 0 ? t("Analyser") : t("Voir l'analyse")}
        </Bouton>
      </div>
      {ouverte && (
        <FenetreAnalyse
          evenement={evenement} familles={familles} sessions={sessions} moteurs={moteurs} fermer={() => setOuverte(false)}
          apres={async () => {
            await Promise.all([apres(), relireModeles()]); // le dernier modèle utilisé est proposé la fois d'après
          }}
        />
      )}
    </section>
  );
}
