import { useState, type FormEvent } from "react";
import { adresseVignette, type Evenement } from "@/api/evenements";
import type { FicheRecap } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { CartePhoto } from "@/bibliotheque/CartePhoto";
import { Etiquette, Saisie, Zone } from "@/bibliotheque/Champs";
import { Coche } from "@/bibliotheque/Coche";
import { dateCourte, periode } from "@/communs/textes";
import { t } from "@/langues";

type Props = {
  evenements: Evenement[];
  depart?: FicheRecap;
  valider: (r: FicheRecap) => Promise<unknown>;
  annuler: () => void;
};

const SUJETS_MAX = 30;

/** Un titre, ce que les histoires doivent taire, puis les événements couverts : une seule soirée, ou toute l'année. */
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
    const a_taire = String(new FormData(evt.currentTarget).get("a_taire") ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
    if (a_taire.length > SUJETS_MAX) return setMessage(t("{n} sujets à taire au plus.", { n: SUJETS_MAX }));
    void agir(() => valider({ titre: titre.trim(), evenements: choisis, a_taire }));
  };

  return (
    <form onSubmit={envoyer} noValidate>
      <Etiquette className="max-w-2xl">{t("Titre")} <Coche faite={titre.trim() !== ""} /><Saisie value={titre} data-voyage="nouveau" onChange={(e) => setTitre(e.target.value)} autoFocus maxLength={120} placeholder={t("Notre année 2026")} /></Etiquette>
      <Etiquette className="mt-4 max-w-2xl">
        {t("Ce qu'il ne faut pas dire (facultatif)")}
        <Zone name="a_taire" rows={2} maxLength={500} defaultValue={depart?.a_taire.join("\n")} placeholder={t("Le retard de Karim")} aria-describedby="a-taire" />
      </Etiquette>
      <p id="a-taire" className="mt-1 text-xs text-on-surface-variant">{t("Un sujet par ligne. Les histoires de ce récap l'éviteront, quel que soit le ton choisi.")}</p>
      <fieldset className="mt-5">
        <legend className="text-sm">{t("Événements racontés")} <Coche faite={choisis.length > 0} /></legend>
        <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(11rem,45%),1fr))] gap-3">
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
      </fieldset>
      {/* Reste à l'écran quand on descend : la grille peut être longue. */}
      <div className="sticky bottom-0 z-10 mt-3 bg-surface py-3">
        {evenements.some((e) => !e.analyse && choisis.includes(e.id)) && (
          <p role="status" className="mb-2 text-sm text-warning">{t("Un événement pas encore analysé donne peu de choses à raconter. Tu peux créer le récap maintenant et l'analyser ensuite.")}</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Bouton disabled={enCours}>{t("Enregistrer")}</Bouton>
          <Bouton type="button" onClick={annuler} genre="discret">{t("Annuler")}</Bouton>
          <p role="status" className="text-sm text-error">{message}</p>
        </div>
      </div>
    </form>
  );
}
