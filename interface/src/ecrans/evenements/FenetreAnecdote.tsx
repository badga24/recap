import { useRef, type FormEvent } from "react";
import { adresseVignette, type Anecdote, type FicheAnecdote, type Fichier, type Nomme } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Etiquette, Liste, Zone } from "@/bibliotheque/Champs";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { nomComplet } from "@/communs/textes";
import { t } from "@/langues";

type Props = {
  /** Celle qu'on corrige. Sinon, une nouvelle, sur ce fichier ou cette personne. */
  anecdote?: Anecdote;
  fichier?: number;
  personne?: number;
  fichiers?: Fichier[];
  participants: Nomme[];
  enregistrer: (fiche: FicheAnecdote) => Promise<void>;
  fermer: () => void;
  /** Pour revenir à la liste d'où on l'a ouverte, aussi une fois l'anecdote enregistrée. */
  retour?: () => void;
};

/** Raconter quelque chose sur une photo, un document ou quelqu'un. */
export function FenetreAnecdote({ anecdote, fichier, personne, fichiers = [], participants, enregistrer, fermer, retour }: Props) {
  const { message, setMessage, enCours, agir } = useAction();
  const texte = useRef<HTMLTextAreaElement>(null);
  const racontes = anecdote?.fichiers ?? (fichier === undefined ? [] : [fichier]);
  const concernees = anecdote?.personnes.map((p) => p.id) ?? (personne === undefined ? [] : [personne]);

  // Quelqu'un retiré de l'événement depuis reste proposé s'il est déjà dans l'anecdote.
  const proposees = new Map<number, Nomme>();
  for (const p of [...participants, ...(anecdote?.personnes ?? []), ...(anecdote?.auteur ? [anecdote.auteur] : [])]) {
    if (!proposees.has(p.id)) proposees.set(p.id, p);
  }
  const personnes = [...proposees.values()];
  const sur = personne === undefined ? undefined : proposees.get(personne);

  const envoyer = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const ecrit = String(lu.get("texte") ?? "").trim();
    if (!ecrit) return setMessage(t("L'anecdote est vide."));
    if (await agir(() => enregistrer({
      texte: ecrit,
      auteur_id: Number(lu.get("auteur")) || null,
      personnes: lu.getAll("personnes").map(Number),
      fichiers: racontes,
    }))) (retour ?? fermer)();
  };
  const quitter = () => texte.current!.value.trim() === (anecdote?.texte ?? "") || confirm(t("Fermer sans enregistrer cette anecdote ?"));

  return (
    <Fenetre large titre={anecdote ? t("Modifier l'anecdote") : sur ? t("Une anecdote sur {nom}", { nom: nomComplet(sur) }) : t("Une anecdote")} fermer={fermer} quitter={quitter} retour={retour && (() => { if (quitter()) retour(); })}>
      <form onSubmit={envoyer} noValidate className="mt-4">
        {racontes.length > 0 && (
          <ul className="mb-4 flex flex-wrap gap-2">
            {fichiers.filter((f) => racontes.includes(f.id)).map((f) => (
              <li key={f.id}>{f.forme === null
                ? <span className="block rounded-lg bg-surface-container px-3 py-2 text-sm wrap-anywhere">{f.nom}</span>
                : <img src={adresseVignette(f)} alt={f.nom} className="h-28 rounded-lg" />}</li>
            ))}
          </ul>
        )}
        <Etiquette>
          {t("Ce qui s'est passé")}
          <Zone ref={texte} name="texte" rows={4} maxLength={10000} autoFocus defaultValue={anecdote?.texte} placeholder={t("Karim devait garder les clés. Léa les a retrouvées dans le frigo.")} />
        </Etiquette>
        {personnes.length > 0 && (
          <>
            <fieldset className="mt-3 text-sm">
              <legend>{t("Qui est concerné")}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {personnes.map((p) => (
                  <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-full border border-outline-variant px-3 py-1.5 hover:border-primary has-checked:border-primary has-checked:bg-primary-container">
                    <input type="checkbox" name="personnes" value={p.id} defaultChecked={concernees.includes(p.id)} />
                    <span className="wrap-anywhere">{nomComplet(p)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Etiquette className="mt-3">
              {t("Racontée par")}
              <Liste name="auteur" defaultValue={anecdote?.auteur?.id ?? ""}>
                <option value="">{t("Moi")}</option>
                {personnes.map((p) => <option key={p.id} value={p.id}>{nomComplet(p)}</option>)}
              </Liste>
            </Etiquette>
          </>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Bouton disabled={enCours}>{t("Enregistrer")}</Bouton>
          <p role="status" className="text-sm text-error">{message}</p>
        </div>
      </form>
    </Fenetre>
  );
}
