import { useRef, useState, type ChangeEvent } from "react";
import { champ } from "@/bibliotheque/styles";
import { useAction } from "@/donnees/useAction";
import { studio, type Marque, type Musique } from "@/donnees/visuels";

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
      <label className="block text-sm">
        Signature
        <select value={marque} onChange={(e) => changer({ marque: Number(e.target.value) })} className={champ}>
          {marques.map((m) => <option key={m.id} value={m.id}>{m.nom}{m.fourni && " (modèle)"}</option>)}
        </select>
        <a href={`#/marques/${marque}`} className="mt-1 inline-block text-tertiary underline">Voir ou changer les signatures</a>
      </label>
      <div className="text-sm">
        <label>
          Musique
          <select value={musique} onChange={(e) => changer({ musique: e.target.value })} className={champ}>
            <option value="">Aucune</option>
            {musiques.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
          </select>
        </label>
        <div className="mt-1 flex flex-wrap gap-x-4">
          <button type="button" disabled={enCours} onClick={() => fichier.current?.click()} className="text-tertiary underline">{enCours ? "Ajout…" : "Ajouter un morceau"}</button>
          {musique && <button type="button" onClick={() => setEcoute(!ecoute)} className="text-tertiary underline">{ecoute ? "Fermer" : "Écouter"}</button>}
        </div>
        <input ref={fichier} type="file" accept="audio/*" onChange={ajouter} className="hidden" />
        {ecoute && musique && <audio controls autoPlay src={`/api/musiques/${musique}`} className="mt-2 w-full" />}
        {message && <p role="alert" className="mt-1 text-error">{message}</p>}
      </div>
    </div>
  );
}
