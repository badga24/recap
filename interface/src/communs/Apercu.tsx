import { useEffect, useRef, useState } from "react";

const FONDU_MS = 150;

type Props = { titre: string; adresse?: string; html?: string; scene?: { rang: number } };

/**
 * Un récap, tel qu'on le verra sur un téléphone. Isolé : sa page n'a accès à rien de l'app.
 * Quand il change, la nouvelle page se prépare derrière l'ancienne, qui ne s'efface qu'une fois l'autre dessinée.
 */
export function Apercu({ titre, adresse, html, scene }: Props) {
  const [pages, setPages] = useState([{ id: 0, adresse, html }]); // de la plus ancienne, devant, à la plus récente
  const [montree, setMontree] = useState(0);
  const cadres = useRef(new Map<number, HTMLIFrameElement>());
  const derniere = pages.at(-1)!;
  const aJour = derniere.adresse === adresse && derniere.html === html;
  const montrer = () => scene && cadres.current.get(derniere.id)?.contentWindow?.postMessage({ scene: scene.rang }, "*");

  useEffect(() => {
    if (!aJour && pages.length === 1) setPages((p) => [...p, { id: derniere.id + 1, adresse, html }]);
  }, [adresse, html, pages.length]); // une seule à la fois : si ça change très vite, on saute à la dernière version

  // Quand la page change aussi, la scène attend la nouvelle : l'ancienne ne bouge plus.
  useEffect(() => { if (aJour) montrer(); }, [scene]);

  // La page dit quand elle est dessinée, et la scène qu'on lui a demandée (lecteur/page.js).
  useEffect(() => {
    const ecouter = ({ source, data }: MessageEvent) => {
      if (data?.dessinee !== true) return;
      const prete = pages.find((p) => cadres.current.get(p.id)?.contentWindow === source);
      if (!prete) return;
      if (prete === derniere && aJour && scene && data.scene !== scene.rang) montrer();
      else setMontree((id) => Math.max(id, prete.id));
    };
    addEventListener("message", ecouter);
    return () => removeEventListener("message", ecouter);
  });

  useEffect(() => {
    const minuteur = setTimeout(() => setPages((p) => (p[0]!.id < montree ? p.filter((x) => x.id >= montree) : p)), FONDU_MS + 50);
    return () => clearTimeout(minuteur);
  }, [montree]);

  return (
    <div className="relative isolate mx-auto aspect-[9/16] w-full max-w-72">
      {pages.map((p, n) => (
        <iframe
          key={p.id}
          ref={(cadre) => {
            if (cadre) cadres.current.set(p.id, cadre);
            return () => void cadres.current.delete(p.id);
          }}
          title={titre}
          inert={p.id !== montree}
          sandbox="allow-scripts"
          allow="autoplay"
          src={p.adresse}
          srcDoc={p.html}
          style={{ zIndex: -n, opacity: p.id < montree ? 0 : 1, transition: `opacity ${FONDU_MS}ms ease-in` }}
          className="absolute inset-0 block size-full rounded-xl border border-outline-variant bg-surface"
        />
      ))}
    </div>
  );
}
