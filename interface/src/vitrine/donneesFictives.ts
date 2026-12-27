import type { Modele, Moteur, Session } from "@/api/analyse";
import type { PersonneConnue } from "@/api/evenements";
import type { Ton } from "@/api/recaps";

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
  total: 120, faites: 84, echouees: 0, familles: ["expressions"], evenement_id: 1, recap_id: null, scene_id: null, guide_id: null,
};

export const TON: Ton = { id: 1, nom: "Humour", contenu: "**En une phrase :** un ami qui a tout vu.", fourni: 1 };

const lea: PersonneConnue = { id: 1, prenom: "Léa", nom: null, accord: "feminin", surnoms: [], nb_evenements: 3, nb_images: 42, visage: null };
export const PERSONNES: PersonneConnue[] = [lea, { ...lea, id: 2, prenom: "Karim", nom: "B.", nb_evenements: 1, nb_images: 0 }];

/** Quatre paysages dessinés, à la place de photos. */
export const VUES = [["#f3c98b", "#7a9e7e"], ["#9cc4c9", "#5b7f95"], ["#e7a79a", "#a5744e"], ["#b8b2d8", "#5b4a8a"]].map(([ciel, sol]) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 24" preserveAspectRatio="xMidYMid slice"><path fill="${ciel}" d="M0 0h30v24H0z"/><circle cx="22" cy="6" r="3" fill="#fff0c2"/><path fill="${sol}" d="M0 24V15l9-6 9 7 6-4 6 4v8z"/></svg>`)}`);
