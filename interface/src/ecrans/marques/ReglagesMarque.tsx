import { REGLAGES, type Marque } from "@/api/visuels";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Saisie, Zone } from "@/bibliotheque/Champs";
import { LigneReglage } from "./LigneReglage";

type Props = { marque: Marque; possibles: Record<string, string[]>; modifier: (x: Partial<Marque>) => void };

/** Ceux qui changent le plus l'allure. Les autres s'ouvrent à la demande ; le fond et la palette sont avec les couleurs. */
const PREMIERS = ["formes", "photos", "titres", "mouvement"];
const AUTRES = Object.keys(REGLAGES).filter((n) => !["mode", "variante", ...PREMIERS].includes(n));

export function ReglagesMarque({ marque: m, possibles, modifier }: Props) {
  const ligne = (nom: string) => <LigneReglage key={nom} nom={nom} marque={m} possibles={possibles} modifier={modifier} />;
  return (
    <>
      <Carte>
        <h3 className="titre">Style</h3>
        <div className="mt-3 space-y-3">{PREMIERS.map(ligne)}</div>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm">Les {AUTRES.length} autres réglages</summary>
          <div className="mt-3 space-y-3">{AUTRES.map(ligne)}</div>
        </details>
      </Carte>
      <Carte en="details">
        <summary className="cursor-pointer titre">Pour la mise en scène et les dessins</summary>
        <Etiquette className="mt-3">Univers<Zone value={m.univers} rows={2} maxLength={500} onChange={(e) => modifier({ univers: e.target.value })} /></Etiquette>
        <Etiquette className="mt-3">Ce qu'on dessine autour<Zone value={m.consigne_decors} rows={2} maxLength={500} onChange={(e) => modifier({ consigne_decors: e.target.value })} /></Etiquette>
        <Etiquette className="mt-3">À éviter, séparé par des virgules<Saisie value={m.interdits.join(", ")} onChange={(e) => modifier({ interdits: e.target.value.split(",").map((x) => x.trimStart()) })} /></Etiquette>
      </Carte>
    </>
  );
}
