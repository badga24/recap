import type { FicheSurMesure } from "@/api/evenements";
import { Etiquette, Liste, Saisie, Zone } from "@/bibliotheque/Champs";
import { t } from "@/langues";

type Props = { fiche: FicheSurMesure; changer: (x: Partial<FicheSurMesure>) => void; fige: boolean };

/** La fiche à la main. « fige » : elle a déjà servi, où chercher et au sujet de quoi ne changent plus. */
export function ChampsSurMesure({ fiche, changer, fige }: Props) {
  // Le nom est lu à la suite d'un prénom, dans la relecture et les histoires : l'exemple le montre pendant qu'on l'écrit.
  const [sujet, exemple] = fiche.concerne === "personne" ? ["Karim", t("porte un déguisement")]
    : fiche.source === "image" ? [t("Cette image"), t("montre un gâteau")] : [t("Ce texte"), t("raconte une blague")];
  return (
    <div className="space-y-3">
      <div>
        <Etiquette>
          {t("Nom de la demande")}
          <Saisie required maxLength={60} autoComplete="off" value={fiche.libelle} onChange={(e) => changer({ libelle: e.target.value })} placeholder={exemple} aria-describedby="aide-nom" />
        </Etiquette>
        <p id="aide-nom" className="text-sm text-on-surface-variant wrap-anywhere">{t("Se lira : « {phrase} »", { phrase: `${sujet} ${fiche.libelle.trim() || exemple}` })}</p>
      </div>
      <div>
        <Etiquette>
          {t("Ce que l'IA doit repérer")}
          <Zone
            required
            maxLength={1000}
            rows={5}
            value={fiche.regle}
            onChange={(e) => changer({ regle: e.target.value })}
            placeholder={t("Un costume complet ou un accessoire évident, pas une simple casquette. Précise lequel.")}
            aria-describedby="aide-regle"
          />
        </Etiquette>
        <p id="aide-regle" className="text-sm text-on-surface-variant">
          {fige ? t("Si tu changes ce texte, tout sera à chercher de nouveau. Ce que tu as confirmé ou refusé reste.") : t("Dis quand le noter, quand ne pas le noter, et ce qu'il faut préciser si tu veux un détail. Les prénoms sont cachés à l'IA.")}
        </p>
      </div>
      <fieldset disabled={fige} className="grid gap-3 disabled:opacity-60 sm:grid-cols-2">
        <Etiquette>
          {t("Où chercher")}
          <Liste value={fiche.source} onChange={(e) => changer({ source: e.target.value as FicheSurMesure["source"] })}>
            <option value="image">{t("Sur les photos")}</option>
            <option value="texte">{t("Dans les textes")}</option>
          </Liste>
        </Etiquette>
        <Etiquette>
          {t("Au sujet de")}
          <Liste value={fiche.concerne} onChange={(e) => changer({ concerne: e.target.value as FicheSurMesure["concerne"] })}>
            <option value="personne">{t("Une personne")}</option>
            <option value="extrait">{fiche.source === "image" ? t("La photo entière") : t("Le texte entier")}</option>
          </Liste>
        </Etiquette>
      </fieldset>
      {fige && <p className="text-sm text-on-surface-variant">{t("Où chercher et au sujet de quoi ne changent plus : cette demande a déjà servi.")}</p>}
    </div>
  );
}
