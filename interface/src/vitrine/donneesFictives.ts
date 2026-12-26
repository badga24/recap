import type { Moteur, Session } from "@/api/analyse";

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
