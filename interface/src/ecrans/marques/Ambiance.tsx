import { useState } from "react";
import type { Moteur } from "@/api/analyse";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Zone } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { ChoixModele } from "@/communs/ChoixModele";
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
};

/** L'ambiance avec ses mots, et l'IA qui en tire un style. Une IA en ligne n'est jamais choisie à sa place. */
export function Ambiance({ texte, ecrire, moteurs, demander, enCours, refus, questions, remplacement, annuler }: Props) {
  const [moteur, setMoteur] = useState(() => moteurs.find((m) => m.pret && !m.en_ligne)?.id ?? 0);
  const choisi = moteurs.find((m) => m.id === moteur);
  const possible = !enCours && moteur > 0 && texte.trim().length >= 5;
  return (
    <Carte>
      <label className="block titre">
        Ou décris l'ambiance avec tes mots
        <Zone value={texte} rows={4} maxLength={3000} onChange={(e) => ecrire(e.target.value)} placeholder="Chaleureux, un peu rétro, des formes rondes. Que ça bouge, mais sans donner le tournis." className="font-sans font-normal" />
      </label>
      {moteurs.some((m) => m.pret) ? (
        <>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1"><ChoixModele nom="IA qui choisit le style" sans="Choisis une IA" moteurs={moteurs} valeur={moteur} changer={setMoteur} /></div>
            <Bouton type="button" disabled={!possible} onClick={() => demander(moteur)} genre="cadre">{enCours ? "Un instant…" : "Demander à l'IA"}</Bouton>
          </div>
          {choisi?.en_ligne && <p className="mt-2 text-sm text-on-surface-variant">Ce texte et tes couleurs partent vers {choisi.nom}, rien d'autre.</p>}
        </>
      ) : (
        <p className="mt-2 text-sm text-on-surface-variant"><LienTexte href="#/reglages/ia">Relie une IA</LienTexte> pour qu'elle en tire un style. Sans elle, choisis-le plus bas.</p>
      )}
      {refus && <p role="alert" className="mt-2 text-sm text-error wrap-anywhere">{refus}</p>}
      <Remplace remplacement={remplacement?.par === "ia" ? remplacement : undefined} annuler={annuler} toutRevoir={possible ? () => demander(moteur, true) : undefined} />
      {questions.length > 0 && (
        <div className="mt-3 text-sm">
          <p>Pour un style plus juste, réponds dans ton texte :</p>
          <ul className="list-disc pl-5">{questions.map((q) => <li key={q}>{q}</li>)}</ul>
        </div>
      )}
    </Carte>
  );
}
