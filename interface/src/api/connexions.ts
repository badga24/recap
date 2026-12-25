import { appeler, envoyer } from "./client";

export type Connexion = { id: number; nom: string; portee: "locale" | "en_ligne"; voir_images: boolean; expire_le: string | null; vue_le: string | null };
export type Exterieur = { ouverte: boolean; adresse: string | null; fixe: string | null; tunnel_installe: boolean };
export type Accueil = { connexions: Connexion[]; exterieur: Exterieur; apps: string[] };
export type Acces = { id: number; adresse: string; programme: string[] };
export type Partages = { partages: { id: number; expire_le: string }[]; exterieur: Exterieur };

const retirer = (chemin: string) => appeler<void>(chemin, { method: "DELETE" });

export const portes = {
  lister: () => appeler<Accueil>("connexions"),
  relier: (x: { nom: string; en_ligne: boolean; voir_images: boolean; jours: number | null }) => envoyer<Acces>("connexions", x),
  couper: (id: number) => retirer(`connexions/${id}`),
  ouvrir: () => envoyer<Exterieur>("exterieur", {}),
  fermer: () => retirer("exterieur"),
  choisirAdresse: (adresse: string | null) => envoyer<void>("exterieur/adresse", { adresse }, "PUT"),
  partages: (visuel: number) => appeler<Partages>(`visuels/${visuel}/partages`),
  partager: (visuel: number, jours: number) => envoyer<{ adresse: string }>(`visuels/${visuel}/partages`, { jours }),
  couperPartage: (id: number) => retirer(`partages/${id}`),
};

/** Une ligne à coller dans un terminal : les espaces d'un chemin sont protégés. */
export const commande = (mots: string[]) => mots.map((m) => (/^[\w@%+=:,./-]+$/.test(m) ? m : `"${m}"`)).join(" ");
