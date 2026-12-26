import type { FormEvent } from "react";
import { api, type FichePersonne, type Personne } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Liste, Saisie } from "@/bibliotheque/Champs";
import { nomComplet } from "@/communs/textes";
import { t } from "@/langues";

type Props = {
  personne: Personne;
  /** Celui d'où on l'ouvre : on peut l'en retirer. Sans lui, on est déjà sur sa fiche. */
  evenement?: number;
  apres: () => Promise<void>;
  fermer: () => void;
  /** Quand la personne n'existe plus. Sans lui : comme après un autre changement. */
  supprimee?: () => void;
};

export function FormulairePersonne({ personne: p, evenement, apres, fermer, supprimee }: Props) {
  const { message, setMessage, enCours, agir } = useAction();

  const faire = async (action: () => Promise<unknown>, ensuite?: () => void) => {
    const fait = await agir(async () => {
      await action();
      if (!ensuite) await apres();
    });
    if (fait) (ensuite ?? fermer)();
  };

  const enregistrer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = (nom: string) => String(lu.get(nom) ?? "").trim();
    const surnoms = texte("surnoms").split(",").map((s) => s.trim()).filter(Boolean);
    if (!texte("prenom")) return setMessage(t("Le prénom est vide."));
    if (surnoms.length > 20 || surnoms.some((s) => s.length > 80)) {
      return setMessage(t("20 surnoms au plus, de 80 caractères chacun."));
    }
    void faire(() => api.modifierPersonne(p.id, {
      prenom: texte("prenom"),
      nom: texte("nom") || null,
      accord: (texte("accord") || null) as FichePersonne["accord"],
      surnoms,
    }));
  };

  const supprimer = () => {
    if (!confirm(t("Supprimer {nom} de tous les événements ? Sa fiche et ce qui a été relevé sur cette personne seront perdus. Les anecdotes de l'événement restent, sans son nom à côté.", { nom: nomComplet(p) }))) return;
    void faire(() => api.supprimerPersonne(p.id), supprimee);
  };

  return (
    <Carte en="form" onSubmit={enregistrer} noValidate aria-label={t("Fiche de {nom}", { nom: nomComplet(p) })} className="mt-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Etiquette>
          {t("Prénom")}
          <Saisie name="prenom" defaultValue={p.prenom} maxLength={80} autoComplete="off" />
        </Etiquette>
        <Etiquette>
          {t("Nom (facultatif)")}
          <Saisie name="nom" defaultValue={p.nom ?? ""} maxLength={80} autoComplete="off" />
        </Etiquette>
        <Etiquette>
          {t("Surnoms, séparés par des virgules")}
          <Saisie name="surnoms" defaultValue={p.surnoms.join(", ")} autoComplete="off" />
        </Etiquette>
        <Etiquette>
          {t("Accord dans les textes")}
          <Liste name="accord" defaultValue={p.accord ?? ""}>
            <option value="">{t("Tournures neutres")}</option>
            <option value="feminin">{t("Féminin : tu es arrivée")}</option>
            <option value="masculin">{t("Masculin : tu es arrivé")}</option>
          </Liste>
        </Etiquette>
      </div>
      <p className="mt-2 text-xs text-on-surface-variant">{t("Les surnoms servent à reconnaître la personne dans les textes, et à cacher son nom aux modèles.")}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Bouton disabled={enCours}>{t("Enregistrer")}</Bouton>
        <Bouton type="button" onClick={fermer} genre="discret">{t("Annuler")}</Bouton>
        {evenement !== undefined && <Bouton en="a" href={`#/personnes/${p.id}`} genre="discret">{t("Voir sa fiche")}</Bouton>}
        <span className="grow" />
        {evenement !== undefined && (
          <Bouton type="button" disabled={enCours} onClick={() => faire(() => api.desinscrire(evenement, p.id))} genre="discret">
            {t("Retirer de l'événement")}
          </Bouton>
        )}
        <Bouton type="button" disabled={enCours} onClick={supprimer} genre="discret">{t("Supprimer")}</Bouton>
      </div>
      <p role="status" className="mt-1 text-sm text-error">{message}</p>
    </Carte>
  );
}
