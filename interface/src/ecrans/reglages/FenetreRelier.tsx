import type { Accueil } from "@/api/connexions";
import { Bouton } from "@/bibliotheque/Bouton";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { IconeBulle, IconeCle, IconeEtincelle, IconeLien, IconeOrdinateur, IconePlus } from "@/bibliotheque/Icones";
import { Tuile } from "@/bibliotheque/Tuile";
import { AdresseEnLigne } from "@/communs/AdresseEnLigne";
import { t } from "@/langues";
import { FormulaireAcces, ModeAcces, type AccesCree } from "./AccesMCP";
import { FormulaireService, type Service } from "./FormulaireService";

/** « acces » : l'IA vient elle-même chercher le travail. Les autres sont appelées par l'app. */
type Choix = { id: Service | "acces"; titre: string; detail?: string; Icone: typeof IconeCle };
type Facon = { titre: string; detail: string; Icone: typeof IconeCle; explication: string; choix: Choix[] };

export type Voie = "app" | "cle" | "lien";

/** Les façons de relier une IA, et ce qu'on peut relier par chacune. */
export const VOIES: Record<Voie, Facon> = {
  app: {
    titre: t("Une app sur cet ordinateur"),
    detail: t("Ollama, LM Studio…"),
    Icone: IconeOrdinateur,
    explication: t("Claude Code et Codex se relient tout seuls dès qu'ils sont installés et connectés à ton compte."),
    choix: [
      { id: "ollama", titre: "Ollama", Icone: IconeOrdinateur },
      { id: "lmstudio", titre: "LM Studio", Icone: IconeOrdinateur },
      { id: "acces", titre: t("Une autre app (MCP)"), detail: t("Elle travaille dans ta propre conversation"), Icone: IconeBulle },
    ],
  },
  cle: {
    titre: t("Une clé"),
    detail: t("Claude, OpenAI, Mistral ou un autre service"),
    Icone: IconeCle,
    explication: t("La clé vient de ton compte chez le service. Elle est gardée dans le trousseau du système, jamais avec tes données."),
    choix: [
      { id: "claude", titre: "Claude", Icone: IconeEtincelle },
      { id: "openai", titre: "OpenAI", Icone: IconeEtincelle },
      { id: "mistral", titre: "Mistral", Icone: IconeEtincelle },
      { id: "autre", titre: t("Un autre service"), detail: t("Compatible avec celui d'OpenAI"), Icone: IconePlus },
    ],
  },
  lien: {
    titre: t("Un lien en ligne"),
    detail: t("Pour ChatGPT ou une autre IA en ligne"),
    Icone: IconeLien,
    explication: t("Tu donnes un lien à ton IA. Elle vient chercher le travail et le rend, dans ta propre conversation."),
    choix: [],
  },
};

/** Où l'on en est : une façon, puis ce qu'on relie, puis ce qu'il reste à faire dans l'IA. */
export type Etape = { voie: Voie; choix?: Choix } | { acces: AccesCree };

type Props = {
  etape: Etape;
  aller: (e?: Etape) => void;
  accueil: Accueil;
  recharger: () => Promise<void>;
  cree: (a: AccesCree) => void;
};

export function FenetreRelier({ etape, aller, accueil, recharger, cree }: Props) {
  const fermer = () => aller();
  const creerAcces = async (a: AccesCree) => {
    await recharger();
    cree(a);
  };

  if ("acces" in etape) {
    return (
      <Fenetre large titre={t("{nom} : à faire maintenant", { nom: etape.acces.nom })} fermer={fermer}>
        <ModeAcces acces={etape.acces} />
        <div className="mt-6 flex justify-end"><Bouton onClick={fermer}>{t("C'est fait")}</Bouton></div>
      </Fenetre>
    );
  }

  const { voie, choix } = etape;
  const facon = VOIES[voie];
  return (
    <Fenetre large titre={choix?.titre ?? facon.titre} fermer={fermer} retour={choix && (() => aller({ voie }))}>
      <div className="mt-3 space-y-4">
        {!choix && <p className="text-sm text-on-surface-variant">{facon.explication}</p>}
        {!choix && facon.choix.length > 0 && (
          <ul className="space-y-2">
            {facon.choix.map((c) => <li key={c.id}><Tuile Icone={c.Icone} titre={c.titre} detail={c.detail} onClick={() => aller({ voie, choix: c })} /></li>)}
          </ul>
        )}
        {choix?.id === "acces" && <FormulaireAcces accueil={accueil} enLigne={false} apres={creerAcces} />}
        {choix && choix.id !== "acces" && <FormulaireService service={choix.id} apres={async () => {
          await recharger();
          fermer();
        }} />}
        {/* Ouverte, l'adresse se ferme depuis la page : ici, son bouton « Fermer » semblerait fermer la fenêtre. */}
        {voie === "lien" && (accueil.exterieur.ouverte
          ? <FormulaireAcces accueil={accueil} enLigne apres={creerAcces} />
          : <AdresseEnLigne exterieur={accueil.exterieur} apres={recharger} />)}
      </div>
    </Fenetre>
  );
}
