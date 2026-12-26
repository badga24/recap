import { useCallback, useEffect, useState } from "react";
import { raison } from "@/api/client";
import { api, type Extrait, type Famille, type FicheLien, type Lien, type Personne } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Pastille } from "@/bibliotheque/Pastille";
import { nomComplet } from "@/communs/textes";
import { t } from "@/langues";
import { ChoixLiens } from "./ChoixLiens";

type Props = { id: number; participants: Personne[]; familles: Famille[] };

/** Qui est là, puis ce qu'on voit ou lit sur chacun. */
export function Releve({ id, participants, familles }: Props) {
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
  const enlever = (p: { id: number; prenom: string; nom: string | null }) => {
    const relies = liens.some((l) => l.personne === p.id || l.autre === p.id);
    if (relies && !confirm(t("Enlever {nom} d'ici ? Ses liens seront perdus.", { nom: nomComplet(p) }))) return;
    void faire(() => api.enlever(id, p.id));
  };

  return (
    <>
      {!image && <Carte en="p" className="mt-3 whitespace-pre-wrap wrap-anywhere">{extrait.texte}</Carte>}

      <section aria-labelledby="qui" className="mt-6">
        <h2 id="qui" className="text-lg titre">{image ? t("Qui est sur l'image") : t("De qui parle ce texte")}</h2>
        {participants.length === 0 && personnes.length === 0 && (
          <p className="mt-2 text-sm text-on-surface-variant">{t("Ajoute d'abord les participants sur la page de l'événement.")}</p>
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
