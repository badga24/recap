import { useState, type FormEvent } from "react";
import { Copier } from "@/bibliotheque/Copier";
import { boutonCadre, boutonDiscret, carte } from "@/bibliotheque/styles";
import { AdresseEnLigne } from "@/communs/AdresseEnLigne";
import { moment } from "@/communs/textes";
import { portes } from "@/donnees/connexions";
import { useAction } from "@/donnees/useAction";
import { useDonnees } from "@/donnees/useDonnees";

/** Un lien vers ce seul visuel, tant que l'ordinateur est allumé. */
export function Partage({ visuel }: { visuel: number }) {
  const { donnees, erreur, recharger } = useDonnees(() => portes.partages(visuel));
  const [adresse, setAdresse] = useState("");
  const { message, enCours, agir } = useAction();
  const creer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const jours = Number(new FormData(evt.currentTarget).get("jours"));
    void agir(async () => {
      setAdresse((await portes.partager(visuel, jours)).adresse);
      await recharger();
    });
  };
  const couper = (id: number) => agir(async () => {
    await portes.couperPartage(id);
    setAdresse("");
    await recharger();
  });
  return (
    <details className={`mt-4 ${carte}`}>
      <summary className="cursor-pointer titre">Partager par un lien</summary>
      <p className="mt-2 mb-3 text-sm text-on-surface-variant">
        Il ne montre que ce récap, et seulement quand ton ordinateur est allumé. Le plus simple reste d'envoyer la vidéo. Dans les deux cas, la personne qui le reçoit peut le transmettre.
      </p>
      {donnees && !donnees.exterieur.ouverte && <AdresseEnLigne exterieur={donnees.exterieur} apres={recharger} />}
      {donnees?.exterieur.ouverte && (
        <form onSubmit={creer} className="flex flex-wrap items-center gap-2">
          <label className="text-sm">Pendant <select name="jours" defaultValue="7" className="rounded-lg border border-outline bg-surface px-2 py-2"><option value="1">un jour</option><option value="7">7 jours</option><option value="30">30 jours</option></select></label>
          <button disabled={enCours} className={boutonCadre}>Créer un lien</button>
        </form>
      )}
      {adresse && <Copier nom="Lien, montré une seule fois" texte={adresse} />}
      {donnees && donnees.partages.length > 0 && (
        <ul className="mt-3 text-sm">
          {donnees.partages.map((p, n) => (
            <li key={p.id} className="flex items-center justify-between gap-2">
              Lien {n + 1}, jusqu'au {moment(`${p.expire_le}Z`)}
              <button disabled={enCours} onClick={() => couper(p.id)} className={boutonDiscret}>Couper</button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="text-sm text-error">{message || erreur}</p>
    </details>
  );
}
