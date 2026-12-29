import { useRef, useState } from "react";
import { t } from "@/langues";
import { Bouton } from "./Bouton";

/** Sur un autre appareil du wifi, la page est en http : le navigateur n'y donne que l'ancienne façon de copier. */
async function versLePressePapiers(texte: string, zone: HTMLElement) {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    getSelection()?.selectAllChildren(zone);
    return document.execCommand("copy");
  }
}

/** Un texte à emporter ailleurs. Il reste sélectionné si le navigateur refuse la copie. */
export function Copier({ texte, nom }: { texte: string; nom: string }) {
  const [copie, setCopie] = useState(false);
  const zone = useRef<HTMLElement>(null);
  const copier = async () => {
    const reussi = await versLePressePapiers(texte, zone.current!);
    setCopie(reussi);
    if (reussi) setTimeout(() => setCopie(false), 2000);
  };
  return (
    <div className="mt-2">
      <p className="text-sm">{nom}</p>
      <div className="mt-1 flex items-start gap-2">
        <code ref={zone} className="min-w-0 flex-1 rounded-lg bg-surface-container px-3 py-2 text-sm wrap-anywhere select-all">{texte}</code>
        <Bouton type="button" onClick={copier} genre="cadre"><span aria-live="polite">{copie ? t("Copié") : t("Copier")}</span></Bouton>
      </div>
    </div>
  );
}
