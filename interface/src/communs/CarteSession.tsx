import { Avancement } from "@/bibliotheque/Avancement";
import { Copier } from "@/bibliotheque/Copier";
import { boutonDiscret, carte } from "@/bibliotheque/styles";
import { travail, type Moteur, type Session } from "@/donnees/analyse";
import { useAction } from "@/donnees/useAction";
import { compter } from "./textes";

const ETATS = { en_cours: "En cours", pause: "En pause", arretee: "Arrêtée", terminee: "Terminée" };
const TYPES = { lier: "Analyse", raconter: "Histoires", mettre_en_scene: "Mise en scène", deduire_marque: "Signature", decorer: "Décors" };

type Props = { session: Session; noms?: Map<string, string>; moteurs?: Moteur[]; lien?: string; apres: () => Promise<void> };

export function CarteSession({ session: s, noms, moteurs = [], lien, apres }: Props) {
  const { message, enCours, agir } = useAction();
  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    await apres();
  });
  const active = s.etat === "en_cours" || s.etat === "pause";
  const titre = noms && s.familles.length > 0 ? s.familles.map((f) => noms.get(f) ?? f).join(", ") : TYPES[s.type];
  const relais = moteurs.filter((m) => m.pret && m.nom !== s.moteur && s.familles.every((f) => f in m.travaux));

  return (
    <li className={`${carte} ${s.ecartee ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium">{lien ? <a href={lien} className="hover:underline">{titre}</a> : titre}</p>
          <p className="text-sm text-on-surface-variant">
            {s.moteur}{s.modele && ` · ${s.modele}`} · {s.ecartee ? "Écartée" : ETATS[s.etat]}
            {s.total > 0 && ` · ${s.faites} sur ${s.total}`}
            {s.echouees > 0 && ` · ${compter(s.echouees, "échec")}`}
          </p>
        </div>
      </div>
      {active && s.total > 0 && <div className="mt-3"><Avancement part={s.faites / s.total} nom={titre} /></div>}
      {s.genre === "mcp" && s.etat === "en_cours" && (
        <div className="mt-2">
          <Copier nom={`À dire à ${s.moteur}`} texte={`Continue la session ${s.id} de Recap.`} />
          <p className="mt-2 text-sm text-on-surface-variant">Garde l'ordinateur allumé et sorti de veille. Si ça coupe, rien n'est perdu : la session reprendra.</p>
        </div>
      )}
      {s.erreur && <p className="mt-2 text-sm text-error wrap-anywhere">{s.erreur}</p>}
      <div className="-mx-2 mt-1 flex flex-wrap items-center">
        {s.etat === "en_cours" && <button disabled={enCours} onClick={() => faire(() => travail.changer(s.id, "pause"))} className={boutonDiscret}>Mettre en pause</button>}
        {s.etat === "pause" && <button disabled={enCours} onClick={() => faire(() => travail.changer(s.id, "reprendre"))} className={boutonDiscret}>Reprendre</button>}
        {active && <button disabled={enCours} onClick={() => faire(() => travail.changer(s.id, "arreter"))} className={boutonDiscret}>Arrêter</button>}
        {active && s.type === "lier" && relais.length > 0 && (
          <select
            aria-label="Confier le reste à un autre modèle"
            value=""
            disabled={enCours}
            onChange={(e) => faire(() => travail.confier(s.id, Number(e.target.value)))}
            className="rounded-full bg-transparent px-2 py-2 text-sm text-on-surface-variant hover:bg-on-surface/8"
          >
            <option value="" disabled>Confier le reste à…</option>
            {relais.map((m) => <option key={m.id} value={m.id}>{m.nom}{m.en_ligne ? " (en ligne)" : ""}</option>)}
          </select>
        )}
        {!active && s.type === "lier" && !s.familles.includes("visages") && s.faites > 0 && (
          <button disabled={enCours} onClick={() => faire(() => travail.changer(s.id, s.ecartee ? "reintegrer" : "ecarter"))} className={boutonDiscret}>
            {s.ecartee ? "Reprendre ses résultats" : "Écarter ses résultats"}
          </button>
        )}
      </div>
      <p role="status" className="text-sm text-error">{message}</p>
    </li>
  );
}
