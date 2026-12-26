import { t } from "@/langues";

/** Les étapes d'un événement, dans l'ordre où on les fait. */
export function Etapes({ evenement, ici }: { evenement: number; ici: "" | "analyse" | "visages" | "relecture" }) {
  const etapes = [["", t("Matière")], ["analyse", t("Analyse")], ["visages", t("Personnes")], ["relecture", t("Relecture")]] as const;
  return (
    <nav aria-label={t("Étapes")} className="mt-4 mb-6 flex gap-1 overflow-x-auto border-b border-outline-variant">
      {etapes.map(([chemin, nom]) => (
        <a
          key={chemin}
          href={`#/evenements/${evenement}${chemin && `/${chemin}`}`}
          aria-current={chemin === ici ? "page" : undefined}
          className={`-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap ${chemin === ici ? "border-primary font-medium text-primary" : "border-transparent text-on-surface-variant hover:text-on-surface"}`}
        >
          {nom}
        </a>
      ))}
    </nav>
  );
}
