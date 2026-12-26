import { appeler, envoyer } from "./client";

export type Roles = Record<"fond" | "texte" | "accent" | "sur_accent" | "accent_doux" | "sur_accent_doux" | "accent2" | "sur_accent2", string>;

export type Marque = {
  id: number;
  nom: string;
  texte: string;
  fourni: boolean;
  couleurs: string[];
  roles_imposes: Partial<Roles>;
  reglages: Record<string, string>;
  origines: Record<string, { origine: "dit" | "deduit" | "defaut"; d_apres?: string }>;
  verrouilles: string[];
  univers: string;
  consigne_decors: string;
  interdits: string[];
};

export type Deduction = Pick<Marque, "reglages" | "origines" | "univers" | "consigne_decors" | "interdits"> & { couleurs_suggerees: string[]; questions: string[] };

export type Musique = { id: string; nom: string; fournie: boolean };

export type SceneVisuelle = {
  id: string;
  texte: string;
  modele: string;
  modeles: string[]; // ceux qui conviennent à ce texte
  images: number[];
  duree_ms: number;
  entree: string;
  decor: string | null;
  dessine: boolean;
};

export type Film = { etat: "absent" | "en_cours" | "pret" | "echec"; part: number; erreur: string | null; taille?: number };

export type Visuel = {
  id: number;
  recap_id: number;
  personne_id: number | null;
  version: number;
  choisie: boolean;
  titre: string;
  marque: { id: number; nom: string; reglages: Record<string, string> };
  musique: string | null;
  entrees: string[];
  images: number[];
  scenes: SceneVisuelle[];
  bornes: Record<string, [number, number]>;
  film: Film;
};

export type DemandeVisuel = {
  marque_id: number;
  roles: Roles;
  musique: string | null;
  personne_id: number | null;
  moteur_id?: number;
  modele?: string | null;
  indications?: string | null;
  depuis?: number;
  a_refaire?: string[];
};

export const studio = {
  marques: () => appeler<{ marques: Marque[]; signature: number | null; possibles: Record<string, string[]> }>("marques"),
  signer: (id: number) => appeler<void>(`marques/${id}/signature`, { method: "PUT" }),
  ajouterMarque: (m: Omit<Marque, "id" | "fourni">) => envoyer<{ id: number }>("marques", m),
  modifierMarque: (id: number, m: Omit<Marque, "id" | "fourni">) => envoyer<void>(`marques/${id}`, m, "PUT"),
  deduire: (d: { texte: string; couleurs: string[]; verrouilles: Record<string, string>; moteur_id: number }) => envoyer<Deduction>("marques/deduction", d),
  exemple: async (e: { style: string; reglages: Record<string, string>; roles: Roles; lance: boolean }) => {
    const r = await fetch("/api/marques/exemple", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(e) });
    return r.ok ? r.text() : "";
  },

  musiques: () => appeler<Musique[]>("musiques"),
  ajouterMusique: (f: File) => appeler<{ id: string }>(`musiques?nom=${encodeURIComponent(f.name)}`, { method: "POST", body: f }),
  retirerMusique: (id: string) => appeler<void>(`musiques/${id}`, { method: "DELETE" }),

  creer: (recap: number, d: DemandeVisuel) => envoyer<{ id?: number; session?: number }>(`recaps/${recap}/visuels`, d),
  ouvrir: (id: number) => appeler<Visuel>(`visuels/${id}`),
  corriger: (id: number, scenes: (Pick<SceneVisuelle, "id" | "modele" | "images" | "duree_ms" | "entree"> & { dessin: boolean })[]) =>
    envoyer<{ id: number }>(`visuels/${id}/corrections`, scenes),
  decorer: (id: number, moteur_id: number) => envoyer<{ session: number }>(`visuels/${id}/decors`, { moteur_id }),
  filmer: (id: number) => envoyer<Film>(`visuels/${id}/film`, {}),
  annulerFilm: (id: number) => appeler<void>(`visuels/${id}/film`, { method: "DELETE" }),
};

export const adressePage = (id: number) => `/api/visuels/${id}/page`;

export const MODELES: Record<string, string> = {
  titre: "Grand titre", photo: "Photo", mosaique: "Mosaïque", chiffre: "Grand chiffre", comparaison: "Deux photos l'une après l'autre", duo: "Duo",
  citation: "Citation", extrait_video: "Extrait de vidéo", diplome: "Diplôme", final: "Photo de fin",
};

export const ENTREES: Record<string, string> = { fondu: "Fondu", glisser: "Glisse", poser: "Se pose", zoom: "Grandit", volet: "Volet", eclat: "Éclat" };

/** Les réglages d'une marque, dans les mots du créateur. */
export const REGLAGES: Record<string, [string, Record<string, string>]> = {
  variante: ["Palette", { pose: "Posée", vif: "Vive", expressif: "Expressive", fidele: "Fidèle à ta couleur", neutre: "Neutre", mono: "Noir et blanc" }],
  mode: ["Fond", { clair: "Clair", sombre: "Sombre" }],
  formes: ["Formes", { anguleux: "Anguleuses", doux: "Douces", arrondi: "Arrondies", pilule: "Très rondes" }],
  mouvement: ["Mouvement", { aucun: "Aucun", discret: "Discret", present: "Présent", spectaculaire: "Spectaculaire" }],
  rythme: ["Rythme", { lent: "Lent", normal: "Normal", rapide: "Rapide" }],
  courbe: ["Arrivée", { nette: "Nette", souple: "Souple", rebond: "Avec rebond" }],
  titres: ["Titres", { empattements: "Classiques", simple: "Simples", arrondie: "Ronds", manuscrite: "Écrits à la main", machine: "Machine à écrire" }],
  texte: ["Texte", { empattements: "Classique", simple: "Simple", arrondie: "Rond" }],
  photos: ["Photos", { plein_cadre: "Plein cadre", bordees: "Bordées", tirage: "Tirages papier", decoupees: "Découpées" }],
  espace: ["Espace", { aere: "Aéré", normal: "Normal", dense: "Serré" }],
  matiere: ["Matière", { aucune: "Aucune", papier: "Papier", grain: "Grain" }],
  decors: ["Décors", { aucun: "Aucun", dessins: "Dessins", formes: "Formes" }],
};
