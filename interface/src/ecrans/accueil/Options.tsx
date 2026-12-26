import { travail } from "@/api/analyse";
import { recits } from "@/api/recaps";
import { useDonnees } from "@/api/useDonnees";
import { studio } from "@/api/visuels";
import { IconeBulle, IconeCocher, IconeEtincelle, IconePlume, IconeVisage } from "@/bibliotheque/Icones";

/** Ce qui fait profiter de toute l'app. Chaque option mène à sa section des réglages, et dit si c'est déjà fait. */
export function Options() {
  const { donnees } = useDonnees(async () => {
    const [moteurs, { marques, signature }, tons] = await Promise.all([travail.moteurs(), studio.marques(), recits.tons()]);
    return {
      ia: moteurs.find((m) => m.pret && "raconter" in m.travaux)?.nom,
      signature: marques.find((m) => m.id === signature)?.nom,
      visages: moteurs.some((m) => m.pret && "visages" in m.travaux) && "Prêt",
      ton: tons.find((t) => !t.fourni)?.nom,
    };
  });
  // Affichées tout de suite, pour ne pas pousser le reste de l'écran. Ce qui est fait se coche ensuite.
  const options = [
    { section: "ia", Icone: IconeEtincelle, titre: "Relier ton IA", pourquoi: "Elle écrit les histoires", fait: donnees?.ia },
    { section: "signature", Icone: IconePlume, titre: "Ajouter ta signature", pourquoi: "Un récap qui te ressemble", fait: donnees?.signature },
    { section: "modeles", Icone: IconeVisage, titre: "Reconnaître les visages", pourquoi: "Sans envoyer tes photos", fait: donnees?.visages },
    { section: "tons", Icone: IconeBulle, titre: "Écrire ton propre ton", pourquoi: "Des histoires à ta façon", fait: donnees?.ton },
  ];
  return (
    <nav aria-label="Profiter de toute l'app">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {options.map(({ section, Icone, titre, pourquoi, fait }) => (
          <li key={section}>
            <a href={`#/reglages/${section}`} className="flex h-full items-center gap-3 rounded-xl border border-outline-variant bg-surface px-4 py-3 hover:border-primary">
              <span className={`grid size-10 shrink-0 place-items-center rounded-full ${fait ? "bg-success-container text-on-success-container" : "bg-primary-container text-on-primary-container"}`}>
                {fait ? <IconeCocher className="size-5" /> : <Icone className="size-5" />}
              </span>
              <span className="min-w-0">
                <span className="block font-medium">{titre}</span>
                <span className="block truncate text-sm text-on-surface-variant">{fait ? <><span className="sr-only">Fait : </span>{fait}</> : pourquoi}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
