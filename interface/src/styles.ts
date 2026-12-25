export const champ = "mt-1 w-full rounded-lg border border-trait bg-carte px-3 py-2";
export const bouton = "rounded-lg bg-accent px-4 py-2 font-medium text-white disabled:opacity-60";
export const boutonDiscret = "rounded-lg px-3 py-2 text-sm text-discret hover:bg-trait/50 disabled:opacity-60";

// Une seule de ces trois à la fois : deux couleurs de fond sur le même élément se contredisent.
const forme = "rounded-full border px-3 py-1.5 text-sm wrap-anywhere hover:border-accent";
export const pastille = `${forme} border-trait bg-carte`;
export const pastilleOuverte = `${forme} border-accent bg-accent/5`;
export const pastilleCochee = `${forme} border-accent bg-accent text-white`;
export const carte = "rounded-xl border border-trait bg-carte p-4";
export const boutonCadre = "rounded-lg border border-trait bg-carte px-3 py-2 text-sm hover:border-accent disabled:opacity-60";
