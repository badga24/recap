import { useState } from "react";
import { adresseImage } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { ENTREES, MODELES, studio, type SceneVisuelle, type Visuel } from "@/api/visuels";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Case, Etiquette, Liste, Saisie } from "@/bibliotheque/Champs";
import { compter, t } from "@/langues";

type Props = { visuel: Visuel; montrer: (scene: number) => void; apres: (id?: number) => Promise<void> };
type Changee = SceneVisuelle & { dessin: boolean };

/** Chaque scène : ce qu'elle montre, combien de temps, et comment elle arrive. */
export function ScenesVisuel({ visuel: v, montrer, apres }: Props) {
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
    <section className="mt-8">
      <h3 className="text-lg titre">{t("Les scènes")}</h3>
      <ol className="mt-3 space-y-2">
        {scenes.map((s, n) => (
          <Carte en="li" key={s.id}>
            <div className="flex items-start gap-3">
              {s.images[0] !== undefined && <img src={adresseImage(s.images[0], 200)} alt="" loading="lazy" className="size-14 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="wrap-anywhere">{s.texte}</p>
                <p className="text-sm text-on-surface-variant">{MODELES[s.modele]} · {Math.round(s.duree_ms / 1000)} s</p>
              </div>
            </div>
            <div className="-mx-2 mt-1">
              <Bouton onClick={() => { montrer(n + 1); scrollTo({ top: 0, behavior: "smooth" }); }} genre="discret">{t("Voir")}</Bouton>
              <Bouton onClick={() => setOuverte(ouverte === s.id ? undefined : s.id)} aria-expanded={ouverte === s.id} genre="discret">{t("Modifier")}</Bouton>
            </div>
            {ouverte === s.id && <Reglages scene={s} visuel={v} changer={(x) => changer(s.id, x)} />}
          </Carte>
        ))}
      </ol>
      {changees.length > 0 && (
        <div className="sticky bottom-3 mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-primary bg-surface p-3">
          <Bouton disabled={enCours} onClick={enregistrer}>{t("Appliquer")}</Bouton>
          <Bouton onClick={() => setScenes(v.scenes.map((s) => ({ ...s, dessin: s.dessine })))} genre="discret">{t("Annuler")}</Bouton>
          <p role="status" className="text-sm text-error">{message}</p>
        </div>
      )}
    </section>
  );
}

function Reglages({ scene: s, visuel: v, changer }: { scene: Changee; visuel: Visuel; changer: (x: Partial<Changee>) => void }) {
  const [mini, maxi] = v.bornes[s.modele]!;
  const basculer = (i: number) => {
    if (s.images.includes(i)) return changer({ images: s.images.filter((x) => x !== i) });
    changer({ images: maxi === 1 ? [i] : [...s.images, i].slice(-maxi) });
  };
  return (
    <div className="mt-2 border-t border-outline-variant pt-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Etiquette>
          {t("Présentation")}
          <Liste value={s.modele} onChange={(e) => changer({ modele: e.target.value, images: s.images.slice(0, v.bornes[e.target.value]![1]) })}>
            {s.modeles.filter((m) => v.bornes[m]![0] <= v.images.length).map((m) => <option key={m} value={m}>{MODELES[m]}</option>)}
          </Liste>
        </Etiquette>
        <Etiquette>
          {t("Durée, en secondes")}
          <Saisie type="number" min={3} max={15} value={Math.round(s.duree_ms / 1000)} onChange={(e) => changer({ duree_ms: Math.min(15, Math.max(1, Number(e.target.value))) * 1000 })} />
        </Etiquette>
        <Etiquette>
          {t("Arrivée")}
          <Liste value={s.entree} onChange={(e) => changer({ entree: e.target.value })}>
            {v.entrees.map((x) => <option key={x} value={x}>{ENTREES[x]}</option>)}
          </Liste>
        </Etiquette>
      </div>
      {maxi > 0 && v.images.length > 0 && (
        <fieldset className="mt-3">
          <legend className="text-sm">
            {mini === maxi ? t("Choisis {photos}", { photos: compter(mini, "photo") }) : mini === 0 ? t("Une photo, si tu veux") : t("De {mini} à {maxi} photos", { mini, maxi })} ({t("{n} sur {total}", { n: s.images.length, total: maxi })})
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {v.images.map((i) => (
              <button key={i} aria-pressed={s.images.includes(i)} aria-label={t("Photo {i}", { i })} onClick={() => basculer(i)} className={`overflow-hidden rounded-lg border-2 ${s.images.includes(i) ? "border-primary" : "border-transparent opacity-60"}`}>
                <img src={adresseImage(i, 200)} alt="" loading="lazy" className="size-16 object-cover" />
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {s.dessine && <Case className="mt-3 text-sm" checked={s.dessin} onChange={(e) => changer({ dessin: e.target.checked })}>{t("Garder le dessin")}</Case>}
    </div>
  );
}
