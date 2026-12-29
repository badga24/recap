import { CarteChoix } from "@/bibliotheque/CarteChoix";
import { Etiquette, Saisie } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { ChoixModele } from "@/communs/ChoixModele";
import type { Choix } from "@/communs/modeles";
import { phrase, t } from "@/langues";

type Props = { modeles: Choix[]; parIA: boolean; changer: (parIA: boolean) => void; choisi?: Choix; choisir: (cle: string) => void };

/** Qui décide de ce que montre chaque scène : l'app aussitôt, ou une IA. */
export function ChoixMiseEnScene({ modeles, parIA, changer, choisi, choisir }: Props) {
  const prete = modeles.some((c) => c.moteur.pret);
  return (
    <fieldset>
      <legend className="text-lg titre">{t("Qui met en scène ?")}</legend>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <CarteChoix type="radio" name="mise-en-scene" checked={!parIA} onChange={() => changer(false)}>
          <span className="pr-8 font-medium">{t("L'app, tout de suite")}</span>
          <span className="mt-1 text-sm">{t("Elle répartit tes photos elle-même. Rien ne part.")}</span>
        </CarteChoix>
        {prete && (
          <CarteChoix type="radio" name="mise-en-scene" checked={parIA} onChange={() => changer(true)}>
            <span className="pr-8 font-medium">{t("Une IA, en quelques minutes")}</span>
            <span className="mt-1 text-sm">{t("Elle suit l'ambiance de ta signature, et tes indications.")}</span>
          </CarteChoix>
        )}
      </div>
      {!prete && <p className="mt-2 text-sm text-on-surface-variant">{phrase("<a>Relie une IA</a> pour qu'elle suive l'ambiance de ta signature, et tes indications.", { a: (x) => <LienTexte href="#/reglages/ia">{x}</LienTexte> })}</p>}
      {parIA && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <ChoixModele choix={modeles} valeur={choisi?.cle ?? ""} changer={choisir} />
          <Etiquette>{t("Indications, si tu en as")}<Saisie name="indications" maxLength={1000} placeholder={t("Plus de photos, moins de texte…")} /></Etiquette>
        </div>
      )}
      {parIA && choisi?.en_ligne && <p className="mt-3 text-sm text-on-surface-variant">{t("Partent vers {nom} : l'histoire avec des numéros à la place des noms, le format des photos et ce qu'on y voit, et la description de tes scènes. Aucune photo.", { nom: choisi.moteur.nom })}</p>}
    </fieldset>
  );
}
