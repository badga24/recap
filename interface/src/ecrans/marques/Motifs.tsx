import { useState } from "react";
import type { Session } from "@/api/analyse";
import { useAction } from "@/api/useAction";
import { REGLAGES, studio, type Marque, type Motif, type Roles } from "@/api/visuels";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Zone } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { CarteSession } from "@/communs/CarteSession";
import { ChoixModele } from "@/communs/ChoixModele";
import { aQui, parDefaut, type Choix } from "@/communs/modeles";
import { phrase, t } from "@/langues";
import { choisir } from "./choix";

type Props = {
  marque: Marque;
  /** Vide : un modèle livré, pas encore enregistré comme signature. */
  id: number | null;
  motifs: Motif[];
  voulusAvant: string;
  roles: Roles;
  ias: Choix[];
  sessions: Session[];
  modifier: (x: Partial<Marque>) => void;
  /** Enregistre la page si elle a changé : l'IA lit ce qui est gardé. */
  garder: () => Promise<void>;
  recharger: () => Promise<void>;
};

/** Un motif, en image : rien de ce qu'il contient ne touche la page. Ses rôles prennent les couleurs de la signature. */
function enImage(svg: string, r: Roles) {
  const couleurs: Record<string, string> = {
    currentColor: r.texte, "var(--accent)": r.accent, "var(--accent-doux)": r.accent_doux, "var(--accent2)": r.accent2, "var(--b)": r.fond,
  };
  const colore = Object.entries(couleurs).reduce((s, [role, couleur]) => s.replaceAll(`"${role}"`, `"${couleur}"`), svg);
  return `data:image/svg+xml,${encodeURIComponent(colore.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
}

/** Ce qui décore le fond des récaps, dessiné par une IA d'après les mots du créateur. Gardé tout de suite, sans passer par Enregistrer. */
export function Motifs({ marque: m, id, motifs, voulusAvant, roles, ias, sessions, modifier, garder, recharger }: Props) {
  const [voulus, setVoulus] = useState(voulusAvant);
  const [cle, setCle] = useState(() => parDefaut(ias, "decorer"));
  const { message, enCours, agir } = useAction();
  const choisi = ias.find((c) => c.cle === cle);
  const occupe = enCours || sessions.length > 0;
  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    await recharger();
  });
  const dessiner = () => id !== null && choisi && faire(async () => {
    await garder();
    await studio.dessinerMotifs(id, { voulus: voulus.trim(), ...aQui(choisi) });
  });

  return (
    <Carte>
      <h3 className="titre">{t("Tes motifs")}</h3>
      <p className="mt-1 text-sm text-on-surface-variant">{t("Ils décorent le fond de tous tes nouveaux récaps, à la place des formes de l'app. Ceux déjà faits ne changent pas.")}</p>
      {motifs.length > 0 && id !== null && (
        <>
          <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-3">
            {motifs.map((x) => (
              <li key={x.id} className="flex flex-col items-center rounded-lg border border-outline-variant p-2 text-center text-sm">
                <span className="w-full rounded-lg p-2" style={{ background: roles.fond }}><img src={enImage(x.svg, roles)} alt="" className="mx-auto size-20" /></span>
                <span className="mt-1 flex-1 wrap-anywhere">{x.nom}</span>
                <Bouton type="button" genre="discret" disabled={occupe} aria-label={t("Retirer « {nom} »", { nom: x.nom })} onClick={() => faire(() => studio.retirerMotif(id, x.id))}>{t("Retirer")}</Bouton>
              </li>
            ))}
          </ul>
          {m.reglages.decors === "aucun" && (
            <p className="mt-2 text-sm text-on-surface-variant">
              {phrase("Ils ne se voient pas pour l'instant : « {decors} » est sur « {choix} ». <a>Les montrer</a>", { a: (x) => <LienTexte en="button" type="button" onClick={() => modifier(choisir(m, "decors", "formes"))}>{x}</LienTexte> }, { decors: REGLAGES.decors![0], choix: REGLAGES.decors![1].aucun! })}
            </p>
          )}
          <Bouton
            type="button" genre="discret" disabled={occupe} className="mt-2"
            onClick={() => confirm(t("Retirer tous tes motifs, et revenir aux formes de l'app ?")) && faire(() => studio.retirerMotifs(id))}
          >{t("Revenir aux formes de l'app")}</Bouton>
        </>
      )}
      {id === null ? <p className="mt-3 text-sm">{t("Enregistre d'abord ta signature : tu pourras ensuite demander tes motifs.")}</p> : (
        <>
          <Etiquette className="mt-3">{t("Ce que tu veux voir")}<Zone value={voulus} rows={2} maxLength={500} placeholder={t("Des feuilles de vigne et des boules de pétanque")} onChange={(e) => setVoulus(e.target.value)} /></Etiquette>
          {sessions.length > 0 ? <ul className="mt-3 space-y-2">{sessions.map((s) => <CarteSession key={s.id} session={s} apres={recharger} />)}</ul>
            : ias.some((c) => c.moteur.pret) ? (
              <>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <div className="min-w-48 flex-1"><ChoixModele nom={t("Modèle qui dessine")} sans={t("Choisis un modèle")} choix={ias} valeur={cle} changer={setCle} /></div>
                  <Bouton type="button" genre="cadre" disabled={enCours || !choisi || voulus.trim().length < 3} onClick={dessiner}>{motifs.length > 0 ? t("Redessiner") : t("Dessiner mes motifs")}</Bouton>
                </div>
                {motifs.length > 0 && <p className="mt-2 text-sm text-on-surface-variant">{t("Les nouveaux remplaceront tous ceux-ci.")}</p>}
              </>
            ) : <p className="mt-2 text-sm text-on-surface-variant">{phrase("<a>Relie une IA</a> pour qu'elle les dessine.", { a: (x) => <LienTexte href="#/reglages/ia">{x}</LienTexte> })}</p>}
        </>
      )}
      {message && <p role="alert" className="mt-2 text-sm text-error wrap-anywhere">{message}</p>}
    </Carte>
  );
}
