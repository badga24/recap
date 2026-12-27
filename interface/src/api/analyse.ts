import { appeler, envoyer } from "./client";

export type FamilleSuivie = { id: string; nom: string; type_extrait: "image" | "texte"; prerequis_id: string | null; perso: boolean; total: number; faits: number };

export type Session = {
  id: number;
  type: "lier" | "raconter" | "mettre_en_scene" | "deduire_marque" | "decorer" | "decrire_lien" | "essayer_photos" | "essayer_textes";
  etat: "en_cours" | "pause" | "arretee" | "terminee";
  erreur: string | null;
  ecartee: boolean;
  auto: boolean; // lancée par l'app elle-même : la détection automatique
  debut: string;
  moteur: string;
  modele: string | null;
  genre: Moteur["genre"];
  total: number;
  faites: number;
  echouees: number;
  familles: string[];
  evenement_id: number | null;
  recap_id: number | null;
};

/** « a_detecter » : la détection automatique a de quoi travailler, et ses modèles sont là. */
export type Analyse = { familles: FamilleSuivie[]; sessions: Session[]; a_detecter: boolean };

export type Moteur = {
  id: number;
  nom: string;
  genre: "local" | "commande" | "api" | "mcp";
  travaux: Record<string, number | null>; // travail -> millisecondes par extrait, si on l'a mesuré
  defaut_pour: string[]; // les travaux où il est proposé d'avance : le dernier utilisé
  pret: boolean;
  detail: string;
  en_ligne: boolean;
  modele: string | null;
  protocole: string | null;
  adresse: string | null;
  installation: { modele: string; role: string; installe: boolean; taille: number; etat: number | string | null } | null;
};

export type GroupeVisages = {
  id: number;
  personne_id: number | null;
  ignoree: boolean;
  nb_fichiers: number;
  visages: { id: number; extrait_id: number }[];
  supposition: number | null;
};

export type LienARelire = {
  id: number;
  type: string;
  libelle: string;
  concerne: "personne" | "extrait";
  extrait_id: number;
  personne: number | null;
  autre: number | null;
  texte: string | null;
  nb_sessions: number;
  x: number | null;
  y: number | null;
  largeur: number | null;
  hauteur: number | null;
  source: "image" | "texte";
};

/** Ce qu'une IA trouve pendant un test. Sur une photo, « personne » est le numéro dessiné sur son visage ; dans un texte, son prénom. */
export type Trouvaille = { lien: string; personne: string | null; autre: string | null; texte: string | null };
/** « image » : la photo telle que l'IA l'a reçue. « visages » vide (null) : aucune demande n'en avait besoin. */
export type EssaiPhoto = { image: string; visages: number | null; trouves: Trouvaille[] };
export type EssaiTexte = { personnes: number; trouves: Trouvaille[] };

export type Appareil = { systeme: string; coeurs: number; memoire_go: number; disque_libre_go: number; carte_graphique: string | null };

export type Service = { nom: string; protocole: "anthropic" | "openai"; adresse: string | null; modele: string; images: boolean; cle: string | null };

const geste = (chemin: string, method = "PUT") => appeler<void>(chemin, { method });

export const travail = {
  analyse: (evenement: number) => appeler<Analyse>(`evenements/${evenement}/analyse`),
  lancer: (evenement: number, a: { familles: string[]; moteur_id: number; modele: string | null }) =>
    envoyer<{ sessions: number[] }>(`evenements/${evenement}/analyses`, a),
  detecter: (evenement: number) => envoyer<{ sessions: number[] }>(`evenements/${evenement}/detection`, {}),
  apercu: (evenement: number, familles: string[]) =>
    appeler<{ extrait_id: number; demande: { extrait: { type: string } }; consignes: string }>(
      `evenements/${evenement}/apercu?${familles.map((f) => `familles=${f}`).join("&")}`),
  actives: () => appeler<Session[]>("sessions?actives=true"),
  changer: (session: number, quoi: "pause" | "reprendre" | "arreter" | "ecarter" | "reintegrer") => geste(`sessions/${session}/${quoi}`, "POST"),
  confier: (session: number, moteur_id: number) => envoyer<{ id: number }>(`sessions/${session}/moteur`, { moteur_id }, "PUT"),

  visages: (evenement: number) => appeler<GroupeVisages[]>(`evenements/${evenement}/visages`),
  nommer: (groupe: number, personne_id: number | null) => envoyer<void>(`visages/${groupe}/nom`, { personne_id }, "PUT"),
  ignorer: (groupe: number, oui: boolean) => geste(`visages/${groupe}/ignore`, oui ? "PUT" : "DELETE"),
  separer: (apparitions: number[]) => envoyer<{ id: number }>("visages/separes", { apparitions }),

  aRelire: (evenement: number) => appeler<LienARelire[]>(`evenements/${evenement}/relecture`),
  confirmer: (lien: number) => geste(`liens/${lien}/confirme`),

  appareil: () => appeler<Appareil>("appareil"),
  moteurs: () => appeler<Moteur[]>("moteurs"),
  installer: (modele: string) => geste(`modeles/${modele}`, "POST"),
  desinstaller: (modele: string) => geste(`modeles/${modele}`, "DELETE"),
  ajouterService: (s: Service) => envoyer<{ id: number }>("moteurs", s),
  retirerService: (id: number) => geste(`moteurs/${id}`, "DELETE"),
  modelesProposes: (adresse: string) => appeler<string[]>(`modeles-proposes?adresse=${encodeURIComponent(adresse)}`),
  essayerPhoto: (photo: File, liens: string[], moteur_id: number) =>
    appeler<EssaiPhoto>(`liens-sur-mesure/essai-photo?moteur_id=${moteur_id}&${liens.map((l) => `liens=${l}`).join("&")}`, { method: "POST", body: photo }),
  essayerTexte: (texte: string, liens: string[], moteur_id: number) => envoyer<EssaiTexte>("liens-sur-mesure/essai-texte", { texte, liens, moteur_id }),
  essayer: (moteur: number, famille: string, evenement: number) =>
    envoyer<{ ms_par_unite: number; trouves: number; essayes: number }>(`moteurs/${moteur}/essai?famille=${famille}&evenement=${evenement}`, {}),
};

/** L'image telle qu'un modèle la reçoit : réduite, avec un numéro sur chaque visage. */
export const adresseAnnotee = (extrait: number) => `/api/extraits/${extrait}/annotee`;
export const adresseVisage = (apparition: number) => `/api/apparitions/${apparition}/visage`;
