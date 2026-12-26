import { useEffect } from "react";
import { travail } from "@/api/analyse";
import { portes } from "@/api/connexions";
import { api } from "@/api/evenements";
import { recits } from "@/api/recaps";
import { useDonnees } from "@/api/useDonnees";
import { studio } from "@/api/visuels";
import { Alerte } from "@/bibliotheque/Alerte";
import { Carte } from "@/bibliotheque/Carte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Connexions } from "./Connexions";
import { LigneMoteur } from "./LigneMoteur";
import { allerA, MenuReglages } from "./MenuReglages";
import { NouveauService } from "./NouveauService";
import { Section } from "./Section";
import { Signatures } from "./Signatures";
import { Tons } from "./Tons";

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
  const tons = useDonnees(recits.tons);
  // Tout s'affiche d'un coup : une section qui arriverait après décalerait celle où l'on va.
  const pret = [machine, connexions, marques, tons].every((x) => x.donnees || x.erreur);

  useEffect(() => {
    if (pret && section) allerA(section);
  }, [pret, section]);

  const a = machine.donnees?.appareil;
  const modeles = (enLigne: boolean) => (
    <ul className="mt-3 space-y-2">
      {machine.donnees?.moteurs.filter((m) => m.en_ligne === enLigne && m.genre !== "mcp")
        .map((m) => <LigneMoteur key={m.id} moteur={m} evenements={machine.donnees!.evenements} apres={machine.recharger} />)}
    </ul>
  );

  return (
    <main className="mt-6">
      <LienTexte href="#/" genre="retour">← Accueil</LienTexte>
      <h2 className="mt-4 text-2xl titre">Réglages</h2>
      {pret && (
        <div className="mt-6 grid gap-8 md:grid-cols-[13rem_1fr] md:gap-12">
          <MenuReglages />
          <div className="min-w-0 space-y-12">
            <Connexions suivi={connexions} />
            <Signatures suivi={marques} />
            <Tons suivi={tons} />
            <Section id="modeles" explication="Rien ne sort de chez toi. Un essai mesure le temps réel sur trois de tes photos.">
              <Alerte reessayer={machine.recharger}>{machine.erreur}</Alerte>
              {a && (
                <Carte en="p" className="mt-3 text-sm">
                  {a.systeme} · {a.coeurs} cœurs · {a.memoire_go} Go de mémoire · {a.disque_libre_go} Go libres
                  {a.carte_graphique && ` · ${a.carte_graphique}`}
                </Carte>
              )}
              {modeles(false)}
            </Section>
            <Section id="en-ligne" explication="Ils savent tout faire, mais ta matière leur est envoyée. Les prénoms sont toujours remplacés par des numéros.">
              {modeles(true)}
            </Section>
            <NouveauService apres={machine.recharger} />
          </div>
        </div>
      )}
    </main>
  );
}
