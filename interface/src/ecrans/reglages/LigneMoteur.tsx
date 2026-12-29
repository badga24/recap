import { travail, type Moteur } from "@/api/analyse";
import type { Evenement } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Avancement } from "@/bibliotheque/Avancement";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { mo } from "@/communs/textes";
import { t } from "@/langues";
import { secondes, useEssai, verdict } from "./useEssai";

/** Un modèle de l'app : l'installer, le retirer, et savoir s'il est rapide ici. */
export function LigneMoteur({ moteur: m, evenements, apres }: { moteur: Moteur; evenements: Evenement[]; apres: () => Promise<void> }) {
  const { message, enCours, agir } = useAction();
  const essai = useEssai(m, m.modeles[0]!, evenements, apres);
  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    await apres();
  });
  const i = m.installation;
  const rate = message || essai.message || (typeof i?.etat === "string" && i.etat);
  const connu = Object.values(m.travaux).find((ms) => ms !== null);
  const occupe = enCours || essai.enCours;

  return (
    <Carte en="li">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{m.nom}</p>
          <p className="text-sm text-on-surface-variant">
            {i && `${i.role} · ${mo(i.taille)} · `}{m.detail}
            {connu && ` · ${t("{temps} par élément : {verdict}", { temps: secondes(connu), verdict: verdict(connu) })}`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {i && !i.installe && typeof i.etat !== "number" && <Bouton disabled={occupe} onClick={() => faire(() => travail.installer(i.modele))} genre="cadre">{t("Installer")}</Bouton>}
          {essai.essayer && <Bouton disabled={occupe} onClick={essai.essayer} genre="discret">{essai.enCours ? t("Essai…") : t("Essayer")}</Bouton>}
          {i?.installe && <Bouton disabled={occupe} onClick={() => faire(() => travail.desinstaller(i.modele))} genre="discret">{t("Retirer")}</Bouton>}
        </div>
      </div>
      {typeof i?.etat === "number" && <div className="mt-3"><Avancement part={i.etat} nom={t("Installation de {nom}", { nom: m.nom })} /></div>}
      <p role="status" className={`text-sm ${rate ? "text-error" : "text-on-surface-variant"}`}>{rate || essai.resultat}</p>
    </Carte>
  );
}
