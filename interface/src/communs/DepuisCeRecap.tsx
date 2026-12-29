import type { Nouveau } from "@/api/recaps";
import { t } from "@/langues";
import { direNouveau } from "./textes";

/** « 12 photos et 1 anecdote depuis ce récap », ou rien. Ses histoires restent justes : ce n'est pas une alerte. */
export function DepuisCeRecap({ nouveau }: { nouveau: Nouveau }) {
  const quoi = direNouveau(nouveau);
  return quoi ? <span className="mt-1 block text-sm text-primary">{t("{nouveau} depuis ce récap", { nouveau: quoi })}</span> : null;
}
