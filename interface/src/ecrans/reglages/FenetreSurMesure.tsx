import { useEffect, useRef, useState } from "react";
import type { Moteur } from "@/api/analyse";
import { api, type FicheSurMesure, type LienSurMesure } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Case } from "@/bibliotheque/Champs";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { enChoix } from "@/communs/modeles";
import { phrase, t } from "@/langues";
import { ChampsSurMesure } from "./ChampsSurMesure";
import { MessageIA } from "./MessageIA";
import { useSurMesure } from "./useSurMesure";

type Props = {
  lien?: LienSurMesure;
  /** Une nouvelle demande déjà commencée : rangée dans un groupe, ou à la place d'un lien de l'app. */
  depuis?: Partial<FicheSurMesure>;
  moteurs: Moteur[]; fermer: () => void;
  recharger: () => Promise<void>;
};

/** Ce que l'IA doit chercher en plus. Avec elle : on le lui dit, elle répond avec une fiche, et on précise en lui répondant. Ou soi-même, champ par champ. La fiche reste en passant de l'un à l'autre. */
export function FenetreSurMesure({ lien, depuis, moteurs, fermer, recharger }: Props) {
  const redacteurs = enChoix(moteurs).filter((c) => c.moteur.genre !== "mcp" && c.travaux.includes("decrire_lien")); // une IA reliée par MCP ne vient que d'elle-même
  const avecIA = redacteurs.some((c) => c.moteur.pret);
  const fige = (lien?.servi ?? false) || Boolean(lien?.remplace ?? depuis?.remplace); // sa version se cherche au même endroit que celle de l'app
  const x = useSurMesure(lien, depuis, fige, redacteurs);
  const [aLaMain, setALaMain] = useState(lien !== undefined || !avecIA);
  const { message, enCours, agir } = useAction();
  const dernier = useRef<HTMLLIElement>(null);
  const occupe = x.enCours || enCours;

  // Les accolades comptent : un navigateur récent rend une promesse ici, et React la prendrait pour un nettoyage.
  useEffect(() => {
    dernier.current?.scrollIntoView({ block: "start" });
  }, [x.echange.length]);

  const enregistrer = async () => {
    if (await agir(async () => {
      await (lien ? api.modifierSurMesure(lien.id, x.fiche) : api.ajouterSurMesure(x.fiche));
      await recharger();
    })) fermer();
  };

  const supprimer = async () => {
    const question = lien!.remplace
      ? t("Revenir à la version de l'app ? Ce qui a été trouvé avec la tienne ne comptera plus, et les histoires qui s'en servent seront à revoir.")
      : t("Supprimer « {nom} » ? Ce qui a été trouvé ne comptera plus, et les histoires qui s'en servent seront à revoir.", { nom: lien!.libelle });
    if (confirm(question) && await agir(async () => {
      await api.supprimerSurMesure(lien!.id);
      await recharger();
    })) fermer();
  };

  return (
    <Fenetre
      large
      titre={lien ? t("Modifier « {nom} »", { nom: lien.libelle }) : depuis?.remplace ? t("Ta version de « {nom} »", { nom: depuis.libelle ?? "" }) : t("Nouvelle demande")}
      fermer={fermer}
      quitter={() => !x.touchee || confirm(t("Fermer sans enregistrer tes changements ?"))}
    >
      <div className="mt-3 space-y-4">
        {avecIA && (
          <div role="group" aria-label={t("Qui remplit la fiche")} className="flex gap-2">
            <Bouton type="button" genre="cadre" choisi={!aLaMain} aria-pressed={!aLaMain} disabled={occupe} onClick={() => setALaMain(false)}>{t("Avec l'IA")}</Bouton>
            <Bouton type="button" genre="cadre" choisi={aLaMain} aria-pressed={aLaMain} disabled={occupe} onClick={() => setALaMain(true)}>{t("Moi-même")}</Bouton>
          </div>
        )}
        {!aLaMain && !x.remplie && x.echange.length === 0 && !x.enCours && (
          <p className="text-sm text-on-surface-variant">{t("Dis ce que tu veux repérer. L'IA en fait une fiche, que tu précises en lui répondant. Elle ne voit pas les prénoms.")}</p>
        )}
        {!aLaMain && (x.echange.length > 0 || x.enCours) && (
          <ul aria-live="polite" className="space-y-2 text-sm">
            {x.echange.map((m, n) => <Bulle key={n} de={m.de} repere={n === x.echange.length - 1 ? dernier : undefined}>{m.texte}</Bulle>)}
            {x.enCours && <Bulle de="createur">{x.message}</Bulle>}
            {x.enCours && <Bulle de="ia">{t("Un instant…")}</Bulle>}
          </ul>
        )}
        {(aLaMain || x.remplie) && (
          <fieldset disabled={occupe} className="space-y-4 disabled:opacity-60">
            {aLaMain ? <ChampsSurMesure fiche={x.fiche} changer={x.changer} fige={fige} servi={lien?.servi ?? false} /> : <Resume fiche={x.fiche} modifier={() => setALaMain(true)} />}
            <div>
              <Case checked={x.fiche.confiance} onChange={(e) => x.changer({ confiance: e.target.checked })} aria-describedby="aide-confiance" className="text-sm">{t("Utiliser sans me demander")}</Case>
              <p id="aide-confiance" className="text-sm text-on-surface-variant">{t("Sinon, tu confirmes chaque trouvaille dans la relecture.")}</p>
            </div>
          </fieldset>
        )}
        {!aLaMain && (
          <MessageIA
            nom={t("Ton message")}
            exemple={x.remplie ? t("Dis ce qu'il faut changer") : t("Qui porte un déguisement, et lequel ?")}
            texte={x.message}
            ecrire={x.ecrire}
            modeles={redacteurs}
            modele={x.modele?.cle ?? ""}
            choisir={x.choisir}
            envoyer={x.envoyer}
            enCours={x.enCours}
          />
        )}
        {!avecIA && (
          <p className="text-sm text-on-surface-variant">{phrase("<a>Relie une IA</a> pour lui dire ta demande en une phrase.", { a: (y) => <LienTexte href="#/reglages/ia" onClick={fermer}>{y}</LienTexte> })}</p>
        )}
        <p role="alert" className="text-sm text-error wrap-anywhere">{x.refus || message}</p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {lien && <Bouton type="button" disabled={occupe} onClick={supprimer} genre="discret" className="mr-auto">{lien.remplace ? t("Revenir à la version de l'app") : t("Supprimer")}</Bouton>}
          {(aLaMain || x.remplie) && (
            <>
              <Bouton type="button" onClick={fermer} genre="discret">{t("Annuler")}</Bouton>
              <Bouton type="button" disabled={occupe || !x.remplie} onClick={enregistrer}>{lien ? t("Enregistrer") : t("Ajouter")}</Bouton>
            </>
          )}
        </div>
      </div>
    </Fenetre>
  );
}

function Bulle({ de, repere, children }: { de: "createur" | "ia"; repere?: React.Ref<HTMLLIElement>; children: string }) {
  const moi = de === "createur";
  return (
    <li ref={repere} className={`scroll-mt-6 w-fit max-w-[85%] rounded-lg px-4 py-2 whitespace-pre-wrap wrap-anywhere ${moi ? "ml-auto bg-primary-container text-on-primary-container" : "bg-surface-container"}`}>
      <span className="sr-only">{moi ? t("Toi :") : t("L'IA :")} </span>{children}
    </li>
  );
}

/** La fiche telle que l'IA l'a comprise, en quelques lignes. */
function Resume({ fiche: f, modifier }: { fiche: FicheSurMesure; modifier: () => void }) {
  const details = [
    f.source === "image" ? t("Sur les photos") : t("Dans les textes"),
    f.concerne === "personne" ? t("Une personne") : f.source === "image" ? t("La photo entière") : t("Le texte entier"),
  ];
  return (
    <div className="rounded-xl border border-outline-variant p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium wrap-anywhere first-letter:uppercase">{f.libelle}</p>
        <Bouton type="button" onClick={modifier} genre="discret" className="-my-2 -mr-2 shrink-0">{t("Modifier à la main")}</Bouton>
      </div>
      <p className="mt-1 text-sm wrap-anywhere">{f.regle}</p>
      <p className="mt-1 text-sm text-on-surface-variant">{details.join(" · ")}</p>
    </div>
  );
}
