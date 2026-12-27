import { travail, type Moteur, type Session } from "@/api/analyse";
import { useAction } from "@/api/useAction";
import { Avancement } from "@/bibliotheque/Avancement";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Liste } from "@/bibliotheque/Champs";
import { Copier } from "@/bibliotheque/Copier";
import { compter, t } from "@/langues";
import { OptionsModeles } from "./ChoixModele";
import { aQui, enChoix, libelleDe } from "./modeles";

const ETATS = { en_cours: t("En cours"), pause: t("En pause"), arretee: t("Arrêtée"), terminee: t("Terminée") };
const TYPES = { lier: t("Analyse"), raconter: t("Histoires"), mettre_en_scene: t("Mise en scène"), deduire_marque: t("Signature"), decorer: t("Décors"), dessiner_motifs: t("Motifs"), ecrire_scene: t("Scène sur mesure"), decrire_lien: t("Repérer autre chose"), essayer_photos: t("Repérer autre chose"), essayer_textes: t("Repérer autre chose") };

type Props = { session: Session; noms?: Map<string, string>; moteurs?: Moteur[]; lien?: string; apres: () => Promise<void> };

export function CarteSession({ session: s, noms, moteurs = [], lien, apres }: Props) {
  const { message, enCours, agir } = useAction();
  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    await apres();
  });
  const active = s.etat === "en_cours" || s.etat === "pause";
  const titre = noms && s.familles.length > 0 ? s.familles.map((f) => noms.get(f) ?? f).join(", ") : TYPES[s.type];
  const relais = enChoix(moteurs).filter((c) => c.moteur.pret && (c.moteur.nom !== s.moteur || c.modele !== s.modele) && s.familles.every((f) => c.travaux.includes(f)));

  return (
    <Carte en="li" className={s.ecartee ? "opacity-60" : undefined}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium">{lien ? <a href={lien} className="hover:underline">{titre}</a> : titre}</p>
          <p className="text-sm text-on-surface-variant">
            {s.moteur}{s.modele && ` · ${libelleDe(moteurs, s.moteur, s.modele)}`} · {s.ecartee ? t("Écartée") : ETATS[s.etat]}
            {s.total > 0 && ` · ${t("{n} sur {total}", { n: s.faites, total: s.total })}`}
            {s.echouees > 0 && ` · ${compter(s.echouees, "échec")}`}
          </p>
        </div>
      </div>
      {active && s.total > 0 && <div className="mt-3"><Avancement part={s.faites / s.total} nom={titre} /></div>}
      {s.genre === "mcp" && s.etat === "en_cours" && (
        <div className="mt-2">
          <Copier nom={t("À dire à {moteur}", { moteur: s.moteur })} texte={t("Continue la session {id} de Recap.", { id: s.id })} />
          <p className="mt-2 text-sm text-on-surface-variant">{t("Garde l'ordinateur allumé et sorti de veille. Si ça coupe, rien n'est perdu : la session reprendra.")}</p>
        </div>
      )}
      {s.erreur && <p className="mt-2 text-sm text-error wrap-anywhere">{s.erreur}</p>}
      <div className="-mx-2 mt-1 flex flex-wrap items-center">
        {s.etat === "en_cours" && <Bouton disabled={enCours} onClick={() => faire(() => travail.changer(s.id, "pause"))} genre="discret">{t("Mettre en pause")}</Bouton>}
        {s.etat === "pause" && <Bouton disabled={enCours} onClick={() => faire(() => travail.changer(s.id, "reprendre"))} genre="discret">{t("Reprendre")}</Bouton>}
        {active && <Bouton disabled={enCours} onClick={() => faire(() => travail.changer(s.id, "arreter"))} genre="discret">{t("Arrêter")}</Bouton>}
        {active && s.type === "lier" && relais.length > 0 && (
          <Liste
            genre="discrete"
            aria-label={t("Confier le reste à un autre modèle")}
            value=""
            disabled={enCours}
            onChange={(e) => faire(() => travail.confier(s.id, aQui(relais.find((c) => c.cle === e.target.value)!)))}
          >
            <option value="" disabled>{t("Confier le reste à…")}</option>
            <OptionsModeles choix={relais} />
          </Liste>
        )}
        {!active && s.type === "lier" && !s.familles.includes("visages") && s.faites > 0 && (
          <Bouton disabled={enCours} onClick={() => faire(() => travail.changer(s.id, s.ecartee ? "reintegrer" : "ecarter"))} genre="discret">
            {s.ecartee ? t("Reprendre ses résultats") : t("Écarter ses résultats")}
          </Bouton>
        )}
      </div>
      <p role="status" className="text-sm text-error">{message}</p>
    </Carte>
  );
}
