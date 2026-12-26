import theme from "../bibliotheque/theme.css?raw";

const lire = (forme: RegExp) => [...theme.matchAll(forme)].map(([, nom, valeur]) => [nom!, valeur!] as const);
const MARQUE = new Map(lire(/--marque-([\w-]+):\s*(#\w+)/g));
/** Lus dans theme.css : un rôle ajouté là-bas apparaît ici tout seul. */
const ROLES = lire(/--color-([\w-]+):\s*([^;]*(?:#|var\()[^;]*);/g).map(([nom, valeur]) => {
  const [clair, sombre = clair] = [...valeur.matchAll(/#\w+|--marque-([\w-]+)/g)].map(([code, marque]) => (marque && MARQUE.get(marque)) ?? code);
  return { nom, clair, sombre };
});

export function Couleurs() {
  return (
    <section id="couleurs" className="scroll-mt-6 border-t border-outline-variant py-8">
      <h3 className="text-xl titre">Couleurs</h3>
      <p className="mt-1">Un écran n'utilise que ces rôles, jamais un code couleur : <code>bg-primary-container</code>, <code>text-on-surface</code>. « on-x » est la couleur du texte posé sur « x ». Chacun a deux couleurs : à gauche en mode clair, à droite en mode sombre.</p>
      <p className="mt-1 text-sm text-on-surface-variant"><code>src/bibliotheque/theme.css</code></p>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {ROLES.map(({ nom, clair, sombre }) => (
          <li key={nom} className="text-sm">
            <div className="flex h-12 overflow-hidden rounded-lg border border-outline-variant">
              <span className="flex-1" style={{ background: clair }} />
              <span className="flex-1" style={{ background: sombre }} />
            </div>
            <p className="mt-1 wrap-anywhere">{nom}</p>
            <p className="text-on-surface-variant">{clair} · {sombre}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
