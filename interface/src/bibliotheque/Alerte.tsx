import type { ReactNode } from "react";
import { alerte, attention } from "./styles";

/** Une erreur, ou un simple point d'attention quand rien n'a échoué. */
export function Alerte({ children, reessayer, style = alerte }: { children: ReactNode; reessayer?: () => void; style?: typeof alerte | typeof attention }) {
  if (!children) return null;
  return (
    <p role="alert" className={`mt-4 wrap-anywhere ${style}`}>
      {children} {reessayer && <button onClick={reessayer} className="underline">Réessayer</button>}
    </p>
  );
}
