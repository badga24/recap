import { travail } from "@/api/analyse";
import { useDonnees } from "@/api/useDonnees";
import { studio } from "@/api/visuels";
import { Alerte } from "@/bibliotheque/Alerte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Pastille } from "@/bibliotheque/Pastille";
import { enChoix } from "@/communs/modeles";
import { t } from "@/langues";
import { Edition } from "./Edition";

/** La signature du créateur, dans le code une « marque ». Ouvrir un modèle livré, c'est en commencer une nouvelle à partir de lui. */
export function PageMarque({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(async () => {
    const [{ marques, signature, possibles }, moteurs] = await Promise.all([studio.marques(), travail.moteurs()]);
    const [ias, sessions] = [enChoix(moteurs), (await travail.actives()).filter((s) => s.type === "dessiner_motifs")];
    return {
      marques, signature, possibles, sessions,
      ias: ias.filter((c) => c.travaux.includes("deduire_marque") && c.moteur.genre !== "mcp"),
      dessinateurs: ias.filter((c) => c.travaux.includes("decorer")),
    };
  }, (d) => d.sessions.some((s) => s.etat === "en_cours"));
  const depart = donnees?.marques.find((m) => m.id === id) ?? donnees?.marques[0];
  const siennes = donnees?.marques.filter((m) => !m.fourni) ?? [];
  return (
    <main className="mt-6">
      <LienTexte href="#/reglages/signature" genre="retour">{t("← Réglages")}</LienTexte>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {depart && donnees && (
        <>
          {siennes.some((m) => m.id !== depart.id) && (
            <nav aria-label={t("Tes signatures")} className="mt-4 flex flex-wrap gap-2">
              {siennes.map((m) => (
                <Pastille en="a" key={m.id} href={`#/marques/${m.id}`} aria-current={m.id === depart.id ? "page" : undefined} etat={m.id === depart.id ? "cochee" : "libre"}>{m.nom}</Pastille>
              ))}
            </nav>
          )}
          <Edition
            key={depart.id}
            depart={depart}
            nomPropose={siennes.length > 0 ? t("Ma signature {n}", { n: siennes.length + 1 }) : t("Ma signature")}
            signature={donnees.signature}
            modeles={donnees.marques.filter((m) => m.fourni)}
            ias={donnees.ias}
            dessinateurs={donnees.dessinateurs}
            sessions={donnees.sessions.filter((s) => s.guide_id === depart.id)}
            possibles={donnees.possibles}
            recharger={recharger}
          />
        </>
      )}
    </main>
  );
}
