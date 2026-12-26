import type { Marque } from "@/api/visuels";
import { t } from "@/langues";

/** Un fond fixé (celui d'un modèle, par exemple) cacherait le passage de clair à sombre. */
export const sansFondFixe = ({ fond: _, texte: __, ...reste }: Marque["roles_imposes"]) => reste;

/** Ce que change un réglage choisi à la main. Il est noté dans « verrouilles » : l'IA n'y touche plus, et le dit quand elle répond. */
export const choisir = (m: Marque, nom: string, valeur: string): Partial<Marque> => ({
  reglages: { ...m.reglages, [nom]: valeur },
  verrouilles: [...new Set([...m.verrouilles, nom])],
  ...(nom === "mode" && { roles_imposes: sansFondFixe(m.roles_imposes) }),
});

/** Un style a son aperçu, et ses choix juste dessous. « aussi » : les autres réglages qui s'y voient. */
export type Style = { id: "titres" | "photos" | "formes" | "mouvement"; titre: string; choix: string[]; aussi: string[] };

/** Ce qui se voit partout : à choisir avant les styles. Le fond et la palette sont avec les couleurs. */
export const COMMUNS = ["texte", "espace", "matiere"];
export const STYLES: Style[] = [
  { id: "titres", titre: t("Aperçu des titres"), choix: ["titres"], aussi: [...COMMUNS, "variante", "formes", "decors"] },
  { id: "photos", titre: t("Aperçu des photos"), choix: ["photos"], aussi: [...COMMUNS, "variante", "formes", "decors"] },
  { id: "formes", titre: t("Aperçu des formes et des décors"), choix: ["formes", "decors"], aussi: [...COMMUNS, "variante", "titres"] }, // sans « photos » : un tirage papier cache la forme
  { id: "mouvement", titre: t("Aperçu du mouvement"), choix: ["mouvement", "rythme", "courbe"], aussi: [...COMMUNS, "variante", "titres", "formes", "decors"] },
];
