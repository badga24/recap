import type { ElementType, ReactNode } from "react";
import { classes, type En } from "./en";

const GENRES = {
  grande: { titre: "line-clamp-2 text-lg/snug titre", texte: "p-4", vide: "text-2xl" },
  petite: { titre: "line-clamp-2 text-sm/snug font-medium", texte: "p-3", vide: "text-base" },
};

type Propres = {
  /** L'adresse de la photo. Sans elle, « sansPhoto » prend sa place. */
  photo?: string;
  /** À la place de la photo : plusieurs, arrangées ensemble (Composition). */
  composition?: ReactNode;
  sansPhoto: string;
  titre: string;
  /** Le titre qui passe d'un écran à l'autre : voir « Le mouvement » dans interface/README.md. */
  voyage?: string;
  /** Une case à cocher : la carte entière la coche, avec en="label". */
  choix?: ReactNode;
  /** grande : dans une rangée de l'accueil. petite : parmi beaucoup d'autres, dans un formulaire. */
  genre?: keyof typeof GENRES;
  /** Hors de vue à l'ouverture de l'écran : sa photo n'est lue que quand on s'en approche. */
  loin?: boolean;
  className?: string;
  children?: ReactNode;
};

/** Une photo, un titre et un détail : toute la carte se clique. C'est un lien ; pour un choix : en="label" et « choix ». */
export function CartePhoto<T extends ElementType = "a">({ en, photo, composition, sansPhoto, titre, voyage, choix, genre = "grande", loin = genre === "petite", className, children, ...reste }: En<T, Propres>) {
  const Balise: ElementType = en ?? "a";
  const g = GENRES[genre];
  return (
    <Balise {...reste} className={classes("flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface transition duration-150 hover:border-primary has-checked:border-primary has-checked:bg-primary-container has-checked:text-on-primary-container motion-safe:active:scale-98", className)}>
      {composition ? <span className="grid aspect-3/2 w-full">{composition}</span> : photo
        ? <img src={photo} alt="" loading={loin ? "lazy" : undefined} className="aspect-3/2 w-full object-cover" />
        : <span aria-hidden="true" className={classes("grid aspect-3/2 w-full place-items-center bg-surface-container p-2 text-center text-on-surface titre", g.vide)}>{sansPhoto}</span>}
      <span className={classes("flex items-start gap-2", g.texte)}>
        {choix}
        <span className="min-w-0 grow">
          <span data-voyage={voyage} className={classes("w-fit wrap-anywhere", g.titre)}>{titre}</span>
          {children}
        </span>
      </span>
    </Balise>
  );
}
