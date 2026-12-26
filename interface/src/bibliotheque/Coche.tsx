import { classes } from "./en";

type Props = {
  faite: boolean;
  /** Ce qu'elle dit, pour les lecteurs d'écran. Sans lui, elle ne fait que doubler un texte déjà là. */
  nom?: string;
  className?: string;
};

/** « C'est bon ». Elle se dessine quand « faite » devient vrai sous les yeux du créateur ; déjà vraie à l'ouverture, elle est simplement là. */
export const Coche = ({ faite, nom, className }: Props) => (
  <span className={classes("inline-block shrink-0 align-[-0.2em] text-success transition-[width,scale] duration-300 ease-out motion-reduce:transition-none", faite ? "w-[1.15em] scale-100" : "w-0 scale-0", className)}>
    <svg viewBox="0 0 24 24" aria-hidden="true" className="block size-[1.15em]">
      <circle cx="12" cy="12" r="12" className="fill-success-container" />
      <path
        d="M6.5 12.5l3.8 3.8 7.2-8" pathLength="1" strokeDasharray="1" strokeDashoffset={faite ? 0 : 1}
        fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
        className="transition-[stroke-dashoffset] delay-150 duration-300 motion-reduce:transition-none"
      />
    </svg>
    {faite && nom && <span className="sr-only">{nom}</span>}
  </span>
);
