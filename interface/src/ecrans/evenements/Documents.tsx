import { useState, type DragEvent, type InputHTMLAttributes } from "react";
import { api, type EvenementOuvert, type Fichier } from "@/api/evenements";
import { Refus } from "@/api/client";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { classes } from "@/bibliotheque/en";
import { IconePlus } from "@/bibliotheque/Icones";
import { t } from "@/langues";
import { BilanDepot } from "./BilanDepot";
import type { AvecAnecdotes } from "./BoutonsAnecdote";
import { Galerie } from "./Galerie";
import { useDepot } from "./useDepot";

const ACCEPTES = ".jpg,.jpeg,.png,.webp,.heic,.heif,.mp4,.m4v,.mov,.webm,.pdf,.txt,.md";

type Props = { evenement: EvenementOuvert; raconter: (fichier: number) => AvecAnecdotes; apres: () => Promise<void> };

/** Les photos, les vidéos et les documents. On en dépose n'importe où dans la section. */
export function Documents({ evenement: e, raconter, apres }: Props) {
  const { bilan, enCours, deposer } = useDepot(e.id, apres);
  const [survol, setSurvol] = useState(false);
  const { message, agir } = useAction();
  const vide = e.fichiers.length === 0;

  const lacher = (evt: DragEvent) => {
    evt.preventDefault();
    setSurvol(false);
    void deposer([...evt.dataTransfer.files]);
  };
  const supprimer = (f: Fichier) => {
    if (!confirm(t("Supprimer « {nom} » de Recap ? Ce qui a été relevé dessus sera perdu. Ton fichier d'origine n'est pas touché.", { nom: f.nom }))) return;
    void agir(async () => {
      await api.supprimerFichier(f.id).catch((x) => { if (!(x instanceof Refus && x.statut === 404)) throw x; }); // déjà supprimé ailleurs
      await apres();
    });
  };
  const choix: InputHTMLAttributes<HTMLInputElement> = {
    type: "file", multiple: true, accept: ACCEPTES, className: "sr-only",
    onChange: (evt) => {
      void deposer([...(evt.target.files ?? [])]);
      evt.target.value = ""; // pour pouvoir rechoisir le même fichier
    },
  };

  return (
    <section
      aria-labelledby="documents"
      onDragOver={(evt) => {
        evt.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={(evt) => !evt.currentTarget.contains(evt.relatedTarget as Node | null) && setSurvol(false)}
      onDrop={lacher}
    >
      <div className="flex min-h-10 items-center justify-between gap-3">
        <h3 id="documents" className="text-lg titre">{t("Photos, vidéos et documents")}</h3>
        {!vide && (
          <Bouton en="label" genre="cadre" className="flex shrink-0 cursor-pointer items-center gap-2 focus-within:border-primary">
            <IconePlus className="size-4" />{t("Ajouter des fichiers")}<input {...choix} />
          </Bouton>
        )}
      </div>
      {vide ? (
        <label
          className={classes(
            "mt-3 block cursor-pointer rounded-xl border-2 border-dashed p-12 text-center transition duration-150 motion-reduce:transition-none focus-within:border-primary hover:border-primary",
            survol ? "scale-102 border-primary bg-primary-container text-on-primary-container" : "border-outline bg-surface")}
        >
          <span className="block font-medium">{t("Dépose tes photos, vidéos et documents ici")}</span>
          <span className="mt-1 block text-sm text-on-surface-variant">{t("ou clique pour les choisir · JPEG, PNG, WebP, HEIC, MP4, MOV, WebM, PDF, TXT")}</span>
          <input {...choix} />
        </label>
      ) : (
        <div className={classes("mt-3 rounded-lg outline-2 outline-offset-4 outline-dashed", survol ? "outline-primary" : "outline-transparent")}>
          <Galerie evenement={e} raconter={raconter} supprimer={supprimer} />
        </div>
      )}
      <BilanDepot bilan={bilan} enCours={enCours} />
      <p role="status" className="text-sm text-error">{message}</p>
    </section>
  );
}
