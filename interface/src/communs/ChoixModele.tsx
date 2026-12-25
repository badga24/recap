import { champ } from "@/bibliotheque/styles";
import type { Moteur } from "@/donnees/analyse";

type Props = { moteurs: Moteur[]; valeur: number; changer: (id: number) => void; sans?: string; nom?: string };

/** Le modèle qui fera le travail. « sans » : ce qu'on dit quand l'app s'en passe. */
export function ChoixModele({ moteurs, valeur, changer, sans = "À choisir", nom = "Modèle" }: Props) {
  return (
    <label className="block text-sm">
      {nom}
      <select value={valeur} onChange={(e) => changer(Number(e.target.value))} className={champ}>
        <option value={0}>{sans}</option>
        {moteurs.map((m) => <option key={m.id} value={m.id} disabled={!m.pret}>{m.nom}{m.en_ligne ? " (en ligne)" : ""}{m.pret ? "" : ` : ${m.detail.toLowerCase()}`}</option>)}
      </select>
    </label>
  );
}
