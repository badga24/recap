import { useEffect, useState } from "react";
import { studio, type Marque } from "@/api/visuels";
import { palette } from "@/communs/palette";

/** Une même allure est redessinée à chaque version du visuel : sa page est gardée. */
const pages = new Map<string, Promise<string>>();

/** À quoi ressemble une signature : une vraie page de récap, en petit et immobile. En attendant, sa couleur de fond. */
export function VignetteMarque({ marque }: { marque: Marque }) {
  const [html, setHtml] = useState("");
  const roles = palette(marque);
  const demande = JSON.stringify({ style: "photos", reglages: marque.reglages, roles, lance: false });
  useEffect(() => {
    let suivie = true;
    const page = pages.get(demande) ?? studio.exemple(JSON.parse(demande)).catch(() => "");
    pages.set(demande, page);
    void page.then((h) => {
      if (!h) pages.delete(demande);
      if (suivie) setHtml(h);
    });
    return () => { suivie = false; };
  }, [demande]);
  return (
    <span aria-hidden="true" className="relative block aspect-[9/16] w-full overflow-hidden rounded-lg border border-outline-variant" style={{ background: roles.fond }}>
      {html && <iframe inert tabIndex={-1} title="" sandbox="allow-scripts" srcDoc={html} className="pointer-events-none absolute inset-0 size-full" />}
    </span>
  );
}
