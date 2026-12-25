export type Evenement = {
  id: number;
  nom: string;
  debut: string | null;
  fin: string | null;
  nb_fichiers: number;
};

export type Fichier = {
  id: number;
  nom: string;
  mime_type: string;
  taille: number;
  pris_le: string | null;
  duree_ms: number | null;
  marque: string;
  extrait_id: number | null; // vide = rien à relever dessus pour l'instant (vidéo, document)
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

export type EvenementOuvert = Omit<Evenement, "nb_fichiers"> & {
  fichiers: Fichier[];
  participants: Personne[];
  anecdotes: Anecdote[];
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

async function appeler<T>(chemin: string, options?: RequestInit): Promise<T> {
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

const envoyer = <T>(chemin: string, corps: unknown, method = "POST") =>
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

export const adresseFichier = (f: Fichier) => `/api/fichiers/${f.id}?v=${f.marque}`;
export const adresseVignette = (f: Fichier) => `/api/fichiers/${f.id}/vignette?v=${f.marque}`;
