import { useEffect, useRef, useState, type ReactNode } from "react";
import { t } from "@/langues";
import { Bouton } from "./Bouton";
import { classes } from "./en";
import { IconeSuite } from "./Icones";

/** Où on a laissé chaque rangée : en revenant sur l'écran, on la retrouve là. */
const positions = new Map<string, number>();

type Props = {
  /** Ce qui la reconnaît d'une visite à l'autre. Sans elle, la rangée repart du début. */
  cle?: string;
  className?: string;
  children: ReactNode;
};

/** Une rangée aussi longue qu'il faut, qui défile de gauche à droite. Les flèches n'apparaissent que s'il reste quelque chose de leur côté. */
export function Defilement({ cle, className, children }: Props) {
  const cadre = useRef<HTMLDivElement>(null);
  const contenu = useRef<HTMLDivElement>(null);
  const [reste, setReste] = useState({ avant: false, apres: false });

  const mesurer = () => {
    const { scrollLeft, clientWidth, scrollWidth } = cadre.current!;
    if (cle) positions.set(cle, scrollLeft);
    const [avant, apres] = [scrollLeft > 4, scrollLeft + clientWidth < scrollWidth - 4];
    setReste((r) => (r.avant === avant && r.apres === apres ? r : { avant, apres }));
  };
  useEffect(() => {
    if (cle) cadre.current!.scrollLeft = positions.get(cle) ?? 0;
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(cadre.current!);
    observateur.observe(contenu.current!);
    return () => observateur.disconnect();
  }, []);

  const avancer = (sens: 1 | -1) => cadre.current!.scrollBy({
    left: sens * cadre.current!.clientWidth * 0.8,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });

  return (
    <div className={classes("relative", className)}>
      {/* La marge laisse voir le contour de ce qui a le focus, que le défilement couperait. */}
      <div ref={cadre} data-cadre onScroll={mesurer} className="-m-1 overflow-x-auto overflow-y-hidden p-1 pb-3">
        <div ref={contenu} className="w-max min-w-full">{children}</div>
      </div>
      {reste.avant && <Bouton type="button" genre="pose" onClick={() => avancer(-1)} aria-label={t("Voir ce qui précède")} className="absolute top-1/2 left-2 -translate-y-1/2"><IconeSuite className="size-5 rotate-180" /></Bouton>}
      {reste.apres && <Bouton type="button" genre="pose" onClick={() => avancer(1)} aria-label={t("Voir la suite")} className="absolute top-1/2 right-2 -translate-y-1/2"><IconeSuite className="size-5" /></Bouton>}
    </div>
  );
}
