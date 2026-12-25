import { useEffect, useMemo, useState } from "react";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Pastille } from "@/bibliotheque/Pastille";
import { Apercu } from "@/communs/Apercu";
import { palette } from "@/communs/palette";
import { useDonnees } from "@/donnees/useDonnees";
import { studio } from "@/donnees/visuels";

/** La signature du créateur : la marque que portent ses nouveaux récaps. Sans elle, il en choisit une comme point de départ. */
export function Signature() {
  const { donnees, erreur, recharger } = useDonnees(studio.marques);
  const [essai, setEssai] = useState<number>();
  const [html, setHtml] = useState("");
  const sienne = donnees?.marques.find((m) => m.id === donnees.signature);
  const modeles = donnees?.marques.filter((m) => m.fourni) ?? [];
  const montree = sienne ?? modeles.find((m) => m.id === essai) ?? modeles[0];
  const roles = useMemo(() => montree && palette(montree), [montree]);

  useEffect(() => {
    if (!montree || !roles) return;
    let suivie = true;
    void studio.exemple(montree.reglages, roles).catch(() => "").then((h) => suivie && setHtml(h));
    return () => { suivie = false; };
  }, [montree, roles]);

  return (
    <section aria-labelledby="signature" className="flex flex-col items-center gap-6 rounded-xl bg-surface-container p-6 sm:flex-row sm:gap-10 sm:px-10">
      {montree && <div className="aspect-[9/16] w-44 shrink-0">{html && <Apercu titre={`Aperçu : ${montree.nom}`} html={html} />}</div>}
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <h2 id="signature" className="text-2xl titre">{sienne ? "Ta signature" : "Laisse ta signature"}</h2>
        {sienne && <p className="mt-1 titre wrap-anywhere">{sienne.nom}</p>}
        <p className="mt-2 text-on-surface-variant">
          {sienne ? "Tes prochains récaps la portent : on saura qu'ils viennent de toi." : "Tes couleurs, tes formes, ton ambiance : on saura que ce récap vient de toi."}
        </p>
        <Alerte reessayer={recharger}>{erreur}</Alerte>
        {montree && !sienne && (
          <div role="group" aria-label="Partir d'un modèle" className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
            {modeles.map((m) => (
              <Pastille key={m.id} onClick={() => setEssai(m.id)} aria-pressed={m.id === montree.id} etat={m.id === montree.id ? "cochee" : "libre"}>{m.nom}</Pastille>
            ))}
          </div>
        )}
        {montree && <Bouton en="a" href={`#/marques/${montree.id}`} className="mt-5 inline-block">{sienne ? "Retoucher ma signature" : "Créer la mienne"}</Bouton>}
      </div>
    </section>
  );
}
