import { useEffect, useState, type ReactNode } from "react";
import logo from "../../docs/logo/logo.svg";
import signe from "../../docs/logo/signe.svg";
import { Accueil } from "./Accueil";
import { api, type Etat } from "./api";
import { CouperApp } from "./CouperApp";
import { IconeCouper, IconeReglages } from "./Icones";
import { PageEvenement } from "./PageEvenement";
import { PageAnalyse } from "./PageAnalyse";
import { PageLiens } from "./PageLiens";
import { PageMarque } from "./PageMarque";
import { PagePersonne } from "./PagePersonne";
import { PageHistoire } from "./PageHistoire";
import { PageRecap } from "./PageRecap";
import { PageReglages } from "./PageReglages";
import { PageRelecture } from "./PageRelecture";
import { PageVisages } from "./PageVisages";
import { PageVisuel } from "./PageVisuel";
import { boutonDiscret, boutonIcone } from "./styles";

type Numeros = [number, number];

/** Ce qui est ouvert est dans l'adresse (#/evenements/3/liens/12) : le bouton retour du navigateur marche. */
const ECRANS: [RegExp, (n: Numeros) => ReactNode][] = [
  [/^evenements\/(\d+)$/, ([e]) => <PageEvenement key={e} id={e} />],
  [/^evenements\/(\d+)\/liens\/(\d+)$/, ([e, x]) => <PageLiens key={e} evenement={e} extrait={x} />],
  [/^evenements\/(\d+)\/analyse$/, ([e]) => <PageAnalyse key={e} id={e} />],
  [/^evenements\/(\d+)\/visages$/, ([e]) => <PageVisages key={e} id={e} />],
  [/^evenements\/(\d+)\/relecture$/, ([e]) => <PageRelecture key={e} id={e} />],
  [/^recaps\/(\d+)$/, ([r]) => <PageRecap key={r} id={r} />],
  [/^recaps\/(\d+)\/visuel\/(\d+)$/, ([r, p]) => <PageVisuel key={`${r}-${p}`} recap={r} personne={p || null} />],
  [/^marques\/(\d+)$/, ([m]) => <PageMarque id={m} />],
  [/^histoires\/(\d+)$/, ([h]) => <PageHistoire key={h} id={h} />],
  [/^reglages$/, () => <PageReglages />],
  [/^personnes\/(\d+)$/, ([p]) => <PagePersonne key={p} id={p} />],
];

/** Les écrans en deux colonnes. Les autres se lisent de haut en bas, sur une colonne. */
const LARGES = /^marques\//;

const lireAdresse = () => location.hash.replace(/^#\/?/, "");

const ecran = (adresse: string) => {
  for (const [forme, afficher] of ECRANS) {
    const trouve = forme.exec(adresse);
    if (trouve) return afficher(trouve.slice(1).map(Number) as Numeros);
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
  useEffect(() => void api.etat().then(setEtat, () => undefined), []);

  if (coupee) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-24 text-center">
        <img src={signe} alt="" className="mx-auto mb-4 size-24" />
        <h1 className="text-2xl titre">Recap est coupé</h1>
        <p className="mt-2 text-on-surface-variant">Tu peux fermer cet onglet. Pour revenir, relance le programme.</p>
      </main>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8">
      <header className="flex items-center justify-between">
        <h1><a href="#/"><img src={logo} alt="Recap" className="-ml-[7px] h-12" /></a></h1>
        <div className="flex items-center gap-1">
          <a href="#/reglages" aria-label="Réglages" title="Réglages" className={boutonIcone}><IconeReglages /></a>
          <button onClick={() => setDemande(true)} aria-haspopup="dialog" className={`flex items-center gap-2 ${boutonDiscret}`}><IconeCouper className="size-5" />Couper l'app</button>
        </div>
      </header>
      {demande && <CouperApp annuler={() => setDemande(false)} apres={() => setCoupee(true)} />}

      {ouvert ? <div className={`mx-auto ${LARGES.test(adresse) ? "max-w-5xl" : "max-w-2xl"}`}>{ouvert}</div> : <Accueil />}

      {etat && (
        <footer className="mt-16 text-xs text-on-surface-variant wrap-anywhere">
          Version {etat.version} · {etat.types_de_lien} types de lien · Tes données restent dans {etat.donnees}
        </footer>
      )}
    </div>
  );
}
