import type { Ton } from "@/api/recaps";
import { CarteChoix } from "@/bibliotheque/CarteChoix";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { useNaissances } from "@/bibliotheque/mouvement";
import { IconePlus } from "@/bibliotheque/Icones";
import { Tuile } from "@/bibliotheque/Tuile";
import { enUnePhrase, exempleDe } from "@/communs/tons";
import { phrase, t } from "@/langues";

type Props = {
  tons: Ton[];
  choisi?: Ton;
  choisir: (id: number) => void;
  /** Ouvre la fenêtre d'un ton : celui-là, ou un nouveau. */
  ecrire: (ton?: Ton) => void;
};

/** La voix qui racontera. Chaque ton se présente et donne une phrase à lui : c'est souvent ici qu'on les découvre. */
export function ChoixTon({ tons, choisi, choisir, ecrire }: Props) {
  const naissance = useNaissances(tons.map((x) => x.id));
  return (
    <fieldset>
      <legend className="text-lg titre">{t("Sur quel ton ?")}</legend>
      <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tons.map((x) => {
          const [voix, exemple] = [enUnePhrase(x.contenu), exempleDe(x.contenu)];
          return (
            <li key={x.id} {...naissance(x.id)}>
              <CarteChoix type="radio" name="ton" checked={x.id === choisi?.id} onChange={() => choisir(x.id)}>
                <span className="pr-8 text-lg/snug titre wrap-anywhere">{x.nom}</span>
                {voix && <span className="mt-1 line-clamp-3 text-sm wrap-anywhere first-letter:uppercase">{voix}</span>}
                {exemple && <span className="mt-auto pt-3"><span className="line-clamp-6 border-l-2 border-current pl-3 text-sm italic wrap-anywhere">{t("« {texte} »", { texte: exemple })}</span></span>}
              </CarteChoix>
            </li>
          );
        })}
        <li><Tuile type="button" genre="debout" Icone={IconePlus} titre={t("Écrire ton propre ton")} detail={t("Dis qui raconte, et comment. Il restera là pour tes prochains récaps.")} aria-haspopup="dialog" onClick={() => ecrire()} /></li>
      </ul>
      {choisi && (
        <p className="mt-2 text-sm text-on-surface-variant">
          {phrase("Presque ça ? <a>Modifie « {nom} »</a> pour ton groupe.", { a: (x) => <LienTexte en="button" type="button" aria-haspopup="dialog" onClick={() => ecrire(choisi)}>{x}</LienTexte> }, { nom: choisi.nom })}
        </p>
      )}
    </fieldset>
  );
}
