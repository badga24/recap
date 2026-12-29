import type { ReactNode } from "react";

const photo = { fill: "currentColor", opacity: 0.3 };
const ligne = (y: number, l = 12, h = 2) => <rect key={y} x={(24 - l) / 2} y={y} width={l} height={h} rx={h / 2} fill="currentColor" />;

/** Où vont la photo, pâle, et le texte, dans chaque présentation. */
const DESSINS: Record<string, ReactNode> = {
  titre: <>{ligne(14, 16, 4)}{ligne(21, 11, 4)}</>,
  photo: <><rect x="0" y="0" width="24" height="40" {...photo} />{ligne(30, 16)}{ligne(34)}</>,
  mosaique: <>{[4, 13].flatMap((x) => [5, 14, 23].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="7.5" height="7.5" rx="1.5" {...photo} />))}{ligne(34)}</>,
  chiffre: <><text x="12" y="23" textAnchor="middle" fontSize="18" fontWeight="700" fill="currentColor">9</text>{ligne(29)}</>,
  comparaison: <><rect x="4" y="4" width="13" height="16" rx="2" {...photo} /><rect x="8" y="12" width="13" height="16" rx="2" {...photo} />{ligne(33)}</>,
  duo: <><circle cx="8.5" cy="15" r="6" {...photo} /><circle cx="15.5" cy="15" r="6" {...photo} />{ligne(27, 14)}{ligne(31, 9)}</>,
  citation: <><text x="12" y="18" textAnchor="middle" fontSize="18" fontWeight="700" fill="currentColor">«</text>{ligne(22, 15)}{ligne(26)}{ligne(30, 8)}</>,
  extrait_video: <><rect x="0" y="0" width="24" height="40" {...photo} /><path d="M9.5 14l7 4.5-7 4.5z" fill="currentColor" />{ligne(33)}</>,
  diplome: <><rect x="3" y="7" width="18" height="24" rx="2" fill="none" stroke="currentColor" strokeWidth="1.2" />{ligne(12, 10)}{ligne(16, 7)}<circle cx="12" cy="24.5" r="3" {...photo} /></>,
  final: <><rect x="3" y="5" width="18" height="20" rx="3" {...photo} />{ligne(29, 14)}{ligne(33, 9)}</>,
};
/** Une scène du créateur : tout peut y arriver. */
const SUR_MESURE = <><path d="M12 6l2.2 6.3 6.3 2.2-6.3 2.2L12 23l-2.2-6.3-6.3-2.2 6.3-2.2z" fill="currentColor" />{ligne(29, 14)}{ligne(33, 9)}</>;

/** Une présentation de scène en quelques traits : on la choisit sans avoir à la connaître par son nom. */
export const Schema = ({ modele }: { modele: string }) => (
  <svg viewBox="0 0 24 40" aria-hidden="true" className="h-16 overflow-hidden rounded border border-current">{DESSINS[modele] ?? SUR_MESURE}</svg>
);
