import type { Moteur } from "@/api/analyse";
import { Etiquette, Liste } from "@/bibliotheque/Champs";
import { t } from "@/langues";
import type { Choix } from "./modeles";

/** Les <option> d'une liste de modèles, rangées par fournisseur. Un fournisseur qui n'est pas prêt dit ce qu'il lui manque. */
export function OptionsModeles({ choix }: { choix: Choix[] }) {
  const fournisseurs = [...new Map(choix.map((c) => [c.moteur.id, c.moteur])).values()];
  return fournisseurs.map((m) => {
    const siens = choix.filter((c) => c.moteur.id === m.id);
    const options = siens.map((c) => <option key={c.cle} value={c.cle} disabled={!m.pret}>{c.nom}</option>);
    return siens[0]!.modele === null ? options : <optgroup key={m.id} label={nomDuFournisseur(m)}>{options}</optgroup>;
  });
}

/** Claude Code ou Codex sont installés ici : « en ligne » ferait croire le contraire. Ce qu'ils reçoivent est écrit dans « Tes données ». */
const nomDuFournisseur = (m: Moteur) => {
  const nom = m.genre !== "commande" && m.modeles.every((x) => x.en_ligne) ? t("{nom} (en ligne)", { nom: m.nom }) : m.nom;
  return m.pret ? nom : t("{nom} : {etat}", { nom, etat: m.detail.toLowerCase() });
};

type Props = { choix: Choix[]; valeur: string; changer: (cle: string) => void; sans?: string; nom?: string };

/** Le modèle qui fera le travail. « sans » : ce qu'on dit quand l'app s'en passe. */
export function ChoixModele({ choix, valeur, changer, sans = t("À choisir"), nom = t("Modèle") }: Props) {
  return (
    <Etiquette>
      {nom}
      <Liste value={valeur} onChange={(e) => changer(e.target.value)}>
        <option value="">{sans}</option>
        <OptionsModeles choix={choix} />
      </Liste>
    </Etiquette>
  );
}
