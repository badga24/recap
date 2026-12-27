import { useState } from "react";
import { adresseVisage, travail, type GroupeVisages } from "@/api/analyse";
import { adresseVignette, api, type EvenementOuvert, type Participant, type PersonneConnue } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Saisie } from "@/bibliotheque/Champs";
import { IconePlus } from "@/bibliotheque/Icones";
import { dejaConnue, lireNom, nomComplet } from "@/communs/textes";
import { compter, t } from "@/langues";

/** Quelqu'un dans cet événement : ses groupes de visages, et qui c'est quand on le sait. « cle » : son numéro, ou celui de son groupe en négatif. */
export type Presence = { cle: number; personne?: Participant; groupes: GroupeVisages[] };

type Props = {
  evenement: EvenementOuvert;
  presence: Presence;
  connues: PersonneConnue[];
  ouvrir: () => void;
  raconter: (personne: number) => void;
  suivant: () => void;
  apres: () => Promise<void>;
};

/** Son visage dans cet événement, et son nom juste dessous, à écrire ou à corriger sur place. */
export function CarteVisage({ evenement, presence: { personne: p, groupes }, connues, ouvrir, raconter, suivant, apres }: Props) {
  const actuel = p ? nomComplet(p) : "";
  const [nom, setNom] = useState(actuel);
  const [autre, setAutre] = useState<string>(); // un nom inconnu, écrit à la place de quelqu'un qu'on voit aussi ailleurs
  const { message, setMessage, enCours, agir } = useAction();
  const [affiche, setAffiche] = useState(actuel);
  if (affiche !== actuel) { // corrigé ailleurs : sur sa fiche, par exemple
    setAffiche(actuel);
    setNom(actuel);
  }

  const visage = p ? p.visage : groupes[0]?.visages[0]?.id ?? null;
  const connue = connues.find((c) => c.id === p?.id);
  const supposee = groupes[0]?.supposition != null ? connues.find((c) => c.id === groupes[0]!.supposition) : undefined;
  const ignoree = groupes[0]?.ignoree ?? false;

  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    setAutre(undefined);
    await apres();
  });
  const attribuer = (id: number | null) => faire(async () => { for (const g of groupes) await travail.nommer(g.id, id); });
  const creer = (saisi: string) => faire(async () => {
    const { id } = await api.creerParticipant(evenement.id, { ...lireNom(saisi), accord: null, surnoms: [] });
    for (const g of groupes) await travail.nommer(g.id, id);
  });
  const renommer = (saisi: string) => faire(() => api.modifierPersonne(p!.id, { accord: p!.accord, surnoms: p!.surnoms, ...lireNom(saisi) }));
  const annuler = () => {
    setNom(actuel);
    setAutre(undefined);
    setMessage("");
  };

  /** Un nom déjà dans Recap est cette personne-là, vue dans un autre événement. Sinon, c'est quelqu'un de nouveau, ou une correction. */
  const enregistrer = async () => {
    const saisi = nom.trim();
    if (enCours || autre || saisi === actuel) return false;
    if (!saisi) return p && groupes.length > 0 ? attribuer(null) : (annuler(), false);
    const deja = dejaConnue(saisi, [...evenement.participants, ...connues].filter((c) => c.id !== p?.id));
    if (deja && groupes.length > 0) return attribuer(deja.id);
    if (deja) return setMessage(t("{nom} est déjà dans Recap. Ouvre la photo pour dire qui y est.", { nom: nomComplet(deja) })), false;
    if (!p) return creer(saisi);
    if (groupes.length > 0 && (connue?.nb_evenements ?? 0) > 1) return setAutre(saisi), false;
    return renommer(saisi);
  };

  return (
    <article className="w-36" aria-label={actuel || t("Visage sans nom")}>
      <div className="relative">
        <button onClick={ouvrir} aria-label={p ? t("Voir les visages de {nom}", { nom: actuel }) : t("Voir ses visages")} className="block w-full overflow-hidden rounded-lg transition duration-150 motion-safe:active:scale-98">
          {visage !== null || p?.photo
            ? <img src={visage !== null ? adresseVisage(visage) : adresseVignette(p!.photo!)} alt="" loading="lazy" className="size-36 bg-surface-container object-cover" />
            : <span aria-hidden="true" className="grid size-36 place-items-center bg-surface-container text-4xl titre">{[...actuel][0]?.toUpperCase()}</span>}
        </button>
        {p && <Bouton genre="pose" onClick={() => raconter(p.id)} aria-label={t("Ajouter une anecdote sur {nom}", { nom: actuel })} title={t("Ajouter une anecdote")} className="absolute right-2 bottom-2"><IconePlus className="size-5" /></Bouton>}
      </div>
      {ignoree ? (
        <Bouton disabled={enCours} onClick={() => faire(() => travail.ignorer(groupes[0]!.id, false))} genre="discret" className="mt-1 w-full">{t("Ne plus ignorer")}</Bouton>
      ) : (
        <form
          className="mt-2"
          onSubmit={async (evt) => {
            evt.preventDefault();
            if (await enregistrer()) suivant();
          }}
        >
          <Saisie
            genre={p ? "discrete" : "petite"} value={nom} onChange={(evt) => setNom(evt.target.value)} onBlur={() => void enregistrer()}
            onKeyDown={(evt) => evt.key === "Escape" && annuler()}
            readOnly={enCours} list="connues" autoComplete="off" maxLength={80} placeholder={t("Qui est-ce ?")} aria-label={t("Nom de cette personne")} className="text-center [&::-webkit-calendar-picker-indicator]:hidden!"
          />
        </form>
      )}
      {autre && (
        <div role="group" aria-label={autre} className="mt-1 space-y-1 text-center text-xs">
          <p>{t("{nom} est aussi dans d'autres événements.", { nom: actuel })}</p>
          <Bouton disabled={enCours} onClick={() => renommer(autre)} genre="cadre" className="w-full">{t("Corriger partout")}</Bouton>
          <Bouton disabled={enCours} onClick={() => creer(autre)} genre="cadre" className="w-full">{t("C'est quelqu'un d'autre")}</Bouton>
          <Bouton onClick={annuler} genre="discret">{t("Annuler")}</Bouton>
        </div>
      )}
      {supposee && !ignoree && <Bouton disabled={enCours} onClick={() => attribuer(supposee.id)} genre="cadre" className="mt-1 w-full wrap-anywhere">{t("C'est {nom}", { nom: nomComplet(supposee) })}</Bouton>}
      {!p && !ignoree && <Bouton disabled={enCours} onClick={() => faire(() => travail.ignorer(groupes[0]!.id, true))} genre="discret" className="w-full">{t("Ignorer")}</Bouton>}
      {p && !autre && (
        <p className="text-center text-xs text-on-surface-variant">
          {p.nb_images > 0 ? compter(p.nb_images, "image") : t("Sur aucune photo ici")}
          {(connue?.nb_evenements ?? 0) > 1 && <span className="block">{compter(connue!.nb_evenements, "événement")}</span>}
        </p>
      )}
      <p role="status" className="text-center text-xs text-error wrap-anywhere">{message}</p>
    </article>
  );
}
