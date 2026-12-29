import { useEffect, useRef, useState } from "react";
import { travail } from "@/api/analyse";
import { recits } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { useDonnees } from "@/api/useDonnees";
import { adressePage, studio, type Visuel } from "@/api/visuels";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Liste } from "@/bibliotheque/Champs";
import { IconeGarder, IconeRefaire } from "@/bibliotheque/Icones";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Apercu } from "@/communs/Apercu";
import { CarteSession } from "@/communs/CarteSession";
import { ChoixModele } from "@/communs/ChoixModele";
import { aQui, enChoix, parDefaut, type Choix } from "@/communs/modeles";
import { useRireSiMonte } from "@/communs/rire";
import { moment, nomVersion } from "@/communs/textes";
import { compter, phrase, t } from "@/langues";
import { FilmVisuel } from "./FilmVisuel";
import { Habillage } from "./Habillage";
import { Partage } from "./Partage";
import { ScenesVisuel } from "./ScenesVisuel";

/** Mettre une histoire en images. D'abord l'allure et la musique ; ensuite, l'aperçu reste à l'écran pendant qu'on règle le reste. */
export function PageVisuel({ recap: recapId, personne }: { recap: number; personne: number | null }) {
  const [version, setVersion] = useState<number>();
  const { donnees, erreur, recharger } = useDonnees(async () => {
    const [recap, sessions, { marques, signature }, musiques, moteurs] = await Promise.all([
      recits.ouvrir(recapId), travail.actives(), studio.marques(), studio.musiques(), travail.moteurs()]);
    const cible = recap.histoires.find((h) => h.personne_id === personne);
    const versions = cible?.visuels.filter((v) => v.faite) ?? [];
    const voulue = versions.find((v) => v.id === version) ?? versions.find((v) => v.choisie) ?? versions[0];
    return {
      recap, cible, versions, marques, signature, musiques, modeles: enChoix(moteurs),
      visuel: voulue && await studio.ouvrir(voulue.id), info: voulue, echec: cible?.visuels.find((v) => v.echec)?.echec,
      sessions: sessions.filter((s) => s.recap_id === recapId && (s.type === "mettre_en_scene" || s.type === "decorer")),
    };
  }, (d) => d.sessions.some((s) => s.etat === "en_cours") || d.visuel?.film.etat === "en_cours");
  useRireSiMonte(donnees?.versions.length);
  const [refaire, setRefaire] = useState(false);
  const [scene, setScene] = useState<{ rang: number }>();
  const apercu = useRef<HTMLDivElement>(null);
  useEffect(() => void recharger(), [version, recharger]);
  if (!donnees) return <main className="mt-6"><Alerte reessayer={recharger}>{erreur}</Alerte></main>;

  const { recap, cible, versions, visuel: v, info, sessions } = donnees;
  const ouvrir = async (id?: number) => {
    setScene(undefined);
    setVersion(id);
    await recharger();
  };
  const garder = async (id: number) => {
    await recits.garder(id);
    await recharger();
  };

  const montrer = (rang: number) => {
    setScene({ rang });
    // Sur un petit écran, l'aperçu est au-dessus : on y remonte. À côté, il se voit déjà et rien ne bouge.
    apercu.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  const ecrite = cible?.versions.find((x) => x.choisie);
  const plusieurs = (cible?.versions.filter((x) => x.faite).length ?? 0) > 1;
  const habillage = { recap: recap.id, personne, marques: donnees.marques, signature: donnees.signature, musiques: donnees.musiques, modeles: donnees.modeles, apres: ouvrir, recharger };

  return (
    <main className="mt-6">
      <LienTexte href={`#/recaps/${recap.id}`} data-voyage={`recaps/${recap.id}`} genre="retour">← {recap.titre}</LienTexte>
      <div className="mt-4 flex min-h-10 flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 className="min-w-0 flex-1 basis-72 text-2xl titre wrap-anywhere">{t("{nom} en images", { nom: cible?.nom ?? t("Récap") })}</h2>
        {v && (
          <div className="flex flex-wrap items-center gap-2">
            {!v.choisie && <Bouton Icone={IconeGarder} onClick={() => garder(v.id)} genre="cadre">{t("Garder cette version")}</Bouton>}
            {ecrite && <Bouton Icone={IconeRefaire} onClick={() => setRefaire(true)} aria-haspopup="dialog" genre="cadre">{t("Refaire la mise en scène")}</Bouton>}
            <Partage key={v.id} visuel={v.id} />
          </div>
        )}
      </div>
      {v && (versions.length > 1 || !v.choisie) && (
        <Liste genre="petite" className="mt-3 mb-2 max-w-full min-w-0" aria-label={t("Version")} value={v.id} onChange={(e) => ouvrir(Number(e.target.value))}>
          {versions.map((x) => <option key={x.id} value={x.id}>{t("Version {n}", { n: x.version })} · {x.moteur ?? t("par l'app")} · {moment(`${x.cree_le}Z`)}{x.choisie ? ` · ${t("choisie")}` : ""}</option>)}
        </Liste>
      )}
      {/* Un visuel plus ancien, ou à revoir, peut venir d'une autre version de l'histoire. */}
      {ecrite && plusieurs && (!v || (v.choisie && !info?.a_revoir)) && (
        <p className="text-sm text-on-surface-variant wrap-anywhere">{phrase("D'après la version choisie de l'histoire : <a>{nom}</a>", { a: (x) => <LienTexte href={`#/histoires/${ecrite.id}`}>{x}</LienTexte> }, { nom: nomVersion(ecrite) })}</p>
      )}
      <Alerte>{erreur}</Alerte>
      {!ecrite && <Alerte genre="attention">{t("Il faut d'abord écrire une histoire.")}{" "}<a href={`#/recaps/${recap.id}`} className="underline">{t("Y aller")}</a></Alerte>}
      {info?.a_revoir && <Alerte genre="attention">{t("À revoir : l'histoire a changé depuis ce visuel. Refais-le pour qu'il la suive.")}</Alerte>}
      {donnees.echec && <Alerte>{donnees.echec}</Alerte>}
      {sessions.length > 0 && <ul className="mt-4 space-y-2">{sessions.map((s) => <CarteSession key={s.id} session={s} apres={recharger} />)}</ul>}

      {!v && ecrite && <Habillage {...habillage} />}
      {v && (
        <div className="mt-6 grid gap-8 md:grid-cols-[18rem_minmax(0,1fr)]">
          <div ref={apercu} className="scroll-my-6 self-start md:sticky md:top-6">
            <Apercu key={v.id} titre={t("Aperçu : {titre}", { titre: v.titre })} adresse={adressePage(v.id)} scene={scene} />
            <FilmVisuel visuel={v} apres={recharger} />
          </div>
          <div className="space-y-6">
            {ecrite && <Habillage key={`habillage-${v.id}`} visuel={v} refaire={refaire} fermerRefaire={() => setRefaire(false)} {...habillage} />}
            <ScenesVisuel key={v.id} visuel={v} montree={scene?.rang} montrer={montrer} apres={ouvrir} />
            {v.marque.reglages.decors === "dessins" && v.scenes.some((s) => s.decor && !s.dessine) && <Decors visuel={v} modeles={donnees.modeles} apres={recharger} />}
          </div>
        </div>
      )}
    </main>
  );
}

function Decors({ visuel: v, modeles, apres }: { visuel: Visuel; modeles: Choix[]; apres: () => Promise<void> }) {
  const [cle, setCle] = useState(() => parDefaut(modeles, "decorer"));
  const choisi = modeles.find((c) => c.cle === cle);
  const { message, enCours, agir } = useAction();
  const dessiner = () => agir(async () => {
    if (!choisi) return;
    await studio.decorer(v.id, aQui(choisi));
    await apres();
  });
  return (
    <Carte>
      <h3 className="mb-2 titre">{t("Dessins")}</h3>
      <p className="mb-2 text-sm text-on-surface-variant">{t("Un modèle peut dessiner {decors}, prévus par la mise en scène.", { decors: compter(v.scenes.filter((s) => s.decor && !s.dessine).length, "petit décor") })}</p>
      <ChoixModele choix={modeles.filter((c) => c.travaux.includes("decorer"))} valeur={cle} changer={setCle} />
      <Bouton disabled={enCours || !choisi} onClick={dessiner} genre="cadre" className="mt-3">{t("Dessiner")}</Bouton>
      <p role="status" className="text-sm text-error">{message}</p>
    </Carte>
  );
}
