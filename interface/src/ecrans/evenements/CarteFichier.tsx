import { adresseFichier, adresseImage, adresseVignette, type Fichier } from "@/api/evenements";
import { classes } from "@/bibliotheque/en";
import type { useNaissances } from "@/bibliotheque/mouvement";
import { duree, moment, relever } from "@/communs/textes";
import { t } from "@/langues";

const genre = (mime: string) => (mime.startsWith("video/") ? t("Vidéo") : mime === "application/pdf" ? "PDF" : t("Texte"));

type Props = { evenement: number; fichier: Fichier; supprimer: () => void; naissance: ReturnType<ReturnType<typeof useNaissances>> };

export function CarteFichier({ evenement, fichier: f, supprimer, naissance }: Props) {
  return (
    <li style={naissance.style} className={classes("overflow-hidden rounded-lg border border-outline-variant bg-surface", naissance.className)}>
      <a href={f.mime_type === "image/heic" ? adresseImage(f.extraits[0]!, 2400, f.marque) : adresseFichier(f)} target="_blank" rel="noreferrer" aria-label={t("Ouvrir {nom}", { nom: f.nom })} className="block aspect-square bg-surface-container">
        {f.mime_type.startsWith("image/") || (f.mime_type.startsWith("video/") && f.extraits.length > 0) ? (
          <span className="relative block size-full">
            <img src={adresseVignette(f)} alt="" loading="lazy" className="size-full object-cover" />
            {f.duree_ms !== null && <span className="absolute right-2 bottom-2 rounded-full bg-inverse-surface/80 px-2 text-xs text-inverse-on-surface">▶ {duree(f.duree_ms)}</span>}
          </span>
        ) : (
          <span className="flex size-full items-center justify-center text-on-surface-variant">
            {genre(f.mime_type)}{f.duree_ms !== null && ` · ${duree(f.duree_ms)}`}
          </span>
        )}
      </a>
      <div className="p-2 text-xs">
        <p className="truncate" title={f.nom}>{f.nom}</p>
        <p className="text-on-surface-variant">{f.pris_le ? moment(f.pris_le) : t("Sans date")}</p>
        <div className="flex items-center justify-between gap-2 text-on-surface-variant">
          {f.extraits[0] !== undefined && (
            <a href={`#/evenements/${evenement}/liens/${f.extraits[0]}`} aria-label={t("{nom} : {etat}", { nom: relever(f.nb_liens), etat: f.nom })} className="py-1 font-medium text-tertiary hover:underline">
              {relever(f.nb_liens)}
            </a>
          )}
          <button onClick={supprimer} aria-label={t("Supprimer {nom}", { nom: f.nom })} className="ml-auto rounded px-1 py-1 hover:text-on-surface hover:underline">
            {t("Supprimer")}
          </button>
        </div>
      </div>
    </li>
  );
}
