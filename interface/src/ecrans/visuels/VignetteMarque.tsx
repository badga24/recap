import { useEffect, useState } from "react";
import { studio, type MarqueGardee } from "@/api/visuels";
import { palette } from "@/communs/palette";

/** Une même allure est redessinée à chaque version du visuel : sa page est gardée. */
const pages = new Map<string, Promise<string>>();

/** À quoi ressemble une signature : une vraie page de récap, en petit et immobile. En attendant, sa couleur de fond. */
export function VignetteMarque({ marque }: { marque: MarqueGardee }) {
  const [html, setHtml] = useState("");
  const roles = palette(marque);
  const demande = JSON.stringify({ style: "photos", marque_id: marque.id, reglages: marque.reglages, roles, lance: false });
  const cle = demande + marque.motifs.map((m) => m.id).join();
  useEffect(() => {
    let suivie = true;
    const page = pages.get(cle) ?? studio.exemple(JSON.parse(demande)).catch(() => "");
    pages.set(cle, page);
    void page.then((h) => {
      if (!h) pages.delete(cle);
      if (suivie) setHtml(h);
    });
    return () => { suivie = false; };
  }, [cle]);
  return (
    <span aria-hidden="true" className="relative block aspect-[9/16] w-full overflow-hidden rounded-lg border border-outline-variant" style={{ background: roles.fond }}>
      {html && <iframe inert tabIndex={-1} title="" sandbox="allow-scripts" srcDoc={html} className="pointer-events-none absolute inset-0 size-full" />}
    </span>
  );
}
