import { useRef, type FormEvent } from "react";
import { recits, type Ton } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Etiquette, Saisie, Zone } from "@/bibliotheque/Champs";
import { Fenetre } from "@/bibliotheque/Fenetre";

/** Modifier un ton. Celui de l'app ne change pas : ce qu'on enregistre devient un nouveau ton. */
export function FenetreTon({ ton, fermer, recharger }: { ton: Ton; fermer: () => void; recharger: () => Promise<void> }) {
  const formulaire = useRef<HTMLFormElement>(null);
  const { message, enCours, agir } = useAction();

  const enregistrer = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const t = { nom: String(lu.get("nom") ?? "").trim(), contenu: String(lu.get("contenu") ?? "").trim() };
    if (await agir(async () => {
      await (ton.fourni ? recits.ajouterTon(t) : recits.modifierTon(ton.id, t));
      await recharger();
    })) fermer();
  };
  const quitter = () => {
    const touche = [...formulaire.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea") ?? []].some((x) => x.value !== x.defaultValue);
    return !touche || confirm("Fermer sans enregistrer tes changements ?");
  };

  return (
    <Fenetre large titre={`Modifier « ${ton.nom} »`} fermer={fermer} quitter={quitter}>
      <form ref={formulaire} onSubmit={enregistrer} className="mt-3">
        {!!ton.fourni && (
          <p className="mb-4 text-sm text-on-surface-variant">Tes changements seront enregistrés dans un nouveau ton, à toi. « {ton.nom} » reste dans la liste, tel quel.</p>
        )}
        <Etiquette>Nom<Saisie name="nom" required defaultValue={ton.fourni ? `${ton.nom.slice(0, 49)} (le mien)` : ton.nom} maxLength={60} /></Etiquette>
        <Etiquette className="mt-3">Ce que l'IA doit suivre pour raconter<Zone name="contenu" required minLength={20} maxLength={30_000} defaultValue={ton.contenu} rows={14} className="text-sm" /></Etiquette>
        <p role="status" className="mt-2 text-sm text-error">{message}</p>
        <div className="mt-2 flex items-center justify-end gap-2">
          <Bouton type="button" onClick={fermer} genre="discret">Annuler</Bouton>
          <Bouton disabled={enCours}>{ton.fourni ? "Enregistrer mon ton" : "Enregistrer"}</Bouton>
        </div>
      </form>
    </Fenetre>
  );
}
