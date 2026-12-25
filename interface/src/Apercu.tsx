import { useEffect, useRef } from "react";

type Props = { titre: string; adresse?: string; html?: string; scene?: { rang: number } };

/** Un récap, tel qu'on le verra sur un téléphone. Isolé : sa page n'a accès à rien de l'app. */
export function Apercu({ titre, adresse, html, scene }: Props) {
  const cadre = useRef<HTMLIFrameElement>(null);
  const montrer = () => scene && cadre.current?.contentWindow?.postMessage({ scene: scene.rang }, "*");
  useEffect(() => void montrer(), [scene]);
  return (
    <iframe
      ref={cadre}
      title={titre}
      sandbox="allow-scripts"
      allow="autoplay"
      src={adresse}
      srcDoc={html}
      onLoad={montrer}
      className="mx-auto block aspect-[9/16] w-full max-w-72 rounded-2xl border border-outline-variant bg-surface"
    />
  );
}
