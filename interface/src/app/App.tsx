import { useEffect, useState, type ReactNode } from "react";
import logo from "../../../docs/logo/logo.svg";
import signe from "../../../docs/logo/signe.svg";
import { programme, type Etat } from "@/api/programme";
import { Bouton } from "@/bibliotheque/Bouton";
import { IconeCouper, IconeReglages } from "@/bibliotheque/Icones";
import { LienTexte } from "@/bibliotheque/LienTexte";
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

type Numeros = [number, number];

/** Ce qui est ouvert est dans l'adresse (#/evenements/3/liens/12) : le bouton retour du navigateur marche. */
const ECRANS: [RegExp, (n: Numeros, mot?: string) => ReactNode][] = [
  [/^evenements\/(\d+)$/, ([e]) => <PageEvenement key={e} id={e} />],
  [/^evenements\/(\d+)\/liens\/(\d+)$/, ([e, x]) => <PageLiens key={e} evenement={e} extrait={x} />],
  [/^evenements\/(\d+)\/analyse$/, ([e]) => <PageAnalyse key={e} id={e} />],
  [/^evenements\/(\d+)\/visages$/, ([e]) => <PageVisages key={e} id={e} />],
  [/^evenements\/(\d+)\/relecture$/, ([e]) => <PageRelecture key={e} id={e} />],
  [/^recaps\/(\d+)$/, ([r]) => <PageRecap key={r} id={r} />],
  [/^recaps\/(\d+)\/visuel\/(\d+)$/, ([r, p]) => <PageVisuel key={`${r}-${p}`} recap={r} personne={p || null} />],
  [/^marques\/(\d+)$/, ([m]) => <PageMarque id={m} />],
  [/^histoires\/(\d+)$/, ([h]) => <PageHistoire key={h} id={h} />],
  [/^reglages(?:\/([a-z-]+))?$/, (_, section) => <PageReglages section={section} />],
  [/^confidentialite$/, () => <PageConfidentialite />],
  [/^personnes\/(\d+)$/, ([p]) => <PagePersonne key={p} id={p} />],
];

/** Les écrans en deux colonnes. Les autres se lisent de haut en bas, sur une colonne. */
const LARGES = /^(marques|reglages)(\/|$)/;

const lireAdresse = () => location.hash.replace(/^#\/?/, "");

const ecran = (adresse: string) => {
  for (const [forme, afficher] of ECRANS) {
    const trouve = forme.exec(adresse);
    if (trouve) return afficher(trouve.slice(1).map(Number) as Numeros, trouve[1]);
  }
  return null;
};

export function App() {
  const [etat, setEtat] = useState<Etat>();
  const [demande, setDemande] = useState(false);
  const [coupee, setCoupee] = useState(false);
  const [adresse, setAdresse] = useState(lireAdresse);
  const ouvert = ecran(adresse);

  useEffect(() => {
    const suivre = () => setAdresse(lireAdresse());
    addEventListener("hashchange", suivre);
    return () => removeEventListener("hashchange", suivre);
  }, []);

  // Seulement pour le bas de page : si l'app ne répond pas, l'écran ouvert le dit déjà.
  useEffect(() => void programme.etat().then(setEtat, () => undefined), []);

  if (coupee) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-24 text-center">
        <img src={signe} alt="" className="mx-auto mb-4 size-24" />
        <h1 className="text-2xl titre">{t("Recap est coupé")}</h1>
        <p className="mt-2 text-on-surface-variant">{t("Tu peux fermer cet onglet. Pour revenir, relance le programme.")}</p>
      </main>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8">
      <header className="flex items-center justify-between">
        <h1><a href="#/"><img src={logo} alt="Recap" className="-ml-[7px] h-12" /></a></h1>
        <div className="flex items-center gap-1">
          <Bouton en="a" href="#/reglages" aria-label={t("Réglages")} title={t("Réglages")} genre="icone"><IconeReglages /></Bouton>
          <Bouton onClick={() => setDemande(true)} aria-haspopup="dialog" genre="discret" className="flex items-center gap-2"><IconeCouper className="size-5" />{t("Couper l'app")}</Bouton>
        </div>
      </header>
      {demande && <CouperApp annuler={() => setDemande(false)} apres={() => setCoupee(true)} />}

      {ouvert ? <div className={`mx-auto ${LARGES.test(adresse) ? "max-w-5xl" : "max-w-2xl"}`}>{ouvert}</div> : <Accueil />}

      {etat && (
        <footer className="mt-16 text-xs text-on-surface-variant wrap-anywhere">
          {phrase("Version {version} · {types} types de lien · <a>Tes données</a> restent dans {dossier}", { a: (x) => <LienTexte href="#/confidentialite">{x}</LienTexte> }, { version: etat.version, types: etat.types_de_lien, dossier: etat.donnees })}
        </footer>
      )}
    </div>
  );
}
