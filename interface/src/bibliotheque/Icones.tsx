type Props = { className?: string };
const trait = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const IconeReglages = ({ className = "size-6" }: Props) => (
  <svg {...trait} className={className}>
    <circle cx="12" cy="12" r="6.5" />
    <circle cx="12" cy="12" r="2" />
    <path strokeWidth="3" strokeLinecap="butt" d="M12 5.5V2M12 18.5V22M5.5 12H2M18.5 12H22M7.4 7.4L4.9 4.9M16.6 16.6l2.5 2.5M7.4 16.6l-2.5 2.5M16.6 7.4l2.5-2.5" />
  </svg>
);

export const IconePlus = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M12 5v14M5 12h14" /></svg>;

export const IconeCrayon = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M4 20l1-4.5L16.5 4l3.5 3.5L8.5 19zM14 6.5l3.5 3.5" /></svg>;

/** Un texte ou un PDF. */
export const IconeDocument = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" /></svg>;

/** Une IA. */
export const IconeEtincelle = ({ className = "size-6" }: Props) => (
  <svg {...trait} className={className}><path d="M11 4l1.9 5.1L18 11l-5.1 1.9L11 18l-1.9-5.1L4 11l5.1-1.9zM19 16v5M16.5 18.5h5" /></svg>
);

/** Une signature. */
export const IconePlume = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M4 16.5L15.5 5l3.5 3.5L7.5 20H4zM13 7.5l3.5 3.5M12 20h8" /></svg>;

export const IconeVisage = ({ className = "size-6" }: Props) => (
  <svg {...trait} className={className}><circle cx="12" cy="12" r="9" /><path d="M9 10v.01M15 10v.01M8.5 14.5a4.5 4.5 0 0 0 7 0" /></svg>
);

/** Une façon de raconter. */
export const IconeBulle = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M4 5h16v11h-8l-4.5 4v-4H4zM8 9.5h8M8 12.5h5" /></svg>;

export const IconeCouper = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M12 3v9M6.3 6.8a8 8 0 1 0 11.4 0" /></svg>;

/** Une app de cet ordinateur. */
export const IconeOrdinateur = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M5 5h14v10H5zM2.5 19h19" /></svg>;

export const IconeCle = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><circle cx="8" cy="15.5" r="4" /><path d="M11 12.5L19.5 4M15.5 8l3 3" /></svg>;

/** Une adresse en ligne. */
export const IconeLien = ({ className = "size-6" }: Props) => (
  <svg {...trait} className={className}><path d="M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7l1.1-1.1" /></svg>
);

/** Une explication à ouvrir. */
export const IconeAide = ({ className = "size-6" }: Props) => (
  <svg {...trait} className={className}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 16.5v.01" /></svg>
);

/** Envoyer un message. */
export const IconeEnvoyer = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M12 19V5M6 11l6-6 6 6" /></svg>;

export const IconeRetour = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>;

export const IconeSuite = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M9 5l7 7-7 7" /></svg>;

export const IconeLecture = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M8 5.5l10.5 6.5L8 18.5z" /></svg>;

export const IconePause = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M8.5 6v12M15.5 6v12" /></svg>;

export const IconeFermer = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M6 6l12 12M18 6L6 18" /></svg>;

/** Recommencer. */
export const IconeRefaire = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L20 9.5M20 4.5v5h-5" /></svg>;

/** Deux choses côte à côte. */
export const IconeComparer = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M4 5h6v14H4zM14 5h6v14h-6z" /></svg>;

export const IconeImage = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M4 5h16v14H4zM4 16l4.5-4.5L16 19M13 16l2.5-2.5L20 18M15 9v.01" /></svg>;

/** Garder, retenir. Pour dire que c'est fait : Coche. */
export const IconeGarder = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
