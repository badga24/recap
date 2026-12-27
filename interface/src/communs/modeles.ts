import type { Moteur } from "@/api/analyse";
import { t } from "@/langues";

/** Ce qu'on choisit pour un travail : un modèle, chez un fournisseur. Un modèle de l'app, ou une IA reliée par MCP, n'a pas de liste : « modele » est vide. */
export type Choix = {
  cle: string;
  moteur: Moteur;
  modele: string | null;
  nom: string;
  en_ligne: boolean;
  travaux: string[];
  defaut_pour: string[];
};

/** Tous les modèles qu'on peut choisir. Le même modèle chez deux fournisseurs prend le nom du sien : la liste fermée ne montre que lui. */
export function enChoix(moteurs: Moteur[]): Choix[] {
  const tous = moteurs.flatMap((m) => m.modeles.map((x) => ({ m, x })));
  return tous.map(({ m, x }) => {
    const partage = tous.some((y) => y.m.id !== m.id && y.x.libelle === x.libelle);
    const nom = partage ? `${x.libelle} · ${m.nom}` : x.libelle;
    const seulEnLigne = x.en_ligne && m.genre !== "commande" && (x.nom === null || m.modeles.some((y) => !y.en_ligne));
    return {
      cle: `${m.id}/${x.nom ?? ""}`, moteur: m, modele: x.nom, nom: seulEnLigne ? t("{nom} (en ligne)", { nom }) : nom,
      en_ligne: x.en_ligne, travaux: x.travaux, defaut_pour: x.defaut_pour,
    };
  });
}

/** Le modèle proposé d'avance pour un travail : le dernier utilisé. Vide : au créateur de choisir. */
export const parDefaut = (choix: Choix[], travail: string) => choix.find((c) => c.defaut_pour.includes(travail))?.cle ?? "";

/** Ce que le serveur attend pour savoir à qui confier un travail. */
export const aQui = (c: Choix) => ({ moteur_id: c.moteur.id, modele: c.modele });

/** Le nom d'un modèle tel qu'on l'affiche. Un modèle qui n'est plus dans la liste garde son nom exact. */
export const libelleDe = (moteurs: Moteur[], fournisseur: string, modele: string) =>
  moteurs.find((m) => m.nom === fournisseur)?.modeles.find((x) => x.nom === modele)?.libelle ?? modele;
