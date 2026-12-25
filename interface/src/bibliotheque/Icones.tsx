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

export const IconeCouper = ({ className = "size-6" }: Props) => <svg {...trait} className={className}><path d="M12 3v9M6.3 6.8a8 8 0 1 0 11.4 0" /></svg>;
