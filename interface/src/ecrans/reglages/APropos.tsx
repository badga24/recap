import type { Etat } from "@/api/programme";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { phrase, t } from "@/langues";
import { Contributeurs } from "./Contributeurs";
import { Section } from "./Section";

/** La version, où sont les données, et qui a fait l'app. Sans « etat », l'app n'a pas répondu : les contributeurs restent. */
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
      <Contributeurs />
    </Section>
  );
}
