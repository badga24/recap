import type { Analyse } from "@/api/analyse";
import { Coche } from "@/bibliotheque/Coche";
import { t } from "@/langues";

type Props = {
  evenement: number;
  ici: "" | "analyse" | "visages" | "relecture";
  /** Où en est l'événement : ses étapes finies sont cochées. */
  analyse?: Analyse;
};

/** Une famille qu'on a laissée de côté ne compte pas ; une famille commencée se finit, et redevient à faire si des photos s'ajoutent. */
function finies({ familles, sessions, visages_sans_nom, a_relire }: Analyse) {
  const commencees = familles.filter((f) => f.faits > 0);
  const analyse = commencees.length > 0 && commencees.every((f) => f.faits >= f.total) && !sessions.some((s) => s.etat === "en_cours" || s.etat === "pause");
  const visages = visages_sans_nom === 0 && commencees.some((f) => f.id === "visages" && f.faits >= f.total);
  return { "": familles.some((f) => f.total > 0), analyse, visages, relecture: analyse && visages_sans_nom === 0 && a_relire === 0 };
}

/** Les étapes d'un événement, dans l'ordre où on les fait. */
export function Etapes({ evenement, ici, analyse }: Props) {
  const etapes = [["", t("L'événement")], ["analyse", t("Analyse")], ["visages", t("Personnes")], ["relecture", t("Relecture")]] as const;
  const faites = analyse && finies(analyse);
  return (
    <nav aria-label={t("Étapes")} data-voyage="etapes" className="mt-4 mb-6 flex gap-1 overflow-x-auto border-b border-outline-variant">
      {etapes.map(([chemin, nom]) => (
        <a
          key={chemin}
          href={`#/evenements/${evenement}${chemin && `/${chemin}`}`}
          aria-current={chemin === ici ? "page" : undefined}
          className={`relative flex items-center gap-1.5 px-3 py-2 text-sm whitespace-nowrap ${chemin === ici ? "font-medium text-primary" : "text-on-surface-variant hover:text-on-surface"}`}
        >
          {nom}
          {faites && <Coche faite={faites[chemin]} nom={t("Fait")} />}
          {chemin === ici && <span data-voyage="etape-ici" className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />}
        </a>
      ))}
    </nav>
  );
}
