import { useState } from "react";
import { apparenceActuelle, changerApparence, type Apparence } from "@/bibliotheque/apparence";
import { Pastille } from "@/bibliotheque/Pastille";
import { t } from "@/langues";
import { Section } from "./Section";

const APPARENCES: Record<Apparence, string> = { systeme: t("Système"), clair: t("Clair"), sombre: t("Sombre") };

/** Rien à enregistrer : le choix se voit tout de suite. */
export function ChoixApparence() {
  const [actuelle, setActuelle] = useState(apparenceActuelle);

  const choisir = (apparence: Apparence) => {
    changerApparence(apparence);
    setActuelle(apparence);
  };

  return (
    <Section
      id="apparence"
      explication={t("Les couleurs de l'app, claires ou sombres.")}
      aide={t("« Système » suit le réglage de ton ordinateur. Tes récaps ne changent pas : leurs couleurs viennent de ta signature.")}
    >
      <div role="group" aria-label={t("Apparence")} className="mt-3 flex flex-wrap gap-2">
        {(Object.entries(APPARENCES) as [Apparence, string][]).map(([id, nom]) => (
          <Pastille key={id} type="button" aria-pressed={id === actuelle} etat={id === actuelle ? "cochee" : "libre"} onClick={() => choisir(id)}>{nom}</Pastille>
        ))}
      </div>
    </Section>
  );
}
