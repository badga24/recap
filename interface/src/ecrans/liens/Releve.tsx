import { useCallback, useEffect, useState, type FormEvent } from "react";
import { raison } from "@/api/client";
import { api, type Extrait, type Famille, type FicheLien, type Lien, type Personne } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Saisie } from "@/bibliotheque/Champs";
import { Pastille } from "@/bibliotheque/Pastille";
import { dejaConnue, lireNom, nomComplet } from "@/communs/textes";
import { t } from "@/langues";
import { ChoixLiens } from "./ChoixLiens";

type Props = { id: number; evenement: number; participants: Personne[]; connues: Personne[]; familles: Famille[]; apres: () => Promise<void> };

/** Qui est là, puis ce qu'on voit ou lit sur chacun. */
export function Releve({ id, evenement, participants, connues, familles, apres }: Props) {
  const [extrait, setExtrait] = useState<Extrait>();
  const [erreur, setErreur] = useState("");
  const [choisi, setChoisi] = useState<number | "source">();
  const { message, enCours, agir } = useAction();

  const charger = useCallback(async () => setExtrait(await api.extrait(id)), [id]);
  useEffect(() => void charger().catch((e) => setErreur(raison(e))), [charger]);

  if (erreur) return <Alerte>{erreur}</Alerte>;
  if (!extrait) return null;

  const { personnes, liens } = extrait;
  const image = extrait.type === "image";
  const personne = choisi === "source" ? undefined : personnes.find((p) => p.id === choisi) ?? personnes[0];
  const sujet = personne?.id ?? null;
  const absents = participants.filter((p) => !personnes.some((q) => q.id === p.id));
  const connus = new Map([...participants, ...personnes].map((p) => [p.id, nomComplet(p)]));
  const types = familles
    .filter((f) => f.type_extrait === extrait.type)
    .map((f) => ({ ...f, types: f.types.filter((t) => (t.concerne === "personne") === (sujet !== null)) }))
    .filter((f) => f.types.length > 0);

  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    await charger();
  });
  const ajouter = (l: Omit<FicheLien, "personne">) => faire(() => api.creerLien(id, { ...l, personne: sujet }));
  const retirer = (l: Lien) => faire(() => api.retirerLien(l.id));

  const placer = async (p: Personne) => {
    if (await faire(() => api.placer(id, p.id))) setChoisi(p.id);
  };
  /** Quelqu'un que l'app n'a pas vu. Un nom déjà dans Recap est cette personne-là. */
  const ajouterQuelquUn = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const champ = evt.currentTarget;
    const nom = String(new FormData(champ).get("nom") ?? "").trim();
    if (!nom) return;
    let qui = dejaConnue(nom, [...participants, ...connues])?.id;
    if (await faire(async () => {
      qui ??= (await api.creerParticipant(evenement, { ...lireNom(nom), accord: null, surnoms: [] })).id;
      await api.placer(id, qui);
      await apres();
    })) {
      setChoisi(qui);
      champ.reset();
    }
  };
  const enlever = (p: { id: number; prenom: string; nom: string | null }) => {
    const relies = liens.some((l) => l.personne === p.id || l.autre === p.id);
    if (relies && !confirm(t("Enlever {nom} d'ici ? Ses liens seront perdus.", { nom: nomComplet(p) }))) return;
    void faire(async () => {
      await api.enlever(id, p.id);
      await apres();
    });
  };

  return (
    <>
      {!image && <Carte en="p" className="mt-3 whitespace-pre-wrap wrap-anywhere">{extrait.texte}</Carte>}

      <section aria-labelledby="qui" className="mt-6">
        <h2 id="qui" className="text-lg titre">{image ? t("Qui est sur l'image") : t("De qui parle ce texte")}</h2>
        {participants.length === 0 && personnes.length === 0 && (
          <p className="mt-2 text-sm text-on-surface-variant">{image ? t("Personne n'a encore de nom ici. Écris qui tu vois.") : t("Donne d'abord un nom aux personnes que tu vois sur les photos.")}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {personnes.map((p) => (
            <Pastille key={p.id} aria-pressed={p.id === sujet} onClick={() => setChoisi(p.id)} etat={p.id === sujet ? "cochee" : "libre"}>
              {nomComplet(p)}
            </Pastille>
          ))}
          <Pastille aria-pressed={sujet === null} onClick={() => setChoisi("source")} etat={sujet === null ? "cochee" : "libre"}>
            {image ? t("L'image entière") : t("Le texte entier")}
          </Pastille>
          {absents.map((p) => (
            <Pastille
              key={p.id}
              disabled={enCours}
              onClick={() => placer(p)}
              aria-label={t("Ajouter {nom}", { nom: nomComplet(p) })}
              etat="proposee"
            >
              + {nomComplet(p)}
            </Pastille>
          ))}
        </div>
        {image && (
          <form onSubmit={ajouterQuelquUn} className="mt-3 flex max-w-sm gap-2">
            <datalist id="connues">{connues.map((p) => <option key={p.id} value={nomComplet(p)} />)}</datalist>
            <Saisie genre="petite" name="nom" list="connues" autoComplete="off" maxLength={80} placeholder={t("Quelqu'un d'autre")} aria-label={t("Nom d'une autre personne sur l'image")} />
            <Bouton disabled={enCours} genre="cadre">{t("Ajouter")}</Bouton>
          </form>
        )}
      </section>

      <p role="status" className="mt-3 min-h-5 text-sm text-error">{message}</p>

      <Carte en="section" aria-labelledby="sujet" className="mt-3">
        <div className="flex items-center justify-between gap-2">
          <h3 id="sujet" className="titre wrap-anywhere">
            {personne ? nomComplet(personne) : image ? t("L'image entière") : t("Le texte entier")}
          </h3>
          {personne && !personne.concernee && (
            <Bouton disabled={enCours} onClick={() => enlever(personne)} genre="discret">
              {image ? t("Enlever de l'image") : t("Enlever du texte")}
            </Bouton>
          )}
        </div>
        <ChoixLiens
          key={sujet ?? "source"}
          familles={types}
          liens={liens.filter((l) => l.personne === sujet)}
          autres={[...connus].filter(([p]) => p !== sujet).map(([p, nom]) => ({ id: p, nom }))}
          enCours={enCours}
          ajouter={ajouter}
          retirer={retirer}
        />
      </Carte>
    </>
  );
}
