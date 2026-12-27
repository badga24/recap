import { useState } from "react";
import { travail, type Analyse, type FamilleSuivie, type Moteur } from "@/api/analyse";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Liste, Saisie } from "@/bibliotheque/Champs";
import { Defilement } from "@/bibliotheque/Defilement";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { CarteSession } from "@/communs/CarteSession";
import { parDefaut } from "@/communs/ChoixModele";
import { useRireSiMonte } from "@/communs/rire";
import { nomDuMoteur } from "@/communs/textes";
import { phrase, t } from "@/langues";
import { AvantEnvoi } from "./AvantEnvoi";
import { DETECTEES, DetectionAutomatique } from "./DetectionAutomatique";
import { Tache } from "./Tache";

const DETAILS: Record<string, string> = {
  activites: t("Ce que chacun fait : cuisiner, danser, jouer, porter…"),
  relations: t("Qui fait quoi avec qui : parler, rire, trinquer…"),
  scene: t("Le lieu, le moment et l'ambiance de chaque photo."),
  textes: t("Les décisions, les imprévus et les phrases de tes documents et de tes anecdotes."),
};

const VERS_REGLAGES = {
  ia: (x: string) => <LienTexte href="#/reglages/ia">{x}</LienTexte>,
  autre: (x: string) => <LienTexte href="#/reglages/reperer">{x}</LienTexte>,
};

type Props = { evenement: number; analyse: Analyse; moteurs: Moteur[]; apres: () => Promise<void> };

/** Les étapes à faire avant un récap, en boîtes sur une ligne. La détection se fait seule ; les autres demandent une IA, la même pour toutes. */
export function Preparation({ evenement, analyse, moteurs, apres }: Props) {
  const { familles, sessions } = analyse;
  const [choix, setChoix] = useState<number>();
  const [exact, setExact] = useState("");
  const { message, enCours, agir } = useAction();

  const taches = familles.filter((f) => f.total > 0 && !DETECTEES.includes(f.id));
  const actives = sessions.filter((s) => !s.auto && (s.etat === "en_cours" || s.etat === "pause"));
  const passees = sessions.filter((s) => s.etat !== "en_cours" && s.etat !== "pause");
  const sessionDe = (f: FamilleSuivie) => actives.find((s) => s.familles.includes(f.id) && s.faites < s.total);
  const aFaire = taches.filter((f) => f.faits < f.total && !sessionDe(f));
  useRireSiMonte(Number(taches.length > 0 && taches.every((f) => f.faits >= f.total)));
  if (familles.every((f) => f.total === 0)) return null; // rien n'est déposé

  const ias = moteurs.filter((m) => m.genre !== "local" && taches.some((f) => f.id in m.travaux));
  // D'avance, la dernière utilisée. Une IA en ligne n'est proposée pour des photos qu'après en avoir déjà reçu.
  const ia = ias.find((m) => m.pret && m.id === (choix ?? (aFaire.map((f) => parDefaut(ias, f.id)).find(Boolean) ?? 0)));
  const sansVisages = moteurs.some((m) => !m.pret && m.installation?.modele === "visages");
  /** Ce qui empêche de lancer cette étape maintenant. */
  const obstacle = (f: FamilleSuivie) =>
    f.prerequis_id && sansVisages ? t("Après la détection automatique.")
      : ia && !(f.id in ia.travaux) ? (f.type_extrait === "image" ? t("{nom} ne regarde pas les photos.", { nom: ia.nom }) : t("{nom} ne lit pas les textes.", { nom: ia.nom }))
        : undefined;
  const possibles = ia ? aFaire.filter((f) => !obstacle(f)) : [];
  const lancer = (lesquelles: FamilleSuivie[]) => void agir(async () => {
    try {
      await travail.lancer(evenement, { familles: lesquelles.map((f) => f.id), moteur_id: ia!.id, modele: ia!.en_ligne && exact.trim() ? exact.trim() : null });
    } finally {
      await apres();
    }
  });
  const noms = new Map(familles.map((f) => [f.id, f.nom]));

  return (
    <section aria-labelledby="preparation">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id="preparation" className="text-lg titre">{t("Préparer le récap")}</h3>
          <p className="text-sm text-on-surface-variant">{t("Chaque étape donne plus de choses à raconter. Le mieux est de toutes les faire.")}</p>
        </div>
        {aFaire.length > 0 && ias.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Liste genre="petite" aria-label={t("L'IA qui fera ces étapes")} value={ia?.id ?? 0} onChange={(e) => setChoix(Number(e.target.value))}>
              <option value={0}>{t("Choisis une IA")}</option>
              {ias.map((m) => <option key={m.id} value={m.id} disabled={!m.pret}>{nomDuMoteur(m)}</option>)}
            </Liste>
            {possibles.length > 1 && <Bouton genre="cadre" disabled={enCours} onClick={() => lancer(possibles)}>{ia!.en_ligne ? t("Tout envoyer et lancer") : t("Tout lancer")}</Bouton>}
          </div>
        )}
      </div>
      {ia?.en_ligne && possibles.length > 0 && (
        <AvantEnvoi key={`${ia.id}-${possibles.map((f) => f.id).join()}`} evenement={evenement} moteur={ia} familles={possibles}>
          <Saisie genre="petite" aria-label={t("Modèle exact, si tu veux en imposer un")} value={exact} onChange={(e) => setExact(e.target.value)} placeholder={t("Modèle exact, si tu veux en imposer un")} className="max-w-xs" />
        </AvantEnvoi>
      )}
      <p role="status" className="mt-1 text-sm text-error empty:hidden">{message}</p>

      <Defilement cle={`preparation-${evenement}`} className="mt-3">
        <ul className="flex items-stretch gap-3">
          {familles.some((f) => f.id === "visages" && f.total > 0) && <DetectionAutomatique evenement={evenement} analyse={analyse} moteurs={moteurs} apres={apres} />}
          {taches.map((f) => {
            const faite = f.faits >= f.total;
            const session = sessionDe(f);
            const non = obstacle(f);
            const avancee = t("{n} sur {total}", { n: f.faits, total: f.total });
            return (
              <Tache
                key={f.id} titre={f.nom} detail={DETAILS[f.id] ?? t("Ce que tu as demandé de repérer.")} faite={faite}
                etat={faite ? t("Fait") : session ? `${session.etat === "pause" ? t("En pause") : t("En cours")} · ${avancee}` : f.faits > 0 ? avancee : t("À faire")}
                part={session && f.faits / f.total}
              >
                {!faite && !session && (non
                  ? <p>{non}</p>
                  : <Bouton genre="cadre" disabled={enCours || !ia} title={ia ? undefined : t("Choisis une IA")} onClick={() => lancer([f])}>{ia?.en_ligne ? t("Envoyer et lancer") : t("Lancer")}</Bouton>)}
              </Tache>
            );
          })}
        </ul>
      </Defilement>
      <p className="mt-1 text-sm text-on-surface-variant">
        {ias.some((m) => m.pret)
          ? phrase("Il te faut une autre IA ? <ia>Relie-la</ia>. Tu peux aussi <autre>faire repérer autre chose</autre>.", VERS_REGLAGES)
          : phrase("<ia>Relie une IA</ia> pour faire ces étapes. Tu peux aussi <autre>faire repérer autre chose</autre>.", VERS_REGLAGES)}
      </p>

      {actives.length > 0 && (
        <>
          <ul className="mt-3 space-y-2">
            {actives.map((s) => <CarteSession key={s.id} session={s} noms={noms} moteurs={moteurs} apres={apres} />)}
          </ul>
          <p className="mt-2 text-sm text-on-surface-variant">{t("Garde l'ordinateur allumé et sorti de veille. Si ça coupe, rien n'est perdu : le travail reprendra où il en était.")}</p>
        </>
      )}
      {passees.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-on-surface-variant">{t("Déjà fait ({n})", { n: passees.length })}</summary>
          <ul className="mt-3 space-y-2">
            {passees.map((s) => <CarteSession key={s.id} session={s} noms={noms} moteurs={moteurs} apres={apres} />)}
          </ul>
        </details>
      )}
    </section>
  );
}
