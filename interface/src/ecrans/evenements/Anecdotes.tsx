import { adresseVignette, api, type Anecdote, type EvenementOuvert } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { classes } from "@/bibliotheque/en";
import { useNaissances } from "@/bibliotheque/mouvement";
import { enListe, nomComplet, relever } from "@/communs/textes";
import { t } from "@/langues";

type Props = { evenement: EvenementOuvert; modifier: (a: Anecdote) => void; apres: () => Promise<void> };

const contexte = (a: Anecdote) =>
  [
    a.personnes.length > 0 && t("Sur {noms}", { noms: enListe(a.personnes.map(nomComplet)) }),
    a.auteur && t("racontée par {nom}", { nom: nomComplet(a.auteur) }),
  ].filter(Boolean).join(" · ");

/** Celles de l'événement, à relire et à corriger. On en ajoute avec le « + » d'une photo, d'un document ou d'une personne. */
export function Anecdotes({ evenement: e, modifier, apres }: Props) {
  const { message, enCours, agir } = useAction();
  const naissance = useNaissances(e.anecdotes.map((a) => a.id));
  if (e.anecdotes.length === 0 && e.fichiers.length === 0 && e.participants.length === 0) return null; // rien où toucher un « + »

  const supprimer = (a: Anecdote) => {
    if (!confirm(t("Supprimer cette anecdote ? Ce qui a été relevé dessus sera perdu."))) return;
    void agir(async () => {
      await api.supprimerAnecdote(a.id);
      await apres();
    });
  };

  return (
    <section aria-labelledby="anecdotes">
      <h3 id="anecdotes" className="text-lg titre">{t("Anecdotes")}</h3>
      {e.anecdotes.length === 0 && <p className="mt-2 text-sm text-on-surface-variant">{t("Un moment drôle, une phrase culte, un imprévu ? Touche le « + » d'une photo ou d'une personne pour le raconter.")}</p>}
      <p role="status" className="text-sm text-error">{message}</p>
      <ul className="mt-3 grid gap-3 lg:grid-cols-2">
        {e.anecdotes.map((a) => {
          const { className, style } = naissance(a.id);
          return (
            <Carte en="li" key={a.id} style={style} className={classes("flex flex-col justify-between gap-2", className)}>
              <div className="flex items-start gap-4">
                {e.fichiers.filter((f) => f.forme !== null && a.fichiers.includes(f.id)).slice(0, 1).map((f) => (
                  <img key={f.id} src={adresseVignette(f)} alt={f.nom} loading="lazy" className="h-20 max-w-32 shrink-0 rounded-lg object-cover" />
                ))}
                <div className="min-w-0">
                  <p className="whitespace-pre-wrap wrap-anywhere">{a.texte}</p>
                  <p className="mt-1 text-sm text-on-surface-variant wrap-anywhere">
                    {[contexte(a), ...e.fichiers.filter((f) => f.forme === null && a.fichiers.includes(f.id)).map((f) => f.nom)].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
              <div className="-mx-2 flex flex-wrap items-center">
                <Bouton en="a" href={`#/evenements/${e.id}/liens/${a.extrait_id}`} genre="discret">{relever(a.nb_liens)}</Bouton>
                <Bouton onClick={() => modifier(a)} genre="discret">{t("Modifier")}</Bouton>
                <Bouton disabled={enCours} onClick={() => supprimer(a)} genre="discret">{t("Supprimer")}</Bouton>
              </div>
            </Carte>
          );
        })}
      </ul>
    </section>
  );
}
