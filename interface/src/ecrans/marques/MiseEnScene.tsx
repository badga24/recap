import { REGLAGES, type Marque } from "@/api/visuels";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Saisie, Zone } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { phrase, t } from "@/langues";
import { choisir } from "./choix";

type Props = { marque: Marque; modifier: (x: Partial<Marque>) => void };

/** Ce que l'IA lit pour mettre une histoire en images. Toujours visible : un modèle le remplit, et le récap en dépend. */
export function MiseEnScene({ marque: m, modifier }: Props) {
  const [decors, valeurs] = REGLAGES.decors!;
  const choix = m.reglages.decors!;
  return (
    <Carte>
      <h3 className="titre">{t("Mise en scène et dessins")}</h3>
      <p className="mt-1 text-sm text-on-surface-variant">{t("L'IA suit ces consignes pour mettre tes histoires en images. Vérifie qu'elles te ressemblent : le résultat en dépend beaucoup.")}</p>
      <div className="mt-3 grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <Etiquette>{t("Univers")}<Zone value={m.univers} rows={3} maxLength={500} placeholder={t("À quel lieu, objet ou époque ça doit faire penser")} onChange={(e) => modifier({ univers: e.target.value })} /></Etiquette>
        <div>
          <Etiquette>{t("Ce qu'on dessine autour")}<Zone value={m.consigne_decors} rows={3} maxLength={500} placeholder={t("Quels objets, et dans quel genre de dessin")} onChange={(e) => modifier({ consigne_decors: e.target.value })} /></Etiquette>
          {choix !== "dessins" && (
            <p className="mt-1 text-sm text-on-surface-variant">
              {phrase("Ne sert pas pour l'instant : « {decors} » est sur « {choix} ». <a>Passer aux dessins</a>", { a: (x) => <LienTexte en="button" type="button" onClick={() => modifier(choisir(m, "decors", "dessins"))}>{x}</LienTexte> }, { decors, choix: valeurs[choix] ?? choix })}
            </p>
          )}
        </div>
        <Etiquette className="sm:col-span-2">{t("À éviter, séparé par des virgules")}<Saisie value={m.interdits.join(", ")} onChange={(e) => modifier({ interdits: e.target.value.split(",").map((x) => x.trimStart()) })} /></Etiquette>
      </div>
    </Carte>
  );
}
