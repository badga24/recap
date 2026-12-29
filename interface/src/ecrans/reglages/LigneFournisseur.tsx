import { useState } from "react";
import { travail, type Modele, type Moteur } from "@/api/analyse";
import type { Evenement } from "@/api/evenements";
import { aDistance } from "@/api/programme";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { animer } from "@/bibliotheque/mouvement";
import { t } from "@/langues";
import { FormulaireModele } from "./FormulaireModele";
import { useEssai } from "./useEssai";

type Props = { moteur: Moteur; evenements: Evenement[]; apres: () => Promise<void> };

/** Une IA reliée et ses modèles. Claude Code et Claude avec une clé sont deux fournisseurs : chacun a sa liste. */
export function LigneFournisseur({ moteur: m, evenements, apres }: Props) {
  const [ajout, setAjout] = useState(false);
  const { message, enCours, agir } = useAction();
  const retirer = () => confirm(t("Retirer {nom} et effacer sa clé ?", { nom: m.nom })) && void agir(async () => {
    await travail.retirerService(m.id);
    await apres();
  });

  return (
    <Carte en="li">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{m.nom}</p>
          <p className="text-sm text-on-surface-variant">{m.genre === "commande" ? t("Installé sur cet ordinateur") : m.detail}</p>
        </div>
        {m.genre === "api" && !aDistance() && <Bouton disabled={enCours} onClick={retirer} genre="discret">{t("Retirer")}</Bouton>}
      </div>
      <p role="status" className="text-sm text-error empty:hidden">{message}</p>
      <ul aria-label={t("Modèles de {nom}", { nom: m.nom })} className="mt-3 divide-y divide-outline-variant border-t border-outline-variant">
        {m.modeles.map((x) => <LigneModele key={x.nom} moteur={m} modele={x} evenements={evenements} apres={apres} />)}
        {m.modeles.length === 0 && <li className="py-2 text-sm">{t("Ajoute un modèle pour t'en servir.")}</li>}
      </ul>
      {!aDistance() && (ajout
        ? <FormulaireModele moteur={m} apres={apres} fermer={() => animer(() => setAjout(false))} />
        : <Bouton onClick={() => animer(() => setAjout(true))} genre="discret" className="mt-1 -ml-3">{t("Ajouter un modèle")}</Bouton>)}
    </Carte>
  );
}

function LigneModele({ moteur: m, modele: x, evenements, apres }: Props & { modele: Modele }) {
  const { message, enCours, agir } = useAction();
  const essai = useEssai(m, x, evenements, apres);
  const retirer = () => agir(async () => {
    await travail.retirerModele(m.id, x.nom!);
    await apres();
  });
  const details = [
    x.libelle !== x.nom && x.nom,
    !x.images && t("Sans les photos"),
    x.en_ligne && m.adresse?.startsWith("http://") && t("En ligne"), // Ollama est ici (http), mais ce modèle-là est chez eux
  ].filter(Boolean).join(" · ");
  const rate = message || essai.message;

  return (
    <li className="py-1">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-2">
        <p className="min-w-0 text-sm wrap-anywhere">{x.libelle}{details && <span className="text-on-surface-variant"> · {details}</span>}</p>
        <div className="flex items-center gap-1">
          {essai.essayer && <Bouton disabled={essai.enCours} onClick={essai.essayer} aria-label={t("Essayer {nom}", { nom: x.libelle })} genre="discret">{essai.enCours ? t("Essai…") : t("Essayer")}</Bouton>}
          {x.ajoute && !aDistance() && <Bouton disabled={enCours} onClick={retirer} aria-label={t("Retirer {nom}", { nom: x.libelle })} genre="discret">{t("Retirer")}</Bouton>}
        </div>
      </div>
      <p role="status" className={`text-sm empty:hidden ${rate ? "text-error" : "text-on-surface-variant"}`}>{rate || essai.resultat}</p>
    </li>
  );
}
