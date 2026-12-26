import type { Moteur } from "@/api/analyse";

const enDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

export const periode = ({ debut, fin }: { debut: string | null; fin: string | null }) => {
  if (debut && fin && fin !== debut) return `Du ${enDate(debut)} au ${enDate(fin)}`;
  const jour = debut ?? fin;
  return jour ? enDate(jour) : "Sans date";
};

export const jourEtMois = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

export const compter = (n: number, mot: string) => (n === 0 ? `aucun ${mot}` : `${n} ${mot}${n > 1 ? "s" : ""}`);

export const relever = (nb: number) => (nb === 0 ? "Relever" : compter(nb, "lien"));

export const moment = (d: string) =>
  new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const duree = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export const nomComplet = ({ prenom, nom }: { prenom: string; nom: string | null }) => (nom ? `${prenom} ${nom}` : prenom);

/** Une IA dans une liste de choix. Claude Code ou Codex sont installés ici : « en ligne » ferait croire le contraire. Ce qu'ils reçoivent est écrit dans « Tes données ». */
export const nomDuMoteur = (m: Moteur) =>
  `${m.nom}${m.en_ligne && m.genre !== "commande" ? " (en ligne)" : ""}${m.pret ? "" : ` : ${m.detail.toLowerCase()}`}`;

export const enListe = (mots: string[]) => new Intl.ListFormat("fr-FR").format(mots);

/** Un temps d'attente, arrondi : une estimation à la seconde serait trompeuse. */
export const environ = (ms: number) => {
  const s = ms / 1000;
  if (s < 60) return "moins d'une minute";
  if (s < 3600) return `environ ${Math.round(s / 60)} min`;
  return `environ ${Math.round(s / 3600)} h`;
};
