import { REGLAGES, type Marque } from "@/api/visuels";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Saisie, Zone } from "@/bibliotheque/Champs";
import { Pastille } from "@/bibliotheque/Pastille";

/** Un fond fixé (celui d'un modèle, par exemple) cacherait le passage de clair à sombre. */
export const sansFondFixe = ({ fond: _, texte: __, ...reste }: Marque["roles_imposes"]) => reste;

type Props = { marque: Marque; possibles: Record<string, string[]>; modifier: (x: Partial<Marque>) => void };

/** Ceux qui changent le plus l'allure. Les autres s'ouvrent à la demande. */
const PREMIERS = ["mode", "formes", "photos", "titres", "mouvement"];
const AUTRES = Object.keys(REGLAGES).filter((n) => !PREMIERS.includes(n));

/** Les douze réglages. Celui qu'il choisit lui-même est noté dans « verrouilles » : l'IA n'y touche plus, et le dit quand elle répond. */
export function ReglagesMarque({ marque: m, possibles, modifier }: Props) {
  const choisir = (nom: string, valeur: string) =>
    modifier({ reglages: { ...m.reglages, [nom]: valeur }, verrouilles: [...new Set([...m.verrouilles, nom])], ...(nom === "mode" && { roles_imposes: sansFondFixe(m.roles_imposes) }) });

  const ligne = (nom: string) => {
    const [titre, valeurs] = REGLAGES[nom]!;
    const ordre = Object.keys(valeurs);
    const o = m.verrouilles.includes(nom) ? undefined : m.origines[nom];
    return (
      <div key={nom} role="group" aria-label={titre} className="text-sm sm:grid sm:grid-cols-[6rem_1fr] sm:gap-x-4">
        <p aria-hidden="true" className="py-1.5 font-medium">{titre}</p>
        <div>
          <div className="flex flex-wrap gap-1.5">
            {[...possibles[nom]!].sort((a, b) => ordre.indexOf(a) - ordre.indexOf(b)).map((v) => (
              <Pastille key={v} type="button" aria-pressed={m.reglages[nom] === v} etat={m.reglages[nom] === v ? "cochee" : "libre"} onClick={() => choisir(nom, v)}>{valeurs[v] ?? v}</Pastille>
            ))}
          </div>
          {o?.d_apres ? <p className="mt-1 text-on-surface-variant">D'après « {o.d_apres} »</p> : o?.origine === "deduit" && <p className="mt-1 text-on-surface-variant">Interprété par l'IA</p>}
        </div>
      </div>
    );
  };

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
