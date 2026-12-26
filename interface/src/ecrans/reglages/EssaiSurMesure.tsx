import { useState } from "react";
import { adresseAnnotee, travail, type Moteur, type Trouvaille } from "@/api/analyse";
import type { Evenement, FicheSurMesure } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Etiquette, Liste } from "@/bibliotheque/Champs";
import { ChoixModele } from "@/communs/ChoixModele";
import { t } from "@/langues";

type Props = { fiche: FicheSurMesure; moteurs: Moteur[]; evenements: Evenement[] };

/** Ce que l'IA trouverait sur trois photos ou trois textes, avant d'enregistrer. Un nouvel essai reprend les mêmes, pour comparer. */
export function EssaiSurMesure({ fiche, moteurs, evenements }: Props) {
  const surPhotos = fiche.source === "image";
  const capables = moteurs.filter((m) => (surPhotos ? "activites" : "textes") in m.travaux);
  const possibles = surPhotos ? evenements.filter((e) => e.nb_fichiers > 0) : evenements;
  const [evenement, setEvenement] = useState(possibles[0]?.id ?? 0);
  const [moteur, setMoteur] = useState(() => capables.find((m) => m.pret && !m.en_ligne)?.id ?? 0);
  const [vus, setVus] = useState<Trouvaille[]>([]);
  const { message, enCours, agir } = useAction();
  const pret = !enCours && moteur > 0 && evenement > 0 && fiche.regle.trim() !== "" && fiche.libelle.trim() !== "";

  const essayer = (extraits: number[]) => {
    const m = capables.find((x) => x.id === moteur)!;
    const noms = { evenement: possibles.find((e) => e.id === evenement)!.nom, nom: m.nom };
    // Les mêmes sont déjà partis vers cette IA : la question n'est posée que pour de nouveaux.
    if (m.en_ligne && extraits.length === 0 && !confirm(surPhotos
      ? t("Envoyer trois photos de « {evenement} » à {nom} pour cet essai ?", noms)
      : t("Envoyer trois textes de « {evenement} » à {nom} pour cet essai ?", noms))) return;
    void agir(async () => setVus(await travail.essayerSurMesure(evenement, fiche, moteur, extraits)));
  };
  /** Changer d'événement ou d'IA, c'est un autre essai. */
  const recommencer = (changer: () => void) => {
    changer();
    setVus([]);
  };

  const manque = !capables.some((m) => m.pret) ? t("Relie d'abord une IA qui sait le faire.")
    : possibles.length === 0 ? (surPhotos ? t("Dépose d'abord des photos dans un événement.") : t("Ajoute d'abord un événement, avec une anecdote ou un document.")) : "";

  return (
    <section aria-labelledby="essai" className="rounded-xl border border-outline-variant p-4">
      <h3 id="essai" className="titre">{t("Essayer avant d'enregistrer")}</h3>
      <p className="text-sm text-on-surface-variant">{manque || t("Sur trois photos ou trois textes, sans rien garder. Change la règle, puis essaie de nouveau pour comparer.")}</p>
      {!manque && (
        <>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Etiquette>
              {t("Événement")}
              <Liste value={evenement} disabled={enCours} onChange={(e) => recommencer(() => setEvenement(Number(e.target.value)))}>
                {possibles.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}
              </Liste>
            </Etiquette>
            <ChoixModele nom={t("IA à essayer")} sans={t("Choisis une IA")} moteurs={capables} valeur={moteur} changer={(id) => recommencer(() => setMoteur(id))} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Bouton type="button" disabled={!pret} onClick={() => essayer(vus.map((v) => v.extrait_id))} genre="cadre">
              {enCours ? t("Essai…") : vus.length > 0 ? t("Essayer de nouveau") : t("Essayer")}
            </Bouton>
            {vus.length > 0 && <Bouton type="button" disabled={!pret} onClick={() => essayer([])} genre="discret">{t("Trois autres")}</Bouton>}
          </div>
        </>
      )}
      <p role="alert" className="text-sm text-error wrap-anywhere">{message}</p>
      <ul aria-live="polite" aria-busy={enCours} className={`grid gap-3 sm:grid-cols-3 ${vus.length > 0 ? "mt-3" : ""} ${enCours ? "opacity-60" : ""}`}>
        {vus.map((v, n) => (
          <li key={v.extrait_id} className="min-w-0 text-sm">
            {v.type === "image"
              ? <img src={adresseAnnotee(v.extrait_id)} alt={t("L'image {n} de l'essai, avec un numéro sur chaque visage", { n: n + 1 })} className="aspect-4/3 w-full rounded-lg bg-surface-container object-contain" />
              : <p className="line-clamp-6 rounded-lg bg-surface-container p-3 whitespace-pre-wrap wrap-anywhere">{v.texte}</p>}
            <Trouves trouvaille={v} libelle={fiche.libelle} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Trouves({ trouvaille: { trouves, type }, libelle }: { trouvaille: Trouvaille; libelle: string }) {
  if (!trouves) return <p className="mt-1 text-error">{t("Réponse illisible")}</p>;
  if (trouves.length === 0) return <p className="mt-1 text-on-surface-variant">{t("Rien trouvé")}</p>;
  // Un visage sans prénom garde le numéro écrit sur l'image.
  const dire = (p: { repere: string | null; nom: string | null } | null) => p && (p.nom ?? p.repere);
  const entier = type === "image" ? t("Cette image") : t("Ce texte");
  return (
    <ul className="mt-1 space-y-1">
      {trouves.map((x, n) => (
        <li key={n} className="wrap-anywhere">{[dire(x.personne) ?? entier, libelle, dire(x.autre), x.texte && t("« {texte} »", { texte: x.texte })].filter(Boolean).join(" ")}</li>
      ))}
    </ul>
  );
}
