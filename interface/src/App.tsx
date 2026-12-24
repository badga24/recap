import { useCallback, useEffect, useState } from "react";
import { api, type Etat, type Evenement } from "./api";
import { NouvelEvenement } from "./NouvelEvenement";

const enDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

const periode = ({ debut, fin }: Evenement) => {
  if (debut && fin && fin !== debut) return `Du ${enDate(debut)} au ${enDate(fin)}`;
  const jour = debut ?? fin;
  return jour ? enDate(jour) : "Sans date";
};

export function App() {
  const [etat, setEtat] = useState<Etat>();
  const [evenements, setEvenements] = useState<Evenement[]>();
  const [erreur, setErreur] = useState(false);
  const [arrete, setArrete] = useState(false);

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

  useEffect(() => void charger(), [charger]);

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
        <h1 className="text-2xl font-semibold">Recap est arrêté</h1>
        <p className="mt-2 text-discret">Tu peux fermer cet onglet. Pour revenir, relance le programme.</p>
      </main>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Recap</h1>
        <button onClick={quitter} className="rounded-lg px-3 py-2 text-sm text-discret hover:bg-trait/50">
          Quitter
        </button>
      </header>

      {erreur && (
        <p role="alert" className="mt-6 rounded-lg border border-accent/30 bg-carte p-4">
          L'app ne répond pas. Vérifie qu'elle est lancée, puis{" "}
          <button onClick={charger} className="text-accent underline">réessaie</button>.
        </p>
      )}

      <main className="mt-10 space-y-10">
        <NouvelEvenement apres={charger} />
        <section aria-labelledby="evenements">
          <h2 id="evenements" className="text-lg font-semibold">Tes événements</h2>
          {evenements?.length === 0 && (
            <p className="mt-3 text-discret">Aucun pour l'instant. Une sortie, une fête, une réunion : commence par là.</p>
          )}
          <ul className="mt-3 space-y-2">
            {evenements?.map((e) => (
              <li key={e.id} className="rounded-xl border border-trait bg-carte p-4">
                <p className="font-medium wrap-anywhere">{e.nom}</p>
                <p className="text-sm text-discret">
                  {periode(e)} · {e.nb_fichiers === 0 ? "aucun fichier" : `${e.nb_fichiers} fichier${e.nb_fichiers > 1 ? "s" : ""}`}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      {etat && (
        <footer className="mt-16 text-xs text-discret wrap-anywhere">
          Version {etat.version} · {etat.types_de_lien} types de lien · Tes données restent dans {etat.donnees}
        </footer>
      )}
    </div>
  );
}
