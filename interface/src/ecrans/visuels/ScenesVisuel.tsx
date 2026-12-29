import { useState } from "react";
import { adresseImage } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { nomModele, studio, type Visuel } from "@/api/visuels";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { phrase, t } from "@/langues";
import { ReglagesScene, type Changee } from "./ReglagesScene";

type Props = {
  visuel: Visuel;
  /** La scène que l'aperçu montre, si on l'a demandée. Sa place dans la page : l'ouverture est la 0. */
  montree?: number;
  montrer: (scene: number) => void;
  apres: (id?: number) => Promise<void>;
};

/** Chaque scène : la toucher la montre dans l'aperçu, « Modifier » ouvre ses réglages sur place. */
export function ScenesVisuel({ visuel: v, montree, montrer, apres }: Props) {
  const [scenes, setScenes] = useState<Changee[]>(() => v.scenes.map((s) => ({ ...s, dessin: s.dessine })));
  const [ouverte, setOuverte] = useState<string>();
  const { message, enCours, agir } = useAction();
  const changees = scenes.filter((s, n) => JSON.stringify(s) !== JSON.stringify({ ...v.scenes[n], dessin: v.scenes[n]!.dessine }));
  const changer = (id: string, x: Partial<Changee>) => setScenes(scenes.map((s) => (s.id === id ? { ...s, ...x } : s)));
  const enregistrer = () => agir(async () => {
    const { id } = await studio.corriger(v.id, changees.map(({ id, modele, images, duree_ms, entree, dessin }) => ({ id, modele, images, duree_ms, entree, dessin })));
    await apres(id);
  });

  return (
    <section aria-labelledby="scenes">
      <h3 id="scenes" className="text-lg titre">{t("Les scènes")}</h3>
      <p className="text-sm text-on-surface-variant">{t("Touche une scène pour la voir dans l'aperçu.")}{" "}{phrase("Il en manque une ? <a>Demande-la à une IA</a>.", { a: (x) => <LienTexte href="#/scenes">{x}</LienTexte> })}</p>
      <ol className="mt-3 space-y-2">
        {scenes.map((s, n) => (
          <Carte en="li" key={s.id} className={montree === n + 1 ? "outline-2 outline-primary" : ""}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:flex-nowrap">
              <button type="button" aria-pressed={montree === n + 1} onClick={() => montrer(n + 1)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 rounded-lg text-left">
                {s.images[0] !== undefined
                  ? <img src={adresseImage(s.images[0], 200)} alt="" loading="lazy" className="size-16 shrink-0 rounded-lg object-cover" />
                  : <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-lg bg-surface-container text-2xl titre">{n + 1}</span>}
                <span className="min-w-0">
                  <span className="block wrap-anywhere">{s.texte}</span>
                  <span className="block text-sm text-on-surface-variant">{nomModele(v, s.modele)} · {Math.round(s.duree_ms / 1000)} s</span>
                </span>
              </button>
              <Bouton onClick={() => { setOuverte(ouverte === s.id ? undefined : s.id); if (ouverte !== s.id) montrer(n + 1); }} aria-expanded={ouverte === s.id} aria-label={ouverte === s.id ? t("Fermer la scène {n}", { n: n + 1 }) : t("Modifier la scène {n}", { n: n + 1 })} genre="cadre" className="ml-auto shrink-0">{ouverte === s.id ? t("Fermer") : t("Modifier")}</Bouton>
            </div>
            {ouverte === s.id && <ReglagesScene scene={s} visuel={v} changer={(x) => changer(s.id, x)} />}
          </Carte>
        ))}
      </ol>
      {changees.length > 0 && (
        <div className="arrive sticky bottom-3 z-10 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-primary bg-surface p-3">
          <Bouton disabled={enCours} onClick={enregistrer}>{t("Appliquer")}</Bouton>
          <Bouton onClick={() => setScenes(v.scenes.map((s) => ({ ...s, dessin: s.dessine })))} genre="discret">{t("Annuler")}</Bouton>
          <p className="text-sm text-on-surface-variant">{t("L'aperçu suivra une fois appliqué.")}</p>
          <p role="status" className="text-sm text-error">{message}</p>
        </div>
      )}
    </section>
  );
}
