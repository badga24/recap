import { useState, type FormEvent } from "react";
import type { Famille, FicheLien, Lien, TypeLien } from "@/api/evenements";
import { Bouton } from "@/bibliotheque/Bouton";
import { Etiquette, Saisie } from "@/bibliotheque/Champs";
import { Pastille } from "@/bibliotheque/Pastille";
import { t } from "@/langues";

type Props = {
  familles: Famille[];
  liens: Lien[]; // ceux du sujet choisi
  autres: { id: number; nom: string }[];
  enCours: boolean;
  ajouter: (l: Omit<FicheLien, "personne">) => Promise<boolean>;
  retirer: (l: Lien) => Promise<boolean>;
};

/** Tous les liens possibles. Un clic coche ou décoche ; ceux qui demandent une précision s'ouvrent. */
export function ChoixLiens({ familles, liens, autres, enCours, ajouter, retirer }: Props) {
  const [ouvert, setOuvert] = useState<string>();

  const cliquer = (type: TypeLien) => {
    if (type.precise !== "rien") return setOuvert(type.id === ouvert ? undefined : type.id);
    const deja = liens.find((l) => l.type === type.id);
    void (deja ? retirer(deja) : ajouter({ type: type.id }));
  };

  const preciser = async (evt: FormEvent<HTMLFormElement>, type: TypeLien) => {
    evt.preventDefault();
    const formulaire = evt.currentTarget;
    const texte = String(new FormData(formulaire).get("texte") ?? "").trim();
    if (texte && (await ajouter({ type: type.id, texte }))) formulaire.reset();
  };

  return familles.map((f) => {
    const precision = f.types.find((type) => type.id === ouvert);
    return (
      <fieldset key={f.id} className="mt-4">
        <legend className="text-sm text-on-surface-variant">{f.nom}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {f.types.map((type) => {
            const siens = liens.filter((l) => l.type === type.id);
            const etat = type.precise === "rien" ? { "aria-pressed": siens.length > 0 } : { "aria-expanded": type.id === ouvert };
            return (
              <Pastille
                key={type.id}
                type="button"
                onClick={() => cliquer(type)}
                {...etat}
                etat={siens.length > 0 ? "cochee" : type.id === ouvert ? "ouverte" : "libre"}
              >
                {type.libelle}{type.precise !== "rien" && "…"}
              </Pastille>
            );
          })}
        </div>

        {f.types.flatMap((type) => (type.precise === "texte" ? liens.filter((l) => l.type === type.id).map((l) => (
          <p key={l.id} className="mt-2 flex items-center gap-2 text-sm">
            <span className="wrap-anywhere">{t("{libelle} : {precision}", { libelle: type.libelle, precision: l.texte ?? "" })}</span>
            <button
              type="button"
              disabled={enCours}
              onClick={() => retirer(l)}
              aria-label={t("Retirer « {libelle} : {precision} »", { libelle: type.libelle, precision: l.texte ?? "" })}
              className="rounded px-1 text-on-surface-variant hover:text-on-surface hover:underline"
            >
              {t("Retirer")}
            </button>
          </p>
        )) : []))}

        {f.types.flatMap((type) => {
          const avec = type.precise === "personne" ? liens.filter((l) => l.type === type.id) : [];
          if (avec.length === 0 || type.id === ouvert) return [];
          const noms = avec.map((l) => autres.find((a) => a.id === l.autre)?.nom).join(", ");
          return [<p key={type.id} className="mt-2 text-sm wrap-anywhere">{t("{libelle} : {precision}", { libelle: type.libelle, precision: noms })}</p>];
        })}

        {precision?.precise === "personne" && (
          <div role="group" aria-label={precision.libelle} className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-surface-container p-3">
            <span className="text-sm">{t("{libelle} :", { libelle: precision.libelle })}</span>
            {autres.length === 0 && <span className="text-sm text-on-surface-variant">{t("personne d'autre dans l'événement")}</span>}
            {autres.map((a) => {
              const deja = liens.find((l) => l.type === precision.id && l.autre === a.id);
              return (
                <Pastille
                  key={a.id}
                  type="button"
                  aria-pressed={deja !== undefined}
                  onClick={() => (deja ? retirer(deja) : ajouter({ type: precision.id, autre: a.id }))}
                  etat={deja ? "cochee" : "libre"}
                >
                  {a.nom}
                </Pastille>
              );
            })}
          </div>
        )}

        {precision?.precise === "texte" && (
          <form key={precision.id} onSubmit={(e) => preciser(e, precision)} className="mt-2 flex items-end gap-2 rounded-lg bg-surface-container p-3">
            <Etiquette className="grow">
              {precision.libelle}{precision.id === "a_dit" && `, ${t("mot pour mot")}`}
              <Saisie name="texte" autoFocus maxLength={precision.id === "a_dit" ? 300 : 80} autoComplete="off" />
            </Etiquette>
            <Bouton disabled={enCours}>{t("Ajouter")}</Bouton>
          </form>
        )}
      </fieldset>
    );
  });
}
