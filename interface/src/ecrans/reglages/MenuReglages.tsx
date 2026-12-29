import { useEffect, useState } from "react";
import { aDistance } from "@/api/programme";
import { classes } from "@/bibliotheque/en";
import { t } from "@/langues";

/** Les sections, dans l'ordre de l'écran. Leur identifiant est dans l'adresse (#/reglages/tons) : un autre écran peut donc y mener. */
export const SECTIONS = {
  ia: t("Relier ton IA"),
  signature: t("Ta signature"),
  scenes: t("Tes scènes"),
  tons: t("Tons"),
  reperer: t("Ce que l'app repère"),
  modeles: t("Reconnaître les visages"),
  wifi: t("Sur un autre appareil"),
  apparence: t("Apparence"),
  langue: t("Langue"),
  "a-propos": t("À propos"),
};

/** Amène à une section, et y place la lecture au clavier. « direct » : en ouvrant l'écran, qui arrive déjà au bon endroit. */
export function allerA(section: string, direct = false) {
  const cible = document.getElementById(section);
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  cible?.scrollIntoView({ behavior: calme || direct ? "auto" : "smooth" });
  cible?.focus({ preventScroll: true });
}

/** Le menu suit la lecture : la section marquée est la dernière dont le titre a passé le haut de l'écran. */
export function MenuReglages() {
  const [ici, setIci] = useState("ia");

  useEffect(() => {
    const suivre = () => {
      const passees = Object.keys(SECTIONS).filter((s) => (document.getElementById(s)?.getBoundingClientRect().top ?? Infinity) < 120);
      setIci(passees.at(-1) ?? "ia");
    };
    suivre();
    addEventListener("scroll", suivre, { passive: true });
    return () => removeEventListener("scroll", suivre);
  }, []);

  return (
    <nav aria-label={t("Réglages")} className="self-start md:sticky md:top-6">
      <ul className="flex flex-wrap gap-1 md:flex-col">
        {Object.entries(SECTIONS).filter(([section]) => section !== "wifi" || !aDistance()).map(([section, titre]) => (
          <li key={section}>
            {/* L'adresse ne change pas quand on reclique sur la même section : le clic y ramène aussi. */}
            <a
              href={`#/reglages/${section}`}
              onClick={() => allerA(section)}
              aria-current={ici === section ? "location" : undefined}
              className={classes("block rounded-full px-4 py-2 text-sm", ici === section ? "bg-primary-container font-medium text-on-primary-container" : "text-on-surface-variant hover:bg-on-surface/8")}
            >
              {titre}
            </a>
          </li>
        ))}
        {/* Une page à lire, pas une section : elle a son propre écran. */}
        <li className="md:mt-2 md:border-t md:border-outline-variant md:pt-2">
          <a href="#/confidentialite" className="block rounded-full px-4 py-2 text-sm text-on-surface-variant hover:bg-on-surface/8">{t("Tes données et les IA →")}</a>
        </li>
      </ul>
    </nav>
  );
}
