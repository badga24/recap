import { useEffect, useState } from "react";
import logo from "../../../docs/logo/logo.svg?raw";
import signe from "../../../docs/logo/signe.svg?raw";
import quiRit from "../../../docs/logo/signe-qui-rit.svg?raw";
import { classes } from "@/bibliotheque/en";
import { ecouterRire } from "@/communs/rire";

/** Dessiné dans la page, et non en <img> : ses couleurs sont alors des variables de theme.css, qui suivent le mode clair ou sombre. */
const teinter = (svg: string) => svg.replaceAll("#3D1D36", "var(--logo-trait)").replaceAll("#A03A76", "var(--logo-clin)");

/** Le visage qui rit, puis le nom : le même dessin que logo.svg quand il est au repos. */
const cadre = logo.slice(0, logo.indexOf(">") + 1);
const visage = quiRit.slice(quiRit.indexOf(">") + 1, quiRit.lastIndexOf("</svg>"));
const nom = logo.slice(logo.lastIndexOf("<path"));
const DESSINS = { signe: teinter(signe), logo: teinter(cadre + visage + nom) };

/** Le visage seul, immobile. Lui donner sa taille. */
export const Signe = ({ className }: { className?: string }) => (
  <span className={classes("block [&>svg]:h-full", className)} dangerouslySetInnerHTML={{ __html: DESSINS.signe }} />
);

/** Le signe et le nom. Il rit quand l'app s'ouvre, quand on passe dessus, et quand une étape est franchie (communs/rire.ts). */
export function Logo({ className }: { className?: string }) {
  const [rit, setRit] = useState(true);
  useEffect(() => ecouterRire(() => setRit(true)), []);
  return (
    <span
      onPointerEnter={() => setRit(true)}
      onAnimationEnd={(e) => e.animationName === "rire-visage" && setRit(false)}
      className={classes("block [&>svg]:h-full [&>svg]:overflow-visible", rit ? "[&_*]:[animation-iteration-count:1]!" : "[&_*]:animate-none!", className)}
      dangerouslySetInnerHTML={{ __html: DESSINS.logo }}
    />
  );
}
