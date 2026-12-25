import { useState } from "react";
import { bouton, boutonDiscret, carte, champ } from "@/bibliotheque/styles";
import { adresseImage } from "@/donnees/evenements";
import { recits, type Histoire } from "@/donnees/recaps";
import { useAction } from "@/donnees/useAction";

/** Corriger à la main. L'ancienne version est gardée, et la nouvelle devient la version choisie. */
export function EditionHistoire({ histoire, annuler }: { histoire: Histoire; annuler: () => void }) {
  const [titre, setTitre] = useState(histoire.titre);
  const [scenes, setScenes] = useState(histoire.scenes);
  const { message, enCours, agir } = useAction();
  const changer = (id: string, change: Partial<(typeof scenes)[number]>) => setScenes(scenes.map((s) => (s.id === id ? { ...s, ...change } : s)));

  const enregistrer = () => agir(async () => {
    const { id } = await recits.corriger(histoire.id, {
      titre,
      textes: Object.fromEntries(scenes.map((s) => [s.id, s.texte])),
      images: Object.fromEntries(scenes.map((s) => [s.id, s.images])),
    });
    location.hash = `#/histoires/${id}`;
  });

  return (
    <div className="mt-6 space-y-4">
      <label className="block text-sm">Titre<input value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={100} className={champ} /></label>
      {scenes.map((s, n) => (
        <div key={s.id} className={carte}>
          <label className="block text-sm">
            Scène {n + 1} · {s.role}
            <textarea value={s.texte} onChange={(e) => changer(s.id, { texte: e.target.value })} rows={3} maxLength={300} className={champ} />
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {s.images.map((i) => (
              <button key={i} onClick={() => changer(s.id, { images: s.images.filter((x) => x !== i) })} aria-label="Retirer cette photo" className="group relative">
                <img src={adresseImage(i, 480)} alt="" className="h-20 rounded-lg" />
                <span className="absolute top-1 right-1 rounded-full bg-inverse-surface/70 px-2 text-inverse-on-surface">×</span>
              </button>
            ))}
            <span className="grow" />
            <button onClick={() => setScenes(scenes.filter((x) => x !== s))} disabled={scenes.length === 1} className={boutonDiscret}>Retirer la scène</button>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={enCours} onClick={enregistrer} className={bouton}>Enregistrer</button>
        <button onClick={annuler} className={boutonDiscret}>Annuler</button>
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
    </div>
  );
}
