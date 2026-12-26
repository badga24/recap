import { travail } from "@/api/analyse";
import { api } from "@/api/evenements";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Suite } from "@/bibliotheque/Suite";
import { Etapes } from "@/communs/Etapes";
import { t } from "@/langues";
import { GroupeDeVisages } from "./GroupeDeVisages";

/** Les visages regroupés par ressemblance : on nomme un groupe, et toutes ses photos sont rangées. */
export function PageVisages({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(async () => {
    const [evenement, groupes, personnes, analyse] = await Promise.all([api.evenement(id), travail.visages(id), api.personnes(), travail.analyse(id)]);
    return { evenement, groupes, personnes, analyse };
  });
  const groupes = donnees?.groupes ?? [];
  const [vus, ignores] = [groupes.filter((g) => !g.ignoree), groupes.filter((g) => g.ignoree)];
  const liste = (g: typeof groupes) => (
    <ul className="mt-4 space-y-3">
      {g.map((x) => (
        <GroupeDeVisages key={x.id} evenement={id} groupe={x} autres={vus.filter((o) => o.id !== x.id)} participants={donnees!.evenement.participants} personnes={donnees!.personnes} apres={recharger} />
      ))}
    </ul>
  );

  return (
    <main className="mt-6">
      <LienTexte href="#/" genre="retour">{t("← Tes événements")}</LienTexte>
      <h2 data-voyage={`evenements/${id}`} className="mt-4 w-fit text-xl titre wrap-anywhere">{donnees?.evenement.nom ?? "…"}</h2>
      <Etapes evenement={id} ici="visages" analyse={donnees?.analyse} />
      {donnees && donnees.analyse.visages_sans_nom === 0 && donnees.analyse.a_relire > 0 && (
        <Suite href={`#/evenements/${id}/relecture`} className="mb-6">{t("Relire les liens incertains ({n})", { n: donnees.analyse.a_relire })}</Suite>
      )}
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {donnees && groupes.length === 0 && (
        <p className="text-on-surface-variant">
          {t("Aucun visage trouvé pour l'instant.")}{" "}<LienTexte href={`#/evenements/${id}/analyse`}>{t("Lance la recherche des visages.")}</LienTexte>
        </p>
      )}
      {vus.length > 0 && (
        <>
          <p className="text-sm text-on-surface-variant">{t("Dis qui est qui. Si un visage n'est pas au bon endroit, touche-le puis sépare-le.")}</p>
          {liste(vus)}
        </>
      )}
      {ignores.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm text-on-surface-variant">{t("Inconnus ignorés ({n})", { n: ignores.length })}</summary>
          {liste(ignores)}
        </details>
      )}
    </main>
  );
}
