import { useEffect, useRef, useState, type ReactElement } from "react";
import { flushSync } from "react-dom";
import { lecturesFinies } from "@/api/client";
import { aDistance, programme, type Etat } from "@/api/programme";
import { Bouton } from "@/bibliotheque/Bouton";
import { IconeCouper, IconeReglages } from "@/bibliotheque/Icones";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { animer } from "@/bibliotheque/mouvement";
import { Accueil } from "@/ecrans/accueil/Accueil";
import { PageAnalyse } from "@/ecrans/analyse/PageAnalyse";
import { PageRelecture } from "@/ecrans/analyse/PageRelecture";
import { PageVisages } from "@/ecrans/analyse/PageVisages";
import { PageConfidentialite } from "@/ecrans/confidentialite/PageConfidentialite";
import { PageEvenement } from "@/ecrans/evenements/PageEvenement";
import { PagePersonne } from "@/ecrans/evenements/PagePersonne";
import { PageLiens } from "@/ecrans/liens/PageLiens";
import { PageMarque } from "@/ecrans/marques/PageMarque";
import { PageHistoire } from "@/ecrans/recaps/PageHistoire";
import { PageRecap } from "@/ecrans/recaps/PageRecap";
import { PageReglages } from "@/ecrans/reglages/PageReglages";
import { PageVisuel } from "@/ecrans/visuels/PageVisuel";
import { phrase, t } from "@/langues";
import { CouperApp } from "./CouperApp";
import { Logo, Signe } from "./Logo";

type Numeros = [number, number];

/**
 * Ce qui est ouvert est dans l'adresse (#/evenements/3/liens/12) : le bouton retour du navigateur marche.
 * Le nombre dit à quelle distance de l'accueil on est : l'écran arrive de la droite si on avance, de la gauche si on revient.
 */
const ECRANS: [RegExp, number, (n: Numeros, mot?: string) => ReactElement][] = [
  [/^evenements\/(\d+)$/, 1, ([e]) => <PageEvenement key={e} id={e} />],
  [/^evenements\/(\d+)\/liens\/(\d+)$/, 5, ([e, x]) => <PageLiens key={e} evenement={e} extrait={x} />],
  [/^evenements\/(\d+)\/analyse$/, 2, ([e]) => <PageAnalyse key={e} id={e} />],
  [/^evenements\/(\d+)\/visages$/, 3, ([e]) => <PageVisages key={e} id={e} />],
  [/^evenements\/(\d+)\/relecture$/, 4, ([e]) => <PageRelecture key={e} id={e} />],
  [/^recaps\/(\d+)$/, 1, ([r]) => <PageRecap key={r} id={r} />],
  [/^recaps\/(\d+)\/visuel\/(\d+)$/, 3, ([r, p]) => <PageVisuel key={`${r}-${p}`} recap={r} personne={p || null} />],
  [/^marques\/(\d+)$/, 2, ([m]) => <PageMarque id={m} />],
  [/^histoires\/(\d+)$/, 2, ([h]) => <PageHistoire key={h} id={h} />],
  [/^reglages(?:\/([a-z-]+))?$/, 1, (_, section) => <PageReglages section={section} />],
  [/^confidentialite$/, 2, () => <PageConfidentialite />],
  [/^personnes\/(\d+)$/, 5, ([p]) => <PagePersonne key={p} id={p} />],
];

/** Les écrans en deux colonnes. Les autres se lisent de haut en bas, sur une colonne. */
const LARGES = /^(marques|reglages)(\/|$)/;

const lireAdresse = () => location.hash.replace(/^#\/?/, "");

const ecran = (adresse: string) => {
  for (const [forme, rang, afficher] of ECRANS) {
    const trouve = forme.exec(adresse);
    if (trouve) return { rang, ouvert: afficher(trouve.slice(1).map(Number) as Numeros, trouve[1]) };
  }
  return { rang: 0, ouvert: null };
};

/** Ce dont parle un écran : « evenements/3 » pour toutes ses étapes. Son titre passe de l'un à l'autre (data-voyage). */
const sujet = (adresse: string) => adresse.split("/").slice(0, 2).join("/");

/** Rend à un écran la hauteur où on l'a laissé. S'il est encore trop court, ce qu'il lit est en route : on réessaie un peu. */
async function revenirA(hauteur: number, encoreLa: () => boolean) {
  for (let essai = 0; essai < 10 && encoreLa(); essai++) {
    scrollTo({ top: hauteur, behavior: "instant" });
    if (scrollY >= hauteur - 1) return;
    await new Promise((r) => setTimeout(r, 50));
  }
}

/** L'adresse ouverte. En changer anime le passage d'un écran à l'autre. */
function useAdresse() {
  const [adresse, setAdresse] = useState(lireAdresse);
  const ici = useRef(adresse);
  const hauteurs = useRef(new Map<string, number>());

  useEffect(() => {
    history.scrollRestoration = "manual"; // le navigateur le ferait avant que l'écran soit là
    const suivre = () => {
      const [avant, apres] = [ici.current, lireAdresse()];
      const [de, vers] = [ecran(avant), ecran(apres)];
      ici.current = apres;
      // Le même écran, sur autre chose : une section des réglages, la photo suivante. Il s'en occupe.
      if (de.ouvert?.type === vers.ouvert?.type && de.ouvert?.key === vers.ouvert?.key) return setAdresse(apres);
      hauteurs.current.set(avant, scrollY);
      const retour = vers.rang < de.rang;
      animer(async () => {
        flushSync(() => setAdresse(apres));
        scrollTo({ top: 0, behavior: "instant" });
        await lecturesFinies();
        const hauteur = retour && hauteurs.current.get(apres);
        if (hauteur) void revenirA(hauteur, () => ici.current === apres);
      }, { sens: retour ? "arriere" : vers.rang > de.rang ? "avant" : undefined, titres: [sujet(apres), sujet(avant), "nouveau"] });
    };
    addEventListener("hashchange", suivre);
    return () => removeEventListener("hashchange", suivre);
  }, []);

  return adresse;
}

export function App() {
  const [etat, setEtat] = useState<Etat>();
  const [demande, setDemande] = useState(false);
  const [coupee, setCoupee] = useState(false);
  const adresse = useAdresse();
  const { ouvert } = ecran(adresse);

  // Seulement pour le bas de page : si l'app ne répond pas, l'écran ouvert le dit déjà.
  useEffect(() => void programme.etat().then(setEtat, () => undefined), []);

  if (coupee) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-24 text-center">
        <div aria-hidden="true"><Signe className="mx-auto mb-4 size-24" /></div>
        <h1 className="text-2xl titre">{t("Recap est coupé")}</h1>
        <p className="mt-2 text-on-surface-variant">{t("Tu peux fermer cet onglet. Pour revenir, relance le programme.")}</p>
      </main>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8">
      <header data-voyage="entete" className="flex items-center justify-between">
        <h1><a href="#/" className="block"><Logo className="-ml-[7px] h-12" /></a></h1>
        <div className="flex items-center gap-1">
          <Bouton en="a" href="#/reglages" aria-label={t("Réglages")} title={t("Réglages")} genre="icone"><IconeReglages /></Bouton>
          {!aDistance() && <Bouton onClick={() => setDemande(true)} aria-haspopup="dialog" genre="discret" className="flex items-center gap-2"><IconeCouper className="size-5" />{t("Couper l'app")}</Bouton>}
        </div>
      </header>
      {demande && <CouperApp annuler={() => setDemande(false)} apres={() => setCoupee(true)} />}

      {ouvert ? <div className={`mx-auto ${LARGES.test(adresse) ? "max-w-5xl" : "max-w-2xl"}`}>{ouvert}</div> : <Accueil />}

      {etat && (
        <footer className="mt-16 text-xs text-on-surface-variant wrap-anywhere">
          {phrase("Version {version} · {types} types de lien · <a>Tes données</a> restent dans {dossier}", { a: (x) => <LienTexte href="#/confidentialite">{x}</LienTexte> }, { version: etat.version, types: etat.types_de_lien, dossier: etat.a_distance ? t("ton ordinateur") : etat.donnees })}
        </footer>
      )}
    </div>
  );
}
