import { programme } from "@/api/programme";
import { useAction } from "@/api/useAction";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { t } from "@/langues";

/** Demande confirmation avant d'arrêter le programme : sans terminal, rien d'autre ne dit qu'il tourne encore. */
export function CouperApp({ annuler, apres }: { annuler: () => void; apres: () => void }) {
  const { message, enCours, agir } = useAction();
  const couper = async () => { if (await agir(programme.quitter)) apres(); };

  return (
    <Fenetre titre={t("Couper Recap ?")} fermer={annuler}>
      <div className="mt-3 space-y-3 text-on-surface-variant">
        <p>{t("Recap tourne en arrière-plan sur ton ordinateur, même quand tu fermes cet onglet. Si tu le coupes :")}</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t("Une analyse en cours se met en pause : tu pourras la reprendre.")}</li>
          <li>{t("Une vidéo en préparation sera à refaire.")}</li>
          <li>{t("Tes liens de partage ne s'ouvriront plus.")}</li>
        </ul>
        <p>{t("Tes photos et tes récaps restent là. Pour revenir, relance le programme.")}</p>
      </div>
      <Alerte>{message}</Alerte>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Bouton onClick={annuler} genre="discret">{t("Annuler")}</Bouton>
        <Bouton disabled={enCours} onClick={couper}>{t("Couper l'app")}</Bouton>
      </div>
    </Fenetre>
  );
}
