import { useEffect, useId, useRef, type ReactNode } from "react";
import { t } from "@/langues";
import { Bouton } from "./Bouton";
import { IconeFermer, IconeRetour } from "./Icones";
import { classes } from "./en";

type Props = {
  titre: string;
  /** Appelé quand elle se ferme : par la croix, par Échap ou par un clic à côté. À celui qui l'ouvre de ne plus l'afficher. */
  fermer: () => void;
  /** Si on peut y perdre un texte : appelé avant qu'elle se ferme, elle reste ouverte s'il rend faux. */
  quitter?: () => boolean;
  /** Si elle a plusieurs étapes : revient à la précédente. */
  retour?: () => void;
  large?: boolean;
  children: ReactNode;
};

/** Une fenêtre posée sur l'écran, pour une question ou quelques étapes. Le titre dit l'étape, et la lecture y revient quand il change. */
export function Fenetre({ titre, fermer, quitter, retour, large = false, children }: Props) {
  const boite = useRef<HTMLDialogElement>(null);
  const tete = useRef<HTMLHeadingElement>(null);
  const id = useId();
  useEffect(() => {
    const avant = document.activeElement;
    boite.current?.showModal();
    // Le navigateur ne le fait que si elle est fermée avant d'être retirée.
    return () => { if (avant instanceof HTMLElement) avant.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => tete.current?.focus(), [titre]);
  const demander = () => { if (!quitter || quitter()) boite.current?.close(); };

  return (
    <dialog
      ref={boite}
      onClose={fermer}
      onCancel={(e) => {
        e.preventDefault();
        demander();
      }}
      // Au deuxième Échap de suite, Chrome ferme sans tenir compte de onCancel : la touche est donc arrêtée avant.
      onKeyDown={(e) => {
        if (!quitter || e.key !== "Escape" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        demander();
      }}
      // À l'appui, et non au clic : sélectionner un texte en débordant de la fenêtre ne doit pas la fermer.
      onMouseDown={(e) => e.target === e.currentTarget && demander()}
      aria-labelledby={id}
      className={classes("arrive m-auto w-[calc(100%-2.5rem)] rounded-xl border border-outline-variant bg-surface text-on-surface backdrop:bg-inverse-surface/40 backdrop:transition-opacity backdrop:duration-200 backdrop:starting:opacity-0", large ? "max-w-xl" : "max-w-md")}
    >
      <div className="p-6">
        <div className="flex items-start gap-2">
          {retour && <Bouton type="button" onClick={retour} genre="icone" aria-label={t("Retour")} className="-ml-2 shrink-0"><IconeRetour /></Bouton>}
          <h2 id={id} ref={tete} tabIndex={-1} className="min-w-0 flex-1 pt-1 text-2xl titre outline-none wrap-anywhere">{titre}</h2>
          <Bouton type="button" onClick={demander} genre="icone" aria-label={t("Fermer")} className="-mr-2 shrink-0"><IconeFermer /></Bouton>
        </div>
        {children}
      </div>
    </dialog>
  );
}
