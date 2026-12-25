/** Ce qu'une modification peut toucher, lu dans les imports du code. */
const SOURCES = import.meta.glob<string>("../**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });

/** « ../communs/Etapes.tsx » et « @/communs/Etapes » désignent le même fichier : communs/Etapes. */
const nommer = (chemin: string) => chemin.replace(/^(\.\.|@)\//, "").replace(/\.tsx?$/, "");

const utilisateurs = new Map<string, string[]>();
for (const [chemin, source] of Object.entries(SOURCES)) {
  if (chemin.startsWith("./")) continue; // la vitrine montre tout : elle ne compte pas
  const fichier = nommer(chemin);
  const dossier = fichier.slice(0, fichier.lastIndexOf("/"));
  for (const [, cible] of source.matchAll(/\bfrom "((?:@|\.)\/[^"]+)"/g)) {
    const utilise = cible!.startsWith("./") ? `${dossier}/${cible!.slice(2)}` : nommer(cible!);
    utilisateurs.set(utilise, [...(utilisateurs.get(utilise) ?? []), fichier]);
  }
}

const domaine = (fichier: string) => {
  const [couche, nom] = fichier.split("/");
  return couche === "ecrans" ? nom! : couche === "app" ? "app" : null;
};

export const DOMAINES = [...new Set(Object.keys(SOURCES).map((c) => domaine(nommer(c))).filter((d) => d !== null))].sort();

/** Les domaines qui utilisent ce fichier, directement ou à travers un autre. */
export function portee(fichier: string): string[] {
  const vus = new Set<string>();
  const suivre = (f: string) => {
    if (vus.has(f)) return;
    vus.add(f);
    if (f.startsWith("ecrans/")) return; // au-delà, il n'y a que l'assemblage des écrans
    utilisateurs.get(f)?.forEach(suivre);
  };
  suivre(fichier);
  return DOMAINES.filter((d) => [...vus].some((f) => domaine(f) === d));
}
