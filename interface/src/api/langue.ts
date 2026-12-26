import type { Langue } from "@/langues";
import { appeler, envoyer } from "./client";

/** L'app la retient : elle sert aussi aux messages du serveur et aux histoires. */
export const reglageLangue = {
  lire: () => appeler<{ langue: string }>("langue"),
  changer: (langue: Langue) => envoyer<void>("langue", { langue }, "PUT"),
};
