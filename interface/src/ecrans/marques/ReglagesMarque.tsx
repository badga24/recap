import { Carte } from "@/bibliotheque/Carte";
import { Case, Etiquette, Liste, Saisie, Zone } from "@/bibliotheque/Champs";
import { REGLAGES, type Marque } from "@/donnees/visuels";

type Props = { marque: Marque; possibles: Record<string, string[]>; modifier: (x: Partial<Marque>) => void };

/** Les douze réglages. Changer l'un d'eux le verrouille : une déduction n'y touche plus. */
export function ReglagesMarque({ marque: m, possibles, modifier }: Props) {
  const verrouiller = (nom: string, oui: boolean) => (oui ? [...new Set([...m.verrouilles, nom])] : m.verrouilles.filter((n) => n !== nom));
  return (
    <>
      <Carte en="fieldset">
        <legend className="sr-only">Réglages</legend>
        <p className="titre">Réglages</p>
        <div className="mt-2 grid gap-x-4 gap-y-3 sm:grid-cols-2">
          {Object.entries(REGLAGES).map(([nom, [titre, valeurs]]) => {
            const o = m.origines[nom];
            const fixe = m.verrouilles.includes(nom);
            return (
              <div key={nom} className="text-sm">
                <label>
                  {titre}
                  <Liste value={m.reglages[nom]} onChange={(e) => modifier({ reglages: { ...m.reglages, [nom]: e.target.value }, verrouilles: verrouiller(nom, true) })}>
                    {possibles[nom]!.map((v) => <option key={v} value={v}>{valeurs[v] ?? v}</option>)}
                  </Liste>
                </label>
                <Case className="mt-1 text-on-surface-variant" checked={fixe} onChange={(e) => modifier({ verrouilles: verrouiller(nom, e.target.checked) })}>{fixe ? "Verrouillé" : o?.d_apres ? `D'après « ${o.d_apres} »` : o?.origine === "deduit" ? "Interprété" : "Verrouiller"}</Case>
              </div>
            );
          })}
        </div>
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
