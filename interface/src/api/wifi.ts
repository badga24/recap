import { appeler, envoyer } from "./client";

/** « qr » : une image SVG faite par l'app, qui contient l'adresse et le code. */
export type AccesWifi = { ouvert: boolean; adresse: string | null; code: string | null; qr: string | null; appareils: { id: number; nom: string; depuis: string }[] };

export const wifi = {
  lire: () => appeler<AccesWifi>("wifi"),
  ouvrir: () => envoyer<AccesWifi>("wifi", {}),
  fermer: () => appeler<void>("wifi", { method: "DELETE" }),
  couper: (id: number) => appeler<void>(`wifi/appareils/${id}`, { method: "DELETE" }),
};
