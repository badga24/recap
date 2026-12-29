import { useState } from "react";
import { adresseImage } from "@/api/evenements";
import { recits, type Histoire } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Saisie, Zone } from "@/bibliotheque/Champs";
import { t } from "@/langues";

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
    scrollTo({ top: 0 });
  });

  return (
    <div className="mt-6 space-y-4">
      <Etiquette>{t("Titre")}<Saisie value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={100} /></Etiquette>
      {scenes.map((s, n) => (
        <Carte key={s.id}>
          <Etiquette>
            {t("Scène {n}", { n: n + 1 })} · {s.role}
            <Zone value={s.texte} onChange={(e) => changer(s.id, { texte: e.target.value })} rows={3} maxLength={300} />
          </Etiquette>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {s.images.map((i) => (
              <button key={i} onClick={() => changer(s.id, { images: s.images.filter((x) => x !== i) })} aria-label={t("Retirer cette photo")} className="group relative">
                <img src={adresseImage(i, 480)} alt="" className="h-20 rounded-lg" />
                <span className="absolute top-1 right-1 rounded-full bg-inverse-surface/70 px-2 text-inverse-on-surface">×</span>
              </button>
            ))}
            <span className="grow" />
            <Bouton onClick={() => setScenes(scenes.filter((x) => x !== s))} disabled={scenes.length === 1} genre="discret">{t("Retirer la scène")}</Bouton>
          </div>
        </Carte>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Bouton disabled={enCours} onClick={enregistrer}>{t("Enregistrer")}</Bouton>
        <Bouton onClick={annuler} genre="discret">{t("Annuler")}</Bouton>
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
    </div>
  );
}
