import type { Modele, Moteur, Session } from "@/api/analyse";
import type { Evenement, PersonneConnue } from "@/api/evenements";

const seul: Modele = { nom: null, libelle: "MediaPipe", images: true, en_ligne: false, ajoute: false, travaux: ["expressions"], defaut_pour: [] };
const parmi = (nom: string, libelle = nom): Modele => ({ ...seul, nom, libelle, en_ligne: true, ajoute: nom === libelle });

const local: Moteur = {
  id: 1, nom: "MediaPipe", genre: "local", travaux: { expressions: 40 }, defaut_pour: [], pret: true, detail: "Prêt", en_ligne: false,
  modeles: [seul], adresse: null, installation: null,
};

export const MOTEURS: Moteur[] = [
  local,
  { ...local, id: 2, nom: "Claude Code", genre: "commande", travaux: { expressions: null }, en_ligne: true, modeles: [parmi("claude-opus-5-6", "Opus 5.6"), parmi("claude-tout-neuf")] },
  { ...local, id: 3, nom: "Codex", genre: "commande", pret: false, detail: "Pas installé", en_ligne: true, modeles: [parmi("gpt-6-luna", "GPT-6 Luna")] },
];

export const SESSION: Session = {
  id: 12, type: "lier", etat: "en_cours", erreur: null, ecartee: false, auto: false, debut: "2026-07-04T10:00:00", moteur: "MediaPipe", modele: null, genre: "local",
  total: 120, faites: 84, echouees: 0, familles: ["expressions"], evenement_id: 1, recap_id: null,
};

const sortie: Evenement = { id: 1, nom: "Sortie de juin", debut: "2026-06-14", fin: null, nb_fichiers: 42, couverture: null, analyse: true };
export const EVENEMENTS: Evenement[] = [sortie, { ...sortie, id: 2, nom: "Repas de fin d'année", debut: "2026-12-18", analyse: false }];

const lea: PersonneConnue = { id: 1, prenom: "Léa", nom: null, accord: "feminin", surnoms: [], nb_evenements: 3, nb_images: 42, visage: null };
export const PERSONNES: PersonneConnue[] = [lea, { ...lea, id: 2, prenom: "Karim", nom: "B.", nb_evenements: 1, nb_images: 0 }];
