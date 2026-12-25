import { adresseFichier, adresseImage, adresseVignette, type Fichier } from "./api";
import { duree, moment, relever } from "./textes";

const genre = (mime: string) => (mime.startsWith("video/") ? "Vidéo" : mime === "application/pdf" ? "PDF" : "Texte");

type Props = { evenement: number; fichier: Fichier; supprimer: () => void };

export function CarteFichier({ evenement, fichier: f, supprimer }: Props) {
  return (
    <li className="overflow-hidden rounded-xl border border-trait bg-carte">
      <a href={f.mime_type === "image/heic" ? adresseImage(f.extraits[0]!, 2400, f.marque) : adresseFichier(f)} target="_blank" rel="noreferrer" aria-label={`Ouvrir ${f.nom}`} className="block aspect-square bg-trait/40">
        {f.mime_type.startsWith("image/") || (f.mime_type.startsWith("video/") && f.extraits.length > 0) ? (
          <span className="relative block size-full">
            <img src={adresseVignette(f)} alt="" loading="lazy" className="size-full object-cover" />
            {f.duree_ms !== null && <span className="absolute right-1 bottom-1 rounded bg-encre/80 px-1.5 text-xs text-white">▶ {duree(f.duree_ms)}</span>}
          </span>
        ) : (
          <span className="flex size-full items-center justify-center text-discret">
            {genre(f.mime_type)}{f.duree_ms !== null && ` · ${duree(f.duree_ms)}`}
          </span>
        )}
      </a>
      <div className="p-2 text-xs">
        <p className="truncate" title={f.nom}>{f.nom}</p>
        <p className="text-discret">{f.pris_le ? moment(f.pris_le) : "Sans date"}</p>
        <div className="flex items-center justify-between gap-2 text-discret">
          {f.extraits[0] !== undefined && (
            <a href={`#/evenements/${evenement}/liens/${f.extraits[0]}`} aria-label={`${relever(f.nb_liens)} : ${f.nom}`} className="py-1 font-medium text-accent hover:underline">
              {relever(f.nb_liens)}
            </a>
          )}
          <button onClick={supprimer} aria-label={`Supprimer ${f.nom}`} className="ml-auto rounded px-1 py-1 hover:text-accent hover:underline">
            Supprimer
          </button>
        </div>
      </div>
    </li>
  );
}
