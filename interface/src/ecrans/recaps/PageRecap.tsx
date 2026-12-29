import { useState } from "react";
import { travail } from "@/api/analyse";
import { api } from "@/api/evenements";
import { recits, type Cible, type RecapOuvert } from "@/api/recaps";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Coche } from "@/bibliotheque/Coche";
import { IconeSuite } from "@/bibliotheque/Icones";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { animer } from "@/bibliotheque/mouvement";
import { CarteSession } from "@/communs/CarteSession";
import { DepuisCeRecap } from "@/communs/DepuisCeRecap";
import { useRireSiMonte } from "@/communs/rire";
import { direNouveau, nomVersion } from "@/communs/textes";
import { compter, t } from "@/langues";
import { FormulaireRaconter } from "./FormulaireRaconter";
import { FormulaireRecap } from "./FormulaireRecap";

/** L'histoire du groupe et celle de chacun : où elles en sont, et de quoi les écrire. */
export function PageRecap({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(
    async () => {
      const [recap, sessions] = await Promise.all([recits.ouvrir(id), travail.actives()]);
      return { recap, sessions: sessions.filter((s) => s.recap_id === id) };
    },
    (d) => d.sessions.some((s) => s.etat === "en_cours"), 2500);
  const recap = donnees?.recap;
  const [demande, setDemande] = useState(false);
  useRireSiMonte(recap?.histoires.reduce((n, h) => n + h.versions.filter((v) => v.faite).length, 0));
  // Dès qu'il y a une histoire à lire, c'est elle qu'on vient voir : le formulaire attend qu'on le demande.
  const ecrites = recap?.histoires.some((h) => h.versions.some((v) => v.faite));
  const ecriture = donnees?.sessions.find((s) => s.type === "raconter");

  return (
    <main className="mt-6">
      <LienTexte href="#/" genre="retour">{t("← Accueil")}</LienTexte>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {recap && (
        <>
          <EnTete recap={recap} apres={recharger} />
          {donnees.sessions.length > 0 && <ul className="mb-6 space-y-2">{donnees.sessions.map((s) => <CarteSession key={s.id} session={s} apres={recharger} />)}</ul>}
          {recap.histoires.some((h) => h.assez) && !ecriture && (ecrites && !demande
            ? <Bouton onClick={() => animer(() => setDemande(true))}>{t("Écrire des histoires")}</Bouton>
            : (
              <FormulaireRaconter
                recap={recap}
                annuler={ecrites ? () => animer(() => setDemande(false)) : undefined}
                apres={async () => {
                  await recharger();
                  setDemande(false);
                }}
              />
            ))}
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
    if (!confirm(t("Supprimer « {titre} » et toutes ses histoires ? Tes événements ne sont pas touchés.", { titre: recap.titre }))) return;
    await recits.supprimer(recap.id);
    location.hash = "#/";
  };
  if (ouvert && evenements) {
    return (
      <div className="mt-4 mb-6">
        <Carte>
          <FormulaireRecap
            evenements={evenements}
            depart={{ titre: recap.titre, evenements: recap.evenements.map((e) => e.id), a_taire: recap.a_taire }}
            annuler={() => animer(() => setOuvert(false))}
            valider={async (r) => {
              await recits.modifier(recap.id, r);
              await apres();
              animer(() => setOuvert(false));
            }}
          />
        </Carte>
        <Bouton onClick={supprimer} genre="discret">{t("Supprimer ce récap")}</Bouton>
      </div>
    );
  }
  return (
    <div className="mt-4 mb-6 flex items-start justify-between gap-3">
      <div>
        <h2 data-voyage={`recaps/${recap.id}`} className="w-fit text-xl titre wrap-anywhere">{recap.titre}</h2>
        <p className="text-sm text-on-surface-variant wrap-anywhere">{recap.evenements.map((e) => e.nom).join(", ")}</p>
        {recap.a_taire.length > 0 && <p className="text-sm text-on-surface-variant wrap-anywhere">{t("À ne pas dire : {sujets}", { sujets: recap.a_taire.join(" · ") })}</p>}
        <DepuisCeRecap nouveau={recap.nouveau} />
        {direNouveau(recap.nouveau) && <p className="text-sm text-on-surface-variant">{t("Tes histoires restent justes. Pour en tenir compte, écris une nouvelle version.")}</p>}
      </div>
      <Bouton onClick={() => animer(() => setOuvert(true))} genre="discret">{t("Modifier")}</Bouton>
    </div>
  );
}

function LigneHistoire({ cible: h, recap, evenement, enCours }: { cible: Cible; recap: number; evenement?: number; enCours: boolean }) {
  const choisie = h.versions.find((v) => v.choisie);
  const derniere = h.versions[0];
  const pasLu = direNouveau(h.nouveau);
  const faites = h.versions.filter((v) => v.faite);
  const aLire = faites[0]; // la plus récente : après une réécriture, c'est elle qu'on vient voir. Les autres sont dans ses onglets.
  const situer = () => [
    compter(faites.length, "version"),
    ...(faites.length > 1 && choisie ? [t("choisie : {nom}", { nom: nomVersion(choisie) })] : []),
    ...(aLire && choisie && aLire !== choisie ? [t("dernière : {nom}", { nom: nomVersion(aLire) })] : []),
  ].join(" · ");
  return (
    <Carte en="li" cliquable={aLire !== undefined}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium wrap-anywhere">{aLire ? <LienTexte genre="carte" href={`#/histoires/${aLire.id}`}>{h.nom}</LienTexte> : h.nom} <Coche faite={choisie !== undefined} nom={t("Fait")} /></p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          {choisie && <LienTexte className="relative" href={`#/recaps/${recap}/visuel/${h.personne_id ?? 0}`}>{h.visuels.some((v) => v.faite) ? t("Voir en images") : t("Mettre en images")}</LienTexte>}
          {!choisie && !h.assez && (
            <LienTexte href={h.personne_id === null ? `#/evenements/${evenement}` : `#/personnes/${h.personne_id}`}>{t("Ajouter une anecdote")}</LienTexte>
          )}
          {aLire && <IconeSuite className="size-5 text-on-surface-variant" />}
        </div>
      </div>
      <p className="text-sm text-on-surface-variant">
        {derniere && !derniere.faite && !derniere.echec && enCours ? t("Écriture en cours…")
          : choisie ? situer()
          : h.assez ? t("Prête à raconter : {faits}", { faits: compter(h.matiere, "fait") })
          : t("Pas assez de matière : {faits}", { faits: compter(h.matiere, "fait") })}
      </p>
      {h.visuels.some((v) => v.choisie && v.a_revoir) && <p className="mt-1 text-sm text-warning">{t("Les images ne suivent plus l'histoire choisie.")}</p>}
      {choisie?.a_revoir && <p className="mt-1 text-sm text-warning">{t("À revoir : des faits utilisés ont été corrigés depuis.")}</p>}
      {pasLu && <p className="mt-1 text-sm text-primary">{t("Pas encore dans cette histoire : {nouveau}", { nouveau: pasLu })}</p>}
      {derniere?.echec && <p className="mt-1 text-sm text-error wrap-anywhere">{derniere.echec}</p>}
    </Carte>
  );
}
