import { useEffect, useRef, useState } from "react";
import { studio, type Roles } from "@/api/visuels";
import { Apercu } from "@/communs/Apercu";
import type { Style } from "./choix";

type Props = { style: Style; id: number; motifs: string; reglages: Record<string, string>; roles: Roles };

/** L'aperçu d'un seul style, avec les motifs gardés (« motifs » : lesquels). Il ne se refait que si un réglage qui s'y voit a changé ; celui du mouvement se joue alors une fois. */
export function Exemple({ style, id, motifs, reglages, roles }: Props) {
  const [html, setHtml] = useState("");
  const allureAvant = useRef<string>(undefined);
  const vus = JSON.stringify(Object.fromEntries([...style.choix, ...style.aussi].map((n) => [n, reglages[n]])));
  const allure = style.id === "mouvement" ? style.choix.map((n) => reglages[n]).join() : "";

  useEffect(() => {
    let suivie = true;
    const minuteur = setTimeout(async () => {
      const lance = allureAvant.current !== undefined && allureAvant.current !== allure && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      allureAvant.current = allure;
      const h = await studio.exemple({ style: style.id, marque_id: id, reglages: JSON.parse(vus), roles, lance }).catch(() => "");
      if (suivie && h) setHtml(h);
    }, 60); // juste de quoi regrouper les couleurs qui défilent dans le nuancier
    return () => { suivie = false; clearTimeout(minuteur); };
  }, [vus, roles, id, motifs]);

  return html ? <Apercu titre={style.titre} html={html} /> : <div className="mx-auto aspect-[9/16] w-full max-w-72 rounded-xl border border-outline-variant" />;
}
