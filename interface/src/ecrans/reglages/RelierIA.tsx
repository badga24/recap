import { useState } from "react";
import type { Moteur } from "@/api/analyse";
import type { Accueil } from "@/api/connexions";
import type { Evenement } from "@/api/evenements";
import type { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { AdresseEnLigne } from "@/communs/AdresseEnLigne";
import { FormulaireAcces, LigneAcces, ModeAcces, type AccesCree } from "./AccesMCP";
import { FormulaireService, type Service } from "./FormulaireService";
import { LigneMoteur } from "./LigneMoteur";
import { Section } from "./Section";

/** Les façons de relier une IA, et ce qu'on peut relier par chacune. « acces » : l'IA vient elle-même chercher le travail. */
const VOIES: Record<string, { titre: string; explication: string; choix: Partial<Record<Service | "acces", string>> }> = {
  app: {
    titre: "Une app sur cet ordinateur",
    explication: "Claude Code et Codex se relient tout seuls dès qu'ils sont installés et connectés à ton compte.",
    choix: { ollama: "Ollama", lmstudio: "LM Studio", acces: "Une autre app (MCP)" },
  },
  cle: {
    titre: "Une clé",
    explication: "La clé vient de ton compte chez le service. Elle est gardée dans le trousseau du système, jamais avec tes données.",
    choix: { claude: "Claude", openai: "OpenAI", mistral: "Mistral", autre: "Un autre service" },
  },
  lien: {
    titre: "Un lien en ligne",
    explication: "Tu donnes un lien à ChatGPT, Claude ou une autre IA en ligne. Elle vient chercher le travail et le rend, dans ta propre conversation.",
    choix: {},
  },
};

type Props = {
  connexions: ReturnType<typeof useDonnees<Accueil>>;
  machine: { donnees?: { moteurs: Moteur[]; evenements: Evenement[] }; erreur: string; recharger: () => Promise<void> };
};

/** Tout ce qui relie une IA est ici : celles qui le sont déjà, puis les façons d'en ajouter une. */
export function RelierIA({ connexions, machine }: Props) {
  const [voie, setVoie] = useState("");
  const [choix, setChoix] = useState("");
  const [acces, setAcces] = useState<AccesCree>();
  const recharger = async () => void (await Promise.all([connexions.recharger(), machine.recharger()]));
  const accueil = connexions.donnees;
  // Les modèles locaux ont leur section, les accès MCP leur propre ligne. Une app absente de l'ordinateur n'est pas reliée.
  const moteurs = machine.donnees?.moteurs.filter((m) => m.genre === "api" || (m.genre === "commande" && m.pret)) ?? [];
  const reliees = moteurs.length + (accueil?.connexions.length ?? 0);
  const v = VOIES[voie];

  const ouvrir = (nouvelle: string) => {
    setVoie(nouvelle === voie ? "" : nouvelle);
    setChoix("");
  };
  const fini = async () => {
    await recharger();
    ouvrir("");
  };
  const creerAcces = async (a: AccesCree) => {
    setAcces(a);
    await fini();
  };

  return (
    <Section id="ia" explication="Elle regarde les photos et écrit les histoires. Les prénoms sont toujours remplacés par des numéros.">
      <Alerte reessayer={recharger}>{connexions.erreur || machine.erreur}</Alerte>
      {reliees > 0 && (
        <ul aria-label="IA reliées" className="mt-3 space-y-2">
          {moteurs.map((m) => <LigneMoteur key={m.id} moteur={m} evenements={machine.donnees!.evenements} apres={machine.recharger} />)}
          {accueil?.connexions.map((x) => <LigneAcces key={x.id} connexion={x} apres={async () => {
            if (acces?.id === x.id) setAcces(undefined);
            await recharger();
          }} />)}
        </ul>
      )}
      {acces && <ModeAcces key={acces.id} acces={acces} />}
      {accueil && (
        <div className="mt-6 space-y-3">
          <h4 className="font-medium">{reliees > 0 ? "En relier une autre par" : "La relier par"}</h4>
          <div className="flex flex-wrap gap-2">
            {Object.entries(VOIES).map(([id, { titre }]) => (
              <Bouton key={id} aria-pressed={voie === id} onClick={() => ouvrir(id)} genre="cadre" choisi={voie === id}>{titre}</Bouton>
            ))}
          </div>
          {v && <p className="text-sm text-on-surface-variant">{v.explication}</p>}
          {v && Object.keys(v.choix).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(v.choix).map(([id, titre]) => (
                <Bouton key={id} aria-pressed={choix === id} onClick={() => setChoix(choix === id ? "" : id)} genre="cadre" choisi={choix === id}>{titre}</Bouton>
              ))}
            </div>
          )}
          {choix === "acces" && <FormulaireAcces accueil={accueil} enLigne={false} apres={creerAcces} />}
          {choix && choix !== "acces" && <FormulaireService key={choix} service={choix as Service} apres={fini} />}
          {voie === "lien" && accueil.exterieur.ouverte && <FormulaireAcces accueil={accueil} enLigne apres={creerAcces} />}
          {/* Ouverte, elle reste en vue : on doit toujours pouvoir la fermer. */}
          {(voie === "lien" || accueil.exterieur.ouverte) && <AdresseEnLigne exterieur={accueil.exterieur} apres={connexions.recharger} />}
        </div>
      )}
    </Section>
  );
}
