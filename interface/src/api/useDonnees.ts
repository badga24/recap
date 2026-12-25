import { useCallback, useEffect, useRef, useState } from "react";
import { raison } from "./client";

/** Lit des données, et les relit régulièrement tant que `vivant` le demande. */
export function useDonnees<T>(lire: () => Promise<T>, vivant: (t: T) => boolean = () => false, rythme = 1500) {
  const [donnees, setDonnees] = useState<T>();
  const [erreur, setErreur] = useState("");
  const derniers = useRef({ lire, vivant });
  derniers.current = { lire, vivant };

  const recharger = useCallback(async () => {
    try {
      setDonnees(await derniers.current.lire());
      setErreur("");
    } catch (e) {
      setErreur(raison(e));
    }
  }, []);

  useEffect(() => void recharger(), [recharger]);

  const actif = donnees !== undefined && derniers.current.vivant(donnees);
  useEffect(() => {
    if (!actif) return;
    const minuteur = setInterval(() => void recharger(), rythme);
    return () => clearInterval(minuteur);
  }, [actif, recharger, rythme]);

  return { donnees, erreur, recharger };
}
