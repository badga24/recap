import theme from "../bibliotheque/theme.css?raw";

const lire = (forme: RegExp) => [...theme.matchAll(forme)].map(([, nom, valeur]) => [nom!, valeur!] as const);
const MARQUE = new Map(lire(/--marque-([\w-]+):\s*(#\w+)/g));
/** Lus dans theme.css : un rôle ajouté là-bas apparaît ici tout seul. */
const ROLES = lire(/--color-([\w-]+):\s*(#\w+|var\([^)]+\))/g).map(([nom, valeur]) => [nom, MARQUE.get(valeur.replace(/^var\(--marque-|\)$/g, "")) ?? valeur] as const);

export function Couleurs() {
  return (
    <section id="couleurs" className="scroll-mt-6 border-t border-outline-variant py-8">
      <h3 className="text-xl titre">Couleurs</h3>
      <p className="mt-1">Un écran n'utilise que ces rôles, jamais un code couleur : <code>bg-primary-container</code>, <code>text-on-surface</code>. « on-x » est la couleur du texte posé sur « x ».</p>
      <p className="mt-1 text-sm text-on-surface-variant"><code>src/bibliotheque/theme.css</code></p>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {ROLES.map(([nom, valeur]) => (
          <li key={nom} className="text-sm">
            <div className="h-12 rounded-lg border border-outline-variant" style={{ background: valeur }} />
            <p className="mt-1 wrap-anywhere">{nom}</p>
            <p className="text-on-surface-variant">{valeur}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
