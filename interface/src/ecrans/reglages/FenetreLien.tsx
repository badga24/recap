import { useState, type FormEvent } from "react";
import { api, type LienListe } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Case, Etiquette, Saisie } from "@/bibliotheque/Champs";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { t } from "@/langues";

type Props = { lien: LienListe; fermer: () => void; recharger: () => Promise<void>; preciser: () => void };

/** Un lien livré avec l'app : son nom, et si on le veut. Pour dire quand le noter, le créateur en fait sa version (FenetreSurMesure). */
export function FenetreLien({ lien, fermer, recharger, preciser }: Props) {
  const livre = lien.livre ?? lien.libelle;
  const [nom, setNom] = useState(lien.libelle);
  const [voulu, setVoulu] = useState(!lien.ecarte);
  const { message, enCours, agir } = useAction();
  const propre = nom.trim();
  const change = propre !== lien.libelle || voulu === lien.ecarte;

  const garder = async (x: { libelle: string | null; ecarte: boolean }) => {
    if (await agir(async () => {
      await api.choisirLien(lien.id, x);
      await recharger();
    })) fermer();
  };
  const enregistrer = (e: FormEvent) => {
    e.preventDefault();
    void garder({ libelle: propre === "" || propre === livre ? null : propre, ecarte: !voulu });
  };

  return (
    <Fenetre titre={t("Modifier « {nom} »", { nom: lien.libelle })} fermer={fermer} quitter={() => !change || confirm(t("Fermer sans enregistrer tes changements ?"))}>
      <form onSubmit={enregistrer} className="mt-3 space-y-4">
        <div>
          <Etiquette>
            {t("Nom")}
            <Saisie maxLength={60} autoComplete="off" value={nom} onChange={(e) => setNom(e.target.value)} placeholder={livre} aria-describedby="aide-nom-lien" />
          </Etiquette>
          <p id="aide-nom-lien" className="text-sm text-on-surface-variant wrap-anywhere">
            {t("Le mot employé dans l'app et dans les histoires. L'app cherche toujours « {livre} ».", { livre })}
          </p>
        </div>
        <div>
          <Case checked={voulu} onChange={(e) => setVoulu(e.target.checked)} aria-describedby="aide-voulu" className="text-sm">{t("Le repérer")}</Case>
          <p id="aide-voulu" className="text-sm text-on-surface-variant">{t("Sinon, il n'est plus proposé ni raconté. Ce qui a déjà été trouvé est gardé, et revient si tu le réactives.")}</p>
        </div>
        {lien.fixe
          ? <p className="text-sm text-on-surface-variant">{t("L'app s'en sert pour ses calculs : son sens ne change pas.")}</p>
          : (
            <div>
              <Bouton type="button" genre="cadre" disabled={enCours} onClick={preciser}>{t("Dire quand le noter")}</Bouton>
              <p className="mt-1 text-sm text-on-surface-variant">{t("Avec ta règle, il devient le tien : une IA le cherche de nouveau partout.")}</p>
            </div>
          )}
        <p role="alert" className="text-sm text-error wrap-anywhere">{message}</p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {(lien.ecarte || lien.libelle !== livre) && (
            <Bouton type="button" genre="discret" disabled={enCours} onClick={() => garder({ libelle: null, ecarte: false })} className="mr-auto">{t("Revenir à la version de l'app")}</Bouton>
          )}
          <Bouton type="button" onClick={fermer} genre="discret">{t("Annuler")}</Bouton>
          <Bouton disabled={enCours || !change}>{t("Enregistrer")}</Bouton>
        </div>
      </form>
    </Fenetre>
  );
}
