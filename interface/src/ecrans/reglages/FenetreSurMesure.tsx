import { useState, type FormEvent } from "react";
import { api, type FicheSurMesure, type LienSurMesure } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Case, Etiquette, Liste, Saisie, Zone } from "@/bibliotheque/Champs";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { t } from "@/langues";

const VIDE: FicheSurMesure = { libelle: "", regle: "", source: "image", concerne: "personne", precise: "rien", confiance: false };

/** Ajouter ou modifier ce que l'IA doit chercher en plus. Où chercher et quoi préciser ne changent plus une fois que ça a servi. */
export function FenetreSurMesure({ lien, fermer, recharger }: { lien?: LienSurMesure; fermer: () => void; recharger: () => Promise<void> }) {
  const [depart] = useState<FicheSurMesure>(() => {
    if (!lien) return VIDE;
    const { id: _id, servi: _servi, ...fiche } = lien;
    return fiche;
  });
  const [fiche, setFiche] = useState(depart);
  const { message, enCours, agir } = useAction();
  const changer = (x: Partial<FicheSurMesure>) => setFiche({ ...fiche, ...x });
  const fige = lien?.servi ?? false;

  const enregistrer = async (evt: FormEvent) => {
    evt.preventDefault();
    if (await agir(async () => {
      await (lien ? api.modifierSurMesure(lien.id, fiche) : api.ajouterSurMesure(fiche));
      await recharger();
    })) fermer();
  };
  const quitter = () => JSON.stringify(fiche) === JSON.stringify(depart) || confirm(t("Fermer sans enregistrer tes changements ?"));

  return (
    <Fenetre large titre={lien ? t("Modifier « {nom} »", { nom: lien.libelle }) : t("Nouvelle demande")} fermer={fermer} quitter={quitter}>
      <form onSubmit={enregistrer} className="mt-3 space-y-3">
        <div>
          <Etiquette>
            {t("Ce que l'IA doit repérer")}
            <Zone
              required
              maxLength={1000}
              rows={4}
              value={fiche.regle}
              onChange={(e) => changer({ regle: e.target.value })}
              placeholder={t("Un costume complet ou un accessoire évident. Une simple casquette ne compte pas.")}
              aria-describedby="aide-regle"
            />
          </Etiquette>
          <p id="aide-regle" className="text-sm text-on-surface-variant">
            {fige ? t("Si tu changes ce texte, tout sera à chercher de nouveau. Ce que tu as confirmé ou refusé reste.") : t("Dis quand le noter, et quand ne pas le noter. Les prénoms sont cachés à l'IA.")}
          </p>
        </div>
        <fieldset disabled={fige} className="grid gap-3 disabled:opacity-60 sm:grid-cols-3">
          <Etiquette>
            {t("Où chercher")}
            <Liste value={fiche.source} onChange={(e) => changer({ source: e.target.value as FicheSurMesure["source"] })}>
              <option value="image">{t("Sur les photos")}</option>
              <option value="texte">{t("Dans les textes")}</option>
            </Liste>
          </Etiquette>
          <Etiquette>
            {t("Au sujet de")}
            <Liste
              value={fiche.concerne}
              onChange={(e) => {
                const concerne = e.target.value as FicheSurMesure["concerne"];
                changer({ concerne, precise: concerne === "extrait" && fiche.precise === "personne" ? "rien" : fiche.precise });
              }}
            >
              <option value="personne">{t("Une personne")}</option>
              <option value="extrait">{fiche.source === "image" ? t("La photo entière") : t("Le texte entier")}</option>
            </Liste>
          </Etiquette>
          <Etiquette>
            {t("Ce qu'il faut préciser")}
            <Liste value={fiche.precise} onChange={(e) => changer({ precise: e.target.value as FicheSurMesure["precise"] })}>
              <option value="rien">{t("Rien de plus")}</option>
              <option value="texte">{t("Quoi exactement")}</option>
              {fiche.concerne === "personne" && <option value="personne">{t("Avec qui")}</option>}
            </Liste>
          </Etiquette>
        </fieldset>
        {fige && <p className="text-sm text-on-surface-variant">{t("Où chercher et quoi préciser ne changent plus : cette demande a déjà servi.")}</p>}
        <Etiquette>
          {fiche.concerne === "personne" ? t("Le dire en quelques mots, après un prénom")
            : fiche.source === "image" ? t("Le dire en quelques mots, après « l'image »") : t("Le dire en quelques mots, après « le texte »")}
          <Saisie required maxLength={60} autoComplete="off" value={fiche.libelle} onChange={(e) => changer({ libelle: e.target.value })} placeholder={t("porte un déguisement")} />
        </Etiquette>
        <div>
          <Case checked={fiche.confiance} onChange={(e) => changer({ confiance: e.target.checked })} aria-describedby="aide-confiance" className="text-sm">{t("Utiliser sans me demander")}</Case>
          <p id="aide-confiance" className="text-sm text-on-surface-variant">{t("Sinon, tu confirmes chaque trouvaille dans la relecture.")}</p>
        </div>
        <p role="status" className="text-sm text-error">{message}</p>
        <div className="flex items-center justify-end gap-2">
          <Bouton type="button" onClick={fermer} genre="discret">{t("Annuler")}</Bouton>
          <Bouton disabled={enCours}>{lien ? t("Enregistrer") : t("Ajouter")}</Bouton>
        </div>
      </form>
    </Fenetre>
  );
}
