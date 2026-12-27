import { useState, type FormEvent } from "react";
import { travail } from "@/api/analyse";
import { recits, type RecapOuvert } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { useDonnees } from "@/api/useDonnees";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Case, Etiquette, Liste, Saisie } from "@/bibliotheque/Champs";
import { ChoixModele } from "@/communs/ChoixModele";
import { aQui, enChoix, parDefaut } from "@/communs/modeles";
import { t } from "@/langues";

type Props = {
  recap: Pick<RecapOuvert, "id" | "histoires">;
  apres: () => Promise<void> | void;
  depuis?: { creation: number; personne: number | null; scenes: string[] }; // refaire une version : tout, ou ces scènes
};

/** Choisir qui raconter, le ton et le modèle, puis lancer. */
export function FormulaireRaconter({ recap, apres, depuis }: Props) {
  const { donnees } = useDonnees(async () => {
    const [tons, moteurs] = await Promise.all([recits.tons(), travail.moteurs()]);
    return { tons, modeles: enChoix(moteurs).filter((c) => c.travaux.includes("raconter")) };
  });
  const possibles = recap.histoires.filter((h) => h.assez);
  const [cibles, setCibles] = useState(depuis ? [depuis.personne] : possibles.filter((h) => !h.versions.some((v) => v.faite)).map((h) => h.personne_id));
  const [choix, setChoix] = useState<string>();
  const { message, setMessage, enCours, agir } = useAction();
  if (!donnees) return null;
  const choisi = donnees.modeles.find((c) => c.cle === (choix ?? parDefaut(donnees.modeles, "raconter")));

  const lancer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = (n: string) => String(lu.get(n) ?? "").trim() || null;
    if (cibles.length === 0) return setMessage(t("Choisis au moins une histoire."));
    if (!choisi) return setMessage(t("Choisis un modèle."));
    void agir(async () => {
      await recits.raconter(recap.id, {
        cibles, ...aQui(choisi), guide_id: Number(lu.get("ton")), indications: texte("indications"),
        ...(depuis && { depuis: depuis.creation, ...(depuis.scenes.length > 0 && { a_refaire: depuis.scenes }) }),
      });
      await apres();
    });
  };
  const basculer = (p: number | null) => setCibles(cibles.includes(p) ? cibles.filter((x) => x !== p) : [...cibles, p]);

  return (
    <Carte en="form" onSubmit={lancer}>
      {!depuis && (
        <fieldset>
          <legend className="titre">{t("Écrire les histoires")}</legend>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
            {possibles.map((h) => (
              <Case key={h.personne_id ?? 0} className="py-1" checked={cibles.includes(h.personne_id)} onChange={() => basculer(h.personne_id)}>{h.nom}</Case>
            ))}
          </div>
        </fieldset>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Etiquette>{t("Ton")}<Liste name="ton">{donnees.tons.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}</Liste></Etiquette>
        <ChoixModele choix={donnees.modeles} valeur={choisi?.cle ?? ""} changer={setChoix} />
      </div>
      <Etiquette className="mt-3">{t("Indications, si tu en as")}<Saisie name="indications" maxLength={1000} placeholder={t("Plus court, moins moqueur…")} /></Etiquette>
      {choisi?.en_ligne && (
        <p className="mt-3 text-sm text-on-surface-variant">
          {t("Partent vers {nom} : les faits chiffrés, tes anecdotes et le guide de ton, avec des numéros à la place des noms. Aucune photo.", { nom: choisi.moteur.nom })}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Bouton disabled={enCours}>{enCours ? t("Lancement…") : depuis ? t("Refaire") : t("Écrire")}</Bouton>
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
    </Carte>
  );
}
