import { useRef, type FormEvent } from "react";
import { recits, type Ton } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Etiquette, Saisie, Zone } from "@/bibliotheque/Champs";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { t } from "@/langues";
import { composerTon } from "./tons";

type Props = {
  /** Celui qu'on modifie. Sans lui, on en écrit un nouveau. */
  ton?: Ton;
  fermer: () => void;
  /** Une fois enregistré, avant que la fenêtre se ferme. « id » : le ton qui porte ce qu'on vient d'écrire. */
  apres: (id: number) => Promise<void> | void;
};

/** Écrire un ton, ou en modifier un. Celui de l'app ne change pas : ce qu'on enregistre devient un nouveau ton. */
export function FenetreTon({ ton, fermer, apres }: Props) {
  const formulaire = useRef<HTMLFormElement>(null);
  const { message, enCours, agir } = useAction();

  const enregistrer = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = (nom: string) => String(lu.get(nom) ?? "").trim();
    const ecrit = {
      nom: texte("nom"),
      contenu: ton ? texte("contenu") : composerTon({ voix: texte("voix"), regles: texte("regles"), exemple: texte("exemple") }),
    };
    if (await agir(async () => {
      if (ton && !ton.fourni) {
        await recits.modifierTon(ton.id, ecrit);
        await apres(ton.id);
      } else await apres((await recits.ajouterTon(ecrit)).id);
    })) fermer();
  };
  const quitter = () => {
    const touche = [...formulaire.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea") ?? []].some((x) => x.value !== x.defaultValue);
    return !touche || confirm(t("Fermer sans enregistrer tes changements ?"));
  };

  return (
    <Fenetre large titre={ton ? t("Modifier « {nom} »", { nom: ton.nom }) : t("Ton propre ton")} fermer={fermer} quitter={quitter}>
      <form ref={formulaire} onSubmit={enregistrer} className="mt-3">
        {!!ton?.fourni && (
          <p className="mb-4 text-sm text-on-surface-variant">{t("Tes changements seront enregistrés dans un nouveau ton, à toi. « {nom} » reste dans la liste, tel quel.", { nom: ton.nom })}</p>
        )}
        <Etiquette>
          {t("Nom")}
          <Saisie name="nom" required defaultValue={ton && (ton.fourni ? t("{nom} (le mien)", { nom: ton.nom.slice(0, 49) }) : ton.nom)} maxLength={60} placeholder={t("Mamie raconte")} />
        </Etiquette>
        {ton
          ? <Etiquette className="mt-3">{t("Ce que l'IA doit suivre pour raconter")}<Zone name="contenu" required minLength={20} maxLength={30_000} defaultValue={ton.contenu} rows={14} className="text-sm" /></Etiquette>
          : (
            <>
              <Etiquette className="mt-3">{t("Qui raconte, et comment ?")}<Zone name="voix" required minLength={10} maxLength={300} rows={2} placeholder={t("Une grand-mère qui raconte l'année à ses petits-enfants, tendre et un peu de mauvaise foi.")} /></Etiquette>
              <Etiquette className="mt-3">{t("Ce qu'il faut faire, ou éviter (facultatif)")}<Zone name="regles" maxLength={5000} rows={3} placeholder={t("Des phrases courtes. Jamais de gros mots. Toujours finir par un compliment.")} /></Etiquette>
              <Etiquette className="mt-3">{t("Une phrase dans ce ton (facultatif)")}<Saisie name="exemple" maxLength={300} placeholder={t("Mon petit Paul, trois parts de gâteau, et il dit qu'il n'a pas faim.")} /></Etiquette>
            </>
          )}
        <p role="status" className="mt-2 text-sm text-error">{message}</p>
        <div className="mt-2 flex items-center justify-end gap-2">
          <Bouton type="button" onClick={fermer} genre="discret">{t("Annuler")}</Bouton>
          <Bouton disabled={enCours}>{!ton || ton.fourni ? t("Enregistrer mon ton") : t("Enregistrer")}</Bouton>
        </div>
      </form>
    </Fenetre>
  );
}
