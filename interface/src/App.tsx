import { useCallback, useEffect, useState, type ReactNode } from "react";
import logo from "../../docs/logo/logo.svg";
import signe from "../../docs/logo/signe.svg";
import { api, type Etat, type Evenement } from "./api";
import { PageEvenement } from "./PageEvenement";
import { NouvelEvenement } from "./NouvelEvenement";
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
import { Recaps } from "./Recaps";
import { SessionsEnCours } from "./SessionsEnCours";
import { alerte, boutonDiscret } from "./styles";
import { compter, periode } from "./textes";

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
  const [evenements, setEvenements] = useState<Evenement[]>();
  const [erreur, setErreur] = useState(false);
  const [arrete, setArrete] = useState(false);
  const [adresse, setAdresse] = useState(lireAdresse);
  const ouvert = ecran(adresse);
  const accueil = ouvert === null;

  useEffect(() => {
    const suivre = () => setAdresse(lireAdresse());
    addEventListener("hashchange", suivre);
    return () => removeEventListener("hashchange", suivre);
  }, []);

  const charger = useCallback(async () => {
    try {
      const [e, liste] = await Promise.all([api.etat(), api.evenements()]);
      setEtat(e);
      setEvenements(liste);
      setErreur(false);
    } catch {
      setErreur(true);
    }
  }, []);

  useEffect(() => {
    if (accueil) void charger();
  }, [charger, accueil]);

  const quitter = async () => {
    try {
      await api.quitter();
      setArrete(true);
    } catch {
      setErreur(true);
    }
  };

  if (arrete) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-24 text-center">
        <img src={signe} alt="" className="mx-auto mb-4 size-24" />
        <h1 className="text-2xl titre">Recap est arrêté</h1>
        <p className="mt-2 text-on-surface-variant">Tu peux fermer cet onglet. Pour revenir, relance le programme.</p>
      </main>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <header className="flex items-center justify-between">
        <h1><a href="#/"><img src={logo} alt="Recap" className="-ml-[7px] h-12" /></a></h1>
        <div className="flex">
          <a href="#/reglages" className={boutonDiscret}>Réglages</a>
          <button onClick={quitter} className={boutonDiscret}>Quitter</button>
        </div>
      </header>

      {erreur && (
        <p role="alert" className={`mt-6 ${alerte}`}>
          L'app ne répond pas. Vérifie qu'elle est lancée, puis{" "}
          <button onClick={charger} className="underline">réessaie</button>.
        </p>
      )}

      {ouvert}
      {accueil && <main className="mt-10 space-y-10">
        <SessionsEnCours />
        <NouvelEvenement apres={charger} />
        <section aria-labelledby="evenements">
          <h2 id="evenements" className="text-lg titre">Tes événements</h2>
          {evenements?.length === 0 && (
            <p className="mt-3 text-on-surface-variant">Aucun pour l'instant. Une sortie, une fête, une réunion : commence par là.</p>
          )}
          <ul className="mt-3 space-y-2">
            {evenements?.map((e) => (
              <li key={e.id}>
                <a href={`#/evenements/${e.id}`} className="block rounded-xl border border-outline-variant bg-surface p-5 hover:border-primary">
                  <span className="block font-medium wrap-anywhere">{e.nom}</span>
                  <span className="block text-sm text-on-surface-variant">{periode(e)} · {compter(e.nb_fichiers, "fichier")}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        {evenements && <Recaps evenements={evenements} />}
      </main>}

      {etat && (
        <footer className="mt-16 text-xs text-on-surface-variant wrap-anywhere">
          Version {etat.version} · {etat.types_de_lien} types de lien · Tes données restent dans {etat.donnees}
        </footer>
      )}
    </div>
  );
}
