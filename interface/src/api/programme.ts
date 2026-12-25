import { appeler, envoyer } from "./client";

export type Etat = { version: string; types_de_lien: number; donnees: string };

export const programme = {
  etat: () => appeler<Etat>("etat"),
  quitter: () => envoyer("quitter", {}),
};
