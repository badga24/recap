import { useMemo, useRef, useState } from "react";
import type { Session } from "@/api/analyse";
import { recits } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { REGLAGES, studio, type Marque, type MarqueGardee } from "@/api/visuels";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Saisie } from "@/bibliotheque/Champs";
import { aQui, type Choix } from "@/communs/modeles";
import { palette } from "@/communs/palette";
import { t } from "@/langues";
import { Ambiance } from "./Ambiance";
import { sansFondFixe } from "./choix";
import { Couleurs } from "./Couleurs";
import { FenetreModeles } from "./FenetreModeles";
import { MiseEnScene } from "./MiseEnScene";
import { Motifs } from "./Motifs";
import { ReglagesMarque } from "./ReglagesMarque";
import type { Remplacement } from "./Remplace";

type Props = {
  depart: MarqueGardee;
  nomPropose: string;
  signature: number | null;
  modeles: Marque[];
  ias: Choix[];
  dessinateurs: Choix[];
  sessions: Session[];
  possibles: Record<string, string[]>;
  recharger: () => Promise<void>;
};

const enumerer = (noms: string[]) => noms.map((n) => REGLAGES[n]![0].toLowerCase()).join(", ");

/** Une seule page : d'où on part, puis ce qu'on retouche. Enregistrer reste à l'écran quand on descend. */
export function Edition({ depart: { motifs, motifs_voulus, ...depart }, nomPropose, signature, modeles, ias, dessinateurs, sessions, possibles, recharger }: Props) {
  const [m, setM] = useState(() => (depart.fourni ? { ...depart, nom: nomPropose } : depart));
  const [remplacement, setRemplacement] = useState<Remplacement>();
  const [choixModele, setChoixModele] = useState(false);
  const [questions, setQuestions] = useState<string[]>([]);
  const { message, setMessage, enCours, agir } = useAction();
  const { message: refus, enCours: enDemande, agir: demanderUneFois } = useAction();
  const actuelle = useRef(m);
  actuelle.current = m;

  const { couleurs, reglages, roles_imposes } = m;
  const roles = useMemo(() => palette({ couleurs, reglages, roles_imposes }), [couleurs, reglages, roles_imposes]);
  const changee = depart.fourni || JSON.stringify(m) !== JSON.stringify(depart);

  /** Une retouche. On ne peut plus annuler ce qui l'a précédée : ça l'effacerait. */
  const modifier = (x: Partial<Marque>) => {
    setM((avant) => ({ ...avant, ...x }));
    setRemplacement(undefined);
  };
  const annuler = () => {
    if (remplacement) setM((avant) => ({ ...avant, ...remplacement.avant }));
    setRemplacement(undefined);
  };

  const partirDe = ({ id: _, nom, fourni: __, ...contenu }: Marque) => {
    const { id: ___, nom: ____, fourni: _____, ...avant } = m;
    setM((x) => ({ ...x, ...contenu }));
    setRemplacement({ texte: t("Tout est rempli avec le modèle « {nom} ».", { nom }), avant });
    setQuestions([]);
  };
  /** Corriger le texte laisse annuler ce que l'IA a changé : elle n'y touche pas. Un modèle, lui, l'a remplacé. */
  const ecrire = (texte: string) => {
    setM((x) => ({ ...x, texte }));
    if (remplacement?.avant.texte !== undefined) setRemplacement(undefined);
  };

  /** Ce que le créateur a choisi lui-même est gardé, sauf s'il demande de tout revoir. */
  const demander = (modele: Choix, toutRevoir = false) => demanderUneFois(async () => {
    const revus = toutRevoir ? m.verrouilles : [];
    const choisis = (x: Marque) => Object.fromEntries(x.verrouilles.filter((n) => !revus.includes(n)).map((n) => [n, x.reglages[n]!]));
    const r = await studio.deduire({ texte: m.texte, couleurs, verrouilles: choisis(m), ...aQui(modele) });
    // La réponse peut prendre du temps : ce qu'il a choisi entre-temps est gardé aussi.
    const avant = actuelle.current;
    const gardes = choisis(avant);
    const nouveaux = { ...r.reglages, ...gardes };
    const colore = avant.couleurs.length === 0 && r.couleurs_suggerees.length > 0;
    const changes = Object.keys(REGLAGES).filter((n) => nouveaux[n] !== avant.reglages[n]);
    const misEnScene = (["univers", "consigne_decors", "interdits"] as const).some((n) => JSON.stringify(r[n]) !== JSON.stringify(avant[n]));
    const quoi = [colore && t("couleurs"), misEnScene && t("mise en scène"), enumerer(changes)].filter(Boolean).join(", ");
    setM({
      ...avant, reglages: nouveaux, origines: r.origines, verrouilles: Object.keys(gardes),
      univers: r.univers, consigne_decors: r.consigne_decors, interdits: r.interdits, ...(colore && { couleurs: r.couleurs_suggerees }),
      ...(changes.includes("mode") && { roles_imposes: sansFondFixe(avant.roles_imposes) }),
    });
    setQuestions(r.questions);
    setRemplacement({
      texte: quoi ? t("L'IA a changé : {quoi}.", { quoi }) : t("L'IA n'a changé aucun réglage."),
      gardes: enumerer(Object.keys(gardes)),
      avant: {
        reglages: avant.reglages, origines: avant.origines, verrouilles: avant.verrouilles, couleurs: avant.couleurs, roles_imposes: avant.roles_imposes,
        univers: avant.univers, consigne_decors: avant.consigne_decors, interdits: avant.interdits,
      },
    });
  });

  /** Sans les espaces en trop, comme le serveur la garde : une fois enregistrée, rien ne semble encore à enregistrer. */
  const propre = (): Marque => ({ ...m, nom: m.nom.trim(), texte: m.texte.trim(), interdits: m.interdits.map((x) => x.trim()).filter(Boolean) });
  const ajouter = async (nom: string) => {
    const { id: _, fourni: __, ...contenu } = propre();
    const { id } = await studio.ajouterMarque({ ...contenu, nom, motifs_de: depart.id });
    await recharger();
    location.hash = `#/marques/${id}`;
  };
  const garder = async () => {
    const envoyee = propre();
    const { id, fourni: _, ...contenu } = envoyee;
    await studio.modifierMarque(id, contenu);
    setM((x) => (x === m ? envoyee : x));
    setRemplacement(undefined);
  };
  const enregistrer = () => agir(async () => {
    if (depart.fourni) return ajouter(m.nom.trim());
    await garder();
    await recharger();
  });
  const signer = () => agir(async () => {
    if (changee) await garder();
    await studio.signer(depart.id);
    await recharger();
  });
  const supprimer = () => confirm(t("Supprimer la signature « {nom} » ? Les visuels déjà faits ne changent pas.", { nom: depart.nom })) && agir(async () => {
    await recits.supprimerGuide(depart.id);
    location.hash = "#/reglages/signature";
  });

  const etat = depart.fourni ? t("Pas encore enregistrée")
    : changee ? t("Modifications pas encore enregistrées")
    : depart.id === signature ? t("Enregistrée. Tes nouveaux récaps la portent.")
    : t("Enregistrée. Tes nouveaux récaps en portent une autre.");

  return (
    <>
      <div className="sticky top-0 z-10 mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-surface py-3">
        <div className="min-w-0">
          <h2 className="text-2xl titre wrap-anywhere">{m.nom.trim() || t("Ta signature")}</h2>
          <p role="status" className="text-sm text-on-surface-variant">{etat}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!depart.fourni && depart.id !== signature && <Bouton disabled={enCours || !m.nom.trim()} onClick={signer} genre="cadre">{t("En faire ma signature")}</Bouton>}
          <Bouton disabled={enCours || !changee || !m.nom.trim()} onClick={enregistrer}>{t("Enregistrer")}</Bouton>
        </div>
        {message && <p role="alert" className="w-full text-sm text-error wrap-anywhere">{message}</p>}
      </div>

      <div className="mt-2 space-y-4">
        <Ambiance
          texte={m.texte}
          ecrire={ecrire} voirModeles={() => setChoixModele(true)}
          modeles={ias} demander={demander} enCours={enDemande} refus={refus} questions={questions} remplacement={remplacement} annuler={annuler}
        />
        <MiseEnScene marque={m} modifier={modifier} />
        <Couleurs marque={m} roles={roles} possibles={possibles} modifier={modifier} dire={setMessage} />
        <Motifs
          marque={m} id={depart.fourni ? null : depart.id} motifs={motifs} voulusAvant={motifs_voulus} roles={roles} ias={dessinateurs} sessions={sessions}
          modifier={modifier} garder={async () => { if (changee) await garder(); }} recharger={recharger}
        />
        <ReglagesMarque marque={m} id={depart.id} motifs={motifs.map((x) => x.id).join()} roles={roles} possibles={possibles} modifier={modifier} />
        <Carte>
          <Etiquette>{t("Nom de la signature")}<Saisie value={m.nom} maxLength={60} onChange={(e) => modifier({ nom: e.target.value })} /></Etiquette>
          {!depart.fourni && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Bouton disabled={enCours} onClick={() => agir(() => ajouter(t("{nom} (copie)", { nom: (m.nom.trim() || depart.nom).slice(0, 52) })))} genre="cadre">{t("Dupliquer")}</Bouton>
              <Bouton disabled={enCours} onClick={supprimer} genre="discret">{t("Supprimer")}</Bouton>
            </div>
          )}
        </Carte>
      </div>
      {choixModele && <FenetreModeles marque={m} modeles={modeles} choisir={partirDe} fermer={() => setChoixModele(false)} />}
    </>
  );
}
