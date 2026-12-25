import { carte, champ } from "@/bibliotheque/styles";
import { REGLAGES, type Marque } from "@/donnees/visuels";

type Props = { marque: Marque; possibles: Record<string, string[]>; modifier: (x: Partial<Marque>) => void };

/** Les douze réglages. Changer l'un d'eux le verrouille : une déduction n'y touche plus. */
export function ReglagesMarque({ marque: m, possibles, modifier }: Props) {
  const verrouiller = (nom: string, oui: boolean) => (oui ? [...new Set([...m.verrouilles, nom])] : m.verrouilles.filter((n) => n !== nom));
  return (
    <>
      <fieldset className={carte}>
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
                  <select value={m.reglages[nom]} onChange={(e) => modifier({ reglages: { ...m.reglages, [nom]: e.target.value }, verrouilles: verrouiller(nom, true) })} className={champ}>
                    {possibles[nom]!.map((v) => <option key={v} value={v}>{valeurs[v] ?? v}</option>)}
                  </select>
                </label>
                <label className="mt-1 flex items-center gap-2 text-on-surface-variant">
                  <input type="checkbox" checked={fixe} onChange={(e) => modifier({ verrouilles: verrouiller(nom, e.target.checked) })} />
                  {fixe ? "Verrouillé" : o?.d_apres ? `D'après « ${o.d_apres} »` : o?.origine === "deduit" ? "Interprété" : "Verrouiller"}
                </label>
              </div>
            );
          })}
        </div>
      </fieldset>
      <details className={carte}>
        <summary className="cursor-pointer titre">Pour la mise en scène et les dessins</summary>
        <label className="mt-3 block text-sm">Univers<textarea value={m.univers} rows={2} maxLength={500} onChange={(e) => modifier({ univers: e.target.value })} className={champ} /></label>
        <label className="mt-3 block text-sm">Ce qu'on dessine autour<textarea value={m.consigne_decors} rows={2} maxLength={500} onChange={(e) => modifier({ consigne_decors: e.target.value })} className={champ} /></label>
        <label className="mt-3 block text-sm">À éviter, séparé par des virgules<input value={m.interdits.join(", ")} onChange={(e) => modifier({ interdits: e.target.value.split(",").map((x) => x.trimStart()) })} className={champ} /></label>
      </details>
    </>
  );
}
