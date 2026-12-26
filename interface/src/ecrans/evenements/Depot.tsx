import { useState, type DragEvent } from "react";
import { Avancement } from "@/bibliotheque/Avancement";
import { Coche } from "@/bibliotheque/Coche";
import { compter, t } from "@/langues";
import { useDepot } from "./useDepot";

const ACCEPTES = ".jpg,.jpeg,.png,.webp,.heic,.heif,.mp4,.m4v,.mov,.webm,.pdf,.txt,.md";

export function Depot({ evenement, apres }: { evenement: number; apres: () => Promise<void> }) {
  const { bilan, enCours, deposer } = useDepot(evenement, apres);
  const [survol, setSurvol] = useState(false);
  const ajoutes = bilan.faits - bilan.doublons.length - bilan.refus.length;

  const lacher = (e: DragEvent) => {
    e.preventDefault();
    setSurvol(false);
    void deposer([...e.dataTransfer.files]);
  };

  return (
    <section aria-label={t("Déposer des fichiers")}>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={() => setSurvol(false)}
        onDrop={lacher}
        className={`block cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition duration-150 motion-reduce:transition-none focus-within:border-primary hover:border-primary ${
          survol ? "scale-102 border-primary bg-primary-container text-on-primary-container" : "border-outline bg-surface"}`}
      >
        <span className="block font-medium">{t("Dépose tes photos, vidéos et documents ici")}</span>
        <span className="mt-1 block text-sm text-on-surface-variant">{t("ou clique pour les choisir · JPEG, PNG, WebP, HEIC, MP4, MOV, WebM, PDF, TXT")}</span>
        <input
          type="file"
          multiple
          accept={ACCEPTES}
          className="sr-only"
          onChange={(e) => {
            void deposer([...(e.target.files ?? [])]);
            e.target.value = ""; // pour pouvoir rechoisir le même fichier
          }}
        />
      </label>

      {bilan.total > 0 && (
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
      )}
    </section>
  );
}
