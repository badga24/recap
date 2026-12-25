import { useState } from "react";
import { Alerte } from "@/bibliotheque/Alerte";
import { boutonDiscret, carte } from "@/bibliotheque/styles";
import { CarteSession } from "@/communs/CarteSession";
import { FormulaireRecap } from "@/communs/FormulaireRecap";
import { compter } from "@/communs/textes";
import { travail } from "@/donnees/analyse";
import { api } from "@/donnees/evenements";
import { recits, type Cible, type RecapOuvert } from "@/donnees/recaps";
import { useDonnees } from "@/donnees/useDonnees";
import { FormulaireRaconter } from "./FormulaireRaconter";

/** L'histoire du groupe et celle de chacun : où elles en sont, et de quoi les écrire. */
export function PageRecap({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(
    async () => {
      const [recap, sessions] = await Promise.all([recits.ouvrir(id), travail.actives()]);
      return { recap, sessions: sessions.filter((s) => s.recap_id === id) };
    },
    (d) => d.sessions.some((s) => s.etat === "en_cours"), 2500);
  const recap = donnees?.recap;
  const ecriture = donnees?.sessions.find((s) => s.type === "raconter");

  return (
    <main className="mt-6">
      <a href="#/" className="text-sm text-on-surface-variant hover:underline">← Accueil</a>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {recap && (
        <>
          <EnTete recap={recap} apres={recharger} />
          {donnees.sessions.length > 0 && <ul className="mb-6 space-y-2">{donnees.sessions.map((s) => <CarteSession key={s.id} session={s} apres={recharger} />)}</ul>}
          {recap.histoires.some((h) => h.assez) && !ecriture && <FormulaireRaconter recap={recap} apres={recharger} />}
          <ul className="mt-6 space-y-2">
            {recap.histoires.map((h) => <LigneHistoire key={h.personne_id ?? 0} cible={h} recap={recap.id} evenement={recap.evenements[0]?.id} enCours={ecriture !== undefined} />)}
          </ul>
        </>
      )}
    </main>
  );
}

function EnTete({ recap, apres }: { recap: RecapOuvert; apres: () => Promise<void> }) {
  const [ouvert, setOuvert] = useState(false);
  const { donnees: evenements } = useDonnees(api.evenements);
  const supprimer = async () => {
    if (!confirm(`Supprimer « ${recap.titre} » et toutes ses histoires ? Tes événements ne sont pas touchés.`)) return;
    await recits.supprimer(recap.id);
    location.hash = "#/";
  };
  if (ouvert && evenements) {
    return (
      <div className="mt-4 mb-6">
        <FormulaireRecap
          evenements={evenements}
          depart={{ titre: recap.titre, evenements: recap.evenements.map((e) => e.id) }}
          annuler={() => setOuvert(false)}
          valider={async (r) => {
            await recits.modifier(recap.id, r);
            await apres();
            setOuvert(false);
          }}
        />
        <button onClick={supprimer} className={boutonDiscret}>Supprimer ce récap</button>
      </div>
    );
  }
  return (
    <div className="mt-4 mb-6 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-xl titre wrap-anywhere">{recap.titre}</h2>
        <p className="text-sm text-on-surface-variant wrap-anywhere">{recap.evenements.map((e) => e.nom).join(", ")}</p>
      </div>
      <button onClick={() => setOuvert(true)} className={boutonDiscret}>Modifier</button>
    </div>
  );
}

function LigneHistoire({ cible: h, recap, evenement, enCours }: { cible: Cible; recap: number; evenement?: number; enCours: boolean }) {
  const choisie = h.versions.find((v) => v.choisie);
  const derniere = h.versions[0];
  const nouvelle = derniere?.faite && derniere !== choisie;
  return (
    <li className={carte}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium wrap-anywhere">{h.nom}</p>
        {choisie && <a href={`#/histoires/${nouvelle ? derniere.id : choisie.id}`} className="text-tertiary underline">{nouvelle ? "Comparer la nouvelle version" : "Lire l'histoire"}</a>}
        {choisie && <a href={`#/recaps/${recap}/visuel/${h.personne_id ?? 0}`} className="text-tertiary underline">{h.visuels.some((v) => v.faite) ? "Voir en images" : "Mettre en images"}</a>}
        {!choisie && !h.assez && (
          <a href={h.personne_id === null ? `#/evenements/${evenement}` : `#/personnes/${h.personne_id}`} className="text-tertiary underline">Ajouter une anecdote</a>
        )}
      </div>
      <p className="text-sm text-on-surface-variant">
        {derniere && !derniere.faite && !derniere.echec && enCours ? "Écriture en cours…"
          : choisie ? compter(h.versions.filter((v) => v.faite).length, "version")
          : h.assez ? `Prête à raconter : ${compter(h.matiere, "fait")}`
          : `Pas assez de matière : ${compter(h.matiere, "fait")}`}
      </p>
      {h.visuels.some((v) => v.choisie && v.a_revoir) && <p className="mt-1 text-sm text-warning">Les images ne suivent plus l'histoire choisie.</p>}
      {choisie?.a_revoir && <p className="mt-1 text-sm text-warning">À revoir : des faits utilisés ont été corrigés depuis.</p>}
      {derniere?.echec && <p className="mt-1 text-sm text-error wrap-anywhere">{derniere.echec}</p>}
    </li>
  );
}
