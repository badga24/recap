import { adresseFichier, adresseVignette, type Fichier } from "@/api/evenements";
import { Bouton } from "@/bibliotheque/Bouton";
import { IconeBulle, IconeDocument, IconeFermer, IconePlus } from "@/bibliotheque/Icones";
import { duree, moment } from "@/communs/textes";
import { compter, t } from "@/langues";

type Props = { evenement: number; fichier: Fichier; anecdotes: number; raconter: () => void; supprimer: () => void };

const ETIQUETTE = "pointer-events-none absolute bottom-2 left-2 flex gap-1 text-xs text-inverse-on-surface *:flex *:items-center *:gap-1 *:rounded-full *:bg-inverse-surface/80 *:px-2 *:py-0.5";

/** Une photo, une vidéo ou un document, à la taille que la galerie lui donne. L'ouvrir : le voir en grand, et dire qui y est. */
export function CarteFichier({ evenement, fichier: f, anecdotes, raconter, supprimer }: Props) {
  const image = f.forme !== null;
  // Un document sans texte lisible n'a rien à relever : on ouvre le fichier lui-même.
  const lien = f.extraits[0] !== undefined ? { href: `#/evenements/${evenement}/liens/${f.extraits[0]}` } : { href: adresseFichier(f), target: "_blank", rel: "noreferrer" };
  const detail = `${f.nom} · ${f.pris_le ? moment(f.pris_le) : t("Sans date")}`;
  return (
    <div className="group relative size-full overflow-hidden rounded-lg bg-surface-container">
      <a {...lien} title={detail} aria-label={t("Ouvrir {nom}", { nom: f.nom })} className="block size-full -outline-offset-4">
        {image
          ? <img src={adresseVignette(f)} alt="" loading="lazy" className="size-full object-cover" />
          : (
            <span className="flex size-full flex-col items-center justify-center gap-2 p-3 pb-10 text-center text-xs">
              <IconeDocument className="size-8 shrink-0 text-on-surface-variant" />
              <span className="line-clamp-3 wrap-anywhere">{f.nom}</span>
            </span>
          )}
      </a>
      <span className={ETIQUETTE}>
        {f.duree_ms !== null && <span>▶ {duree(f.duree_ms)}</span>}
        {anecdotes > 0 && <span title={compter(anecdotes, "anecdote")}><IconeBulle className="size-3.5" />{anecdotes}</span>}
      </span>
      <Bouton genre="pose" onClick={raconter} aria-label={t("Ajouter une anecdote sur {nom}", { nom: f.nom })} title={t("Ajouter une anecdote")} className="absolute right-2 bottom-2"><IconePlus className="size-5" /></Bouton>
      {/* À la souris, elle attend le survol : une croix sur chaque photo gênerait la lecture. Au doigt, il n'y a pas de survol. */}
      <Bouton
        genre="pose" onClick={supprimer} aria-label={t("Supprimer {nom}", { nom: f.nom })} title={t("Supprimer")}
        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
      >
        <IconeFermer className="size-4" />
      </Bouton>
    </div>
  );
}
