import type { Moteur } from "@/api/analyse";
import { Etiquette, Liste } from "@/bibliotheque/Champs";
import { t } from "@/langues";
import { nomDuMoteur } from "./textes";

/** Le modèle proposé d'avance pour un travail : le dernier utilisé. 0 : au créateur de choisir. */
export const parDefaut = (moteurs: Moteur[], travail: string) => moteurs.find((m) => m.defaut_pour.includes(travail))?.id ?? 0;

type Props = { moteurs: Moteur[]; valeur: number; changer: (id: number) => void; sans?: string; nom?: string };

/** Le modèle qui fera le travail. « sans » : ce qu'on dit quand l'app s'en passe. */
export function ChoixModele({ moteurs, valeur, changer, sans = t("À choisir"), nom = t("Modèle") }: Props) {
  return (
    <Etiquette>
      {nom}
      <Liste value={valeur} onChange={(e) => changer(Number(e.target.value))}>
        <option value={0}>{sans}</option>
        {moteurs.map((m) => <option key={m.id} value={m.id} disabled={!m.pret}>{nomDuMoteur(m)}</option>)}
      </Liste>
    </Etiquette>
  );
}
