import { useEffect, useMemo, useState } from "react";
import { Apercu } from "./Apercu";
import { Alerte } from "./Communs";
import { palette } from "./palette";
import { bouton, pastille, pastilleCochee } from "./styles";
import { useDonnees } from "./useDonnees";
import { studio } from "./visuels";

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
    <aside aria-labelledby="signature" className="rounded-xl bg-surface-container p-6 text-center lg:sticky lg:top-6 lg:row-span-2 lg:self-start">
      <h2 id="signature" className="text-2xl titre">{sienne ? "Ta signature" : "Laisse ta signature"}</h2>
      <p className="mt-2 text-on-surface-variant">
        {sienne ? "Tes prochains récaps la portent : on saura qu'ils viennent de toi." : "Tes couleurs, tes formes, ton ambiance : on saura que ce récap vient de toi."}
      </p>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {montree && (
        <>
          <div className="mx-auto mt-5 aspect-[9/16] w-48">{html && <Apercu titre={`Aperçu : ${montree.nom}`} html={html} />}</div>
          {sienne ? (
            <p className="mt-4 titre wrap-anywhere">{sienne.nom}</p>
          ) : (
            <div role="group" aria-label="Partir d'un modèle" className="mt-4 flex flex-wrap justify-center gap-2">
              {modeles.map((m) => (
                <button key={m.id} onClick={() => setEssai(m.id)} aria-pressed={m.id === montree.id} className={m.id === montree.id ? pastilleCochee : pastille}>{m.nom}</button>
              ))}
            </div>
          )}
          <a href={`#/marques/${montree.id}`} className={`mt-5 inline-block ${bouton}`}>{sienne ? "Retoucher ma signature" : "Créer la mienne"}</a>
        </>
      )}
    </aside>
  );
}
