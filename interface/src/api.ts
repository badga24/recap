export type Evenement = {
  id: number;
  nom: string;
  debut: string | null;
  fin: string | null;
  nb_fichiers: number;
  couverture: { id: number; marque: string } | null; // sa première image
};

export type Fichier = {
  id: number;
  nom: string;
  mime_type: string;
  taille: number;
  pris_le: string | null;
  duree_ms: number | null;
  marque: string;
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

export type FicheAnecdote = { texte: string; auteur_id: number | null; personnes: number[] };

export type Anecdote = { id: number; texte: string; auteur: Nomme | null; personnes: Nomme[]; extrait_id: number; nb_liens: number };

export type Consigne = { id: number; type: "eviter" | "habitude" | "info"; texte: string; personne_id: number | null };

export type EvenementOuvert = Omit<Evenement, "nb_fichiers" | "couverture"> & {
  fichiers: Fichier[];
  participants: Personne[];
  anecdotes: Anecdote[];
  consignes: Consigne[];
};

export type PersonneOuverte = Personne & {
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

export type FicheLien = { type: string; personne: number | null; autre?: number; texte?: string };

export type Lien = { id: number; type: string; personne: number | null; autre: number | null; texte: string | null };

export type Extrait = {
  id: number;
  type: "image" | "texte";
  texte: string | null;
  personnes: (Nomme & { concernee: boolean })[];
  liens: Lien[];
};

export type Etat = { version: string; types_de_lien: number; donnees: string };

/** Une réponse négative de l'app. Le message est lisible quand elle en donne un. */
export class Refus extends Error {
  constructor(readonly statut: number, detail: unknown) {
    super(typeof detail === "string" ? detail : "L'app n'a pas pu le faire.");
  }
}

export async function appeler<T>(chemin: string, options?: RequestInit): Promise<T> {
  const reponse = await fetch(`/api/${chemin}`, options);
  if (!reponse.ok) {
    const corps = await reponse.json().catch(() => null);
    throw new Refus(reponse.status, corps?.detail);
  }
  return reponse.status === 204 ? (undefined as T) : reponse.json();
}

/** Ce qu'on montre au créateur quand une action échoue. */
export const raison = (e: unknown) =>
  e instanceof Refus ? e.message : "L'app ne répond pas. Vérifie qu'elle est lancée.";

export const envoyer = <T>(chemin: string, corps: unknown, method = "POST") =>
  appeler<T>(chemin, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corps),
  });

export const api = {
  etat: () => appeler<Etat>("etat"),
  evenements: () => appeler<Evenement[]>("evenements"),
  evenement: (id: number) => appeler<EvenementOuvert>(`evenements/${id}`),
  creerEvenement: (e: { nom: string; debut: string | null; fin: string | null }) =>
    envoyer<{ id: number }>("evenements", e),
  modifierEvenement: (id: number, e: { nom: string; debut: string | null; fin: string | null }) =>
    envoyer<void>(`evenements/${id}`, e, "PUT"),
  perteEvenement: (id: number) => appeler<{ fichiers: number; liens: number; histoires: number }>(`evenements/${id}/perte`),
  supprimerEvenement: (id: number) => appeler<void>(`evenements/${id}`, { method: "DELETE" }),
  creerConsigne: (evenement: number, c: Omit<Consigne, "id">) => envoyer<{ id: number }>(`evenements/${evenement}/consignes`, c),
  supprimerConsigne: (id: number) => appeler<void>(`consignes/${id}`, { method: "DELETE" }),
  personne: (id: number) => appeler<PersonneOuverte>(`personnes/${id}`),
  creerAnecdoteSur: (personne: number, a: FicheAnecdote) => envoyer<{ id: number }>(`personnes/${personne}/anecdotes`, a),
  sources: (evenement: number) => appeler<Source[]>(`evenements/${evenement}/extraits`),
  deposer: (evenement: number, f: File) =>
    appeler<{ id: number; doublon: boolean }>(
      `evenements/${evenement}/fichiers?nom=${encodeURIComponent(f.name)}`, { method: "POST", body: f }),
  supprimerFichier: (id: number) => appeler<void>(`fichiers/${id}`, { method: "DELETE" }),
  personnes: () => appeler<Personne[]>("personnes"),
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
  extrait: (id: number) => appeler<Extrait>(`extraits/${id}`),
  placer: (extrait: number, personne: number) =>
    appeler<void>(`extraits/${extrait}/personnes/${personne}`, { method: "PUT" }),
  enlever: (extrait: number, personne: number) =>
    appeler<void>(`extraits/${extrait}/personnes/${personne}`, { method: "DELETE" }),
  creerLien: (extrait: number, l: FicheLien) => envoyer<{ id: number }>(`extraits/${extrait}/liens`, l),
  retirerLien: (id: number) => appeler<void>(`liens/${id}`, { method: "DELETE" }),
  quitter: () => envoyer("quitter", {}),
};

type Range = Pick<Fichier, "id" | "marque">;
export const adresseFichier = (f: Range) => `/api/fichiers/${f.id}?v=${f.marque}`;
export const adresseVignette = (f: Range) => `/api/fichiers/${f.id}/vignette?v=${f.marque}`;
export const adresseImage = (extrait: number, cote = 1600, marque = "") => `/api/extraits/${extrait}/image?cote=${cote}&v=${marque}`;
