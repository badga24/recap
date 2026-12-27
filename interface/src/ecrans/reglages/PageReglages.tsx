import { useEffect, useRef } from "react";
import { travail } from "@/api/analyse";
import { portes } from "@/api/connexions";
import { api } from "@/api/evenements";
import { aDistance, programme } from "@/api/programme";
import { recits } from "@/api/recaps";
import { scenes } from "@/api/scenes";
import { useDonnees } from "@/api/useDonnees";
import { studio } from "@/api/visuels";
import { wifi, type AccesWifi } from "@/api/wifi";
import { Alerte } from "@/bibliotheque/Alerte";
import { Carte } from "@/bibliotheque/Carte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { t } from "@/langues";
import { APropos } from "./APropos";
import { AutreAppareil } from "./AutreAppareil";
import { ChoixApparence } from "./ChoixApparence";
import { ChoixLangue } from "./ChoixLangue";
import { LigneMoteur } from "./LigneMoteur";
import { allerA, MenuReglages } from "./MenuReglages";
import { RelierIA } from "./RelierIA";
import { Reperes } from "./Reperes";
import { Scenes } from "./Scenes";
import { Section } from "./Section";
import { Signatures } from "./Signatures";
import { Tons } from "./Tons";

const FERME: AccesWifi = { ouvert: false, adresse: null, code: null, qr: null, appareils: [] };

/** « section » vient de l'adresse : la page s'ouvre dessus. */
export function PageReglages({ section }: { section?: string }) {
  const machine = useDonnees(
    async () => {
      const [appareil, moteurs, evenements] = await Promise.all([travail.appareil(), travail.moteurs(), api.evenements()]);
      return { appareil, moteurs, evenements };
    },
    (d) => d.moteurs.some((m) => typeof m.installation?.etat === "number"), 700);
  const connexions = useDonnees(portes.lister);
  const marques = useDonnees(studio.marques);
  const siennes = useDonnees(scenes.lister);
  const tons = useDonnees(recits.tons);
  const reperes = useDonnees(async () => {
    const [groupes, siens] = await Promise.all([api.listeDesLiens(), api.liensSurMesure()]);
    return { groupes, siens };
  });
  // Ouvert, il est relu : un appareil qui entre s'affiche, et le code qui a servi est remplacé.
  const autreAppareil = useDonnees(async () => (aDistance() ? FERME : wifi.lire()), (d) => d.ouvert, 2000);
  const etat = useDonnees(programme.etat);
  // Tout s'affiche d'un coup : une section qui arriverait après décalerait celle où l'on va.
  const pret = [machine, connexions, marques, siennes, tons, reperes, autreAppareil, etat].every((x) => x.donnees || x.erreur);

  const ouverte = useRef(false);
  useEffect(() => {
    if (!pret) return;
    if (section) allerA(section, !ouverte.current);
    ouverte.current = true;
  }, [pret, section]);

  const a = machine.donnees?.appareil;

  return (
    <main className="mt-6">
      <LienTexte href="#/" genre="retour">{t("← Accueil")}</LienTexte>
      <h2 className="mt-4 text-2xl titre">{t("Réglages")}</h2>
      {pret && (
        <div className="mt-6 grid gap-8 md:grid-cols-[13rem_1fr] md:gap-12">
          <MenuReglages />
          <div className="min-w-0 space-y-10">
            <RelierIA connexions={connexions} machine={machine} />
            <Signatures suivi={marques} />
            <Scenes suivi={siennes} />
            <Tons suivi={tons} />
            <Reperes suivi={reperes} moteurs={machine.donnees?.moteurs ?? []} relireMoteurs={machine.recharger} />
            <Section
              id="modeles"
              explication={t("Pour savoir qui est sur chaque photo, sans rien envoyer.")}
              aide={t("Chaque modèle se télécharge une fois, puis travaille sur ton ordinateur, même sans connexion. « Visages » trouve et reconnaît les personnes ; les deux MediaPipe notent les expressions et les postures. « Essayer » mesure le temps réel sur trois de tes photos.")}
            >
              <Alerte reessayer={machine.recharger}>{machine.erreur}</Alerte>
              {a && (
                <Carte en="p" className="mt-3 text-sm">
                  {t("{systeme} · {coeurs} cœurs · {memoire} Go de mémoire · {libres} Go libres", { systeme: a.systeme, coeurs: a.coeurs, memoire: a.memoire_go, libres: a.disque_libre_go })}
                  {a.carte_graphique && ` · ${a.carte_graphique}`}
                </Carte>
              )}
              <ul className="mt-3 space-y-2">
                {machine.donnees?.moteurs.filter((m) => m.genre === "local")
                  .map((m) => <LigneMoteur key={m.id} moteur={m} evenements={machine.donnees!.evenements} apres={machine.recharger} />)}
              </ul>
            </Section>
            {!aDistance() && <AutreAppareil suivi={autreAppareil} />}
            <ChoixApparence />
            <ChoixLangue />
            <APropos etat={etat.donnees} />
          </div>
        </div>
      )}
    </main>
  );
}
