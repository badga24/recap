import { useEffect } from "react";
import { travail, type Analyse, type Moteur } from "@/api/analyse";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { enListe, environ, mo } from "@/communs/textes";
import { compter, t } from "@/langues";
import { Tache } from "./Tache";

/** Ce qu'elle cherche. Les visages en tête : le reste en a besoin. */
export const DETECTEES = ["visages", "positions", "expressions", "postures"];

type Props = { evenement: number; analyse: Analyse; moteurs: Moteur[]; apres: () => Promise<void> };

/** Se lance seule dès qu'il y a des photos et que ses modèles sont installés. Sinon, on les télécharge ici. */
export function DetectionAutomatique({ evenement, analyse: { familles, sessions, a_detecter }, moteurs, apres }: Props) {
  const { message, enCours, agir } = useAction();
  const faire = (action: () => Promise<unknown>) => void agir(async () => {
    await action();
    await apres();
  });
  useEffect(() => {
    if (a_detecter) faire(() => travail.detecter(evenement));
    // Quand il y a du nouveau, pas à chaque affichage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a_detecter, evenement]);

  const modeles = moteurs.filter((m) => m.genre === "local" && DETECTEES.some((f) => f in m.travaux));
  const absents = modeles.filter((m) => !m.pret).flatMap((m) => m.installation ?? []);
  const enRoute = absents.some((i) => typeof i.etat === "number");
  const taille = absents.reduce((n, i) => n + i.taille, 0);
  const recue = absents.reduce((n, i) => n + i.taille * (typeof i.etat === "number" ? i.etat : 0), 0);
  const rate = absents.find((i) => typeof i.etat === "string")?.etat;

  const siennes = sessions.filter((s) => s.auto && (s.etat === "en_cours" || s.etat === "pause")).sort((a, b) => a.id - b.id);
  const pause = siennes.some((s) => s.etat === "pause");
  const erreur = siennes.find((s) => s.erreur)?.erreur;
  const possibles = familles.filter((f) => DETECTEES.includes(f.id) && modeles.some((m) => m.pret && f.id in m.travaux));
  const [faits, total] = [possibles.reduce((n, f) => n + f.faits, 0), possibles.reduce((n, f) => n + f.total, 0)];
  const reste = possibles.reduce((ms, f) => ms + (f.total - f.faits) * (modeles.find((m) => f.id in m.travaux)?.travaux[f.id] ?? 0), 0);
  const visages = familles.find((f) => f.id === "visages")!;
  const sansVisages = absents.some((i) => i.modele === "visages"); // rien n'est possible sans eux
  const active = siennes.length > 0 || a_detecter;
  const illisibles = active || sansVisages ? 0 : visages.total - visages.faits;

  const etat = sansVisages
    ? enRoute ? t("Téléchargement en cours…") : t("Il faut d'abord l'installer, une seule fois.")
    : active
      ? [pause ? t("En pause") : t("En cours"), t("{n} sur {total}", { n: faits, total }), !pause && reste > 0 && environ(reste)].filter(Boolean).join(" · ")
      : [t("Fait"), compter(visages.faits, "image")].join(" · ");

  return (
    <Tache
      titre={t("Détection automatique")}
      detail={t("Trouve les personnes, leurs expressions, leurs postures et leurs gestes. Rien ne quitte ton ordinateur.")}
      faite={!active && absents.length === 0 && visages.faits > 0}
      etat={etat}
      part={enRoute ? recue / taille : active && !sansVisages ? faits / total : undefined}
    >
      {illisibles > 0 && <p className="text-on-surface-variant">{t("Impossible de lire {images}.", { images: compter(illisibles, "image") })}</p>}
      {absents.length > 0 && !sansVisages && <p>{t("Il manque : {roles}.", { roles: enListe(absents.map((i) => i.role.toLowerCase())) })}</p>}
      {absents.length > 0 && !enRoute && (
        <Bouton genre="cadre" disabled={enCours} onClick={() => faire(() => Promise.all(absents.map((i) => travail.installer(i.modele))))}>
          {t("Télécharger ({taille})", { taille: mo(taille) })}
        </Bouton>
      )}
      {siennes.length > 0 && (
        <Bouton
          genre="cadre" disabled={enCours}
          onClick={() => faire(async () => {
            // Les visages s'arrêtent en dernier et reprennent en premier : les autres les attendent.
            for (const s of pause ? siennes : [...siennes].reverse()) if ((s.etat === "pause") === pause) await travail.changer(s.id, pause ? "reprendre" : "pause");
          })}
        >
          {pause ? t("Reprendre") : t("Mettre en pause")}
        </Bouton>
      )}
      <p role="status" className="text-error wrap-anywhere empty:hidden">{message || erreur || rate}</p>
    </Tache>
  );
}
