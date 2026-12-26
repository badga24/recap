import type { Marque } from "@/api/visuels";

/** Un fond fixé (celui d'un modèle, par exemple) cacherait le passage de clair à sombre. */
export const sansFondFixe = ({ fond: _, texte: __, ...reste }: Marque["roles_imposes"]) => reste;

/** Ce que change un réglage choisi à la main. Il est noté dans « verrouilles » : l'IA n'y touche plus, et le dit quand elle répond. */
export const choisir = (m: Marque, nom: string, valeur: string): Partial<Marque> => ({
  reglages: { ...m.reglages, [nom]: valeur },
  verrouilles: [...new Set([...m.verrouilles, nom])],
  ...(nom === "mode" && { roles_imposes: sansFondFixe(m.roles_imposes) }),
});

const SUR_LA_PHOTO = ["formes", "photos", "espace", "matiere", "decors", "texte"];

/** La scène de l'exemple où cette retouche se voit : 0 le titre, 1 la photo, 2 le chiffre. Rien : on reste au titre, prêt à être lancé. */
export const sceneOuVoir = (avant: Marque, x: Partial<Marque>) => {
  const { reglages, roles_imposes } = { ...avant, ...x };
  const change = (nom: string) => reglages[nom] !== avant.reglages[nom];
  // Les scènes alternent les couleurs, et l'ordre dépend de la palette (FONDS, dans lecteur/page.js) : une seule est posée sur le fond.
  if (change("mode") || roles_imposes.fond !== avant.roles_imposes.fond) return { rang: ["vif", "expressif"].includes(reglages.variante!) ? 1 : 2 };
  return SUR_LA_PHOTO.some(change) ? { rang: 1 } : undefined;
};
