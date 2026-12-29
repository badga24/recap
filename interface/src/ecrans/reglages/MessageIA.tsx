import { useRef } from "react";
import { Bouton } from "@/bibliotheque/Bouton";
import { Liste } from "@/bibliotheque/Champs";
import { IconeEnvoyer } from "@/bibliotheque/Icones";
import { OptionsModeles } from "@/communs/ChoixModele";
import type { Choix } from "@/communs/modeles";
import { t } from "@/langues";

type Props = {
  nom: string;
  exemple: string;
  texte: string;
  ecrire: (texte: string) => void;
  modeles: Choix[];
  modele: string;
  choisir: (cle: string) => void;
  envoyer: () => void;
  enCours: boolean;
};

/** Un message pour l'IA, avec le modèle qui répondra juste dessous. Entrée envoie, Maj+Entrée va à la ligne. */
export function MessageIA({ nom, exemple, texte, ecrire, modeles, modele, choisir, envoyer, enCours }: Props) {
  const formulaire = useRef<HTMLFormElement>(null);
  const possible = !enCours && modele !== "" && texte.trim() !== "";
  return (
    <form
      ref={formulaire}
      onSubmit={(e) => {
        e.preventDefault();
        if (possible) envoyer();
      }}
      className="rounded-lg border border-outline bg-surface focus-within:border-primary"
    >
      <textarea
        aria-label={nom}
        value={enCours ? "" : texte}
        readOnly={enCours}
        rows={2}
        maxLength={1000}
        placeholder={exemple}
        onChange={(e) => ecrire(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          formulaire.current?.requestSubmit();
        }}
        className="block field-sizing-content max-h-48 min-h-16 w-full resize-none rounded-t-lg bg-transparent px-4 pt-3 outline-none"
      />
      <div className="flex items-center justify-between gap-2 p-2">
        <Liste genre="discrete" aria-label={t("Modèle qui répond")} value={modele} disabled={enCours} onChange={(e) => choisir(e.target.value)} className="min-w-0 max-w-full truncate">
          <option value="">{t("Choisis un modèle")}</option>
          <OptionsModeles choix={modeles} />
        </Liste>
        <Bouton disabled={!possible} aria-label={t("Envoyer")} title={t("Envoyer")} className="grid size-10 shrink-0 place-items-center px-0!"><IconeEnvoyer className="size-5" /></Bouton>
      </div>
    </form>
  );
}
