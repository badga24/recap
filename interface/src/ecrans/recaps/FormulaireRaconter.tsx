import { useState, type FormEvent } from "react";
import { travail } from "@/api/analyse";
import { api } from "@/api/evenements";
import { recits, type RecapOuvert, type Ton } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Saisie } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { ChoixModele } from "@/communs/ChoixModele";
import { FenetreTon } from "@/communs/FenetreTon";
import { aQui, enChoix, parDefaut } from "@/communs/modeles";
import { compter, phrase, t } from "@/langues";
import { ChoixCibles } from "./ChoixCibles";
import { ChoixTon } from "./ChoixTon";

type Props = {
  recap: Pick<RecapOuvert, "id" | "histoires">;
  apres: () => Promise<void> | void;
  annuler?: () => void;
  depuis?: { creation: number; personne: number | null; scenes: string[] }; // refaire une version : tout, ou ces scènes
};

/** Choisir qui raconter, le ton et le modèle, puis lancer. */
export function FormulaireRaconter({ recap, apres, annuler, depuis }: Props) {
  const { donnees, erreur, recharger } = useDonnees(async () => {
    const [tons, moteurs, connues] = await Promise.all([recits.tons(), travail.moteurs(), api.personnes()]);
    return { tons, connues, modeles: enChoix(moteurs).filter((c) => c.travaux.includes("raconter")) };
  });
  const possibles = recap.histoires.filter((h) => h.assez);
  const [cibles, setCibles] = useState(depuis ? [depuis.personne] : possibles.filter((h) => !h.versions.some((v) => v.faite)).map((h) => h.personne_id));
  const [idTon, setIdTon] = useState<number>();
  const [fenetre, setFenetre] = useState<{ ton?: Ton }>();
  const [choix, setChoix] = useState<string>();
  const { message, setMessage, enCours, agir } = useAction();
  if (!donnees) return <Alerte reessayer={recharger}>{erreur}</Alerte>;
  const choisi = donnees.modeles.find((c) => c.cle === (choix ?? parDefaut(donnees.modeles, "raconter")));
  const ton = donnees.tons.find((x) => x.id === idTon) ?? donnees.tons[0];

  const lancer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const indications = String(new FormData(evt.currentTarget).get("indications") ?? "").trim() || null;
    if (cibles.length === 0) return setMessage(t("Choisis au moins une histoire."));
    if (!ton) return setMessage(t("Choisis un ton."));
    if (!choisi) return setMessage(t("Choisis un modèle."));
    void agir(async () => {
      await recits.raconter(recap.id, {
        cibles, ...aQui(choisi), guide_id: ton.id, indications,
        ...(depuis && { depuis: depuis.creation, ...(depuis.scenes.length > 0 && { a_refaire: depuis.scenes }) }),
      });
      await apres();
    });
  };

  return (
    <>
      <Carte en="form" onSubmit={lancer} className="space-y-6">
        {!depuis && <ChoixCibles possibles={possibles} connues={donnees.connues} cibles={cibles} changer={setCibles} />}
        <ChoixTon tons={donnees.tons} choisi={ton} choisir={setIdTon} ecrire={(x) => setFenetre({ ton: x })} />
        <div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Etiquette>{t("Indications, si tu en as")}<Saisie name="indications" maxLength={1000} placeholder={t("Plus court, moins moqueur…")} /></Etiquette>
            <ChoixModele choix={donnees.modeles} valeur={choisi?.cle ?? ""} changer={setChoix} />
          </div>
          {!donnees.modeles.some((c) => c.moteur.pret) && (
            <p className="mt-3 text-sm">{phrase("<a>Relie une IA</a> : c'est elle qui écrit les histoires.", { a: (x) => <LienTexte href="#/reglages/ia">{x}</LienTexte> })}</p>
          )}
          {choisi?.en_ligne && (
            <p className="mt-3 text-sm text-on-surface-variant">
              {t("Partent vers {nom} : les faits chiffrés, tes anecdotes et le guide de ton, avec des numéros à la place des noms. Aucune photo.", { nom: choisi.moteur.nom })}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Bouton disabled={enCours}>{enCours ? t("Lancement…") : depuis ? t("Refaire") : cibles.length === 0 ? t("Écrire") : t("Écrire {histoires}", { histoires: compter(cibles.length, "histoire") })}</Bouton>
            {annuler && <Bouton type="button" onClick={annuler} genre="discret">{t("Annuler")}</Bouton>}
            <p role="status" className="text-sm text-error">{message}</p>
          </div>
        </div>
      </Carte>
      {/* Hors du formulaire : la fenêtre a le sien. */}
      {fenetre && (
        <FenetreTon
          ton={fenetre.ton}
          fermer={() => setFenetre(undefined)}
          apres={async (id) => {
            await recharger();
            setIdTon(id);
          }}
        />
      )}
    </>
  );
}
