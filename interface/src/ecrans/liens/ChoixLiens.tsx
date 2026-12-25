import { useState, type FormEvent } from "react";
import { bouton, champ, pastille, pastilleCochee, pastilleOuverte } from "@/bibliotheque/styles";
import type { Famille, FicheLien, Lien, TypeLien } from "@/donnees/evenements";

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

  const cliquer = (t: TypeLien) => {
    if (t.precise !== "rien") return setOuvert(t.id === ouvert ? undefined : t.id);
    const deja = liens.find((l) => l.type === t.id);
    void (deja ? retirer(deja) : ajouter({ type: t.id }));
  };

  const preciser = async (evt: FormEvent<HTMLFormElement>, t: TypeLien) => {
    evt.preventDefault();
    const formulaire = evt.currentTarget;
    const texte = String(new FormData(formulaire).get("texte") ?? "").trim();
    if (texte && (await ajouter({ type: t.id, texte }))) formulaire.reset();
  };

  return familles.map((f) => {
    const precision = f.types.find((t) => t.id === ouvert);
    return (
      <fieldset key={f.id} className="mt-4">
        <legend className="text-sm text-on-surface-variant">{f.nom}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {f.types.map((t) => {
            const siens = liens.filter((l) => l.type === t.id);
            const etat = t.precise === "rien" ? { "aria-pressed": siens.length > 0 } : { "aria-expanded": t.id === ouvert };
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => cliquer(t)}
                {...etat}
                className={siens.length > 0 ? pastilleCochee : t.id === ouvert ? pastilleOuverte : pastille}
              >
                {t.libelle}{t.precise !== "rien" && "…"}
              </button>
            );
          })}
        </div>

        {f.types.flatMap((t) => (t.precise === "texte" ? liens.filter((l) => l.type === t.id).map((l) => (
          <p key={l.id} className="mt-2 flex items-center gap-2 text-sm">
            <span className="wrap-anywhere">{t.libelle} : {l.texte}</span>
            <button
              type="button"
              disabled={enCours}
              onClick={() => retirer(l)}
              aria-label={`Retirer « ${t.libelle} : ${l.texte} »`}
              className="rounded px-1 text-on-surface-variant hover:text-on-surface hover:underline"
            >
              Retirer
            </button>
          </p>
        )) : []))}

        {f.types.flatMap((t) => {
          const avec = t.precise === "personne" ? liens.filter((l) => l.type === t.id) : [];
          if (avec.length === 0 || t.id === ouvert) return [];
          const noms = avec.map((l) => autres.find((a) => a.id === l.autre)?.nom).join(", ");
          return [<p key={t.id} className="mt-2 text-sm wrap-anywhere">{t.libelle} : {noms}</p>];
        })}

        {precision?.precise === "personne" && (
          <div role="group" aria-label={precision.libelle} className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-surface-container p-3">
            <span className="text-sm">{precision.libelle} :</span>
            {autres.length === 0 && <span className="text-sm text-on-surface-variant">personne d'autre dans l'événement</span>}
            {autres.map((a) => {
              const deja = liens.find((l) => l.type === precision.id && l.autre === a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={deja !== undefined}
                  onClick={() => (deja ? retirer(deja) : ajouter({ type: precision.id, autre: a.id }))}
                  className={deja ? pastilleCochee : pastille}
                >
                  {a.nom}
                </button>
              );
            })}
          </div>
        )}

        {precision?.precise === "texte" && (
          <form key={precision.id} onSubmit={(e) => preciser(e, precision)} className="mt-2 flex items-end gap-2 rounded-lg bg-surface-container p-3">
            <label className="block grow text-sm">
              {precision.libelle}{precision.id === "a_dit" && ", mot pour mot"}
              <input name="texte" autoFocus maxLength={precision.id === "a_dit" ? 300 : 80} autoComplete="off" className={champ} />
            </label>
            <button disabled={enCours} className={bouton}>Ajouter</button>
          </form>
        )}
      </fieldset>
    );
  });
}
