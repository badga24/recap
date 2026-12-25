export const champ = "mt-1 w-full rounded-lg border border-outline bg-surface px-4 py-2";
export const bouton = "rounded-full bg-primary px-5 py-2 font-medium text-on-primary disabled:opacity-60";
export const boutonIcone = "grid size-10 place-items-center rounded-full text-on-surface-variant hover:bg-on-surface/8";
export const boutonDiscret = "rounded-full px-3 py-2 text-sm text-on-surface-variant hover:bg-on-surface/8 disabled:opacity-60";

// Une seule de ces trois à la fois : deux couleurs de fond sur le même élément se contredisent.
const forme = "rounded-full border px-3 py-1.5 text-sm wrap-anywhere hover:border-primary";
export const pastille = `${forme} border-outline-variant bg-surface`;
export const pastilleOuverte = `${forme} border-primary bg-surface-container`;
export const pastilleCochee = `${forme} border-primary bg-primary-container text-on-primary-container`;
export const carte = "rounded-xl border border-outline-variant bg-surface p-5";

// Une seule des deux à la fois, comme les pastilles.
const cadre = "rounded-full border px-4 py-2 text-sm hover:border-primary disabled:opacity-60";
export const boutonCadre = `${cadre} border-outline-variant bg-secondary-container text-on-secondary-container`;
export const boutonCadreChoisi = `${cadre} border-primary bg-primary-container text-on-primary-container`;

export const alerte = "rounded-lg bg-error-container p-4 text-on-error-container";
export const attention = "rounded-lg bg-warning-container p-4 text-on-warning-container";
