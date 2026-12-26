import { useRef, useState, type ChangeEvent } from "react";
import { useAction } from "@/api/useAction";
import { studio, type Marque, type Musique } from "@/api/visuels";
import { Etiquette, Liste } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { t } from "@/langues";

type Props = {
  marques: Marque[];
  musiques: Musique[];
  marque: number;
  musique: string;
  changer: (h: { marque?: number; musique?: string }) => void;
  recharger: () => Promise<void>;
};

/** La marque et la musique d'un visuel. */
export function ChoixHabillage({ marques, musiques, marque, musique, changer, recharger }: Props) {
  const { message, enCours, agir } = useAction();
  const [ecoute, setEcoute] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);
  const ajouter = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    void agir(async () => {
      const { id } = await studio.ajouterMusique(f);
      await recharger();
      changer({ musique: id });
    });
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Etiquette>
        {t("Signature")}
        <Liste value={marque} onChange={(e) => changer({ marque: Number(e.target.value) })}>
          {marques.map((m) => <option key={m.id} value={m.id}>{m.fourni ? t("{nom} (modèle)", { nom: m.nom }) : m.nom}</option>)}
        </Liste>
        <LienTexte href={`#/marques/${marque}`} className="mt-1 inline-block">{t("Voir ou changer les signatures")}</LienTexte>
      </Etiquette>
      <div className="text-sm">
        <label>
          {t("Musique")}
          <Liste value={musique} onChange={(e) => changer({ musique: e.target.value })}>
            <option value="">{t("Aucune")}</option>
            {musiques.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
          </Liste>
        </label>
        <div className="mt-1 flex flex-wrap gap-x-4">
          <LienTexte en="button" type="button" disabled={enCours} onClick={() => fichier.current?.click()}>{enCours ? t("Ajout…") : t("Ajouter un morceau")}</LienTexte>
          {musique && <LienTexte en="button" type="button" onClick={() => setEcoute(!ecoute)}>{ecoute ? t("Fermer") : t("Écouter")}</LienTexte>}
        </div>
        <input ref={fichier} type="file" accept="audio/*" onChange={ajouter} className="hidden" />
        {ecoute && musique && <audio controls autoPlay src={`/api/musiques/${musique}`} className="mt-2 w-full" />}
        {message && <p role="alert" className="mt-1 text-error">{message}</p>}
      </div>
    </div>
  );
}
