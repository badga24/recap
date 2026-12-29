import { useEffect, useRef, useState } from "react";
import { travail, type LienARelire } from "@/api/analyse";
import { adresseImage, api, type Fichier, type Personne } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Defilement } from "@/bibliotheque/Defilement";
import { useRireSiMonte } from "@/communs/rire";
import { nomComplet } from "@/communs/textes";
import { t } from "@/langues";

/** Au-delà, elles arrivent à mesure qu'on répond. */
const MONTREES = 20;

type Props = { evenement: number; liens: LienARelire[]; fichiers: Fichier[]; personnes: Personne[]; apres: () => Promise<void> };

/** Ce dont les modèles ne sont pas sûrs, une question par carte. On peut s'arrêter quand on veut : ce qui n'est pas confirmé n'est pas utilisé. */
export function ARelire({ evenement, liens, fichiers, personnes, apres }: Props) {
  const liste = useRef<HTMLUListElement>(null);
  const [repondues, setRepondues] = useState(0);
  const place = useRef<number>(undefined);
  useRireSiMonte(Number(repondues > 0 && liens.length === 0));
  useEffect(() => { // la carte répondue est partie : le clavier va sur la question qui a pris sa place
    const cartes = liste.current?.children;
    if (place.current !== undefined && cartes) cartes[Math.min(place.current, cartes.length - 1)]?.querySelector("button")?.focus({ preventScroll: true });
    place.current = undefined;
  }, [liens]);
  if (liens.length === 0) return null;

  const noms = new Map(personnes.map((p) => [p.id, nomComplet(p)]));
  return (
    <section aria-labelledby="a-confirmer" className="mt-6">
      <h4 id="a-confirmer" className="titre">{t("À confirmer ({n})", { n: liens.length })}</h4>
      <p className="text-sm text-on-surface-variant">{t("Les modèles hésitent. Sans ta réponse, rien de tout ça n'ira dans un récap.")}</p>
      <Defilement cle={`relecture-${evenement}`} className="mt-3">
        <ul ref={liste} className="flex items-stretch gap-3">
          {liens.slice(0, MONTREES).map((l, rang) => (
            <Question
              key={l.id} evenement={evenement} lien={l} question={formuler(l, noms)} forme={fichiers.find((f) => f.extraits.includes(l.extrait_id))?.forme ?? 1}
              apres={() => {
                place.current = rang;
                setRepondues((n) => n + 1);
                return apres();
              }}
            />
          ))}
        </ul>
      </Defilement>
    </section>
  );
}

const formuler = (l: LienARelire, noms: Map<number, string>) => {
  const sujet = l.personne !== null ? noms.get(l.personne) : l.source === "image" ? t("Cette image") : t("Ce texte");
  return t("{phrase} ?", { phrase: [sujet, l.libelle, l.autre !== null && noms.get(l.autre), l.texte && t("« {texte} »", { texte: l.texte })].filter(Boolean).join(" ") });
};

function Question({ evenement, lien: l, question, forme, apres }: { evenement: number; lien: LienARelire; question: string; forme: number; apres: () => Promise<void> }) {
  const { message, enCours, agir } = useAction();
  const repondre = (oui: boolean) => void agir(async () => {
    await (oui ? travail.confirmer(l.id) : api.retirerLien(l.id));
    await apres();
  });
  return (
    <Carte en="li" style={{ width: `max(17rem, ${11 * forme}rem + 2.5rem + 2px)` }} className="flex flex-col gap-2">
      {l.source === "image" ? <Photo lien={l} forme={forme} /> : <Passage extrait={l.extrait_id} />}
      <p className="grow text-center text-balance titre wrap-anywhere">{question}</p>
      {l.nb_sessions > 1 && <p className="text-center text-xs text-on-surface-variant">{t("Vu par {n} modèles", { n: l.nb_sessions })}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Bouton disabled={enCours} onClick={() => repondre(true)} genre="cadre" aria-label={t("Oui : {question}", { question })}>{t("Oui")}</Bouton>
        <Bouton disabled={enCours} onClick={() => repondre(false)} genre="cadre" aria-label={t("Non : {question}", { question })}>{t("Non")}</Bouton>
      </div>
      <Bouton en="a" href={`#/evenements/${evenement}/liens/${l.extrait_id}`} genre="discret" className="self-center">{t("Corriger")}</Bouton>
      <p role="status" className="text-center text-xs text-error empty:hidden">{message}</p>
    </Carte>
  );
}

const cent = (n: number | null) => `${(n ?? 0) * 100}%`;

/** La photo, avec un cadre sur la personne dont on parle. */
const Photo = ({ lien: l, forme }: { lien: LienARelire; forme: number }) => (
  <div style={{ width: `${11 * forme}rem` }} className="relative mx-auto h-44">
    <img src={adresseImage(l.extrait_id)} alt="" loading="lazy" className="size-full rounded-lg bg-surface-container object-cover" />
    {l.x !== null && (
      <span className="absolute rounded-lg border-3 border-surface shadow-[0_0_0_2px_var(--color-primary)]" style={{ left: cent(l.x), top: cent(l.y), width: cent(l.largeur), height: cent(l.hauteur) }} />
    )}
  </div>
);

function Passage({ extrait }: { extrait: number }) {
  const [texte, setTexte] = useState("");
  useEffect(() => {
    void api.extrait(extrait).then((e) => setTexte(e.texte ?? ""), () => setTexte(t("Ce texte n'a pas pu être lu.")));
  }, [extrait]);
  return <p tabIndex={0} className="h-44 overflow-y-auto rounded-lg bg-surface-container p-3 text-sm whitespace-pre-wrap wrap-anywhere">{texte}</p>;
}
