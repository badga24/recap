import { useEffect, useRef, useState } from "react";
import { travail, type EssaiPhoto, type EssaiTexte } from "@/api/analyse";
import { raison } from "@/api/client";
import { aQui, type Choix } from "@/communs/modeles";

type Resultat<T> = { liens: string[]; vu?: T; erreur?: string };
export type PhotoATester = { cle: number; nom: string; fichier: File; adresse: string; enCours?: boolean; resultat?: Resultat<EssaiPhoto> };

export const PHOTOS_MAX = 12;
let cle = 0;

/** Les photos et le texte d'un test, et ce que l'IA y trouve. Tout reste dans la page : la fermer oublie tout. */
export function useTest() {
  const [photos, setPhotos] = useState<PhotoATester[]>([]);
  const [texte, setTexte] = useState("");
  const [lu, setLu] = useState<Resultat<EssaiTexte>>();
  const [enCours, setEnCours] = useState(false);
  const ouvert = useRef(true);
  const adresses = useRef<string[]>([]);

  useEffect(() => {
    ouvert.current = true;
    return () => {
      ouvert.current = false; // les photos pas encore parties ne partiront pas
      adresses.current.forEach((a) => URL.revokeObjectURL(a));
    };
  }, []);

  const ajouter = (fichiers: File[]) => {
    const neuves = fichiers.map((fichier) => ({ cle: ++cle, nom: fichier.name, fichier, adresse: URL.createObjectURL(fichier) }));
    adresses.current.push(...neuves.map((p) => p.adresse));
    setPhotos((avant) => [...avant, ...neuves].slice(0, PHOTOS_MAX));
  };
  const changer = (qui: number, x: Partial<PhotoATester>) => setPhotos((avant) => avant.map((p) => (p.cle === qui ? { ...p, ...x } : p)));

  const lancer = async (modele: Choix, surPhotos: string[], dansTexte: string[]) => {
    setEnCours(true);
    setLu(undefined);
    setPhotos((avant) => avant.map((p) => ({ ...p, resultat: undefined })));
    const file = surPhotos.length > 0 ? [...photos] : [];
    const suivante = async (): Promise<void> => {
      const p = file.shift();
      if (!p || !ouvert.current) return;
      changer(p.cle, { enCours: true });
      const resultat = await essayer(surPhotos, () => travail.essayerPhoto(p.fichier, surPhotos, aQui(modele)));
      changer(p.cle, { enCours: false, resultat });
      return suivante();
    };
    const leTexte = async () => {
      if (dansTexte.length > 0 && texte.trim()) setLu(await essayer(dansTexte, () => travail.essayerTexte(texte.trim(), dansTexte, aQui(modele))));
    };
    // Un modèle de cet ordinateur l'occupe déjà tout entier : une photo à la fois.
    await Promise.all([leTexte(), ...Array.from({ length: modele.en_ligne ? 3 : 1 }, suivante)]);
    setEnCours(false);
  };

  return { photos, ajouter, retirer: (qui: number) => setPhotos((avant) => avant.filter((p) => p.cle !== qui)), texte, ecrire: setTexte, lu, enCours, lancer };
}

async function essayer<T>(liens: string[], demander: () => Promise<T>): Promise<Resultat<T>> {
  try {
    return { liens, vu: await demander() };
  } catch (e) {
    return { liens, erreur: raison(e) }; // les autres photos disent quand même quelque chose
  }
}
