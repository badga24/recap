import { useState } from "react";
import { travail, type Moteur } from "@/api/analyse";
import { api } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Avancement } from "@/bibliotheque/Avancement";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Liste } from "@/bibliotheque/Champs";
import { Coche } from "@/bibliotheque/Coche";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Suite } from "@/bibliotheque/Suite";
import { parDefaut } from "@/communs/ChoixModele";
import { CarteSession } from "@/communs/CarteSession";
import { Etapes } from "@/communs/Etapes";
import { useRireSiMonte } from "@/communs/rire";
import { environ, nomDuMoteur } from "@/communs/textes";
import { phrase, t } from "@/langues";
import { AvantEnvoi } from "./AvantEnvoi";

/** Une ligne par famille de liens : où on en est, avec quel modèle, et le bouton pour lancer. */
export function PageAnalyse({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(
    async () => {
      const [evenement, analyse, moteurs] = await Promise.all([api.evenement(id), travail.analyse(id), travail.moteurs()]);
      return { evenement, ...analyse, moteurs };
    },
    (d) => d.sessions.some((s) => s.etat === "en_cours"));
  const [choix, setChoix] = useState<Record<string, number>>({});
  const [exact, setExact] = useState("");
  const { message, enCours, agir } = useAction();

  useRireSiMonte(donnees && Number(donnees.familles.some((f) => f.total > 0) && donnees.familles.every((f) => f.faits >= f.total)));

  const { familles = [], sessions = [], moteurs = [] } = donnees ?? {};
  const noms = new Map(familles.map((f) => [f.id, f.nom]));
  const aFaire = familles.filter((f) => f.faits < f.total);
  const modeleDe = (famille: string): Moteur | undefined => {
    const capables = moteurs.filter((m) => m.pret && famille in m.travaux);
    // Par défaut, le dernier utilisé. Une IA en ligne n'y vient qu'après avoir déjà reçu des photos, et l'écran dit ce qui part avant de lancer.
    return capables.find((m) => m.id === (choix[famille] ?? parDefaut(capables, famille)));
  };
  const parModele = new Map<Moteur, string[]>();
  for (const f of aFaire) {
    const m = modeleDe(f.id);
    if (m) parModele.set(m, [...(parModele.get(m) ?? []), f.id]);
  }
  const enLigne = [...parModele].filter(([m]) => m.en_ligne);

  const lancer = () => agir(async () => {
    // Les visages d'abord : les autres en ont besoin.
    const suite = [...parModele].sort(([, a], [, b]) => Number(b.includes("visages")) - Number(a.includes("visages")));
    try {
      for (const [m, ids] of suite) await travail.lancer(id, { familles: ids, moteur_id: m.id, modele: m.en_ligne && exact.trim() ? exact.trim() : null });
    } finally {
      await recharger();
    }
  });

  return (
    <main className="mt-6">
      <LienTexte href="#/" genre="retour">{t("← Tes événements")}</LienTexte>
      <h2 data-voyage={`evenements/${id}`} className="mt-4 w-fit text-xl titre wrap-anywhere">{donnees?.evenement.nom ?? "…"}</h2>
      <Etapes evenement={id} ici="analyse" analyse={donnees} />
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {donnees && familles.every((f) => f.total === 0) && (
        <p className="text-on-surface-variant">{t("Rien à analyser pour l'instant.")}{" "}<LienTexte href={`#/evenements/${id}`}>{t("Dépose des photos ou raconte une anecdote.")}</LienTexte></p>
      )}
      {donnees && familles.some((f) => f.total > 0) && (
        <>
          <p className="text-sm text-on-surface-variant">
            {t("Les modèles notent ce qui se voit sur tes photos et ce qui se lit dans tes textes. Tu peux tout relever à la main à la place.")}
          </p>
          <ul className="mt-4 divide-y divide-outline-variant rounded-xl border border-outline-variant bg-surface">
            {familles.filter((f) => f.total > 0).map((f) => {
              const fini = f.faits >= f.total;
              const m = modeleDe(f.id);
              const vitesse = m?.travaux[f.id];
              const capables = moteurs.filter((x) => f.id in x.travaux);
              return (
                <li key={f.id} className="grid gap-x-4 gap-y-2 p-4 sm:grid-cols-[1fr_15rem] sm:items-center">
                  <div>
                    <p className="flex items-baseline justify-between gap-2">
                      <span className="font-medium wrap-anywhere">{f.nom}{f.perso && <span className="ml-2 text-sm font-normal text-on-surface-variant">{t("sur mesure")}</span>}</span>
                      <span className="text-sm text-on-surface-variant"><Coche faite={fini} /> {fini ? t("Fini") : t("{n} sur {total}", { n: f.faits, total: f.total })}{!fini && vitesse && ` · ${environ(vitesse * (f.total - f.faits))}`}</span>
                    </p>
                    <div className="mt-2"><Avancement part={f.faits / f.total} nom={f.nom} /></div>
                  </div>
                  {!fini && (
                    <Liste
                      genre="petite"
                      aria-label={t("Modèle pour {nom}", { nom: f.nom })}
                      value={m?.id ?? 0}
                      onChange={(e) => setChoix({ ...choix, [f.id]: Number(e.target.value) })}
                      className="w-full"
                    >
                      <option value={0}>{t("Pas maintenant")}</option>
                      {capables.map((x) => (
                        <option key={x.id} value={x.id} disabled={!x.pret}>
                          {nomDuMoteur(x)}
                        </option>
                      ))}
                    </Liste>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-sm"><LienTexte href="#/reglages/reperer">{t("Faire repérer autre chose")}</LienTexte></p>
          <p className="mt-1 text-sm text-on-surface-variant">
            {phrase("Un modèle manque ? <ia>Relie une IA</ia> ou <visages>installe la reconnaissance des visages</visages>.", {
            ia: (x) => <LienTexte href="#/reglages/ia">{x}</LienTexte>,
            visages: (x) => <LienTexte href="#/reglages/modeles">{x}</LienTexte>,
          })}
          </p>

          {enLigne.map(([m, ids]) => (
            <AvantEnvoi key={`${m.id}-${ids.join()}`} evenement={id} moteur={m} familles={familles.filter((f) => ids.includes(f.id))} />
          ))}
          {enLigne.length > 0 && (
            <Etiquette className="mt-3">
              {t("Modèle exact, si tu veux en imposer un")}
              <input value={exact} onChange={(e) => setExact(e.target.value)} placeholder={t("Celui par défaut")} className="mt-1 w-full rounded-lg border border-outline bg-surface px-4 py-2" />
            </Etiquette>
          )}

          {aFaire.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Bouton disabled={enCours || parModele.size === 0} onClick={lancer}>
                {enCours ? t("Lancement…") : enLigne.length > 0 ? t("Envoyer et lancer") : t("Lancer l'analyse")}
              </Bouton>
              <p role="status" className="text-sm text-error">{message}</p>
            </div>
          )}

          {sessions.some((s) => s.etat === "en_cours") && (
            <Carte en="p" className="mt-6 text-sm">{t("Garde l'ordinateur allumé et sorti de veille. Si ça coupe, rien n'est perdu : le travail reprendra où il en était.")}</Carte>
          )}
          {donnees.visages_sans_nom > 0 && <Suite href={`#/evenements/${id}/visages`} className="mt-3">{t("Donner un nom aux visages ({n})", { n: donnees.visages_sans_nom })}</Suite>}
          {donnees.a_relire > 0 && <Suite href={`#/evenements/${id}/relecture`} className="mt-3">{t("Relire les liens incertains ({n})", { n: donnees.a_relire })}</Suite>}

          {sessions.length > 0 && (
            <section aria-labelledby="sessions" className="mt-8">
              <h3 id="sessions" className="text-lg titre">{t("Passages")}</h3>
              <ul className="mt-3 space-y-2">
                {sessions.map((s) => <CarteSession key={s.id} session={s} noms={noms} moteurs={moteurs} apres={recharger} />)}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
