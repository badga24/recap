export type Evenement = {
  id: number;
  nom: string;
  debut: string | null;
  fin: string | null;
  nb_fichiers: number;
};

export type Etat = { version: string; types_de_lien: number; donnees: string };

async function appeler<T>(chemin: string, corps?: unknown): Promise<T> {
  const reponse = await fetch(`/api/${chemin}`, corps === undefined ? undefined : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corps),
  });
  if (!reponse.ok) throw new Error(`Erreur ${reponse.status}`);
  return reponse.json();
}

export const api = {
  etat: () => appeler<Etat>("etat"),
  evenements: () => appeler<Evenement[]>("evenements"),
  creerEvenement: (e: { nom: string; debut: string | null; fin: string | null }) =>
    appeler<{ id: number }>("evenements", e),
  quitter: () => appeler("quitter", {}),
};
