import { adresseImage } from "@/api/evenements";
import type { Scene } from "@/api/recaps";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { IconeRefaire } from "@/bibliotheque/Icones";
import { t } from "@/langues";

export function SceneHistoire({ rang, scene: s, refaire }: { rang: number; scene: Scene; refaire?: () => void }) {
  return (
    <Carte en="li">
      <p className="text-sm text-on-surface-variant">{rang} · {s.role.replaceAll("_", " ")}</p>
      <p className="mt-1 text-lg leading-relaxed wrap-anywhere">{s.texte}</p>
      {s.images.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {s.images.map((i) => <img key={i} src={adresseImage(i, 480)} alt="" loading="lazy" className="h-28 rounded-lg bg-surface-container" />)}
        </div>
      )}
      {s.signalements.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-lg bg-warning-container p-3 text-sm text-on-warning-container">
          {s.signalements.map((r) => <li key={r} className="wrap-anywhere">{t("À vérifier : {remarque}", { remarque: r })}</li>)}
        </ul>
      )}
      <div className="mt-2 flex items-start justify-between gap-2">
        <details className="text-sm text-on-surface-variant">
          <summary className="cursor-pointer py-2">{t("D'où ça vient")}</summary>
          <ul className="list-disc space-y-1 pl-5">{s.sources.map((x) => <li key={x} className="wrap-anywhere">{x}</li>)}</ul>
        </details>
        {refaire && <Bouton Icone={IconeRefaire} onClick={refaire} genre="discret" className="shrink-0">{t("Refaire")}</Bouton>}
      </div>
    </Carte>
  );
}
