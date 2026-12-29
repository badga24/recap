import { useEffect, useRef } from "react";

const RIRE = "recap:rire";

/** Fait rire le logo : une étape est franchie. Jamais pour une erreur, un envoi à une IA ou une suppression. */
export const faireRire = () => void dispatchEvent(new Event(RIRE));

export function ecouterRire(rire: () => void) {
  addEventListener(RIRE, rire);
  return () => removeEventListener(RIRE, rire);
}

/** Fait rire le logo quand ce nombre augmente sous les yeux du créateur : une histoire de plus est écrite. Pas en ouvrant l'écran. */
export function useRireSiMonte(nombre: number | undefined) {
  const avant = useRef<number>(undefined);
  useEffect(() => {
    if (nombre === undefined) return;
    if (avant.current !== undefined && nombre > avant.current) faireRire();
    avant.current = nombre;
  }, [nombre]);
}
