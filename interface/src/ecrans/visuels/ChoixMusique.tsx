import { useRef, useState, type ChangeEvent } from "react";
import { useAction } from "@/api/useAction";
import { studio, type Musique } from "@/api/visuels";
import { Bouton } from "@/bibliotheque/Bouton";
import { CarteChoix } from "@/bibliotheque/CarteChoix";
import { IconeLecture, IconePause, IconePlus } from "@/bibliotheque/Icones";
import { Tuile } from "@/bibliotheque/Tuile";
import { t } from "@/langues";

type Props = { musiques: Musique[]; choisie: string; choisir: (id: string) => void; recharger: () => Promise<void> };

/** Le morceau du visuel. Chacun s'écoute sans être choisi, un seul à la fois. */
export function ChoixMusique({ musiques, choisie, choisir, recharger }: Props) {
  const { message, enCours, agir } = useAction();
  const [ecoute, setEcoute] = useState<string>();
  const lecteur = useRef<HTMLAudioElement>(null);
  const fichier = useRef<HTMLInputElement>(null);

  const ecouter = (id: string) => {
    const l = lecteur.current!;
    if (ecoute === id) return l.pause();
    l.src = `/api/musiques/${id}`;
    setEcoute(id);
    void l.play().catch(() => setEcoute(undefined));
  };
  const ajouter = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = ""; // le même fichier peut être redonné après un échec
    if (!f) return;
    void agir(async () => {
      const { id } = await studio.ajouterMusique(f);
      await recharger();
      choisir(id);
    });
  };

  return (
    <fieldset>
      <legend className="text-lg titre">{t("Quelle musique ?")}</legend>
      <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {musiques.map((m) => (
          <li key={m.id}>
            <CarteChoix type="radio" name="musique" className="justify-center" checked={m.id === choisie} onChange={() => choisir(m.id)}>
              <span className="flex items-center gap-3 pr-8">
                <Bouton type="button" genre="pose" className="shrink-0" onClick={() => ecouter(m.id)} aria-label={ecoute === m.id ? t("Arrêter {nom}", { nom: m.nom }) : t("Écouter {nom}", { nom: m.nom })}>
                  {ecoute === m.id ? <IconePause className="size-5" /> : <IconeLecture className="size-5" />}
                </Bouton>
                <span className="line-clamp-2 min-w-0 text-sm font-medium wrap-anywhere">{m.nom}</span>
              </span>
            </CarteChoix>
          </li>
        ))}
        <li>
          <CarteChoix type="radio" name="musique" className="min-h-17 justify-center" checked={choisie === ""} onChange={() => choisir("")}>
            <span className="pr-8 text-sm font-medium">{t("Sans musique")}</span>
          </CarteChoix>
        </li>
        <li><Tuile type="button" Icone={IconePlus} disabled={enCours} titre={enCours ? t("Ajout…") : t("Ajouter un morceau")} onClick={() => fichier.current?.click()} /></li>
      </ul>
      <input ref={fichier} type="file" accept="audio/*" onChange={ajouter} className="hidden" />
      <audio ref={lecteur} onPause={() => setEcoute(undefined)} onPlay={(e) => setEcoute(decodeURI(new URL(e.currentTarget.src).pathname.split("/").pop()!))} />
      {message && <p role="alert" className="mt-1 text-sm text-error">{message}</p>}
    </fieldset>
  );
}
