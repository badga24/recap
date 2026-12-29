import { t } from "@/langues";
import type { AQui } from "./analyse";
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

export type Motif = { id: string; nom: string; svg: string };

/** Une marque telle que l'app la garde. Ses motifs ont leurs propres appels : l'enregistrer ne les change pas. */
export type MarqueGardee = Marque & { motifs: Motif[]; motifs_voulus: string };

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
  marque: { id: number; nom: string; reglages: Record<string, string>; roles: Roles };
  musique: string | null;
  entrees: string[];
  images: number[];
  scenes: SceneVisuelle[];
  bornes: Record<string, [number, number]>;
  sur_mesure: Record<string, string>; // les scènes du créateur qu'il peut montrer, et leur nom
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
  marques: () => appeler<{ marques: MarqueGardee[]; signature: number | null; possibles: Record<string, string[]> }>("marques"),
  signer: (id: number) => appeler<void>(`marques/${id}/signature`, { method: "PUT" }),
  ajouterMarque: (m: Omit<Marque, "id" | "fourni"> & { motifs_de?: number }) => envoyer<{ id: number }>("marques", m),
  modifierMarque: (id: number, m: Omit<Marque, "id" | "fourni">) => envoyer<void>(`marques/${id}`, m, "PUT"),
  deduire: (d: { texte: string; couleurs: string[]; verrouilles: Record<string, string> } & AQui) => envoyer<Deduction>("marques/deduction", d),
  dessinerMotifs: (id: number, d: { voulus: string } & AQui) => envoyer<{ session: number }>(`marques/${id}/motifs`, d),
  retirerMotif: (id: number, motif: string) => appeler<void>(`marques/${id}/motifs/${motif}`, { method: "DELETE" }),
  retirerMotifs: (id: number) => appeler<void>(`marques/${id}/motifs`, { method: "DELETE" }),
  exemple: async (e: { style: string; marque_id: number; reglages: Record<string, string>; roles: Roles; lance: boolean }) => {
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
  decorer: (id: number, a: AQui) => envoyer<{ session: number }>(`visuels/${id}/decors`, a),
  filmer: (id: number) => envoyer<Film>(`visuels/${id}/film`, {}),
  annulerFilm: (id: number) => appeler<void>(`visuels/${id}/film`, { method: "DELETE" }),
};

export const adressePage = (id: number) => `/api/visuels/${id}/page`;

export const MODELES: Record<string, string> = {
  titre: t("Grand titre"), photo: t("Photo"), mosaique: t("Mosaïque"), chiffre: t("Grand chiffre"), comparaison: t("Deux photos l'une après l'autre"), duo: t("Duo"),
  citation: t("Citation"), extrait_video: t("Extrait de vidéo"), diplome: t("Diplôme"), final: t("Photo de fin"),
};

/** Le nom d'une présentation : celle de l'app, ou une scène du créateur. */
export const nomModele = (v: Visuel, modele: string) => MODELES[modele] ?? v.sur_mesure[modele];

export const ENTREES: Record<string, string> = { fondu: t("Fondu"), glisser: t("Glisse"), poser: t("Se pose"), zoom: t("Grandit"), volet: t("Volet"), eclat: t("Éclat") };

/** Les réglages d'une marque, dans les mots du créateur. */
export const REGLAGES: Record<string, [string, Record<string, string>]> = {
  variante: [t("Palette"), { pose: t("Posée"), vif: t("Vive"), expressif: t("Expressive"), fidele: t("Fidèle à ta couleur"), neutre: t("Neutre"), mono: t("Noir et blanc") }],
  mode: [t("Fond"), { clair: t("Clair"), sombre: t("Sombre") }],
  formes: [t("Formes"), { anguleux: t("Anguleuses"), doux: t("Douces"), arrondi: t("Arrondies"), pilule: t("Très rondes") }],
  mouvement: [t("Mouvement"), { aucun: t("Aucun"), discret: t("Discret"), present: t("Présent"), spectaculaire: t("Spectaculaire") }],
  rythme: [t("Rythme"), { lent: t("Lent"), normal: t("Normal"), rapide: t("Rapide") }],
  courbe: [t("Arrivée"), { nette: t("Nette"), souple: t("Souple"), rebond: t("Avec rebond") }],
  titres: [t("Titres"), { empattements: t("Classiques"), simple: t("Simples"), arrondie: t("Ronds"), manuscrite: t("Écrits à la main"), machine: t("Machine à écrire") }],
  texte: [t("Texte"), { empattements: t("Classique"), simple: t("Simple"), arrondie: t("Rond") }],
  photos: [t("Photos"), { plein_cadre: t("Plein cadre"), bordees: t("Bordées"), tirage: t("Tirages papier"), decoupees: t("Découpées") }],
  espace: [t("Espace"), { aere: t("Aéré"), normal: t("Normal"), dense: t("Serré") }],
  matiere: [t("Matière|texture"), { aucune: t("Aucune"), papier: t("Papier"), grain: t("Grain") }],
  decors: [t("Décors"), { aucun: t("Aucun"), dessins: t("Dessins"), formes: t("Formes") }],
};
