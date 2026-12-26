import type { FicheSurMesure } from "@/api/evenements";
import { Etiquette, Liste, Saisie, Zone } from "@/bibliotheque/Champs";
import { t } from "@/langues";

type Props = { fiche: FicheSurMesure; changer: (x: Partial<FicheSurMesure>) => void; fige: boolean };

/** La fiche à la main. « fige » : elle a déjà servi, où chercher et quoi préciser ne changent plus. */
export function ChampsSurMesure({ fiche, changer, fige }: Props) {
  return (
    <div className="space-y-3">
      <div>
        <Etiquette>
          {t("Ce que l'IA doit repérer")}
          <Zone
            required
            maxLength={1000}
            rows={5}
            value={fiche.regle}
            onChange={(e) => changer({ regle: e.target.value })}
            placeholder={t("Un costume complet ou un accessoire évident. Une simple casquette ne compte pas.")}
            aria-describedby="aide-regle"
          />
        </Etiquette>
        <p id="aide-regle" className="text-sm text-on-surface-variant">
          {fige ? t("Si tu changes ce texte, tout sera à chercher de nouveau. Ce que tu as confirmé ou refusé reste.") : t("Dis quand le noter, et quand ne pas le noter. Les prénoms sont cachés à l'IA.")}
        </p>
      </div>
      <fieldset disabled={fige} className="grid gap-3 disabled:opacity-60 sm:grid-cols-3">
        <Etiquette>
          {t("Où chercher")}
          <Liste value={fiche.source} onChange={(e) => changer({ source: e.target.value as FicheSurMesure["source"] })}>
            <option value="image">{t("Sur les photos")}</option>
            <option value="texte">{t("Dans les textes")}</option>
          </Liste>
        </Etiquette>
        <Etiquette>
          {t("Au sujet de")}
          <Liste
            value={fiche.concerne}
            onChange={(e) => {
              const concerne = e.target.value as FicheSurMesure["concerne"];
              changer({ concerne, precise: concerne === "extrait" && fiche.precise === "personne" ? "rien" : fiche.precise });
            }}
          >
            <option value="personne">{t("Une personne")}</option>
            <option value="extrait">{fiche.source === "image" ? t("La photo entière") : t("Le texte entier")}</option>
          </Liste>
        </Etiquette>
        <Etiquette>
          {t("Ce qu'il faut préciser")}
          <Liste value={fiche.precise} onChange={(e) => changer({ precise: e.target.value as FicheSurMesure["precise"] })}>
            <option value="rien">{t("Rien de plus")}</option>
            <option value="texte">{t("Quoi exactement")}</option>
            {fiche.concerne === "personne" && <option value="personne">{t("Avec qui")}</option>}
          </Liste>
        </Etiquette>
      </fieldset>
      {fige && <p className="text-sm text-on-surface-variant">{t("Où chercher et quoi préciser ne changent plus : cette demande a déjà servi.")}</p>}
      <Etiquette>
        {fiche.concerne === "personne" ? t("Le dire en quelques mots, après un prénom")
          : fiche.source === "image" ? t("Le dire en quelques mots, après « l'image »") : t("Le dire en quelques mots, après « le texte »")}
        <Saisie required maxLength={60} autoComplete="off" value={fiche.libelle} onChange={(e) => changer({ libelle: e.target.value })} placeholder={t("porte un déguisement")} />
      </Etiquette>
    </div>
  );
}
