import type { AQui } from "./analyse";
import { appeler, envoyer } from "./client";
import type { Evenement } from "./evenements";
import type { Roles } from "./visuels";

/** Ce qui peut servir à une histoire et qu'elle n'a pas lu. Vide : elle a tout lu. */
export type Nouveau = Partial<Record<"photo" | "video" | "document" | "anecdote", number>>;

export type ResumeRecap = {
  id: number;
  titre: string;
  evenements: string; // leurs noms
  nb_evenements: number;
  photos: NonNullable<Evenement["couverture"]>[]; // quatre au plus, d'événements différents quand il y en a
  allure: { roles: Roles; reglages: Record<string, string> } | null; // celle de son dernier visuel ; vide tant qu'il n'en a pas
  histoires: number; // le groupe et chacun
  histoires_faites: number;
  nouveau: Nouveau; // depuis ses histoires ; avec avecEvenement, seulement ce qui vient de lui
};

/** « a_taire » : ce que ses histoires ne doivent pas dire. */
export type FicheRecap = { titre: string; evenements: number[]; a_taire: string[] };

export type Version = {
  id: number;
  version: number;
  cree_le: string;
  modele: string | null;
  moteur: string | null; // vide = faite à la main
  ton: string | null; // vide pour un visuel, ou si le ton a été supprimé
  echec: string | null;
  choisie: boolean;
  faite: boolean;
  a_revoir: boolean;
};

export type Cible = { personne_id: number | null; nom: string; matiere: number; assez: boolean; nouveau: Nouveau; versions: Version[]; visuels: Version[] };

export type RecapOuvert = { id: number; titre: string; evenements: { id: number; nom: string }[]; a_taire: string[]; nouveau: Nouveau; histoires: Cible[] };

export type Scene = { id: string; role: string; texte: string; images: number[]; sources: string[]; signalements: string[] };

export type Histoire = { id: number; recap_id: number; personne_id: number | null; version: number; choisie: boolean; titre: string; scenes: Scene[] };

export type Ton = { id: number; nom: string; contenu: string; fourni: number };

export type DemandeHistoires = AQui & {
  cibles: (number | null)[];
  guide_id: number;
  indications: string | null;
  depuis?: number;
  a_refaire?: string[];
};

export const recits = {
  lister: () => appeler<ResumeRecap[]>("recaps"),
  avecEvenement: (evenement: number) => appeler<ResumeRecap[]>(`recaps?evenement=${evenement}`),
  /** Un récap de ce seul événement aurait au moins une histoire à écrire. */
  racontable: (evenement: number) => appeler<{ racontable: boolean }>(`evenements/${evenement}/racontable`),
  avecPersonne: (personne: number) => appeler<ResumeRecap[]>(`recaps?personne=${personne}`),
  creer: (r: FicheRecap) => envoyer<{ id: number }>("recaps", r),
  modifier: (id: number, r: FicheRecap) => envoyer<void>(`recaps/${id}`, r, "PUT"),
  supprimer: (id: number) => appeler<void>(`recaps/${id}`, { method: "DELETE" }),
  ouvrir: (id: number) => appeler<RecapOuvert>(`recaps/${id}`),
  raconter: (recap: number, d: DemandeHistoires) => envoyer<{ session: number }>(`recaps/${recap}/histoires`, d),
  histoire: (id: number) => appeler<Histoire>(`histoires/${id}`),
  corriger: (id: number, c: { titre: string; textes: Record<string, string>; images: Record<string, number[]> }) =>
    envoyer<{ id: number }>(`histoires/${id}/corrections`, c),
  garder: (creation: number) => appeler<void>(`creations/${creation}/choisie`, { method: "PUT" }),

  tons: () => appeler<Ton[]>("tons"),
  ajouterTon: (t: { nom: string; contenu: string }) => envoyer<{ id: number }>("tons", t),
  modifierTon: (id: number, t: { nom: string; contenu: string }) => envoyer<void>(`tons/${id}`, t, "PUT"),
  supprimerGuide: (id: number) => appeler<void>(`guides/${id}`, { method: "DELETE" }),
};
