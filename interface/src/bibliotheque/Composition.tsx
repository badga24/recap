import type { CSSProperties } from "react";
import { classes } from "./en";

/** Comment les photos sont montrées. Les mêmes choix que dans une signature. */
const GENRES = {
  bordees: { cadre: "gap-2 p-2.5", photo: "border-2 border-(--bord)" },
  plein_cadre: { cadre: "gap-1 p-1", photo: "rounded-none!" },
  tirage: { cadre: "gap-2.5 px-4 py-3.5", photo: "rounded-[2px]! border-4 border-b-10 border-[#fffdf8] bg-[#fffdf8] shadow-md odd:-rotate-2 even:rotate-2" },
  decoupees: { cadre: "gap-2 px-3 pt-3", photo: "rounded-t-full! rounded-b-none!" },
};
const COINS = { anguleux: "rounded-none", doux: "rounded-[6px]", arrondi: "rounded-[12px]", pilule: "rounded-[20px]" };
/** Selon le nombre de photos : une grande, deux côte à côte, puis une grande et des petites. */
const DISPOSITIONS = ["", "grid-cols-1 grid-rows-1", "grid-cols-2 grid-rows-1", "grid-cols-[3fr_2fr] grid-rows-2 *:first:row-span-2", "grid-cols-[2fr_1fr_1fr] grid-rows-2 *:first:row-span-2 *:nth-2:col-span-2"];

type Props = {
  /** Les adresses des photos. Au-delà de quatre, les suivantes ne sont pas montrées. */
  photos: string[];
  genre?: string;
  coins?: string;
  /** Le fond, et le bord des photos. Sans elles, celles de l'app. */
  couleurs?: { fond: string; bord: string };
  loin?: boolean;
  className?: string;
};

const parmi = <T extends object>(choix: T, nom: string | undefined, defaut: keyof T) => choix[(nom && Object.hasOwn(choix, nom) ? nom : defaut) as keyof T];

/** Quelques photos arrangées ensemble, sur un fond de couleur, dans la taille qu'on lui donne. Pour montrer d'un coup d'œil ce qui en réunit plusieurs. */
export function Composition({ photos, genre, coins, couleurs, loin, className }: Props) {
  const g = parmi(GENRES, genre, "bordees");
  const montrees = photos.slice(0, 4);
  return (
    <span
      style={couleurs && ({ backgroundColor: couleurs.fond, "--bord": couleurs.bord } as CSSProperties)}
      className={classes("grid overflow-hidden contain-size", !couleurs && "bg-primary-container [--bord:var(--color-surface)]", DISPOSITIONS[montrees.length], g.cadre, className)}
    >
      {montrees.map((p) => <img key={p} src={p} alt="" loading={loin ? "lazy" : undefined} className={classes("size-full min-h-0 min-w-0 object-cover object-[50%_35%]", parmi(COINS, coins, "doux"), g.photo)} />)}
    </span>
  );
}
