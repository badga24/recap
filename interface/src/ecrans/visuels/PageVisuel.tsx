import { useEffect, useState, type FormEvent } from "react";
import { travail } from "@/api/analyse";
import { recits } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import { useDonnees } from "@/api/useDonnees";
import { adressePage, studio, type Visuel } from "@/api/visuels";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Liste, Saisie } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Apercu } from "@/communs/Apercu";
import { CarteSession } from "@/communs/CarteSession";
import { ChoixModele } from "@/communs/ChoixModele";
import { aQui, enChoix, parDefaut, type Choix } from "@/communs/modeles";
import { palette } from "@/communs/palette";
import { useRireSiMonte } from "@/communs/rire";
import { moment } from "@/communs/textes";
import { compter, t } from "@/langues";
import { ChoixHabillage } from "./ChoixHabillage";
import { FilmVisuel } from "./FilmVisuel";
import { Partage } from "./Partage";
import { ScenesVisuel } from "./ScenesVisuel";

/** Mettre une histoire en images : la marque, la musique, puis chaque scène. */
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
  const [scene, setScene] = useState<{ rang: number }>();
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

  return (
    <main className="mt-6">
      <LienTexte href={`#/recaps/${recap.id}`} data-voyage={`recaps/${recap.id}`} genre="retour">← {recap.titre}</LienTexte>
      <h2 className="mt-4 text-xl titre wrap-anywhere">{t("{nom} en images", { nom: cible?.nom ?? t("Récap") })}</h2>
      <Alerte>{erreur}</Alerte>
      {!cible?.versions.some((x) => x.choisie) && <Alerte genre="attention">{t("Il faut d'abord écrire une histoire.")}{" "}<a href={`#/recaps/${recap.id}`} className="underline">{t("Y aller")}</a></Alerte>}
      {info?.a_revoir && <Alerte genre="attention">{t("À revoir : l'histoire a changé depuis ce visuel. Refais-le pour qu'il la suive.")}</Alerte>}
      {donnees.echec && <Alerte>{donnees.echec}</Alerte>}
      {sessions.length > 0 && <ul className="mt-4 space-y-2">{sessions.map((s) => <CarteSession key={s.id} session={s} apres={recharger} />)}</ul>}

      {v && (
        <div className="mt-6 grid gap-6 sm:grid-cols-[18rem_1fr]">
          <Apercu key={v.id} titre={t("Aperçu : {titre}", { titre: v.titre })} adresse={adressePage(v.id)} scene={scene} />
          <div>
            {versions.length > 1 && (
              <Etiquette className="mb-4">
                {t("Version")}
                <Liste value={v.id} onChange={(e) => ouvrir(Number(e.target.value))}>
                  {versions.map((x) => <option key={x.id} value={x.id}>{x.version} · {x.moteur ?? t("par l'app")} · {moment(`${x.cree_le}Z`)}{x.choisie ? ` · ${t("choisie")}` : ""}</option>)}
                </Liste>
              </Etiquette>
            )}
            {!v.choisie && <Bouton onClick={() => garder(v.id)} className="mb-4">{t("Garder cette version")}</Bouton>}
            <FilmVisuel visuel={v} apres={recharger} />
            <Partage key={v.id} visuel={v.id} />
            {v.marque.reglages.decors === "dessins" && v.scenes.some((s) => s.decor && !s.dessine) && <Decors visuel={v} modeles={donnees.modeles} apres={recharger} />}
          </div>
        </div>
      )}
      {cible?.versions.some((x) => x.choisie) && <Creer key={v?.id ?? 0} donnees={donnees} apres={ouvrir} recharger={recharger} />}
      {v && <ScenesVisuel key={`scenes-${v.id}`} visuel={v} montrer={(rang) => setScene({ rang })} apres={ouvrir} />}
    </main>
  );
}

type Donnees = {
  recap: { id: number }; cible?: { personne_id: number | null }; visuel?: Visuel;
  marques: Awaited<ReturnType<typeof studio.marques>>["marques"]; signature: number | null; musiques: Awaited<ReturnType<typeof studio.musiques>>; modeles: Choix[];
};

function Creer({ donnees: d, apres, recharger }: { donnees: Donnees; apres: (id?: number) => Promise<void>; recharger: () => Promise<void> }) {
  const v = d.visuel;
  const [habillage, setHabillage] = useState({
    marque: d.marques.find((m) => m.id === v?.marque.id)?.id ?? d.signature ?? d.marques[0]!.id, musique: v ? v.musique ?? "" : d.musiques[0]?.id ?? "",
  });
  const [cle, setCle] = useState("");
  const { message, enCours, agir } = useAction();
  const modeles = d.modeles.filter((c) => c.travaux.includes("mettre_en_scene"));
  const choisi = modeles.find((c) => c.cle === cle);
  const demande = () => {
    const m = d.marques.find((x) => x.id === habillage.marque)!;
    return { marque_id: m.id, roles: palette(m), musique: habillage.musique || null, personne_id: d.cible!.personne_id };
  };
  const creer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const indications = String(new FormData(evt.currentTarget).get("indications") ?? "").trim() || null;
    void agir(async () => {
      const { id } = await studio.creer(d.recap.id, { ...demande(), ...(choisi && { ...aQui(choisi), indications, ...(v && { depuis: v.id }) }) });
      await apres(id);
    });
  };
  const rhabiller = () => agir(async () => {
    const { id } = await studio.creer(d.recap.id, { ...demande(), depuis: v!.id });
    await apres(id);
  });

  return (
    <Carte en="form" onSubmit={creer} className="mt-6">
      <h3 className="mb-3 titre">{v ? t("Changer l'habillage, ou tout refaire") : t("Mettre en images")}</h3>
      <ChoixHabillage marques={d.marques} musiques={d.musiques} {...habillage} changer={(h) => setHabillage({ ...habillage, ...h })} recharger={recharger} />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <ChoixModele nom={t("Mise en scène")} sans={t("Par l'app, tout de suite")} choix={modeles} valeur={cle} changer={setCle} />
        {choisi && <Etiquette>{t("Indications, si tu en as")}<Saisie name="indications" maxLength={1000} placeholder={t("Plus de photos, moins de texte…")} /></Etiquette>}
      </div>
      {choisi?.en_ligne && <p className="mt-3 text-sm text-on-surface-variant">{t("Partent vers {nom} : l'histoire avec des numéros à la place des noms, le format des photos et ce qu'on y voit. Aucune photo.", { nom: choisi.moteur.nom })}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {v && <Bouton type="button" disabled={enCours} onClick={rhabiller}>{t("Changer la signature et la musique")}</Bouton>}
        <Bouton disabled={enCours} genre={v ? "cadre" : "principal"}>{enCours ? t("Un instant…") : v ? t("Refaire la mise en scène") : t("Mettre en images")}</Bouton>
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
    </Carte>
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
    <Carte className="mt-4">
      <h3 className="mb-2 titre">{t("Dessins")}</h3>
      <p className="mb-2 text-sm text-on-surface-variant">{t("Un modèle peut dessiner {decors}, prévus par la mise en scène.", { decors: compter(v.scenes.filter((s) => s.decor && !s.dessine).length, "petit décor") })}</p>
      <ChoixModele choix={modeles.filter((c) => c.travaux.includes("decorer"))} valeur={cle} changer={setCle} />
      <Bouton disabled={enCours || !choisi} onClick={dessiner} genre="cadre" className="mt-3">{t("Dessiner")}</Bouton>
      <p role="status" className="text-sm text-error">{message}</p>
    </Carte>
  );
}
