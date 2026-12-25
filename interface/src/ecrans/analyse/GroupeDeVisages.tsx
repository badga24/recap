import { useState, type FormEvent } from "react";
import { bouton, boutonCadre, boutonDiscret, carte } from "@/bibliotheque/styles";
import { compter, nomComplet } from "@/communs/textes";
import { adresseVisage, travail, type GroupeVisages } from "@/donnees/analyse";
import { api, type Personne } from "@/donnees/evenements";
import { useAction } from "@/donnees/useAction";

type Props = { evenement: number; groupe: GroupeVisages; autres: GroupeVisages[]; participants: Personne[]; personnes: Personne[]; apres: () => Promise<void> };

const PREMIERS = 12;
const menu = "rounded-lg border border-outline bg-surface px-4 py-2 text-sm";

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
    if (!prenom) return setMessage("Écris un prénom.");
    void faire(async () => {
      const { id } = await api.creerParticipant(evenement, { prenom, nom: null, accord: null, surnoms: [] });
      await travail.nommer(g.id, id);
    });
  };
  const basculer = (id: number) => setChoisis(choisis.includes(id) ? choisis.filter((x) => x !== id) : [...choisis, id]);

  return (
    <li className={carte}>
      <p className="font-medium">
        {nom ?? (g.ignoree ? "Ignoré" : "Qui est-ce ?")}
        <span className="ml-2 text-sm font-normal text-on-surface-variant">{compter(g.nb_fichiers, "fichier")}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {g.visages.slice(0, tous ? undefined : PREMIERS).map((v, n) => (
          <button key={v.id} onClick={() => basculer(v.id)} aria-pressed={choisis.includes(v.id)} aria-label={`Visage ${n + 1}`} className={`overflow-hidden rounded-lg border-2 ${choisis.includes(v.id) ? "border-primary" : "border-transparent"}`}>
            <img src={adresseVisage(v.id)} alt="" loading="lazy" className="size-16 bg-surface-container object-cover" />
          </button>
        ))}
        {!tous && g.visages.length > PREMIERS && <button onClick={() => setTous(true)} className={boutonDiscret}>+ {g.visages.length - PREMIERS}</button>}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {choisis.length > 0 ? (
          <>
            <button disabled={enCours || choisis.length === g.visages.length} onClick={() => faire(() => travail.separer(choisis))} className={boutonCadre}>
              Séparer : ce n'est pas la même personne
            </button>
            <button onClick={() => setChoisis([])} className={boutonDiscret}>Annuler</button>
          </>
        ) : g.ignoree ? (
          <button disabled={enCours} onClick={() => faire(() => travail.ignorer(g.id, false))} className={boutonCadre}>Ne plus ignorer</button>
        ) : (
          <>
            {g.supposition !== null && (
              <button disabled={enCours} onClick={() => faire(() => travail.nommer(g.id, g.supposition))} className={bouton}>C'est {connus.get(g.supposition)}</button>
            )}
            <select aria-label="Nom de cette personne" value={g.personne_id ?? ""} disabled={enCours} onChange={(e) => choisir(e.target.value)} className={menu}>
              <option value="">{nom ? "Retirer le nom" : "Choisir un nom…"}</option>
              <option value="nouvelle">Quelqu'un de nouveau…</option>
              {participants.length > 0 && <optgroup label="Dans cet événement">{participants.map((p) => <option key={p.id} value={p.id}>{nomComplet(p)}</option>)}</optgroup>}
              {ailleurs.length > 0 && <optgroup label="Déjà dans Recap">{ailleurs.map((p) => <option key={p.id} value={p.id}>{nomComplet(p)}</option>)}</optgroup>}
            </select>
            {!nom && autres.length > 0 && (
              <select aria-label="Réunir avec un autre groupe" value="" disabled={enCours} onChange={(e) => faire(() => travail.fusionner(Number(e.target.value), g.id))} className={menu}>
                <option value="" disabled>Réunir avec…</option>
                {autres.map((o, n) => <option key={o.id} value={o.id}>{o.personne_id ? connus.get(o.personne_id) : `Groupe sans nom ${n + 1} (${compter(o.nb_fichiers, "fichier")})`}</option>)}
              </select>
            )}
            {!nom && <button disabled={enCours} onClick={() => faire(() => travail.ignorer(g.id, true))} className={boutonDiscret}>Ignorer cet inconnu</button>}
          </>
        )}
      </div>
      {nouvelle && (
        <form onSubmit={creer} className="mt-3 flex items-end gap-2">
          <label className="block grow text-sm">Prénom<input name="prenom" autoFocus maxLength={60} autoComplete="off" className="mt-1 w-full rounded-lg border border-outline bg-surface px-4 py-2" /></label>
          <button disabled={enCours} className={bouton}>Ajouter</button>
        </form>
      )}
      <p role="status" className="text-sm text-error">{message}</p>
    </li>
  );
}
