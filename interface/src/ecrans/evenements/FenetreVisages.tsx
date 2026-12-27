import { useState } from "react";
import { adresseVisage, travail } from "@/api/analyse";
import { api } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { nomComplet } from "@/communs/textes";
import { t } from "@/langues";
import type { Presence } from "./CarteVisage";

type Props = { evenement: number; presence: Presence; fermer: () => void; apres: () => Promise<void> };

/** Tous ses visages dans cet événement, pour retirer ceux qui sont à quelqu'un d'autre. */
export function FenetreVisages({ evenement, presence: { personne: p, groupes }, fermer, apres }: Props) {
  const [choisis, setChoisis] = useState<number[]>([]);
  const { message, enCours, agir } = useAction();
  const visages = groupes.flatMap((g) => g.visages);
  const basculer = (id: number) => setChoisis(choisis.includes(id) ? choisis.filter((x) => x !== id) : [...choisis, id]);
  const faire = async (action: () => Promise<unknown>, ensuite: () => void) => {
    if (await agir(async () => {
      await action();
      await apres();
    })) ensuite();
  };

  return (
    <Fenetre large titre={p ? nomComplet(p) : t("Qui est-ce ?")} fermer={fermer}>
      {visages.length > 0 ? (
        <>
          <p className="mt-2 text-sm text-on-surface-variant">{t("Un visage est à quelqu'un d'autre ? Touche-le, puis sépare-le.")}</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {visages.map((v, n) => (
              <li key={v.id}>
                <button onClick={() => basculer(v.id)} aria-pressed={choisis.includes(v.id)} aria-label={t("Visage {n}", { n: n + 1 })} className={`overflow-hidden rounded-lg border-3 ${choisis.includes(v.id) ? "border-primary" : "border-transparent"}`}>
                  <img src={adresseVisage(v.id)} alt="" loading="lazy" className="size-20 bg-surface-container object-cover" />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-2 text-sm text-on-surface-variant">{t("Aucun visage repéré : cette personne a été ajoutée à la main.")}</p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {choisis.length > 0 && (
          <Bouton disabled={enCours || (!p && choisis.length === visages.length)} onClick={() => faire(() => travail.separer(choisis), () => setChoisis([]))}>
            {t("Séparer : ce n'est pas la même personne")}
          </Bouton>
        )}
        {p && <Bouton en="a" href={`#/personnes/${p.id}`} genre="cadre">{t("Voir sa fiche")}</Bouton>}
        {p && p.nb_images === 0 && <Bouton disabled={enCours} onClick={() => faire(() => api.desinscrire(evenement, p.id), fermer)} genre="discret">{t("Retirer de l'événement")}</Bouton>}
      </div>
      <p role="status" className="mt-1 text-sm text-error">{message}</p>
    </Fenetre>
  );
}
