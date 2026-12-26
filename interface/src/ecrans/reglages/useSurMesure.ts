import { useState } from "react";
import type { Moteur } from "@/api/analyse";
import { api, type FicheSurMesure, type LienSurMesure, type MessageSurMesure } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { parDefaut } from "@/communs/ChoixModele";

const VIDE: FicheSurMesure = { libelle: "", regle: "", source: "image", concerne: "personne", precise: "rien", confiance: false };

const enFiche = ({ libelle, regle, source, concerne, precise, confiance }: FicheSurMesure): FicheSurMesure => ({ libelle, regle, source, concerne, precise, confiance });

/** Une conversation avec l'IA, et la fiche qui en sort. Chaque réponse remplace la fiche, à partir de celle du moment. */
export function useSurMesure(lien: LienSurMesure | undefined, moteurs: Moteur[]) {
  const [depart] = useState(() => (lien ? enFiche(lien) : VIDE));
  const [fiche, setFiche] = useState(depart);
  const [echange, setEchange] = useState<MessageSurMesure[]>([]);
  const [message, setMessage] = useState("");
  const [choix, setChoix] = useState<number>();
  const { message: refus, enCours, agir } = useAction();
  const moteur = choix ?? parDefaut(moteurs, "decrire_lien");
  const remplie = fiche.regle.trim() !== "" && fiche.libelle.trim() !== "";

  const envoyer = () => agir(async () => {
    const suite: MessageSurMesure[] = [...echange, { de: "createur", texte: message.trim() }];
    const { reponse, ...proposee } = await api.proposerSurMesure({ echange: suite, ...(remplie && { fiche }), fige: lien?.servi ?? false, moteur_id: moteur });
    setFiche({ ...proposee, confiance: fiche.confiance });
    setEchange(reponse ? [...suite, { de: "ia", texte: reponse }] : suite);
    setMessage("");
  });

  return {
    fiche, remplie, changer: (x: Partial<FicheSurMesure>) => setFiche((avant) => ({ ...avant, ...x })),
    echange, message, ecrire: setMessage, envoyer, enCours, refus,
    moteur: moteurs.find((m) => m.id === moteur), choisir: setChoix,
    touchee: JSON.stringify(fiche) !== JSON.stringify(depart) || message.trim() !== "",
  };
}
