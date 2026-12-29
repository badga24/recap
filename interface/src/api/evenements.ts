import type { AQui } from "./analyse";
import { appeler, envoyer } from "./client";

export type Evenement = {
  id: number;
  nom: string;
  debut: string | null;
  fin: string | null;
  nb_fichiers: number;
  couverture: { id: number; marque: string } | null; // sa première image
  analyse: boolean; // des liens y ont été relevés, par un modèle ou à la main
};

export type Fichier = {
  id: number;
  nom: string;
  mime_type: string;
  taille: number;
  pris_le: string | null;
  duree_ms: number | null;
  marque: string;
  forme: number | null; // largeur sur hauteur ; vide pour un document
  extraits: number[]; // ce qu'on peut relever dessus : une photo, des images de vidéo, des passages de texte
  nb_liens: number;
};

export type Nomme = { id: number; prenom: string; nom: string | null };

export type FichePersonne = {
  prenom: string;
  nom: string | null;
  accord: "feminin" | "masculin" | null;
  surnoms: string[];
};

export type Personne = FichePersonne & { id: number };

/** « visage » : une apparition à montrer. */
type Vue = Personne & { nb_images: number; visage: number | null };

/** Quelqu'un qui était là, tel qu'on le voit dans cet événement. « photo » : une de ses photos, si aucun visage n'y est repéré. */
export type Participant = Vue & { photo: Evenement["couverture"] };

/** Quelqu'un, tous événements confondus. */
export type PersonneConnue = Vue & { nb_evenements: number };

/** « fichiers » : la photo, la vidéo ou le document qu'elle raconte. */
export type FicheAnecdote = { texte: string; auteur_id: number | null; personnes: number[]; fichiers: number[] };

export type Anecdote = { id: number; texte: string; auteur: Nomme | null; personnes: Nomme[]; fichiers: number[]; extrait_id: number; nb_liens: number };

export type EvenementOuvert = Omit<Evenement, "nb_fichiers" | "couverture" | "analyse"> & {
  fichiers: Fichier[];
  participants: Participant[];
  anecdotes: Anecdote[];
};

export type PersonneOuverte = PersonneConnue & {
  evenements: (Pick<Evenement, "id" | "nom" | "debut" | "fin"> & { nb_images: number })[];
  album: (Pick<Fichier, "id" | "nom" | "mime_type" | "marque"> & { evenement_id: number; premier_ms: number | null })[];
  anecdotes: { id: number; texte: string; evenement_id: number | null; evenement: string | null }[];
};

/** Ce qu'on relève : une photo, une image de vidéo, un passage de document ou une anecdote. */
export type Source = {
  id: number;
  type: "image" | "texte";
  debut_ms: number | null;
  fichier_id: number | null; // vide = une anecdote
  nom: string | null;
  mime_type: string | null;
  marque: string | null;
};

export type TypeLien = {
  id: string;
  libelle: string;
  serie: string | null;
  concerne: "personne" | "extrait";
  precise: "rien" | "personne" | "texte";
};

export type Famille = { id: string; nom: string; type_extrait: "image" | "texte"; types: TypeLien[] };

/** Un lien ajouté par le créateur : ce qu'il veut faire repérer, avec ses mots. */
export type FicheSurMesure = Pick<TypeLien, "libelle" | "concerne"> & {
  regle: string;
  source: Famille["type_extrait"];
  confiance: boolean; // utilisé sans attendre la relecture
  groupe: string | null; // la famille livrée où il s'affiche ; vide : « Sur mesure »
  remplace: string | null; // le lien livré dont il prend la place
};

export type MessageSurMesure = { de: "createur" | "ia"; texte: string };

export type LienSurMesure = FicheSurMesure & { id: string; servi: boolean };

/** Un lien de la liste. « livre » : le nom d'origine, vide pour un lien du créateur. « fixe » : l'app s'en sert, son sens ne change pas. */
export type LienListe = Pick<TypeLien, "id" | "libelle" | "concerne" | "precise"> & { livre: string | null; ecarte: boolean; fixe: boolean };
export type GroupeListe = Omit<Famille, "types"> & { types: LienListe[] };

export type FicheLien = { type: string; personne: number | null; autre?: number; texte?: string };

export type Lien = { id: number; type: string; personne: number | null; autre: number | null; texte: string | null };

export type Extrait = {
  id: number;
  type: "image" | "texte";
  texte: string | null;
  personnes: (Nomme & { concernee: boolean })[];
  liens: Lien[];
};

export const api = {
  evenements: () => appeler<Evenement[]>("evenements"),
  evenement: (id: number) => appeler<EvenementOuvert>(`evenements/${id}`),
  creerEvenement: (e: { nom: string; debut: string | null; fin: string | null }) =>
    envoyer<{ id: number }>("evenements", e),
  modifierEvenement: (id: number, e: { nom: string; debut: string | null; fin: string | null }) =>
    envoyer<void>(`evenements/${id}`, e, "PUT"),
  perteEvenement: (id: number) => appeler<{ fichiers: number; liens: number; histoires: number }>(`evenements/${id}/perte`),
  supprimerEvenement: (id: number) => appeler<void>(`evenements/${id}`, { method: "DELETE" }),
  personne: (id: number) => appeler<PersonneOuverte>(`personnes/${id}`),
  creerAnecdoteSur: (personne: number, a: FicheAnecdote) => envoyer<{ id: number }>(`personnes/${personne}/anecdotes`, a),
  sources: (evenement: number) => appeler<Source[]>(`evenements/${evenement}/extraits`),
  deposer: (evenement: number, f: File) =>
    appeler<{ id: number; doublon: boolean }>(
      `evenements/${evenement}/fichiers?nom=${encodeURIComponent(f.name)}`, { method: "POST", body: f }),
  supprimerFichier: (id: number) => appeler<void>(`fichiers/${id}`, { method: "DELETE" }),
  personnes: () => appeler<PersonneConnue[]>("personnes"),
  creerParticipant: (evenement: number, p: FichePersonne) =>
    envoyer<{ id: number }>(`evenements/${evenement}/participants`, p),
  inscrire: (evenement: number, personne: number) =>
    appeler<void>(`evenements/${evenement}/participants/${personne}`, { method: "PUT" }),
  desinscrire: (evenement: number, personne: number) =>
    appeler<void>(`evenements/${evenement}/participants/${personne}`, { method: "DELETE" }),
  modifierPersonne: (id: number, p: FichePersonne) => envoyer<void>(`personnes/${id}`, p, "PUT"),
  supprimerPersonne: (id: number) => appeler<void>(`personnes/${id}`, { method: "DELETE" }),
  creerAnecdote: (evenement: number, a: FicheAnecdote) =>
    envoyer<{ id: number }>(`evenements/${evenement}/anecdotes`, a),
  modifierAnecdote: (id: number, a: FicheAnecdote) => envoyer<void>(`anecdotes/${id}`, a, "PUT"),
  supprimerAnecdote: (id: number) => appeler<void>(`anecdotes/${id}`, { method: "DELETE" }),
  familles: () => appeler<Famille[]>("familles"),
  listeDesLiens: () => appeler<GroupeListe[]>("liste-des-liens"),
  /** Sans nom et pas écarté : le lien revient à la version livrée. */
  choisirLien: (id: string, x: { libelle: string | null; ecarte: boolean }) => envoyer<void>(`liste-des-liens/${id}`, x, "PUT"),
  liensSurMesure: () => appeler<LienSurMesure[]>("liens-sur-mesure"),
  ajouterSurMesure: (l: FicheSurMesure) => envoyer<{ id: string }>("liens-sur-mesure", l),
  /** « fiche » : celle du moment, retouches comprises. « fige » : où chercher et au sujet de quoi ne changent plus. */
  proposerSurMesure: (d: { echange: MessageSurMesure[]; fiche?: FicheSurMesure; fige: boolean } & AQui) =>
    envoyer<Omit<FicheSurMesure, "confiance" | "groupe" | "remplace"> & { reponse: string }>("liens-sur-mesure/proposition", d),
  modifierSurMesure: (id: string, l: FicheSurMesure) => envoyer<void>(`liens-sur-mesure/${id}`, l, "PUT"),
  supprimerSurMesure: (id: string) => appeler<void>(`liens-sur-mesure/${id}`, { method: "DELETE" }),
  extrait: (id: number) => appeler<Extrait>(`extraits/${id}`),
  placer: (extrait: number, personne: number) =>
    appeler<void>(`extraits/${extrait}/personnes/${personne}`, { method: "PUT" }),
  enlever: (extrait: number, personne: number) =>
    appeler<void>(`extraits/${extrait}/personnes/${personne}`, { method: "DELETE" }),
  creerLien: (extrait: number, l: FicheLien) => envoyer<{ id: number }>(`extraits/${extrait}/liens`, l),
  retirerLien: (id: number) => appeler<void>(`liens/${id}`, { method: "DELETE" }),
};

type Range = Pick<Fichier, "id" | "marque">;
export const adresseFichier = (f: Range) => `/api/fichiers/${f.id}?v=${f.marque}`;
export const adresseVignette = (f: Range) => `/api/fichiers/${f.id}/vignette?v=${f.marque}`;
export const adresseImage = (extrait: number, cote = 1600, marque = "") => `/api/extraits/${extrait}/image?cote=${cote}&v=${marque}`;
