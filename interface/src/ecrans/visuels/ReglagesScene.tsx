import { adresseImage } from "@/api/evenements";
import { ENTREES, nomModele, type SceneVisuelle, type Visuel } from "@/api/visuels";
import { CarteChoix } from "@/bibliotheque/CarteChoix";
import { Case } from "@/bibliotheque/Champs";
import { Pastille } from "@/bibliotheque/Pastille";
import { compter, t } from "@/langues";
import { Schema } from "./Schema";

export type Changee = SceneVisuelle & { dessin: boolean };
type Props = { scene: Changee; visuel: Visuel; changer: (x: Partial<Changee>) => void };

const [COURTE, LONGUE] = [3, 15];

/** Ce qu'une scène montre, et comment : tout se choisit en le voyant. */
export function ReglagesScene({ scene: s, visuel: v, changer }: Props) {
  const [mini, maxi] = v.bornes[s.modele]!;
  const secondes = Math.round(s.duree_ms / 1000);
  const basculer = (i: number) => {
    if (s.images.includes(i)) return changer({ images: s.images.filter((x) => x !== i) });
    changer({ images: maxi === 1 ? [i] : [...s.images, i].slice(-maxi) });
  };
  return (
    <div className="mt-4 space-y-5 border-t border-outline-variant pt-4">
      <fieldset>
        <legend className="text-sm font-medium">{t("Présentation")}</legend>
        <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
          {s.modeles.filter((m) => v.bornes[m]![0] <= v.images.length).map((m) => (
            <li key={m}>
              <CarteChoix marge="fine" type="radio" name={`presentation-${s.id}`} className="items-center gap-2 text-center" checked={m === s.modele} onChange={() => changer({ modele: m, images: s.images.slice(0, v.bornes[m]![1]) })}>
                <Schema modele={m} />
                <span className="text-xs wrap-anywhere">{nomModele(v, m)}</span>
              </CarteChoix>
            </li>
          ))}
        </ul>
      </fieldset>
      {maxi > 0 && v.images.length > 0 && (
        <fieldset>
          <legend className="text-sm font-medium">
            {mini === maxi ? t("Choisis {photos}", { photos: compter(mini, "photo") }) : mini === 0 ? t("Une photo, si tu veux") : t("De {mini} à {maxi} photos", { mini, maxi })} ({t("{n} sur {total}", { n: s.images.length, total: maxi })})
          </legend>
          <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
            {v.images.map((i, n) => (
              <li key={i}>
                <CarteChoix marge="fine" aria-label={t("Photo {i}", { i: n + 1 })} checked={s.images.includes(i)} onChange={() => basculer(i)}>
                  <img src={adresseImage(i, 200)} alt="" loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                </CarteChoix>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          {t("Durée : {n} s", { n: secondes })}
          <input type="range" min={COURTE} max={LONGUE} value={secondes} onChange={(e) => changer({ duree_ms: Number(e.target.value) * 1000 })} className="mt-3 block w-full max-w-64 cursor-pointer" />
        </label>
        <div role="group" aria-label={t("Arrivée")}>
          <p className="text-sm font-medium">{t("Arrivée")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {v.entrees.map((x) => <Pastille key={x} type="button" aria-pressed={x === s.entree} etat={x === s.entree ? "cochee" : "libre"} onClick={() => changer({ entree: x })}>{ENTREES[x]}</Pastille>)}
          </div>
        </div>
      </div>
      {s.dessine && <Case className="text-sm" checked={s.dessin} onChange={(e) => changer({ dessin: e.target.checked })}>{t("Garder le dessin")}</Case>}
    </div>
  );
}
