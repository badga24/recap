import { useState, type FormEvent } from "react";
import type { Evenement } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Case, Etiquette, Saisie } from "@/bibliotheque/Champs";
import { Coche } from "@/bibliotheque/Coche";
import { t } from "@/langues";

type Props = {
  evenements: Pick<Evenement, "id" | "nom">[];
  depart?: { titre: string; evenements: number[] };
  valider: (r: { titre: string; evenements: number[] }) => Promise<unknown>;
  annuler: () => void;
};

/** Un titre et les événements couverts : une seule soirée, ou toute l'année. */
export function FormulaireRecap({ evenements, depart, valider, annuler }: Props) {
  const [choisis, setChoisis] = useState(depart?.evenements ?? (evenements.length === 1 ? [evenements[0]!.id] : []));
  const [titre, setTitre] = useState(depart?.titre ?? "");
  const { message, setMessage, enCours, agir } = useAction();

  const envoyer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    if (!titre.trim()) return setMessage(t("Donne un titre au récap."));
    if (choisis.length === 0) return setMessage(t("Choisis au moins un événement."));
    void agir(() => valider({ titre: titre.trim(), evenements: choisis }));
  };

  return (
    <Carte en="form" onSubmit={envoyer} noValidate className="mt-3">
      <Etiquette>{t("Titre")} <Coche faite={titre.trim() !== ""} /><Saisie value={titre} data-voyage="nouveau" onChange={(e) => setTitre(e.target.value)} autoFocus maxLength={120} placeholder={t("Notre année 2026")} /></Etiquette>
      <fieldset className="mt-3">
        <legend className="text-sm">{t("Événements racontés")} <Coche faite={choisis.length > 0} /></legend>
        <div className="mt-1 max-h-60 overflow-y-auto">
          {evenements.map((e) => (
            <Case key={e.id} className="py-1" checked={choisis.includes(e.id)} onChange={() => setChoisis(choisis.includes(e.id) ? choisis.filter((x) => x !== e.id) : [...choisis, e.id])}><span className="wrap-anywhere">{e.nom}</span></Case>
          ))}
        </div>
      </fieldset>
      <div className="mt-3 flex items-center gap-2">
        <Bouton disabled={enCours}>{t("Enregistrer")}</Bouton>
        <Bouton type="button" onClick={annuler} genre="discret">{t("Annuler")}</Bouton>
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
    </Carte>
  );
}
