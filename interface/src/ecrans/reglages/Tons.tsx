import { useState } from "react";
import { recits, type Ton } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import type { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { FenetreTon } from "./FenetreTon";
import { Section } from "./Section";

/** Un guide se résume lui-même, sur sa ligne « En une phrase ». Celui du créateur peut ne plus en avoir. */
const enUnePhrase = (contenu: string) => /^\*\*En une phrase :\*\*\s*(.+)$/m.exec(contenu)?.[1];

/** Les façons de raconter : ce que chacune donne, et de quoi la changer. */
export function Tons({ suivi: { donnees = [], erreur, recharger } }: { suivi: ReturnType<typeof useDonnees<Ton[]>> }) {
  const [ouvert, setOuvert] = useState<Ton>();
  const { message, enCours, agir } = useAction();

  const supprimer = (t: Ton) => confirm(`Supprimer le ton « ${t.nom} » ? Les histoires déjà écrites restent.`) && agir(async () => {
    await recits.supprimerGuide(t.id);
    await recharger();
  });

  return (
    <Section
      id="tons"
      explication="La voix qui raconte tes histoires. Tu en choisis une au moment d'écrire."
      aide="Un ton est un texte que l'IA suit pour écrire : qui raconte, ce qui est permis, ce qu'il faut éviter. Modifie-en un pour l'adapter à ton groupe : ceux de l'app restent toujours là, et les histoires déjà écrites ne changent pas."
    >
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      <ul className="mt-3 space-y-2">
        {donnees.map((t) => (
          <Carte en="li" key={t.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:flex-nowrap">
            <div className="min-w-0">
              <p className="font-medium wrap-anywhere">{t.nom}</p>
              <p className="text-sm text-on-surface-variant wrap-anywhere first-letter:uppercase">{enUnePhrase(t.contenu)}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {!t.fourni && <Bouton disabled={enCours} onClick={() => supprimer(t)} genre="discret" aria-label={`Supprimer ${t.nom}`}>Supprimer</Bouton>}
              <Bouton onClick={() => setOuvert(t)} genre="cadre" aria-label={`Modifier ${t.nom}`}>Modifier</Bouton>
            </div>
          </Carte>
        ))}
      </ul>
      <p role="status" className="text-sm text-error">{message}</p>
      {ouvert && <FenetreTon ton={ouvert} fermer={() => setOuvert(undefined)} recharger={recharger} />}
    </Section>
  );
}
