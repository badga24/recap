import type { CSSProperties } from "react";

/** jaillit : du milieu vers leur place, parce que c'est nouveau. danse : un petit salut, sur place. */
export type Mouvement = "jaillit" | "danse";

/** Les traits du logo (docs/logo/signe.svg), séparés, et une étincelle. Chacun est centré sur zéro. */
const FORMES = {
  oeil: <circle r="9" fill="currentColor" />,
  point: <circle r="4" fill="currentColor" />,
  clin: <path d="M-13 7Q0 -10 13 7" />,
  sourire: <path d="M-24 -8Q0 20 24 -8" />,
  etincelle: <path d="M0 -13L3.5 -3.5 13 0 3.5 3.5 0 13 -3.5 3.5 -13 0 -3.5 -3.5Z" fill="currentColor" strokeWidth="3" />,
};

type Motif = [forme: keyof typeof FORMES, x: number, y: number, angle: number, couleur: string];

/** Depuis le bord, sur 260 × 180. Le dernier de DROITE dit quand le mouvement est fini : il est près du bord, donc toujours affiché. */
const GAUCHE: Motif[] = [
  ["sourire", 48, 44, -14, "text-(--motif-clair)"],
  ["oeil", 22, 100, 0, "text-tertiary"],
  ["etincelle", 72, 96, 10, "text-(--motif-vif)"],
  ["clin", 44, 146, 12, "text-on-primary-container"],
  ["clin", 118, 40, -8, "text-tertiary"],
  ["point", 108, 128, 0, "text-(--motif-clair)"],
  ["sourire", 150, 146, 10, "text-(--motif-clair)"],
  ["oeil", 158, 82, 0, "text-on-primary-container"],
  ["etincelle", 208, 38, -12, "text-(--motif-vif)"],
  ["point", 222, 112, 0, "text-tertiary"],
];
const DROITE: Motif[] = [
  ["etincelle", 26, 92, 8, "text-(--motif-vif)"],
  ["sourire", 58, 142, -10, "text-(--motif-clair)"],
  ["oeil", 88, 82, 0, "text-on-primary-container"],
  ["point", 92, 30, 0, "text-(--motif-clair)"],
  ["sourire", 148, 46, 12, "text-(--motif-clair)"],
  ["clin", 132, 136, -12, "text-on-primary-container"],
  ["oeil", 184, 108, 0, "text-tertiary"],
  ["etincelle", 206, 156, 14, "text-(--motif-vif)"],
  ["point", 222, 60, 0, "text-(--motif-clair)"],
  ["clin", 40, 38, 10, "text-tertiary"],
];

/** Sur un écran étroit, seuls ceux du bord restent : aucun ne passe sous le texte. */
const siPlace = (bord: number) => (bord > 200 ? "max-lg:hidden" : bord > 130 ? "max-md:hidden" : bord > 50 ? "max-sm:hidden" : "");

/** Le décor de la bannière, de chaque côté de son texte. Il ne bouge qu'une fois : « fini » dit quand. */
export const Motifs = ({ mouvement, fini }: { mouvement?: Mouvement; fini: () => void }) => (
  <div aria-hidden="true">
    <Cote motifs={GAUCHE} mouvement={mouvement} />
    <Cote motifs={DROITE} mouvement={mouvement} fini={fini} aDroite />
  </div>
);

function Cote({ motifs, mouvement, fini, aDroite = false }: { motifs: Motif[]; mouvement?: Mouvement; fini?: () => void; aDroite?: boolean }) {
  return (
    <svg
      viewBox="0 0 260 180" preserveAspectRatio={aDroite ? "xMaxYMid slice" : "xMinYMid slice"} fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"
      className={`absolute inset-y-0 h-full w-1/5 overflow-visible sm:w-[28%] ${aDroite ? "right-0 max-sm:-right-4" : "left-0 max-sm:-left-4"}`}
    >
      {motifs.map(([forme, bord, y, angle, couleur], n) => {
        const x = aDroite ? 260 - bord : bord;
        return (
          <g key={n} transform={`translate(${x} ${y})`} className={`${couleur} ${siPlace(bord)}`}>
            <g
              className={mouvement} onAnimationEnd={n === motifs.length - 1 ? fini : undefined}
              style={{ "--rang": n, "--d-ou": `${(aDroite ? -1 : 1) * (420 - bord)}px` } as CSSProperties}
            >
              <g transform={`rotate(${angle})`}>{FORMES[forme]}</g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
