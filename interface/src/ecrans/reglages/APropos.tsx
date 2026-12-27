import type { Etat } from "@/api/programme";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { phrase, t } from "@/langues";
import { Section } from "./Section";

/** La version, où sont les données, et qui a fait l'app. Sans « etat », l'app n'a pas répondu : la mention reste. */
export function APropos({ etat }: { etat?: Etat }) {
  return (
    <Section
      id="a-propos"
      explication={etat && (
        <span className="wrap-anywhere">
          {phrase("Version {version} · {types} types de lien · <a>Tes données</a> restent dans {dossier}", { a: (x) => <LienTexte href="#/confidentialite">{x}</LienTexte> }, { version: etat.version, types: etat.types_de_lien, dossier: etat.a_distance ? t("ton ordinateur") : etat.donnees })}
        </span>
      )}
    >
      <p className="mt-3 text-sm text-on-surface-variant">
        {phrase("Développé par <a>Emmanuel Sehoueto</a>", { a: (x) => <LienTexte href="https://www.linkedin.com/in/emmanuel-sehoueto-11315b224" target="_blank" rel="noreferrer">{x}</LienTexte> })}
      </p>
    </Section>
  );
}
