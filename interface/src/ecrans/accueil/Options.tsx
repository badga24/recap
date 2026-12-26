import { travail } from "@/api/analyse";
import { recits } from "@/api/recaps";
import { studio } from "@/api/visuels";
import { IconeBulle, IconeEtincelle, IconePlume, IconeVisage } from "@/bibliotheque/Icones";
import { Tuile } from "@/bibliotheque/Tuile";

const OPTIONS = [
  { section: "ia", Icone: IconeEtincelle, titre: "Relier ton IA", pourquoi: "Elle écrit les histoires" },
  { section: "signature", Icone: IconePlume, titre: "Ajouter ta signature", pourquoi: "Un récap qui te ressemble" },
  { section: "modeles", Icone: IconeVisage, titre: "Reconnaître les visages", pourquoi: "Sans envoyer tes photos" },
  { section: "tons", Icone: IconeBulle, titre: "Écrire ton propre ton", pourquoi: "Des histoires à ta façon" },
] as const;

/** Les options que le créateur n'a pas encore remplies. */
export async function lireOptions() {
  const [moteurs, { signature }, tons] = await Promise.all([travail.moteurs(), studio.marques(), recits.tons()]);
  const saitFaire = (tache: string) => moteurs.some((m) => m.pret && tache in m.travaux);
  const faites = { ia: saitFaire("raconter"), signature: signature !== null, modeles: saitFaire("visages"), tons: tons.some((t) => !t.fourni) };
  return OPTIONS.filter((o) => !faites[o.section]);
}

/** Ce qui fait profiter de toute l'app. Chaque option mène à sa section des réglages, et disparaît une fois remplie. */
export function Options({ options }: { options: Awaited<ReturnType<typeof lireOptions>> }) {
  if (options.length === 0) return null;
  return (
    <nav aria-label="Profiter de toute l'app">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {options.map(({ section, Icone, titre, pourquoi }) => (
          <li key={section}>
            <Tuile en="a" href={`#/reglages/${section}`} Icone={Icone} titre={titre} detail={pourquoi} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
