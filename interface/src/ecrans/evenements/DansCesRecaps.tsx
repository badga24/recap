import type { ResumeRecap } from "@/api/recaps";
import { DepuisCeRecap } from "@/communs/DepuisCeRecap";
import { t } from "@/langues";
import { CarteLien } from "./CarteLien";

/** Les récaps qui racontent cet événement. Pour en faire un nouveau : la bannière en haut de l'écran. */
export function DansCesRecaps({ recaps }: { recaps: ResumeRecap[] }) {
  if (recaps.length === 0) return null;
  return (
    <section aria-labelledby="recaps">
      <h3 id="recaps" className="text-lg titre">{t("Dans ces récaps")}</h3>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {recaps.map((r) => (
          <CarteLien key={r.id} vers={`recaps/${r.id}`} titre={r.titre} detail={r.evenements}><DepuisCeRecap nouveau={r.nouveau} /></CarteLien>
        ))}
      </ul>
    </section>
  );
}
