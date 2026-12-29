import type { MarqueGardee } from "@/api/visuels";
import { CarteChoix } from "@/bibliotheque/CarteChoix";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { phrase, t } from "@/langues";
import { VignetteMarque } from "./VignetteMarque";

type Props = { marques: MarqueGardee[]; signature: number | null; choisie: number; choisir: (id: number) => void };

/** La signature que portera le visuel, choisie en la voyant. Les siennes d'abord, puis les modèles de l'app. */
export function ChoixAllure({ marques, signature, choisie, choisir }: Props) {
  const rangees = [...marques].sort((a, b) => Number(b.id === signature) - Number(a.id === signature) || Number(a.fourni) - Number(b.fourni));
  const actuelle = marques.find((m) => m.id === choisie);
  const lien = { a: (x: string) => <LienTexte href={`#/marques/${choisie}`}>{x}</LienTexte> };
  return (
    <fieldset>
      <legend className="text-lg titre">{t("Quelle allure ?")}</legend>
      <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(9rem,45%),1fr))] gap-3">
        {rangees.map((m) => (
          <li key={m.id} className="max-w-48">
            <CarteChoix marge="fine" type="radio" name="allure" checked={m.id === choisie} onChange={() => choisir(m.id)}>
              <VignetteMarque marque={m} />
              <span className="px-1 pt-2 pb-1">
                <span className="line-clamp-2 text-sm/snug font-medium wrap-anywhere">{m.nom}</span>
                <span className="block text-xs">{m.id === signature ? t("Ta signature") : m.fourni ? t("Modèle de l'app") : t("À toi")}</span>
              </span>
            </CarteChoix>
          </li>
        ))}
      </ul>
      {actuelle && (
        <p className="mt-2 text-sm text-on-surface-variant">
          {actuelle.fourni
            ? phrase("<a>Pars de « {nom} »</a> pour créer ta signature : tes couleurs, tes formes, ton ambiance.", lien, { nom: actuelle.nom })
            : phrase("<a>Retoucher « {nom} »</a>", lien, { nom: actuelle.nom })}
        </p>
      )}
    </fieldset>
  );
}
