import { useState } from "react";
import { adresseAnnotee, travail, type FamilleSuivie, type Moteur } from "@/api/analyse";
import { raison } from "@/api/client";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { compter, t } from "@/langues";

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
      <h3 className="titre">{t("Ce qui part vers {nom}", { nom: moteur.nom })}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-on-surface-variant">
        {combien("image") > 0 && <li>{t("{images}, en copie réduite, sans lieu ni date. Les visages y sont visibles, avec un numéro à la place du nom.", { images: compter(combien("image"), "image") })}</li>}
        {combien("texte") > 0 && <li>{t("{textes}, les noms et surnoms connus étant remplacés par des numéros.", { textes: compter(combien("texte"), "texte") })}</li>}
      </ul>
      {!apercus && <Bouton onClick={voir} genre="discret" className="-mx-2 mt-1">{t("Voir un exemple exact")}</Bouton>}
      {erreur && <p className="text-error">{erreur}</p>}
      {apercus?.map((a) => (
        <div key={a.extrait_id} className="mt-3">
          {a.demande.extrait.type === "image" && <img src={adresseAnnotee(a.extrait_id)} alt={t("L'image telle qu'elle est envoyée")} className="max-h-72 rounded-lg" />}
          <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-surface-container p-3 text-xs">{JSON.stringify(a.demande, null, 1)}</pre>
        </div>
      ))}
    </Carte>
  );
}
