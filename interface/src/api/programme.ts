import { appeler, envoyer } from "./client";

export type Etat = { version: string; types_de_lien: number; donnees: string; a_distance: boolean };

export const programme = {
  etat: () => appeler<Etat>("etat"),
  quitter: () => envoyer("quitter", {}),
};

let distance = false;

/** À appeler avant de charger les écrans, comme la langue. */
export const situer = () => programme.etat().then((e) => { distance = e.a_distance; }, () => undefined);

/** Vrai sur un autre appareil du wifi. Ce qui se fait seulement sur l'ordinateur n'y est pas proposé ; le serveur le refuserait. */
export const aDistance = () => distance;
