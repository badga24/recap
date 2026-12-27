import type { Marque, Roles } from "@/api/visuels";
import { Carte } from "@/bibliotheque/Carte";
import { t } from "@/langues";
import { COMMUNS, STYLES } from "./choix";
import { Exemple } from "./Exemple";
import { LigneReglage } from "./LigneReglage";

type Props = { marque: Marque; id: number; motifs: string; roles: Roles; possibles: Record<string, string[]>; modifier: (x: Partial<Marque>) => void };

/** D'abord ce qui se voit partout, puis un aperçu par style, avec ses choix juste dessous. */
export function ReglagesMarque({ marque: m, id, motifs, roles, possibles, modifier }: Props) {
  const ligne = (nom: string) => <LigneReglage key={nom} nom={nom} marque={m} possibles={possibles} modifier={modifier} etroite />;
  return (
    <Carte>
      <h3 className="titre">{t("Style")}</h3>
      <div className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-3">{COMMUNS.map(ligne)}</div>
      <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 lg:gap-x-6">
        {STYLES.map((s) => (
          <div key={s.id} className="min-w-0">
            <Exemple style={s} id={id} motifs={motifs} reglages={m.reglages} roles={roles} />
            <div className="mt-3 space-y-2">{s.choix.map(ligne)}</div>
          </div>
        ))}
      </div>
    </Carte>
  );
}
