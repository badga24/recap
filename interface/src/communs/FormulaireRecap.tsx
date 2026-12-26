import { useState, type FormEvent } from "react";
import { adresseVignette, type Evenement } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { CartePhoto } from "@/bibliotheque/CartePhoto";
import { Etiquette, Saisie } from "@/bibliotheque/Champs";
import { Coche } from "@/bibliotheque/Coche";
import { t } from "@/langues";
import { dateCourte, periode } from "./textes";

type Props = {
  evenements: Evenement[];
  depart?: { titre: string; evenements: number[] };
  valider: (r: { titre: string; evenements: number[] }) => Promise<unknown>;
  annuler: () => void;
};

/** Un titre et les événements couverts : une seule soirée, ou toute l'année. */
export function FormulaireRecap({ evenements, depart, valider, annuler }: Props) {
  const [choisis, setChoisis] = useState(depart?.evenements ?? (evenements.length === 1 ? [evenements[0]!.id] : []));
  const [titre, setTitre] = useState(depart?.titre ?? "");
  const { message, setMessage, enCours, agir } = useAction();
  // Ceux qui étaient déjà choisis d'abord : plus bas dans la liste, on ne les verrait pas.
  const dAvance = (e: Evenement) => Number(depart?.evenements.includes(e.id) ?? false);
  const ranges = [...evenements].sort((a, b) => dAvance(b) - dAvance(a));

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
        <ul className="-mx-1 mt-1 grid max-h-120 grid-cols-[repeat(auto-fill,minmax(min(11rem,45%),1fr))] gap-3 overflow-y-auto p-1">
          {ranges.map((e) => (
            <li key={e.id}>
              <CartePhoto
                en="label"
                genre="petite"
                photo={e.couverture ? adresseVignette(e.couverture) : undefined}
                sansPhoto={dateCourte(e)}
                titre={e.nom}
                choix={<input type="checkbox" className="mt-0.5 shrink-0" checked={choisis.includes(e.id)} onChange={() => setChoisis(choisis.includes(e.id) ? choisis.filter((x) => x !== e.id) : [...choisis, e.id])} />}
              >
                <span className="mt-0.5 block text-xs">{periode(e)}</span>
                {!e.analyse && <span className="mt-1 block w-fit rounded-full bg-warning-container px-2 py-0.5 text-xs text-on-warning-container">{t("Pas encore analysé")}</span>}
              </CartePhoto>
            </li>
          ))}
        </ul>
        {evenements.some((e) => !e.analyse && choisis.includes(e.id)) && (
          <p role="status" className="mt-2 text-sm text-warning">{t("Un événement pas encore analysé donne peu de choses à raconter. Tu peux créer le récap maintenant et l'analyser ensuite.")}</p>
        )}
      </fieldset>
      <div className="mt-3 flex items-center gap-2">
        <Bouton disabled={enCours}>{t("Enregistrer")}</Bouton>
        <Bouton type="button" onClick={annuler} genre="discret">{t("Annuler")}</Bouton>
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
    </Carte>
  );
}
