import { useState } from "react";
import type { PersonneOuverte } from "@/api/evenements";
import { Bouton } from "@/bibliotheque/Bouton";
import { animer } from "@/bibliotheque/mouvement";
import { Portrait } from "@/communs/CartePersonne";
import { nomComplet } from "@/communs/textes";
import { compter, t } from "@/langues";
import { FormulairePersonne } from "./FormulairePersonne";

/** Qui c'est, et de quoi corriger sa fiche sur place. */
export function EnTetePersonne({ personne: p, apres }: { personne: PersonneOuverte; apres: () => Promise<void> }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <div className="mt-4 flex items-center gap-4">
        <Portrait personne={p} className="size-20" />
        <div className="min-w-0 grow">
          <h2 data-voyage={`personnes/${p.id}`} className="w-fit text-xl titre wrap-anywhere">{nomComplet(p)}</h2>
          <p className="text-sm text-on-surface-variant wrap-anywhere">
            {compter(p.nb_evenements, "événement")} · {compter(p.nb_images, "image")}
            {p.surnoms.length > 0 && ` · ${p.surnoms.join(", ")}`}
          </p>
        </div>
        {!ouvert && <Bouton onClick={() => animer(() => setOuvert(true))} genre="discret">{t("Modifier")}</Bouton>}
      </div>
      {ouvert && (
        <FormulairePersonne
          personne={p}
          apres={apres}
          fermer={() => animer(() => setOuvert(false))}
          // Remplace l'adresse : le bouton retour ne ramène pas à une fiche qui n'existe plus.
          supprimee={() => location.replace("#/personnes")}
        />
      )}
    </>
  );
}
