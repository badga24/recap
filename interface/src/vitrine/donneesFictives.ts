import type { Analyse, Moteur, Session } from "@/api/analyse";
import type { Evenement, PersonneConnue } from "@/api/evenements";

const local: Moteur = {
  id: 1, nom: "MediaPipe", genre: "local", travaux: { expressions: 40 }, defaut_pour: [], pret: true, detail: "Prêt", en_ligne: false,
  modele: null, protocole: null, adresse: null, installation: null,
};

export const MOTEURS: Moteur[] = [
  local,
  { ...local, id: 2, nom: "Claude Code", genre: "commande", travaux: { expressions: null }, en_ligne: true },
  { ...local, id: 3, nom: "Codex", genre: "commande", pret: false, detail: "Pas installé", en_ligne: true },
];

export const SESSION: Session = {
  id: 12, type: "lier", etat: "en_cours", erreur: null, ecartee: false, debut: "2026-07-04T10:00:00", moteur: "MediaPipe", modele: null, genre: "local",
  total: 120, faites: 84, echouees: 0, familles: ["expressions"], evenement_id: 1, recap_id: null,
};

const sortie: Evenement = { id: 1, nom: "Sortie de juin", debut: "2026-06-14", fin: null, nb_fichiers: 42, couverture: null, analyse: true };
export const EVENEMENTS: Evenement[] = [sortie, { ...sortie, id: 2, nom: "Repas de fin d'année", debut: "2026-12-18", analyse: false }];

const lea: PersonneConnue = { id: 1, prenom: "Léa", nom: null, accord: "feminin", surnoms: [], nb_evenements: 3, nb_images: 42, visage: null };
export const PERSONNES: PersonneConnue[] = [lea, { ...lea, id: 2, prenom: "Karim", nom: "B.", nb_evenements: 1, nb_images: 0 }];

const visages = { id: "visages", nom: "Visages", type_extrait: "image", prerequis_id: null, perso: false, total: 120, faits: 120 } as const;
/** Les visages sont trouvés, il en reste deux à nommer. */
export const ANALYSE: Analyse = { familles: [visages], sessions: [], a_relire: 0, visages_sans_nom: 2 };
