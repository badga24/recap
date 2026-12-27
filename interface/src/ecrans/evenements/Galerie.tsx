import type { CSSProperties } from "react";
import type { EvenementOuvert, Fichier } from "@/api/evenements";
import { Defilement } from "@/bibliotheque/Defilement";
import { useNaissances } from "@/bibliotheque/mouvement";
import { CarteFichier } from "./CarteFichier";

/** Un document n'a pas d'image à montrer : une feuille, un peu élargie pour son nom. */
const FEUILLE = 0.8;
/** L'espace entre deux cartes, en part de leur hauteur : pour savoir quelle ligne est la plus courte. */
const ESPACE = 0.06;

type Place = { ligne: number; formes: number; rang: number };

/** Chaque carte va sur la ligne la plus courte : l'ordre du temps est gardé, et les deux lignes finissent presque ensemble. */
function placer(formes: number[]) {
  const lignes = [{ formes: 0, rang: 0 }, { formes: 0, rang: 0 }];
  const longueur = (n: number) => lignes[n]!.formes + lignes[n]!.rang * ESPACE;
  const places = formes.map((forme): Place => {
    const ligne = longueur(1) < longueur(0) ? 1 : 0;
    const place = { ligne, ...lignes[ligne]! };
    lignes[ligne] = { formes: place.formes + forme, rang: place.rang + 1 };
    return place;
  });
  return { places, lignes: lignes.filter((l) => l.rang > 0) };
}

const abscisse = ({ formes, rang }: { formes: number; rang: number }) => `calc(${formes} * var(--h) + ${rang} * var(--e))`;

type Props = { evenement: EvenementOuvert; raconter: (fichier: number) => void; supprimer: (f: Fichier) => void };

/** Deux lignes qui défilent. Toutes les cartes ont la même hauteur, et chacune la largeur de sa photo : rien n'est coupé. */
export function Galerie({ evenement: { id, fichiers, anecdotes }, raconter, supprimer }: Props) {
  const naissance = useNaissances(fichiers.map((f) => f.id));
  const formes = fichiers.map((f) => f.forme ?? FEUILLE);
  const { places, lignes } = placer(formes);
  const taille: CSSProperties = {
    width: `max(${lignes.map(abscisse).join(", ")})`,
    height: lignes.length > 1 ? "calc(2 * var(--h) + var(--e))" : "var(--h)",
  };
  return (
    <Defilement cle={`documents-${id}`}>
      <ul style={taille} className="relative [--e:0.5rem] [--h:8rem] sm:[--h:10rem]">
        {fichiers.map((f, n) => {
          const { ligne, ...debut } = places[n]!;
          const { className, style } = naissance(f.id);
          return (
            <li
              key={f.id}
              className={className}
              style={{ ...style, position: "absolute", left: abscisse(debut), top: ligne ? "calc(var(--h) + var(--e))" : 0, height: "var(--h)", width: `calc(${formes[n]} * var(--h))` }}
            >
              <CarteFichier evenement={id} fichier={f} anecdotes={anecdotes.filter((a) => a.fichiers.includes(f.id)).length} raconter={() => raconter(f.id)} supprimer={() => supprimer(f)} />
            </li>
          );
        })}
      </ul>
    </Defilement>
  );
}
