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

export const IconeCocher = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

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
