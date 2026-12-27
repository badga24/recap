import { useState } from "react";
import { adresseVignette, api, type Anecdote, type EvenementOuvert } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { enListe, nomComplet, relever } from "@/communs/textes";
import { t } from "@/langues";
import { FenetreAnecdote } from "./FenetreAnecdote";

/** De quoi on parle : un fichier, une personne, ou rien si l'anecdote a perdu les siens. */
export type Sujet = { fichier?: number; personne?: number };

/** Les anecdotes de ce sujet. Sans fichier ni personne : celles qu'on ne verrait nulle part ailleurs dans l'événement. */
export const anecdotesDe = (e: EvenementOuvert, { fichier, personne }: Sujet) => e.anecdotes.filter((a) =>
  fichier !== undefined ? a.fichiers.includes(fichier)
    : personne !== undefined ? a.personnes.some((p) => p.id === personne)
      : a.fichiers.length === 0 && !a.personnes.some((p) => e.participants.some((q) => q.id === p.id)));

const contexte = (a: Anecdote) =>
  [
    a.personnes.length > 0 && t("Sur {noms}", { noms: enListe(a.personnes.map(nomComplet)) }),
    a.auteur && t("racontée par {nom}", { nom: nomComplet(a.auteur) }),
  ].filter(Boolean).join(" · ");

type Props = {
  evenement: EvenementOuvert;
  sujet: Sujet;
  /** Ouverte par le « + » : on écrit tout de suite, et elle se ferme une fois l'anecdote enregistrée. */
  ecrire: boolean;
  fermer: () => void;
  apres: () => Promise<void>;
};

/** Les anecdotes d'une photo, d'un document ou d'une personne : les lire, les corriger, en ajouter. */
export function FenetreAnecdotes({ evenement: e, sujet, ecrire, fermer, apres }: Props) {
  const [etape, setEtape] = useState<"liste" | "nouvelle" | Anecdote>(ecrire ? "nouvelle" : "liste");
  const { message, enCours, agir } = useAction();
  const anecdotes = anecdotesDe(e, sujet);
  const revenir = ecrire ? undefined : () => setEtape("liste");

  if (etape !== "liste") {
    const anecdote = etape === "nouvelle" ? undefined : etape;
    return (
      <FenetreAnecdote
        key="ecrire" {...sujet} anecdote={anecdote} fichiers={e.fichiers} participants={e.participants} fermer={fermer} retour={revenir}
        enregistrer={async (fiche) => {
          await (anecdote ? api.modifierAnecdote(anecdote.id, fiche) : api.creerAnecdote(e.id, fiche));
          await apres();
        }}
      />
    );
  }

  const fichier = e.fichiers.find((f) => f.id === sujet.fichier);
  const personne = e.participants.find((p) => p.id === sujet.personne);
  const supprimer = (a: Anecdote) => {
    if (!confirm(t("Supprimer cette anecdote ? Ce qui a été relevé dessus sera perdu."))) return;
    void agir(async () => {
      await api.supprimerAnecdote(a.id);
      await apres();
      if (anecdotes.length === 1) fermer();
    });
  };
  return (
    <Fenetre key="liste" large titre={personne ? t("Anecdotes sur {nom}", { nom: nomComplet(personne) }) : t("Anecdotes")} fermer={fermer}>
      {fichier && (fichier.forme === null
        ? <p className="mt-2 text-sm text-on-surface-variant wrap-anywhere">{fichier.nom}</p>
        : <img src={adresseVignette(fichier)} alt={fichier.nom} className="mt-4 h-28 rounded-lg" />)}
      <ul className="mt-4 divide-y divide-outline-variant">
        {anecdotes.map((a) => (
          <li key={a.id} className="py-3">
            <p className="whitespace-pre-wrap wrap-anywhere">{a.texte}</p>
            <p className="mt-1 text-sm text-on-surface-variant wrap-anywhere">{contexte(a)}</p>
            <div className="-mx-2 mt-1 flex flex-wrap items-center">
              <Bouton onClick={() => setEtape(a)} genre="discret">{t("Modifier")}</Bouton>
              <Bouton disabled={enCours} onClick={() => supprimer(a)} genre="discret">{t("Supprimer")}</Bouton>
              <Bouton en="a" href={`#/evenements/${e.id}/liens/${a.extrait_id}`} genre="discret">{relever(a.nb_liens)}</Bouton>
            </div>
          </li>
        ))}
      </ul>
      {(fichier || personne) && <Bouton onClick={() => setEtape("nouvelle")} genre="cadre" className="mt-2">{t("Ajouter une anecdote")}</Bouton>}
      <p role="status" className="mt-1 text-sm text-error">{message}</p>
    </Fenetre>
  );
}
