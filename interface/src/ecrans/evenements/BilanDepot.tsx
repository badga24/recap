import { Avancement } from "@/bibliotheque/Avancement";
import { Coche } from "@/bibliotheque/Coche";
import { compter, t } from "@/langues";
import type { Bilan } from "./useDepot";

/** Où en est le dépôt, puis ce qui a été ajouté, ce qui y était déjà et ce qui n'a pas pu l'être. */
export function BilanDepot({ bilan, enCours }: { bilan: Bilan; enCours: boolean }) {
  if (bilan.total === 0) return null;
  const ajoutes = bilan.faits - bilan.doublons.length - bilan.refus.length;
  return (
    <div className="mt-3 text-sm">
      {enCours && <Avancement part={bilan.faits / bilan.total} nom={t("Avancement")} />}
      <p role="status" className="mt-1 text-on-surface-variant">
        <Coche faite={!enCours && ajoutes > 0} />{" "}
        {enCours
          ? t("{n} sur {total}. Garde cette page ouverte.", { n: bilan.faits, total: bilan.total })
          : `${compter(ajoutes, "fichier ajouté")}.`}
      </p>
      {bilan.doublons.length > 0 && (
        <p className="mt-1 text-on-surface-variant wrap-anywhere">{t("Déjà là, pas ajouté en double : {noms}", { noms: bilan.doublons.join(", ") })}</p>
      )}
      {bilan.refus.length > 0 && (
        <ul className="mt-1 text-error">
          {bilan.refus.map((r, i) => (
            <li key={i} className="wrap-anywhere">{t("{nom} : {etat}", { nom: r.nom, etat: r.raison })}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
