import { t } from "@/langues";

/** Une réponse négative de l'app. Le message est lisible quand elle en donne un. */
export class Refus extends Error {
  constructor(readonly statut: number, detail: unknown) {
    super(typeof detail === "string" ? detail : t("L'app n'a pas pu le faire."));
  }
}

let lectures = 0;

/** Attend que l'écran ait reçu ce qu'il lit, sans dépasser « max » : l'app est sur cet ordinateur, quelques millisecondes suffisent. */
export async function lecturesFinies(max = 100) {
  const souffler = () => new Promise((r) => setTimeout(r, 4));
  const limite = performance.now() + max;
  do await souffler(); while (lectures > 0 && performance.now() < limite);
  await souffler(); // le temps que l'écran s'affiche avec
}

export async function appeler<T>(chemin: string, options?: RequestInit): Promise<T> {
  if (options) return demander(chemin, options);
  lectures += 1;
  try {
    return await demander(chemin);
  } finally {
    lectures -= 1;
  }
}

async function demander<T>(chemin: string, options?: RequestInit): Promise<T> {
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
