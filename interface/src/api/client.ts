import { t } from "@/langues";

/** Une réponse négative de l'app. Le message est lisible quand elle en donne un. */
export class Refus extends Error {
  constructor(readonly statut: number, detail: unknown) {
    super(typeof detail === "string" ? detail : t("L'app n'a pas pu le faire."));
  }
}

export async function appeler<T>(chemin: string, options?: RequestInit): Promise<T> {
  const reponse = await fetch(`/api/${chemin}`, options);
  if (!reponse.ok) {
    const corps = await reponse.json().catch(() => null);
    throw new Refus(reponse.status, corps?.detail);
  }
  return reponse.status === 204 ? (undefined as T) : reponse.json();
}

/** Ce qu'on montre au créateur quand une action échoue. */
export const raison = (e: unknown) =>
  e instanceof Refus ? e.message : t("L'app ne répond pas. Vérifie qu'elle est lancée.");

export const envoyer = <T>(chemin: string, corps: unknown, method = "POST") =>
  appeler<T>(chemin, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corps),
  });
