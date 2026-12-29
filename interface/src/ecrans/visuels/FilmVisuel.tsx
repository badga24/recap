import { useAction } from "@/api/useAction";
import { adressePage, studio, type Visuel } from "@/api/visuels";
import { Avancement } from "@/bibliotheque/Avancement";
import { Bouton } from "@/bibliotheque/Bouton";
import { t } from "@/langues";

/** Ce qu'on emporte, juste sous l'aperçu : la vidéo pour les messageries, ou la page, qui s'ouvre partout. */
export function FilmVisuel({ visuel: v, apres }: { visuel: Visuel; apres: () => Promise<void> }) {
  const { message, enCours, agir } = useAction();
  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    await apres();
  });
  const { etat, part, erreur, taille } = v.film;
  return (
    <section aria-label={t("Emporter")} className="mx-auto mt-4 grid w-full max-w-72 gap-2 text-center">
      {etat === "pret" && <Bouton en="a" href={`/api/visuels/${v.id}/film`}>{t("Télécharger la vidéo ({n} Mo)", { n: Math.max(1, Math.round((taille ?? 0) / 1e6)) })}</Bouton>}
      {(etat === "absent" || etat === "echec") && <Bouton disabled={enCours} onClick={() => faire(() => studio.filmer(v.id))}>{t("Faire la vidéo")}</Bouton>}
      {etat === "en_cours" && (
        <div className="text-sm">
          <p className="mb-2">{t("Vidéo en cours : {n} %. Elle prend quelques minutes, tu peux continuer.", { n: Math.round(part * 100) })}</p>
          <Avancement part={part} nom={t("Vidéo")} />
          <Bouton onClick={() => faire(() => studio.annulerFilm(v.id))} genre="discret" className="mt-1">{t("Annuler")}</Bouton>
        </div>
      )}
      <Bouton en="a" href={`${adressePage(v.id)}?telecharger=true`} genre="cadre">{t("Télécharger la page")}</Bouton>
      {etat === "pret" && <Bouton disabled={enCours} onClick={() => faire(() => studio.filmer(v.id))} genre="discret">{t("Refaire la vidéo")}</Bouton>}
      <p role="status" className="text-sm text-error wrap-anywhere empty:hidden">{message || erreur}</p>
      <p className="text-xs text-on-surface-variant">{t("La page se regarde dans un navigateur, sans Internet. La vidéo, verticale, s'envoie partout.")}</p>
    </section>
  );
}
