import { useCallback, useEffect, useRef, useState } from "react";
import { raison } from "./client";

/** Lit des données, et les relit régulièrement tant que `vivant` le demande. */
export function useDonnees<T>(lire: () => Promise<T>, vivant: (t: T) => boolean = () => false, rythme = 1500) {
  const [donnees, setDonnees] = useState<T>();
  const [erreur, setErreur] = useState("");
  const derniers = useRef({ lire, vivant });
  derniers.current = { lire, vivant };
  const lectures = useRef({ parties: 0, affichee: 0 });

  const recharger = useCallback(async () => {
    const rang = ++lectures.current.parties;
    // Une lecture partie plus tôt peut arriver plus tard : elle ne remplace pas ce qui est plus récent.
    const montrer = (afficher: () => void) => {
      if (rang < lectures.current.affichee) return;
      lectures.current.affichee = rang;
      afficher();
    };
    try {
      const lues = await derniers.current.lire();
      montrer(() => {
        setDonnees(lues);
        setErreur("");
      });
    } catch (e) {
      montrer(() => setErreur(raison(e)));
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
