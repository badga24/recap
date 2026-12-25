import { useState } from "react";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { compter } from "@/communs/textes";
import { travail, type FamilleSuivie, type Moteur } from "@/donnees/analyse";
import { raison } from "@/donnees/client";

type Apercu = Awaited<ReturnType<typeof travail.apercu>>;

/** Avant tout envoi en ligne : ce qui part, vers qui, et un exemple exact. */
export function AvantEnvoi({ evenement, moteur, familles }: { evenement: number; moteur: Moteur; familles: FamilleSuivie[] }) {
  const [apercus, setApercus] = useState<Apercu[]>();
  const [erreur, setErreur] = useState("");
  const parType = (type: string) => familles.filter((f) => f.type_extrait === type);
  const combien = (type: string) => Math.max(0, ...parType(type).map((f) => f.total - f.faits));

  const voir = async () => {
    try {
      setApercus(await Promise.all(["image", "texte"].map(parType).filter((f) => f.length > 0).map((f) => travail.apercu(evenement, f.map((x) => x.id)))));
      setErreur("");
    } catch (e) {
      setErreur(raison(e));
    }
  };

  return (
    <Carte en="section" className="mt-4 text-sm">
      <h3 className="titre">Ce qui part vers {moteur.nom}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-on-surface-variant">
        {combien("image") > 0 && <li>{compter(combien("image"), "image")}, en copie réduite, sans lieu ni date. Les visages y sont visibles, avec un numéro à la place du nom.</li>}
        {combien("texte") > 0 && <li>{compter(combien("texte"), "texte")}, les noms et surnoms connus étant remplacés par des numéros.</li>}
      </ul>
      {!apercus && <Bouton onClick={voir} genre="discret" className="-mx-2 mt-1">Voir un exemple exact</Bouton>}
      {erreur && <p className="text-error">{erreur}</p>}
      {apercus?.map((a) => (
        <div key={a.extrait_id} className="mt-3">
          {a.demande.extrait.type === "image" && <img src={`/api/extraits/${a.extrait_id}/annotee`} alt="L'image telle qu'elle est envoyée" className="max-h-72 rounded-lg" />}
          <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-surface-container p-3 text-xs">{JSON.stringify(a.demande, null, 1)}</pre>
        </div>
      ))}
    </Carte>
  );
}
