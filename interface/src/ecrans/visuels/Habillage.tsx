import { useState, type FormEvent } from "react";
import { useAction } from "@/api/useAction";
import { studio, type MarqueGardee, type Musique, type Visuel } from "@/api/visuels";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { IconeRefaire } from "@/bibliotheque/Icones";
import { aQui, parDefaut, type Choix } from "@/communs/modeles";
import { palette } from "@/communs/palette";
import { t } from "@/langues";
import { ChoixAllure } from "./ChoixAllure";
import { ChoixMiseEnScene } from "./ChoixMiseEnScene";
import { ChoixMusique } from "./ChoixMusique";

type Props = {
  recap: number;
  personne: number | null;
  /** Celui qu'on change. Sans lui, on crée le premier. */
  visuel?: Visuel;
  marques: MarqueGardee[];
  signature: number | null;
  musiques: Musique[];
  modeles: Choix[];
  apres: (id?: number) => Promise<void>;
  recharger: () => Promise<void>;
  /** Refaire les scènes, demandé par le bouton en haut de l'écran. La fenêtre est ici : elle part de l'allure et de la musique affichées. */
  refaire?: boolean;
  fermerRefaire?: () => void;
};

/** L'allure, la musique et la mise en scène. Pour un premier visuel, tout d'un coup ; ensuite, l'habillage se change sans toucher aux scènes. */
export function Habillage({ recap, personne, visuel: v, marques, signature, musiques, modeles: tous, apres, recharger, refaire = false, fermerRefaire = () => undefined }: Props) {
  const modeles = tous.filter((c) => c.travaux.includes("mettre_en_scene"));
  const [allure, setAllure] = useState(marques.find((m) => m.id === v?.marque.id)?.id ?? signature ?? marques[0]!.id);
  const [musique, setMusique] = useState(v ? v.musique ?? "" : musiques[0]?.id ?? "");
  const [parIA, setParIA] = useState(false);
  const [cle, setCle] = useState(() => parDefaut(modeles, "mettre_en_scene"));
  const { message, setMessage, enCours, agir } = useAction();
  const choisi = modeles.find((c) => c.cle === cle);
  const marque = marques.find((m) => m.id === allure)!;
  // Une signature retouchée depuis se change aussi : le visuel garde celle du jour où il a été fait.
  const retouchee = v?.marque.id === marque.id && JSON.stringify(Object.entries(v.marque.reglages).sort()) !== JSON.stringify(Object.entries(marque.reglages).sort());
  const change = v && (v.marque.id !== marque.id || (v.musique ?? "") !== musique || retouchee || Object.entries(palette(marque)).some(([r, c]) => c.toLowerCase() !== v.marque.roles[r as keyof Visuel["marque"]["roles"]]?.toLowerCase()));

  const demande = { marque_id: marque.id, roles: palette(marque), musique: musique || null, personne_id: personne };
  const creer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    if (parIA && !choisi) return setMessage(t("Choisis un modèle."));
    const indications = String(new FormData(evt.currentTarget).get("indications") ?? "").trim() || null;
    void agir(async () => {
      const { id } = await studio.creer(recap, { ...demande, ...(parIA && choisi && { ...aQui(choisi), indications, ...(v && { depuis: v.id }) }) });
      fermerRefaire();
      await apres(id);
    });
  };
  const rhabiller = () => agir(async () => {
    const { id } = await studio.creer(recap, { ...demande, depuis: v!.id });
    await apres(id);
  });

  const choix = (
    <>
      <ChoixAllure marques={marques} signature={signature} choisie={allure} choisir={setAllure} />
      <ChoixMusique musiques={musiques} choisie={musique} choisir={setMusique} recharger={recharger} />
    </>
  );
  const scene = <ChoixMiseEnScene modeles={modeles} parIA={parIA} changer={setParIA} choisi={choisi} choisir={setCle} />;
  const refus = <p role="status" className="text-sm text-error">{message}</p>;

  if (!v) {
    return (
      <Carte en="form" onSubmit={creer} className="mt-6 space-y-6">
        {choix}
        {scene}
        <div className="flex flex-wrap items-center gap-3">
          <Bouton disabled={enCours}>{enCours ? t("Un instant…") : t("Mettre en images")}</Bouton>
          {refus}
        </div>
      </Carte>
    );
  }
  return (
    <>
      <Carte en="section" className="space-y-6">
        {choix}
        {change && (
          <div className="arrive sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-primary bg-surface p-3">
            <Bouton type="button" disabled={enCours} onClick={rhabiller}>{enCours ? t("Un instant…") : t("Appliquer")}</Bouton>
            <p className="text-sm text-on-surface-variant">{t("Les scènes ne changent pas.")}</p>
            {!refaire && refus}
          </div>
        )}
      </Carte>
      {refaire && (
        <Fenetre titre={t("Refaire la mise en scène")} fermer={fermerRefaire} large>
          <form onSubmit={creer} className="mt-4 space-y-4">
            {scene}
            <div className="flex flex-wrap items-center gap-3">
              <Bouton Icone={IconeRefaire} disabled={enCours}>{enCours ? t("Un instant…") : t("Refaire toutes les scènes")}</Bouton>
              <p className="text-sm text-on-surface-variant">{t("La version d'avant reste dans la liste.")}</p>
              {refus}
            </div>
          </form>
        </Fenetre>
      )}
    </>
  );
}
