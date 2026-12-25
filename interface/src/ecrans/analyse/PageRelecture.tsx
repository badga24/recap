import { useEffect, useState } from "react";
import { Alerte } from "@/bibliotheque/Alerte";
import { bouton, boutonCadre, boutonDiscret } from "@/bibliotheque/styles";
import { Etapes } from "@/communs/Etapes";
import { nomComplet } from "@/communs/textes";
import { travail, type LienARelire } from "@/donnees/analyse";
import { adresseImage, api } from "@/donnees/evenements";
import { useAction } from "@/donnees/useAction";
import { useDonnees } from "@/donnees/useDonnees";

/** Une question à la fois. On peut s'arrêter quand on veut : ce qui n'est pas relu n'est pas utilisé. */
export function PageRelecture({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(async () => {
    const [evenement, liens, personnes] = await Promise.all([api.evenement(id), travail.aRelire(id), api.personnes()]);
    return { evenement, liens, noms: new Map(personnes.map((p) => [p.id, nomComplet(p)])) };
  });
  const [rang, setRang] = useState(0);
  const { message, enCours, agir } = useAction();
  const lien = donnees?.liens[rang];
  const reste = (donnees?.liens.length ?? 0) - rang;

  const repondre = (oui: boolean) => lien && agir(async () => {
    await (oui ? travail.confirmer(lien.id) : api.retirerLien(lien.id));
    setRang(rang + 1);
  });

  useEffect(() => {
    const clavier = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "o") void repondre(true);
      if (e.key === "n") void repondre(false);
      if (e.key === "p" && lien) setRang(rang + 1);
    };
    addEventListener("keydown", clavier);
    return () => removeEventListener("keydown", clavier);
  });

  return (
    <main className="mt-6">
      <a href="#/" className="text-sm text-on-surface-variant hover:underline">← Tes événements</a>
      <h2 className="mt-4 text-xl titre wrap-anywhere">{donnees?.evenement.nom ?? "…"}</h2>
      <Etapes evenement={id} ici="relecture" />
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {donnees && !lien && (
        <p className="text-on-surface-variant">
          {rang > 0 ? "C'est fini. " : "Rien à relire. "}
          Les liens incertains arrivent ici une fois les photos analysées et les visages nommés.
        </p>
      )}
      {donnees && lien && (
        <section aria-live="polite">
          <Preuve key={lien.extrait_id} lien={lien} />
          <h3 className="mt-5 text-center text-2xl titre wrap-anywhere">{question(lien, donnees.noms)}</h3>
          <p className="mt-1 text-center text-sm text-on-surface-variant">
            {lien.nb_sessions > 1 && `Vu par ${lien.nb_sessions} modèles · `}{reste > 1 ? `Encore ${reste}` : "La dernière"}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button disabled={enCours} onClick={() => repondre(true)} aria-keyshortcuts="o" className={`${bouton} py-3`}>Oui</button>
            <button disabled={enCours} onClick={() => repondre(false)} aria-keyshortcuts="n" className={`${boutonCadre} py-3 text-base`}>Non</button>
          </div>
          <div className="mt-2 flex justify-center gap-2">
            <a href={`#/evenements/${id}/liens/${lien.extrait_id}`} className={boutonDiscret}>Corriger</a>
            <button onClick={() => setRang(rang + 1)} aria-keyshortcuts="p" className={boutonDiscret}>Passer</button>
          </div>
          <p className="mt-3 text-center text-xs text-on-surface-variant">Au clavier : O, N, P</p>
          <p role="status" className="text-center text-sm text-error">{message}</p>
        </section>
      )}
    </main>
  );
}

const question = (l: LienARelire, noms: Map<number, string>) => {
  const sujet = l.personne !== null ? noms.get(l.personne) : l.source === "image" ? "Cette image" : "Ce texte";
  return [sujet, l.libelle, l.autre !== null && noms.get(l.autre), l.texte && `« ${l.texte} »`].filter(Boolean).join(" ") + " ?";
};

function Preuve({ lien }: { lien: LienARelire }) {
  const [texte, setTexte] = useState("");
  useEffect(() => {
    if (lien.source === "texte") void api.extrait(lien.extrait_id).then((e) => setTexte(e.texte ?? ""), () => setTexte("Ce texte n'a pas pu être lu."));
  }, [lien]);
  if (lien.source === "texte") return <p className="rounded-xl border border-outline-variant bg-surface p-5 whitespace-pre-wrap wrap-anywhere">{texte}</p>;
  const cent = (n: number | null) => `${(n ?? 0) * 100}%`;
  return (
    <div className="flex justify-center">
      <div className="relative">
        <img src={adresseImage(lien.extrait_id)} alt="" className="max-h-[55vh] rounded-xl bg-surface-container" />
        {lien.x !== null && (
          <span className="absolute rounded-lg border-3 border-surface shadow-[0_0_0_2px_var(--color-primary)]" style={{ left: cent(lien.x), top: cent(lien.y), width: cent(lien.largeur), height: cent(lien.hauteur) }} />
        )}
      </div>
    </div>
  );
}
