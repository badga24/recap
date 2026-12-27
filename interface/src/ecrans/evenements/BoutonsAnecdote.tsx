import { Bouton } from "@/bibliotheque/Bouton";
import { IconePlus } from "@/bibliotheque/Icones";
import { compter, t } from "@/langues";

/** Combien il y en a déjà sur ce sujet, et comment en écrire une ou les lire. */
export type AvecAnecdotes = { nombre: number; ecrire: () => void; lire: () => void };

type Props = AvecAnecdotes & { nom: string };

/**
 * Le « + » d'une photo, d'un document ou d'une personne. Dès qu'il y a une anecdote, son nombre est juste dessous, à moitié caché.
 * Au survol, ou au clavier, les deux se rangent côte à côte. Au doigt, il n'y a pas de survol : ils sont l'un sous l'autre, en entier.
 */
export const BoutonsAnecdote = ({ nom, nombre, ecrire, lire }: Props) => (
  <div className="group/anecdote absolute right-2 bottom-2 flex justify-end hover:w-20 focus-within:w-20 pointer-coarse:w-9 pointer-coarse:flex-col pointer-coarse:gap-1">
    <Bouton
      genre="pose" onClick={ecrire} aria-label={t("Ajouter une anecdote sur {nom}", { nom })} title={t("Ajouter une anecdote")}
      className={nombre > 0 ? "relative z-1 mb-5 ring-2 ring-inverse-on-surface/70 pointer-coarse:mb-0" : undefined}
    >
      <IconePlus className="size-5" />
    </Bouton>
    {nombre > 0 && (
      <Bouton
        genre="pose" onClick={lire} aria-label={t("Lire sur {nom} : {anecdotes}", { nom, anecdotes: compter(nombre, "anecdote") })} title={compter(nombre, "anecdote")}
        className="absolute right-0 bottom-0 pt-4 text-xs font-medium duration-200 group-hover/anecdote:-translate-x-10 group-hover/anecdote:-translate-y-5 group-hover/anecdote:pt-0 group-focus-within/anecdote:-translate-x-10 group-focus-within/anecdote:-translate-y-5 group-focus-within/anecdote:pt-0 pointer-coarse:static pointer-coarse:translate-none pointer-coarse:pt-0 motion-reduce:transition-none"
      >
        {nombre}
      </Bouton>
    )}
  </div>
);
