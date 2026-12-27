import { useState } from "react";
import { travail, type FamilleSuivie, type Moteur, type Session } from "@/api/analyse";
import { useAction } from "@/api/useAction";
import { Avancement } from "@/bibliotheque/Avancement";
import { Bouton } from "@/bibliotheque/Bouton";
import { Etiquette, Liste, Saisie } from "@/bibliotheque/Champs";
import { Coche } from "@/bibliotheque/Coche";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { CarteSession } from "@/communs/CarteSession";
import { parDefaut } from "@/communs/ChoixModele";
import { environ, nomDuMoteur } from "@/communs/textes";
import { phrase, t } from "@/langues";
import { AvantEnvoi } from "./AvantEnvoi";

type Props = { evenement: number; familles: FamilleSuivie[]; sessions: Session[]; moteurs: Moteur[]; fermer: () => void; apres: () => Promise<void> };

/** Une ligne par famille de liens : où on en est, avec quel modèle. Puis ce qui part en ligne, le bouton pour lancer, et ce qui a déjà été fait. */
export function FenetreAnalyse({ evenement, familles, sessions, moteurs, fermer, apres }: Props) {
  const [choix, setChoix] = useState<Record<string, number>>({});
  const [exact, setExact] = useState("");
  const { message, enCours, agir } = useAction();

  const modeleDe = (famille: string): Moteur | undefined => {
    const capables = moteurs.filter((m) => m.pret && famille in m.travaux);
    // Par défaut, le dernier utilisé. Une IA en ligne n'y vient qu'après avoir déjà reçu des photos, et l'écran dit ce qui part avant de lancer.
    return capables.find((m) => m.id === (choix[famille] ?? parDefaut(capables, famille)));
  };
  const aFaire = familles.filter((f) => f.faits < f.total);
  const parModele = new Map<Moteur, string[]>();
  for (const f of aFaire) {
    const m = modeleDe(f.id);
    if (m) parModele.set(m, [...(parModele.get(m) ?? []), f.id]);
  }
  const enLigne = [...parModele].filter(([m]) => m.en_ligne);
  const finies = sessions.filter((s) => s.etat !== "en_cours" && s.etat !== "pause");

  const lancer = async () => {
    // Les visages d'abord : les autres en ont besoin.
    const suite = [...parModele].sort(([, a], [, b]) => Number(b.includes("visages")) - Number(a.includes("visages")));
    if (await agir(async () => {
      try {
        for (const [m, ids] of suite) await travail.lancer(evenement, { familles: ids, moteur_id: m.id, modele: m.en_ligne && exact.trim() ? exact.trim() : null });
      } finally {
        await apres();
      }
    })) fermer();
  };

  return (
    <Fenetre large titre={t("Analyse")} fermer={fermer}>
      <p className="mt-2 text-sm text-on-surface-variant">{t("Les modèles notent ce qui se voit sur tes photos et ce qui se lit dans tes textes. Tu peux tout relever à la main à la place.")}</p>
      <ul className="mt-4 divide-y divide-outline-variant rounded-xl border border-outline-variant">
        {familles.filter((f) => f.total > 0).map((f) => {
          const fini = f.faits >= f.total;
          const m = modeleDe(f.id);
          const vitesse = m?.travaux[f.id];
          return (
            <li key={f.id} className="space-y-2 p-4">
              <p className="flex items-baseline justify-between gap-2">
                <span className="font-medium wrap-anywhere">{f.nom}{f.perso && <span className="ml-2 text-sm font-normal text-on-surface-variant">{t("sur mesure")}</span>}</span>
                <span className="text-sm text-on-surface-variant"><Coche faite={fini} /> {fini ? t("Fini") : t("{n} sur {total}", { n: f.faits, total: f.total })}{!fini && vitesse && ` · ${environ(vitesse * (f.total - f.faits))}`}</span>
              </p>
              {!fini && f.faits > 0 && <Avancement part={f.faits / f.total} nom={f.nom} />}
              {!fini && (
                <Liste genre="petite" aria-label={t("Modèle pour {nom}", { nom: f.nom })} value={m?.id ?? 0} onChange={(e) => setChoix({ ...choix, [f.id]: Number(e.target.value) })} className="w-full">
                  <option value={0}>{t("Pas maintenant")}</option>
                  {moteurs.filter((x) => f.id in x.travaux).map((x) => <option key={x.id} value={x.id} disabled={!x.pret}>{nomDuMoteur(x)}</option>)}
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
        <AvantEnvoi key={`${m.id}-${ids.join()}`} evenement={evenement} moteur={m} familles={familles.filter((f) => ids.includes(f.id))} />
      ))}
      {enLigne.length > 0 && (
        <Etiquette className="mt-3">
          {t("Modèle exact, si tu veux en imposer un")}
          <Saisie value={exact} onChange={(e) => setExact(e.target.value)} placeholder={t("Celui par défaut")} />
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

      {finies.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm text-on-surface-variant">{t("Déjà fait ({n})", { n: finies.length })}</summary>
          <ul className="mt-3 space-y-2">
            {finies.map((s) => <CarteSession key={s.id} session={s} noms={new Map(familles.map((f) => [f.id, f.nom]))} moteurs={moteurs} apres={apres} />)}
          </ul>
        </details>
      )}
    </Fenetre>
  );
}
