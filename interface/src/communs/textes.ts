import type { Moteur } from "@/api/analyse";
import type { Nouveau } from "@/api/recaps";
import { compter, locale, t } from "@/langues";

const enDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" });

export const periode = ({ debut, fin }: { debut: string | null; fin: string | null }) => {
  if (debut && fin && fin !== debut) return t("Du {debut} au {fin}", { debut: enDate(debut), fin: enDate(fin) });
  const jour = debut ?? fin;
  return jour ? enDate(jour) : t("Sans date");
};

/** À la place de la photo d'un événement qui n'en a pas : « 14 juin ». */
export const dateCourte = ({ debut, fin }: { debut: string | null; fin: string | null }) => {
  const jour = debut ?? fin;
  return jour ? new Date(`${jour}T12:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "long" }) : t("Sans photo");
};

export const relever = (nb: number) => (nb === 0 ? t("Relever") : compter(nb, "lien"));

export const moment = (d: string) =>
  new Date(d).toLocaleString(locale(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const duree = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export const nomComplet = ({ prenom, nom }: { prenom: string; nom: string | null }) => (nom ? `${prenom} ${nom}` : prenom);

/** « Karim Benali » : le premier mot est le prénom. Ça se corrige sur la fiche de la personne. */
export const lireNom = (saisi: string) => {
  const [prenom = "", ...nom] = saisi.trim().split(/\s+/);
  return { prenom, nom: nom.join(" ") || null };
};

/** Quelqu'un qui porte déjà ce nom, sans regarder les accents ni les majuscules. */
export const dejaConnue = <P extends { prenom: string; nom: string | null }>(saisi: string, personnes: P[]) =>
  personnes.find((p) => nomComplet(p).localeCompare(saisi.trim().replace(/\s+/g, " "), locale(), { sensitivity: "base" }) === 0);

/** Une IA dans une liste de choix. Claude Code ou Codex sont installés ici : « en ligne » ferait croire le contraire. Ce qu'ils reçoivent est écrit dans « Tes données ». */
export const nomDuMoteur = (m: Moteur) => {
  const nom = m.en_ligne && m.genre !== "commande" ? t("{nom} (en ligne)", { nom: m.nom }) : m.nom;
  return m.pret ? nom : t("{nom} : {etat}", { nom, etat: m.detail.toLowerCase() });
};

export const enListe = (mots: string[]) => new Intl.ListFormat(locale()).format(mots);

/** « 12 photos et 1 anecdote ». Vide s'il n'y a rien de nouveau. */
export const direNouveau = (n: Nouveau) =>
  enListe(([["photo", n.photo], ["vidéo", n.video], ["document", n.document], ["anecdote", n.anecdote]] as const)
    .flatMap(([mot, combien]) => (combien ? [compter(combien, mot)] : [])));

/** La taille d'un téléchargement. */
export const mo = (octets: number) => t("{n} Mo", { n: Math.max(1, Math.round(octets / 1e6)) });

/** Un temps d'attente, arrondi : une estimation à la seconde serait trompeuse. */
export const environ = (ms: number) => {
  const s = ms / 1000;
  if (s < 60) return t("moins d'une minute");
  if (s < 3600) return t("environ {n} min", { n: Math.round(s / 60) });
  return t("environ {n} h", { n: Math.round(s / 3600) });
};
