import { useCallback, useEffect, useState } from "react";
import { api, raison, type Extrait, type Famille, type FicheLien, type Lien, type Personne } from "./api";
import { ChoixLiens } from "./ChoixLiens";
import { boutonDiscret, pastille, pastilleOuverte } from "./styles";
import { nomComplet } from "./textes";
import { useAction } from "./useAction";

type Props = { id: number; participants: Personne[]; familles: Famille[] };

/** Qui est là, puis ce qu'on voit ou lit sur chacun. */
export function Releve({ id, participants, familles }: Props) {
  const [extrait, setExtrait] = useState<Extrait>();
  const [erreur, setErreur] = useState("");
  const [choisi, setChoisi] = useState<number | "source">();
  const { message, enCours, agir } = useAction();

  const charger = useCallback(async () => setExtrait(await api.extrait(id)), [id]);
  useEffect(() => void charger().catch((e) => setErreur(raison(e))), [charger]);

  if (erreur) return <p role="alert" className="mt-4 rounded-lg border border-accent/30 bg-carte p-4">{erreur}</p>;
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
  const enlever = (p: { id: number; prenom: string; nom: string | null }) => {
    const relies = liens.some((l) => l.personne === p.id || l.autre === p.id);
    if (relies && !confirm(`Enlever ${nomComplet(p)} d'ici ? Ses liens seront perdus.`)) return;
    void faire(() => api.enlever(id, p.id));
  };

  const onglet = (actif: boolean) => (actif ? pastilleOuverte : pastille);

  return (
    <>
      {!image && <p className="mt-3 rounded-xl border border-trait bg-carte p-4 whitespace-pre-wrap wrap-anywhere">{extrait.texte}</p>}

      <section aria-labelledby="qui" className="mt-6">
        <h2 id="qui" className="text-lg font-semibold">{image ? "Qui est sur la photo" : "De qui parle l'anecdote"}</h2>
        {participants.length === 0 && personnes.length === 0 && (
          <p className="mt-2 text-sm text-discret">Ajoute d'abord les participants sur la page de l'événement.</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {personnes.map((p) => (
            <button key={p.id} aria-pressed={p.id === sujet} onClick={() => setChoisi(p.id)} className={onglet(p.id === sujet)}>
              {nomComplet(p)}
            </button>
          ))}
          <button aria-pressed={sujet === null} onClick={() => setChoisi("source")} className={onglet(sujet === null)}>
            {image ? "La photo entière" : "L'anecdote entière"}
          </button>
          {absents.map((p) => (
            <button
              key={p.id}
              disabled={enCours}
              onClick={() => placer(p)}
              aria-label={`Ajouter ${nomComplet(p)}`}
              className={`${pastille} border-dashed text-discret`}
            >
              + {nomComplet(p)}
            </button>
          ))}
        </div>
      </section>

      <p role="status" className="mt-3 min-h-5 text-sm text-accent">{message}</p>

      <section aria-labelledby="sujet" className="mt-3 rounded-xl border border-trait bg-carte p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 id="sujet" className="font-semibold wrap-anywhere">
            {personne ? nomComplet(personne) : image ? "La photo entière" : "L'anecdote entière"}
          </h3>
          {personne && !personne.concernee && (
            <button disabled={enCours} onClick={() => enlever(personne)} className={boutonDiscret}>
              {image ? "Enlever de la photo" : "Enlever de l'anecdote"}
            </button>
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
      </section>
    </>
  );
}
