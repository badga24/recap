import { useEffect, useRef, useState } from "react";
import { api, type Evenement, type EvenementOuvert } from "@/api/evenements";
import { recits } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { animer } from "@/bibliotheque/mouvement";
import { FormulaireRecap } from "@/communs/FormulaireRecap";
import { faireRire, useRireSiMonte } from "@/communs/rire";
import { t } from "@/langues";
import { Motifs, type Mouvement } from "./Motifs";

type Props = { evenement: EvenementOuvert; possible: boolean };

/** L'action de l'écran : en faire un récap, où il est déjà coché. Absente tant qu'il n'y a pas de quoi écrire une histoire ; elle fait la fête quand ça devient possible. */
export function BanniereRecap({ evenement: e, possible }: Props) {
  const [avant, setAvant] = useState(possible);
  const [nouvelle, setNouvelle] = useState(false); // devenue possible sous les yeux du créateur
  const [vue, setVue] = useState(false);
  const [mouvement, setMouvement] = useState<Mouvement>();
  const [choix, setChoix] = useState<Evenement[]>(); // lu à l'ouverture : l'analyse vient peut-être de finir
  const { message, enCours, agir } = useAction();
  const cadre = useRef<HTMLDivElement>(null);
  useRireSiMonte(Number(possible));
  if (possible !== avant) {
    setAvant(possible);
    setNouvelle(possible);
    setVue(false);
  }

  useEffect(() => { // le mouvement attend d'être vu : on est souvent plus bas, à préparer le récap
    if (!possible || vue || !cadre.current) return;
    const guetteur = new IntersectionObserver(([entree]) => {
      if (!entree?.isIntersecting) return;
      setVue(true);
      setMouvement(nouvelle ? "jaillit" : "danse");
    }, { threshold: 0.5 });
    guetteur.observe(cadre.current);
    return () => guetteur.disconnect();
  }, [possible, vue, nouvelle]);

  if (choix) {
    return (
      <div className="mb-6">
        <FormulaireRecap
          evenements={choix}
          depart={{ titre: e.nom, evenements: [e.id], a_taire: [] }}
          annuler={() => animer(() => setChoix(undefined))}
          valider={async (r) => {
            location.hash = `#/recaps/${(await recits.creer(r)).id}`;
            faireRire();
          }}
        />
      </div>
    );
  }
  if (!possible) return null;

  const ouvrir = () => void agir(async () => {
    const lus = await api.evenements();
    animer(() => setChoix(lus));
  });
  const yAller = () => cadre.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

  return (
    <>
      <div ref={cadre} className={nouvelle ? "mb-6 deplie" : "mb-6"}>
        <section
          aria-labelledby="faire-un-recap" onPointerEnter={() => setMouvement((m) => m ?? "danse")}
          className="relative min-h-0 overflow-hidden rounded-xl bg-primary-container text-on-primary-container"
        >
          <Motifs mouvement={mouvement} fini={() => setMouvement(undefined)} />
          <div className="relative mx-auto flex w-3/5 max-w-md flex-col items-center gap-4 py-8 text-center sm:py-10">
            <h3 id="faire-un-recap" className="text-lg text-balance titre">{t("Tu peux déjà inclure cet événement dans un récap")}</h3>
            <Bouton disabled={enCours} onClick={ouvrir}>{t("Faire un récap")}</Bouton>
            <p role="status" className="rounded-lg bg-surface px-3 py-1 text-sm text-error empty:hidden">{message}</p>
          </div>
        </section>
      </div>
      {nouvelle && !vue && (
        <div role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-10 grid justify-items-center px-5">
          <Bouton onClick={yAller} className="pointer-events-auto shadow-lg nait">{t("Tu peux déjà en faire un récap ↑")}</Bouton>
        </div>
      )}
    </>
  );
}
