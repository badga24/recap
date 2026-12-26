/** Clair, sombre, ou comme l'ordinateur. Les couleurs de chaque mode sont dans theme.css. */
export type Apparence = "systeme" | "clair" | "sombre";

const CLE = "apparence";

/** Posée par index.html avant le premier affichage : sinon l'écran s'allumerait en clair avant de passer en sombre. */
export function apparenceActuelle(): Apparence {
  const choisie = document.documentElement.dataset.apparence;
  return choisie === "clair" || choisie === "sombre" ? choisie : "systeme";
}

/** Le navigateur la retient. S'il refuse de garder quoi que ce soit, elle vaut jusqu'au prochain chargement. */
export function changerApparence(apparence: Apparence) {
  document.documentElement.dataset.apparence = apparence;
  try {
    localStorage.setItem(CLE, apparence);
  } catch { /* stockage refusé */ }
}
