import { useId, useState } from "react";
import type { Moteur } from "@/api/analyse";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Zone } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { ChoixModele } from "@/communs/ChoixModele";
import { phrase, t } from "@/langues";
import { Remplace, type Remplacement } from "./Remplace";

type Props = {
  texte: string;
  ecrire: (texte: string) => void;
  moteurs: Moteur[];
  demander: (moteur: number, toutRevoir?: boolean) => void;
  enCours: boolean;
  refus: string;
  questions: string[];
  remplacement?: Remplacement;
  annuler: () => void;
  voirModeles: () => void;
};

/** D'où on part : un modèle, ou l'ambiance avec ses mots et l'IA qui en tire un style. Une IA en ligne n'est jamais choisie à sa place. */
export function Ambiance({ texte, ecrire, moteurs, demander, enCours, refus, questions, remplacement, annuler, voirModeles }: Props) {
  const [moteur, setMoteur] = useState(() => moteurs.find((m) => m.pret && !m.en_ligne)?.id ?? 0);
  const champ = useId();
  const possible = !enCours && moteur > 0 && texte.trim().length >= 5;
  return (
    <Carte>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={champ} className="titre">{t("Décris l'ambiance avec tes mots")}</label>
        <Bouton type="button" onClick={voirModeles} genre="cadre">{t("Partir d'un modèle")}</Bouton>
      </div>
      <Zone id={champ} value={texte} rows={3} maxLength={3000} onChange={(e) => ecrire(e.target.value)} placeholder={t("Chaleureux, un peu rétro, des formes rondes. Que ça bouge, mais sans donner le tournis.")} className="mt-2" />
      {moteurs.some((m) => m.pret) ? (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1"><ChoixModele nom={t("IA qui choisit le style")} sans={t("Choisis une IA")} moteurs={moteurs} valeur={moteur} changer={setMoteur} /></div>
          <Bouton type="button" disabled={!possible} onClick={() => demander(moteur)} genre="cadre">{enCours ? t("Un instant…") : t("Demander à l'IA")}</Bouton>
        </div>
      ) : (
        <p className="mt-2 text-sm text-on-surface-variant">{phrase("<a>Relie une IA</a> pour qu'elle en tire un style. Sans elle, choisis-le plus bas.", { a: (x) => <LienTexte href="#/reglages/ia">{x}</LienTexte> })}</p>
      )}
      {refus && <p role="alert" className="mt-2 text-sm text-error wrap-anywhere">{refus}</p>}
      <Remplace remplacement={remplacement} annuler={annuler} toutRevoir={possible ? () => demander(moteur, true) : undefined} />
      {questions.length > 0 && (
        <div className="mt-3 text-sm">
          <p>{t("Pour un style plus juste, réponds dans ton texte :")}</p>
          <ul className="list-disc pl-5">{questions.map((q) => <li key={q}>{q}</li>)}</ul>
        </div>
      )}
    </Carte>
  );
}
