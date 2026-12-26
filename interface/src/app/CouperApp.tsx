import { programme } from "@/api/programme";
import { useAction } from "@/api/useAction";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Fenetre } from "@/bibliotheque/Fenetre";

/** Demande confirmation avant d'arrêter le programme : sans terminal, rien d'autre ne dit qu'il tourne encore. */
export function CouperApp({ annuler, apres }: { annuler: () => void; apres: () => void }) {
  const { message, enCours, agir } = useAction();
  const couper = async () => { if (await agir(programme.quitter)) apres(); };

  return (
    <Fenetre titre="Couper Recap ?" fermer={annuler}>
      <div className="mt-3 space-y-3 text-on-surface-variant">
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
        <Bouton onClick={annuler} genre="discret">Annuler</Bouton>
        <Bouton disabled={enCours} onClick={couper}>Couper l'app</Bouton>
      </div>
    </Fenetre>
  );
}
