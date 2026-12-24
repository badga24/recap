import { adresseFichier, adresseVignette, type Fichier } from "./api";
import { duree, moment } from "./textes";

const genre = (mime: string) => (mime.startsWith("video/") ? "Vidéo" : mime === "application/pdf" ? "PDF" : "Texte");

export function CarteFichier({ fichier: f, supprimer }: { fichier: Fichier; supprimer: () => void }) {
  return (
    <li className="overflow-hidden rounded-xl border border-trait bg-carte">
      <a href={adresseFichier(f)} target="_blank" rel="noreferrer" aria-label={`Ouvrir ${f.nom}`} className="block aspect-square bg-trait/40">
        {f.mime_type.startsWith("image/") ? (
          <img src={adresseVignette(f)} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <span className="flex size-full items-center justify-center text-discret">
            {genre(f.mime_type)}{f.duree_ms !== null && ` · ${duree(f.duree_ms)}`}
          </span>
        )}
      </a>
      <div className="p-2 text-xs">
        <p className="truncate" title={f.nom}>{f.nom}</p>
        <div className="flex items-center justify-between gap-2 text-discret">
          <span>{f.pris_le ? moment(f.pris_le) : "Sans date"}</span>
          <button onClick={supprimer} aria-label={`Supprimer ${f.nom}`} className="rounded px-1 py-1 hover:text-accent hover:underline">
            Supprimer
          </button>
        </div>
      </div>
    </li>
  );
}
