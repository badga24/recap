import { useEffect, useState } from "react";
import { raison } from "@/api/client";
import { scenes, type VersionScene } from "@/api/scenes";
import type { Marque } from "@/api/visuels";
import { Bouton } from "@/bibliotheque/Bouton";
import { Apercu } from "@/communs/Apercu";
import { palette } from "@/communs/palette";
import { t } from "@/langues";

/** La scène, jouée avec les photos du créateur, un passage de ses histoires et les couleurs de sa signature. */
export function ApercuScene({ version: v, marque }: { version: VersionScene; marque: Marque }) {
  const [tirage, setTirage] = useState(0);
  const [html, setHtml] = useState("");
  const [erreur, setErreur] = useState("");
  const allure = JSON.stringify({ reglages: marque.reglages, roles: palette(marque) });

  useEffect(() => {
    let suivie = true;
    const lance = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    scenes.apercu(v.id, { ...JSON.parse(allure), tirage, lance }).then(
      (h) => { if (suivie) { setHtml(h); setErreur(""); } },
      (e) => { if (suivie) setErreur(raison(e)); });
    return () => { suivie = false; };
  }, [v.id, tirage, allure]);

  return (
    <div>
      {html ? <Apercu titre={t("Aperçu : {titre}", { titre: v.nom })} html={html} /> : <div className="mx-auto aspect-[9/16] w-full max-w-72 rounded-xl border border-outline-variant" />}
      <div className="mt-3 text-center"><Bouton type="button" genre="cadre" onClick={() => setTirage(tirage + 1)}>{v.photos[1] > 0 ? t("Avec d'autres photos") : t("Avec un autre texte")}</Bouton></div>
      {marque.reglages.mouvement === "aucun" && <p className="mt-2 text-sm text-on-surface-variant">{t("Ta signature ne veut aucun mouvement : dans tes récaps, un modèle de l'app prendra sa place.")}</p>}
      <p role="status" className="mt-2 text-sm text-error">{erreur}</p>
    </div>
  );
}
