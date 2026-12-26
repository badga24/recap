import { useAction } from "@/api/useAction";
import { adressePage, studio, type Visuel } from "@/api/visuels";
import { Avancement } from "@/bibliotheque/Avancement";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { t } from "@/langues";

/** Ce qu'on emporte : la page, qui s'ouvre partout, et la vidéo pour les messageries. */
export function FilmVisuel({ visuel: v, apres }: { visuel: Visuel; apres: () => Promise<void> }) {
  const { message, enCours, agir } = useAction();
  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    await apres();
  });
  const { etat, part, erreur, taille } = v.film;
  return (
    <Carte en="section">
      <h3 className="titre">{t("Emporter")}</h3>
      <div className="mt-3 flex flex-wrap gap-2">
        <Bouton en="a" href={`${adressePage(v.id)}?telecharger=true`} genre="cadre">{t("Télécharger la page")}</Bouton>
        {etat === "pret" && <Bouton en="a" href={`/api/visuels/${v.id}/film`}>{t("Télécharger la vidéo ({n} Mo)", { n: Math.max(1, Math.round((taille ?? 0) / 1e6)) })}</Bouton>}
        {(etat === "absent" || etat === "echec") && <Bouton disabled={enCours} onClick={() => faire(() => studio.filmer(v.id))} genre="cadre">{t("Faire la vidéo")}</Bouton>}
      </div>
      {etat === "en_cours" && (
        <div className="mt-3 text-sm">
          <p className="mb-2">{t("Vidéo en cours : {n} %. Elle prend quelques minutes, tu peux continuer.", { n: Math.round(part * 100) })}</p>
          <Avancement part={part} nom={t("Vidéo")} />
          <Bouton onClick={() => faire(() => studio.annulerFilm(v.id))} genre="discret" className="-mx-2 mt-1">{t("Annuler")}</Bouton>
        </div>
      )}
      <p role="status" className="mt-2 text-sm text-error wrap-anywhere">{message || erreur}</p>
      <p className="mt-2 text-sm text-on-surface-variant">{t("La page se regarde dans un navigateur, sans Internet. La vidéo, verticale, s'envoie partout.")}</p>
    </Carte>
  );
}
