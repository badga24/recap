import { useState, type FormEvent } from "react";
import { adresseVisage, travail, type GroupeVisages } from "@/api/analyse";
import { api, type Personne } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Liste } from "@/bibliotheque/Champs";
import { Coche } from "@/bibliotheque/Coche";
import { nomComplet } from "@/communs/textes";
import { compter, t } from "@/langues";

type Props = { evenement: number; groupe: GroupeVisages; autres: GroupeVisages[]; participants: Personne[]; personnes: Personne[]; apres: () => Promise<void> };

const PREMIERS = 12;

export function GroupeDeVisages({ evenement, groupe: g, autres, participants, personnes, apres }: Props) {
  const [choisis, setChoisis] = useState<number[]>([]);
  const [tous, setTous] = useState(false);
  const [nouvelle, setNouvelle] = useState(false);
  const { message, setMessage, enCours, agir } = useAction();
  const connus = new Map(personnes.map((p) => [p.id, nomComplet(p)]));
  const nom = g.personne_id === null ? null : connus.get(g.personne_id);
  const ailleurs = personnes.filter((p) => !participants.some((q) => q.id === p.id));

  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    setChoisis([]);
    setNouvelle(false);
    await apres();
  });
  const choisir = (valeur: string) => (valeur === "nouvelle" ? setNouvelle(true) : void faire(() => travail.nommer(g.id, valeur ? Number(valeur) : null)));
  const creer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const prenom = String(new FormData(evt.currentTarget).get("prenom") ?? "").trim();
    if (!prenom) return setMessage(t("Écris un prénom."));
    void faire(async () => {
      const { id } = await api.creerParticipant(evenement, { prenom, nom: null, accord: null, surnoms: [] });
      await travail.nommer(g.id, id);
    });
  };
  const basculer = (id: number) => setChoisis(choisis.includes(id) ? choisis.filter((x) => x !== id) : [...choisis, id]);

  return (
    <Carte en="li">
      <p className="font-medium">
        {nom ?? (g.ignoree ? t("Ignoré") : t("Qui est-ce ?"))} <Coche faite={g.personne_id !== null} />
        <span className="ml-2 text-sm font-normal text-on-surface-variant">{compter(g.nb_fichiers, "fichier")}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {g.visages.slice(0, tous ? undefined : PREMIERS).map((v, n) => (
          <button key={v.id} onClick={() => basculer(v.id)} aria-pressed={choisis.includes(v.id)} aria-label={t("Visage {n}", { n: n + 1 })} className={`overflow-hidden rounded-lg border-2 ${choisis.includes(v.id) ? "border-primary" : "border-transparent"}`}>
            <img src={adresseVisage(v.id)} alt="" loading="lazy" className="size-16 bg-surface-container object-cover" />
          </button>
        ))}
        {!tous && g.visages.length > PREMIERS && <Bouton onClick={() => setTous(true)} genre="discret">+ {g.visages.length - PREMIERS}</Bouton>}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {choisis.length > 0 ? (
          <>
            <Bouton disabled={enCours || choisis.length === g.visages.length} onClick={() => faire(() => travail.separer(choisis))} genre="cadre">
              {t("Séparer : ce n'est pas la même personne")}
            </Bouton>
            <Bouton onClick={() => setChoisis([])} genre="discret">{t("Annuler")}</Bouton>
          </>
        ) : g.ignoree ? (
          <Bouton disabled={enCours} onClick={() => faire(() => travail.ignorer(g.id, false))} genre="cadre">{t("Ne plus ignorer")}</Bouton>
        ) : (
          <>
            {g.supposition !== null && (
              <Bouton disabled={enCours} onClick={() => faire(() => travail.nommer(g.id, g.supposition))}>{t("C'est {nom}", { nom: connus.get(g.supposition) ?? "" })}</Bouton>
            )}
            <Liste genre="petite" aria-label={t("Nom de cette personne")} value={g.personne_id ?? ""} disabled={enCours} onChange={(e) => choisir(e.target.value)}>
              <option value="">{nom ? t("Retirer le nom") : t("Choisir un nom…")}</option>
              <option value="nouvelle">{t("Quelqu'un de nouveau…")}</option>
              {participants.length> 0 && <optgroup label={t("Dans cet événement")}>{participants.map((p) => <option key={p.id} value={p.id}>{nomComplet(p)}</option>)}</optgroup>}
              {ailleurs.length> 0 && <optgroup label={t("Déjà dans Recap")}>{ailleurs.map((p) => <option key={p.id} value={p.id}>{nomComplet(p)}</option>)}</optgroup>}
            </Liste>
            {!nom && autres.length > 0 && (
              <Liste genre="petite" aria-label={t("Réunir avec un autre groupe")} value="" disabled={enCours} onChange={(e) => faire(() => travail.fusionner(Number(e.target.value), g.id))}>
                <option value="" disabled>{t("Réunir avec…")}</option>
                {autres.map((o, n) => <option key={o.id} value={o.id}>{o.personne_id ? connus.get(o.personne_id) : t("Groupe sans nom {n} ({fichiers})", { n: n + 1, fichiers: compter(o.nb_fichiers, "fichier") })}</option>)}
              </Liste>
            )}
            {!nom && <Bouton disabled={enCours} onClick={() => faire(() => travail.ignorer(g.id, true))} genre="discret">{t("Ignorer cet inconnu")}</Bouton>}
          </>
        )}
      </div>
      {nouvelle && (
        <form onSubmit={creer} className="mt-3 flex items-end gap-2">
          <Etiquette className="grow">{t("Prénom")}<input name="prenom" autoFocus maxLength={60} autoComplete="off" className="mt-1 w-full rounded-lg border border-outline bg-surface px-4 py-2" /></Etiquette>
          <Bouton disabled={enCours}>{t("Ajouter")}</Bouton>
        </form>
      )}
      <p role="status" className="text-sm text-error">{message}</p>
    </Carte>
  );
}
