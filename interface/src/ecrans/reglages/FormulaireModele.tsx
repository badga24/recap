import { useEffect, useId, useState, type FormEvent } from "react";
import { travail, type Moteur } from "@/api/analyse";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Case, Etiquette, Saisie } from "@/bibliotheque/Champs";
import { t } from "@/langues";

type Props = { moteur: Moteur; apres: () => Promise<void>; fermer: () => void };

/** Ajouter un modèle que l'app ne connaît pas encore. Ollama et LM Studio disent ceux qu'ils ont. */
export function FormulaireModele({ moteur: m, apres, fermer }: Props) {
  const [proposes, setProposes] = useState<string[]>([]);
  const { message, enCours, agir } = useAction();
  const liste = useId();

  useEffect(() => {
    if (m.adresse) travail.modelesProposes(m.adresse).then(setProposes, () => setProposes([]));
  }, [m.adresse]);

  const ajouter = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    void agir(async () => {
      await travail.ajouterModele(m.id, { nom: String(lu.get("nom") ?? "").trim(), images: lu.has("images") });
      await apres();
      fermer();
    });
  };

  return (
    <form onSubmit={ajouter} className="mt-3 space-y-3">
      <Etiquette>
        {t("Nom exact du modèle, tel que {nom} l'écrit", { nom: m.nom })}
        <Saisie name="nom" required autoFocus maxLength={120} list={liste} autoComplete="off" spellCheck={false} />
      </Etiquette>
      <datalist id={liste}>{proposes.filter((p) => m.modeles.every((x) => x.nom !== p)).map((p) => <option key={p} value={p} />)}</datalist>
      <Case className="text-sm" name="images" defaultChecked>{t("Ce modèle sait regarder des images")}</Case>
      <div className="flex items-center gap-2">
        <Bouton disabled={enCours}>{t("Ajouter")}</Bouton>
        <Bouton type="button" onClick={fermer} genre="discret">{t("Annuler")}</Bouton>
      </div>
      <p role="status" className="text-sm text-error empty:hidden">{message}</p>
    </form>
  );
}
