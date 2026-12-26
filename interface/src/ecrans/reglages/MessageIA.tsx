import { useRef } from "react";
import type { Moteur } from "@/api/analyse";
import { Bouton } from "@/bibliotheque/Bouton";
import { Liste } from "@/bibliotheque/Champs";
import { IconeEnvoyer } from "@/bibliotheque/Icones";
import { nomDuMoteur } from "@/communs/textes";
import { t } from "@/langues";

type Props = {
  nom: string;
  exemple: string;
  texte: string;
  ecrire: (texte: string) => void;
  moteurs: Moteur[];
  moteur: number;
  choisir: (id: number) => void;
  envoyer: () => void;
  enCours: boolean;
};

/** Un message pour l'IA, avec celle qui répondra juste dessous. Entrée envoie, Maj+Entrée va à la ligne. */
export function MessageIA({ nom, exemple, texte, ecrire, moteurs, moteur, choisir, envoyer, enCours }: Props) {
  const formulaire = useRef<HTMLFormElement>(null);
  const possible = !enCours && moteur > 0 && texte.trim() !== "";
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
        <Liste genre="discrete" aria-label={t("IA qui répond")} value={moteur} disabled={enCours} onChange={(e) => choisir(Number(e.target.value))} className="min-w-0 max-w-full truncate">
          <option value={0}>{t("Choisis une IA")}</option>
          {moteurs.map((m) => <option key={m.id} value={m.id} disabled={!m.pret}>{nomDuMoteur(m)}</option>)}
        </Liste>
        <Bouton disabled={!possible} aria-label={t("Envoyer")} title={t("Envoyer")} className="grid size-10 shrink-0 place-items-center px-0!"><IconeEnvoyer className="size-5" /></Bouton>
      </div>
    </form>
  );
}
