import { useState } from "react";
import { api, type FicheSurMesure, type LienSurMesure, type MessageSurMesure } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { aQui, parDefaut, type Choix } from "@/communs/modeles";

const VIDE: FicheSurMesure = { libelle: "", regle: "", source: "image", concerne: "personne", confiance: false };

const enFiche = ({ libelle, regle, source, concerne, confiance }: FicheSurMesure): FicheSurMesure => ({ libelle, regle, source, concerne, confiance });

/** Une conversation avec l'IA, et la fiche qui en sort. Chaque réponse remplace la fiche, à partir de celle du moment. */
export function useSurMesure(lien: LienSurMesure | undefined, modeles: Choix[]) {
  const [depart] = useState(() => (lien ? enFiche(lien) : VIDE));
  const [fiche, setFiche] = useState(depart);
  const [echange, setEchange] = useState<MessageSurMesure[]>([]);
  const [message, setMessage] = useState("");
  const [choix, setChoix] = useState<string>();
  const { message: refus, enCours, agir } = useAction();
  const modele = modeles.find((c) => c.cle === (choix ?? parDefaut(modeles, "decrire_lien")));
  const remplie = fiche.regle.trim() !== "" && fiche.libelle.trim() !== "";

  const envoyer = () => agir(async () => {
    if (!modele) return;
    const suite: MessageSurMesure[] = [...echange, { de: "createur", texte: message.trim() }];
    const { reponse, ...proposee } = await api.proposerSurMesure({ echange: suite, ...(remplie && { fiche }), fige: lien?.servi ?? false, ...aQui(modele) });
    setFiche({ ...proposee, confiance: fiche.confiance });
    setEchange(reponse ? [...suite, { de: "ia", texte: reponse }] : suite);
    setMessage("");
  });

  return {
    fiche, remplie, changer: (x: Partial<FicheSurMesure>) => setFiche((avant) => ({ ...avant, ...x })),
    echange, message, ecrire: setMessage, envoyer, enCours, refus,
    modele, choisir: setChoix,
    touchee: JSON.stringify(fiche) !== JSON.stringify(depart) || message.trim() !== "",
  };
}
