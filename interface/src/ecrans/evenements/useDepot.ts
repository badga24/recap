import { useRef, useState } from "react";
import { Refus } from "@/api/client";
import { api } from "@/api/evenements";
import { t } from "@/langues";

export type Bilan = { total: number; faits: number; doublons: string[]; refus: { nom: string; raison: string }[] };

const VIDE: Bilan = { total: 0, faits: 0, doublons: [], refus: [] };

/** Envoie les fichiers un par un. En déposer d'autres pendant l'envoi les ajoute à la suite. */
export function useDepot(evenement: number, apres: () => Promise<void>) {
  const attente = useRef<File[]>([]);
  const [bilan, setBilan] = useState(VIDE);
  const [enCours, setEnCours] = useState(false);
  const occupe = useRef(false);

  const deposer = async (fichiers: File[]) => {
    if (fichiers.length === 0) return;
    attente.current.push(...fichiers);
    if (occupe.current) {
      setBilan((b) => ({ ...b, total: b.total + fichiers.length }));
      return;
    }
    occupe.current = true;
    setEnCours(true);
    setBilan({ ...VIDE, total: fichiers.length });
    for (let f = attente.current.shift(); f; f = attente.current.shift()) {
      const { name: nom } = f;
      try {
        const { doublon } = await api.deposer(evenement, f);
        setBilan((b) => ({ ...b, faits: b.faits + 1, doublons: doublon ? [...b.doublons, nom] : b.doublons }));
      } catch (e) {
        const raison = e instanceof Refus ? e.message : t("L'envoi n'a pas abouti. Si c'est un dossier, dépose son contenu.");
        setBilan((b) => ({ ...b, faits: b.faits + 1, refus: [...b.refus, { nom, raison }] }));
      }
    }
    occupe.current = false;
    setEnCours(false);
    await apres();
  };

  return { bilan, enCours, deposer };
}
