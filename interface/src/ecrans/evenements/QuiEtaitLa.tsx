import { useRef, useState } from "react";
import type { GroupeVisages } from "@/api/analyse";
import type { EvenementOuvert, PersonneConnue } from "@/api/evenements";
import { Defilement } from "@/bibliotheque/Defilement";
import { useNaissances } from "@/bibliotheque/mouvement";
import { nomComplet } from "@/communs/textes";
import { compter, t } from "@/langues";
import { CarteVisage, type Presence } from "./CarteVisage";
import { FenetreVisages } from "./FenetreVisages";

type Props = { evenement: EvenementOuvert; groupes: GroupeVisages[]; connues: PersonneConnue[]; raconter: (personne: number) => void; apres: () => Promise<void> };

/** Les personnes vues sur les photos, sur une ligne : d'abord celles qui n'ont pas de nom, qu'on écrit sous leur visage. On n'en ajoute pas sans photo. */
export function QuiEtaitLa({ evenement: e, groupes, connues, raconter, apres }: Props) {
  const liste = useRef<HTMLUListElement>(null);
  const [ouverte, setOuverte] = useState<number>();
  const inconnu = (g: GroupeVisages): Presence => ({ cle: -g.id, groupes: [g] });
  const sansNom = groupes.filter((g) => g.personne_id === null && !g.ignoree).map(inconnu);
  const ignores = groupes.filter((g) => g.ignoree).map(inconnu);
  const nommees = [...e.participants]
    .sort((a, b) => Number(a.nb_images === 0) - Number(b.nb_images === 0))
    .map((p): Presence => ({ cle: p.id, personne: p, groupes: groupes.filter((g) => g.personne_id === p.id) }));
  const presences = [...sansNom, ...nommees];
  const naissance = useNaissances(presences.map((p) => p.cle));
  const choisie = [...presences, ...ignores].find((p) => p.cle === ouverte);

  /** Après un nom écrit et « Entrée », on passe au visage suivant. Celui qu'on vient de nommer peut encore être affiché. */
  const suivant = (nommee: number) => liste.current?.querySelector<HTMLInputElement>(`[data-sans-nom]:not([data-sans-nom="${nommee}"]) input`)?.focus();
  const carte = (p: Presence) => (
    <CarteVisage evenement={e} presence={p} connues={connues} ouvrir={() => setOuverte(p.cle)} raconter={raconter} suivant={() => suivant(p.cle)} apres={apres} />
  );

  if (e.fichiers.length === 0 && presences.length === 0) return null; // les photos d'abord
  return (
    <section aria-labelledby="personnes">
      <h3 id="personnes" className="text-lg titre">{t("Qui était là")}</h3>
      {presences.length === 0 ? (
        <p className="mt-2 text-sm text-on-surface-variant">{t("Les personnes arrivent ici une fois leurs visages trouvés sur les photos. Tu peux aussi ouvrir une photo et dire qui y est.")}</p>
      ) : (
        <>
          {sansNom.length > 0 && <p className="text-sm text-on-surface-variant">{t("{visages} : écris le nom sous la photo.", { visages: compter(sansNom.length, "visage sans nom") })}</p>}
          <datalist id="connues">{connues.map((p) => <option key={p.id} value={nomComplet(p)} />)}</datalist>
          <Defilement cle={`personnes-${e.id}`} className="mt-3">
            <ul ref={liste} className="flex gap-4">
              {presences.map((p) => <li key={p.cle} data-sans-nom={p.personne ? undefined : p.cle} {...naissance(p.cle)}>{carte(p)}</li>)}
            </ul>
          </Defilement>
        </>
      )}
      {ignores.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm text-on-surface-variant">{t("Inconnus ignorés ({n})", { n: ignores.length })}</summary>
          <Defilement className="mt-3"><ul className="flex gap-4">{ignores.map((p) => <li key={p.cle}>{carte(p)}</li>)}</ul></Defilement>
        </details>
      )}
      {choisie && <FenetreVisages key={choisie.cle} evenement={e.id} presence={choisie} fermer={() => setOuverte(undefined)} apres={apres} />}
    </section>
  );
}
