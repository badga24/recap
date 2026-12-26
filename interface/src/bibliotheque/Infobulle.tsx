import { useId, useState, type ReactNode } from "react";
import { t } from "@/langues";
import { Bouton } from "./Bouton";
import { IconeAide } from "./Icones";

type Props = {
  /** Ce qu'elle explique, pour un lecteur d'écran : « Aide : Tons ». */
  sujet: string;
  children: ReactNode;
};

/**
 * Une explication utile une fois, qu'on ouvre si on en a besoin : au survol, au clic ou au clavier.
 * Ce qu'il faut savoir avant d'agir (un envoi, une suppression) reste écrit à l'écran. Elle se place sous son parent, qui doit être « relative ».
 */
export function Infobulle({ sujet, children }: Props) {
  const [survolee, setSurvolee] = useState(false);
  const [epinglee, setEpinglee] = useState(false);
  const id = useId();
  const fermer = () => {
    setSurvolee(false);
    setEpinglee(false);
  };
  const ouverte = survolee || epinglee;
  return (
    <span
      // Au doigt, le navigateur simule un survol juste avant le clic : seul le clic compte.
      onPointerEnter={(e) => e.pointerType === "mouse" && setSurvolee(true)}
      onPointerLeave={() => setSurvolee(false)}
      onKeyDown={(e) => e.key === "Escape" && fermer()}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setEpinglee(false)}
    >
      <Bouton type="button" genre="icone" aria-label={t("Aide : {sujet}", { sujet })} aria-expanded={ouverte} aria-controls={id} onClick={() => setEpinglee(!epinglee)}>
        <IconeAide className="size-5" />
      </Bouton>
      {/* Le vide au-dessus du cadre en fait partie : la souris peut y descendre sans le fermer. */}
      <span id={id} hidden={!ouverte} className="absolute top-full left-0 z-10 w-80 max-w-full pt-1">
        {/* tabIndex : un clic dans le texte, pour le copier par exemple, ne la ferme pas. */}
        <span tabIndex={-1} className="block rounded-lg border border-outline-variant bg-surface-container p-4 text-sm outline-none">{children}</span>
      </span>
    </span>
  );
}
