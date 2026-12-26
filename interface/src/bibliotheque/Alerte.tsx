import type { ReactNode } from "react";
import { t } from "@/langues";
import { classes } from "./en";

const GENRES = {
  erreur: "bg-error-container text-on-error-container",
  attention: "bg-warning-container text-on-warning-container",
};

type Props = {
  /** Rien : rien ne s'affiche. On peut donc y mettre un message qui n'existe pas toujours. */
  children: ReactNode;
  /** attention : un point à régler, quand rien n'a échoué. */
  genre?: keyof typeof GENRES;
  reessayer?: () => void;
};

export function Alerte({ children, genre = "erreur", reessayer }: Props) {
  if (!children) return null;
  return (
    <p role="alert" className={classes("mt-4 rounded-lg p-4 wrap-anywhere", GENRES[genre])}>
      {children} {reessayer && <button onClick={reessayer} className="underline">{t("Réessayer")}</button>}
    </p>
  );
}
