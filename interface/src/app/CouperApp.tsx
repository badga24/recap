import { useEffect, useRef } from "react";
import { Alerte } from "@/bibliotheque/Alerte";
import { bouton, boutonDiscret } from "@/bibliotheque/styles";
import { programme } from "@/donnees/programme";
import { useAction } from "@/donnees/useAction";

/** Demande confirmation avant d'arrêter le programme : sans terminal, rien d'autre ne dit qu'il tourne encore. */
export function CouperApp({ annuler, apres }: { annuler: () => void; apres: () => void }) {
  const boite = useRef<HTMLDialogElement>(null);
  const { message, enCours, agir } = useAction();
  useEffect(() => boite.current?.showModal(), []);
  const couper = async () => { if (await agir(programme.quitter)) apres(); };

  return (
    <dialog
      ref={boite}
      onClose={annuler}
      onClick={(e) => e.target === e.currentTarget && boite.current?.close()}
      aria-labelledby="couper"
      aria-describedby="couper-effets"
      className="m-auto w-[calc(100%-2.5rem)] max-w-md rounded-xl bg-surface text-on-surface backdrop:bg-inverse-surface/40"
    >
      <div className="p-6">
        <h2 id="couper" className="text-2xl titre">Couper Recap ?</h2>
        <div id="couper-effets" className="mt-3 space-y-3 text-on-surface-variant">
          <p>Recap tourne en arrière-plan sur ton ordinateur, même quand tu fermes cet onglet. Si tu le coupes :</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Une analyse en cours se met en pause : tu pourras la reprendre.</li>
            <li>Une vidéo en préparation sera à refaire.</li>
            <li>Tes liens de partage ne s'ouvriront plus.</li>
          </ul>
          <p>Tes photos et tes récaps restent là. Pour revenir, relance le programme.</p>
        </div>
        <Alerte>{message}</Alerte>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button onClick={() => boite.current?.close()} className={boutonDiscret}>Annuler</button>
          <button disabled={enCours} onClick={couper} className={bouton}>Couper l'app</button>
        </div>
      </div>
    </dialog>
  );
}
