import { useEffect, useState } from "react";
import { travail, type LienARelire } from "@/api/analyse";
import { adresseImage, api } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Avancement } from "@/bibliotheque/Avancement";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Suite } from "@/bibliotheque/Suite";
import { Etapes } from "@/communs/Etapes";
import { useRireSiMonte } from "@/communs/rire";
import { nomComplet } from "@/communs/textes";
import { t } from "@/langues";

/** L'initiale de chaque réponse, dans la langue de l'app. */
const TOUCHES = { oui: t("o|touche du clavier"), non: t("n|touche du clavier"), passer: t("p|touche du clavier") };

/** Une question à la fois. On peut s'arrêter quand on veut : ce qui n'est pas relu n'est pas utilisé. */
export function PageRelecture({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(async () => {
    const [evenement, liens, personnes, analyse] = await Promise.all([api.evenement(id), travail.aRelire(id), api.personnes(), travail.analyse(id)]);
    return { evenement, liens, analyse, noms: new Map(personnes.map((p) => [p.id, nomComplet(p)])) };
  });
  const [rang, setRang] = useState(0);
  const [passees, setPassees] = useState(0); // elles restent à relire
  const { message, enCours, agir } = useAction();
  const lien = donnees?.liens[rang];
  const reste = (donnees?.liens.length ?? 0) - rang;

  const passer = () => {
    setRang(rang + 1);
    setPassees(passees + 1);
  };
  const fini = donnees !== undefined && rang > 0 && !lien;
  useRireSiMonte(donnees && Number(fini && passees === 0));

  const repondre = (oui: boolean) => lien && agir(async () => {
    await (oui ? travail.confirmer(lien.id) : api.retirerLien(lien.id));
    setRang(rang + 1);
  });

  useEffect(() => {
    const clavier = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === TOUCHES.oui) void repondre(true);
      if (e.key === TOUCHES.non) void repondre(false);
      if (e.key === TOUCHES.passer && lien) passer();
    };
    addEventListener("keydown", clavier);
    return () => removeEventListener("keydown", clavier);
  });

  return (
    <main className="mt-6">
      <LienTexte href="#/" genre="retour">{t("← Tes événements")}</LienTexte>
      <h2 data-voyage={`evenements/${id}`} className="mt-4 w-fit text-xl titre wrap-anywhere">{donnees?.evenement.nom ?? "…"}</h2>
      <Etapes evenement={id} ici="relecture" analyse={donnees && { ...donnees.analyse, a_relire: reste + passees }} />
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {donnees && !lien && (
        <>
          <p className="text-on-surface-variant">
            {fini ? t("C'est fini.") : t("Rien à relire.")}{" "}
            {t("Les liens incertains arrivent ici une fois les photos analysées et les visages nommés.")}
          </p>
          {fini && <Suite href="#/" className="mt-4">{t("Tout est prêt : crée un récap depuis l'accueil")}</Suite>}
        </>
      )}
      {donnees && lien && (
        <section aria-live="polite">
          {donnees.liens.length > 1 && <div className="mb-4"><Avancement part={rang / donnees.liens.length} nom={t("Relecture")} /></div>}
          <Preuve key={lien.extrait_id} lien={lien} />
          <h3 key={`question-${lien.id}`} className="arrive mt-5 text-center text-2xl titre wrap-anywhere">{question(lien, donnees.noms)}</h3>
          <p className="mt-1 text-center text-sm text-on-surface-variant">
            {lien.nb_sessions > 1 && `${t("Vu par {n} modèles", { n: lien.nb_sessions })} · `}{reste > 1 ? t("Encore {n}", { n: reste }) : t("La dernière")}
          </p>
          <div className="mx-auto mt-5 grid max-w-2xl grid-cols-2 gap-3">
            <Bouton disabled={enCours} onClick={() => repondre(true)} aria-keyshortcuts={TOUCHES.oui} className="py-3">{t("Oui")}</Bouton>
            <Bouton disabled={enCours} onClick={() => repondre(false)} aria-keyshortcuts={TOUCHES.non} genre="cadre" className="py-3 text-base">{t("Non")}</Bouton>
          </div>
          <div className="mt-2 flex justify-center gap-2">
            <Bouton en="a" href={`#/evenements/${id}/liens/${lien.extrait_id}`} genre="discret">{t("Corriger")}</Bouton>
            <Bouton onClick={passer} aria-keyshortcuts={TOUCHES.passer} genre="discret">{t("Passer")}</Bouton>
          </div>
          <p className="mt-3 text-center text-xs text-on-surface-variant">{t("Au clavier : {touches}", { touches: Object.values(TOUCHES).join(", ").toUpperCase() })}</p>
          <p role="status" className="text-center text-sm text-error">{message}</p>
        </section>
      )}
    </main>
  );
}

const question = (l: LienARelire, noms: Map<number, string>) => {
  const sujet = l.personne !== null ? noms.get(l.personne) : l.source === "image" ? t("Cette image") : t("Ce texte");
  return t("{phrase} ?", { phrase: [sujet, l.libelle, l.autre !== null && noms.get(l.autre), l.texte && t("« {texte} »", { texte: l.texte })].filter(Boolean).join(" ") });
};

function Preuve({ lien }: { lien: LienARelire }) {
  const [texte, setTexte] = useState("");
  useEffect(() => {
    if (lien.source === "texte") void api.extrait(lien.extrait_id).then((e) => setTexte(e.texte ?? ""), () => setTexte(t("Ce texte n'a pas pu être lu.")));
  }, [lien]);
  if (lien.source === "texte") return <Carte en="p" className="whitespace-pre-wrap wrap-anywhere">{texte}</Carte>;
  const cent = (n: number | null) => `${(n ?? 0) * 100}%`;
  return (
    <div className="flex justify-center">
      <div className="relative">
        <img src={adresseImage(lien.extrait_id)} alt="" className="max-h-[55vh] rounded-xl bg-surface-container" />
        {lien.x !== null && (
          <span className="absolute rounded-lg border-3 border-surface shadow-[0_0_0_2px_var(--color-primary)]" style={{ left: cent(lien.x), top: cent(lien.y), width: cent(lien.largeur), height: cent(lien.hauteur) }} />
        )}
      </div>
    </div>
  );
}
