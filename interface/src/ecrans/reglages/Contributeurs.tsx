import liste from "../../../../contributeurs/liste.json";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { phrase, t } from "@/langues";

type Contributeur = { nom: string; github: string; linkedin?: string; depuis: string };

const PHOTOS = import.meta.glob<string>("../../../../contributeurs/photos/*.jpg", { query: "?url", import: "default", eager: true });
const photo = (c: Contributeur) => PHOTOS[`../../../../contributeurs/photos/${c.github}.jpg`];

/** Par date de première contribution, quel que soit l'ordre du fichier : la première personne est à l'origine du projet. */
const CONTRIBUTEURS = [...(liste as Contributeur[])].sort((a, b) => a.depuis.localeCompare(b.depuis));

/** Qui a fait l'app. La liste et les photos sont dans contributeurs/, et partent avec l'app : rien n'est demandé à un autre site. */
export const Contributeurs = () => (
  <>
    <h4 id="titre-contributeurs" className="mt-6 font-medium">{t("Contributeurs")}</h4>
    <ul aria-labelledby="titre-contributeurs" className="mt-3 flex flex-wrap gap-x-8 gap-y-4">
      {CONTRIBUTEURS.map((c, rang) => (
        <li key={c.github} className="flex items-center gap-3">
          <img src={photo(c)} alt="" className="size-12 shrink-0 rounded-full bg-surface-container object-cover" />
          <span>
            <LienTexte href={c.linkedin ?? `https://github.com/${c.github}`} target="_blank" rel="noreferrer">{c.nom}</LienTexte>
            {rang === 0 && <span className="block text-sm text-on-surface-variant">{t("À l'origine du projet")}</span>}
          </span>
        </li>
      ))}
    </ul>
    <p className="mt-4 text-sm text-on-surface-variant">
      {phrase("Recap est un projet ouvert : <a>viens y participer</a>.", { a: (x) => <LienTexte href="https://github.com/badga24/recap#contribuer" target="_blank" rel="noreferrer">{x}</LienTexte> })}
    </p>
  </>
);
