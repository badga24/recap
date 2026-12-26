import type { FormEvent } from "react";
import { api, type Consigne, type Personne } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Liste, Saisie } from "@/bibliotheque/Champs";
import { classes } from "@/bibliotheque/en";
import { useNaissances } from "@/bibliotheque/mouvement";
import { nomComplet } from "@/communs/textes";
import { t } from "@/langues";

const GENRES: Record<Consigne["type"], string> = { eviter: t("À éviter"), habitude: t("Habitude du groupe"), info: t("Bon à savoir") };

type Props = { evenement: number; consignes: Consigne[]; participants: Personne[]; apres: () => Promise<void> };

/** Passe avant le ton choisi : ce que l'histoire ne doit pas dire, ou doit savoir. */
export function Consignes({ evenement, consignes, participants, apres }: Props) {
  const naissance = useNaissances(consignes.map((c) => c.id));
  const { message, enCours, agir } = useAction();

  const ajouter = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const formulaire = evt.currentTarget;
    const lu = new FormData(formulaire);
    const texte = String(lu.get("texte") ?? "").trim();
    if (!texte) return;
    if (await agir(async () => {
      await api.creerConsigne(evenement, {
        type: lu.get("type") as Consigne["type"], texte, personne_id: Number(lu.get("personne")) || null });
      await apres();
    })) formulaire.reset();
  };

  return (
    <section aria-labelledby="consignes">
      <h3 id="consignes" className="text-lg titre">{t("À savoir avant de raconter")}</h3>
      <p className="mt-1 text-sm text-on-surface-variant">{t("Un sujet à éviter, une habitude du groupe. L'histoire en tiendra compte avant tout le reste.")}</p>
      <ul className="mt-3 space-y-2">
        {consignes.map((c) => {
          const qui = participants.find((p) => p.id === c.personne_id);
          const { className, style } = naissance(c.id);
          return (
            <li key={c.id} style={style} className={classes("flex items-start justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-4 py-3 text-sm", className)}>
              <span className="wrap-anywhere"><span className="text-on-surface-variant">{t("{libelle} :", { libelle: GENRES[c.type] + (qui ? `, ${nomComplet(qui)}` : "") })} </span>{c.texte}</span>
              <button
                disabled={enCours}
                onClick={() => agir(async () => {
                  await api.supprimerConsigne(c.id);
                  await apres();
                })}
                aria-label={t("Retirer « {texte} »", { texte: c.texte })}
                className="text-on-surface-variant hover:text-on-surface hover:underline"
              >
                {t("Retirer")}
              </button>
            </li>
          );
        })}
      </ul>
      <form onSubmit={ajouter} className="mt-3 flex flex-wrap items-end gap-2">
        <Liste name="type" aria-label={t("Genre")} className="sm:w-auto">
          {Object.entries(GENRES).map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
        </Liste>
        <Liste name="personne" aria-label={t("Qui")} className="sm:w-auto">
          <option value="">{t("Tout le monde")}</option>
          {participants.map((p) => <option key={p.id} value={p.id}>{nomComplet(p)}</option>)}
        </Liste>
        <Saisie name="texte" aria-label={t("Consigne")} maxLength={500} placeholder={t("Ne pas parler du retard")} autoComplete="off" className="min-w-48 flex-1" />
        <Bouton disabled={enCours}>{t("Ajouter")}</Bouton>
      </form>
      <p role="status" className="text-sm text-error">{message}</p>
    </section>
  );
}
