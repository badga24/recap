import { useState } from "react";
import { api, type FicheSurMesure, type LienSurMesure, type MessageSurMesure } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { aQui, parDefaut, type Choix } from "@/communs/modeles";
import { t } from "@/langues";

const VIDE: FicheSurMesure = { libelle: "", regle: "", source: "image", concerne: "personne", confiance: false, groupe: null, remplace: null };

const enFiche = ({ libelle, regle, source, concerne, confiance, groupe, remplace }: FicheSurMesure): FicheSurMesure =>
  ({ libelle, regle, source, concerne, confiance, groupe, remplace });

/** Une conversation avec l'IA, et la fiche qui en sort. Chaque réponse remplace la fiche, à partir de celle du moment. */
export function useSurMesure(lien: LienSurMesure | undefined, depuis: Partial<FicheSurMesure> | undefined, fige: boolean, modeles: Choix[]) {
  const [depart] = useState(() => (lien ? enFiche(lien) : { ...VIDE, ...depuis }));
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
    const { reponse, ...proposee } = await api.proposerSurMesure({ echange: suite, ...((remplie || fige) && { fiche: { ...fiche, regle: fiche.regle.trim() || t("À définir.") } }), fige, ...aQui(modele) });
    setFiche({ ...fiche, ...proposee });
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
