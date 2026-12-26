import { useState } from "react";
import { t } from "@/langues";
import { Bouton } from "./Bouton";

/** Un texte à emporter ailleurs. Il reste sélectionnable si le navigateur refuse la copie. */
export function Copier({ texte, nom }: { texte: string; nom: string }) {
  const [copie, setCopie] = useState(false);
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      setCopie(false);
    }
  };
  return (
    <div className="mt-2">
      <p className="text-sm">{nom}</p>
      <div className="mt-1 flex items-start gap-2">
        <code className="min-w-0 flex-1 rounded-lg bg-surface-container px-3 py-2 text-sm wrap-anywhere select-all">{texte}</code>
        <Bouton type="button" onClick={copier} genre="cadre"><span aria-live="polite">{copie ? t("Copié") : t("Copier")}</span></Bouton>
      </div>
    </div>
  );
}
