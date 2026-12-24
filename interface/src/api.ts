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
};

export type EvenementOuvert = Omit<Evenement, "nb_fichiers"> & { fichiers: Fichier[] };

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

const envoyer = <T>(chemin: string, corps: unknown) =>
  appeler<T>(chemin, {
    method: "POST",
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
  quitter: () => envoyer("quitter", {}),
};

export const adresseFichier = (f: Fichier) => `/api/fichiers/${f.id}?v=${f.marque}`;
export const adresseVignette = (f: Fichier) => `/api/fichiers/${f.id}/vignette?v=${f.marque}`;
