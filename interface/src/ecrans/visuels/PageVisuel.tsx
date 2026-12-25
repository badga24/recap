import { useEffect, useState, type FormEvent } from "react";
import { Alerte } from "@/bibliotheque/Alerte";
import { attention, bouton, boutonCadre, carte, champ } from "@/bibliotheque/styles";
import { Apercu } from "@/communs/Apercu";
import { CarteSession } from "@/communs/CarteSession";
import { ChoixModele } from "@/communs/ChoixModele";
import { palette } from "@/communs/palette";
import { moment } from "@/communs/textes";
import { travail } from "@/donnees/analyse";
import { recits } from "@/donnees/recaps";
import { useAction } from "@/donnees/useAction";
import { useDonnees } from "@/donnees/useDonnees";
import { adressePage, studio, type Visuel } from "@/donnees/visuels";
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
      recap, cible, versions, marques, signature, musiques, moteurs,
      visuel: voulue && await studio.ouvrir(voulue.id), info: voulue, echec: cible?.visuels.find((v) => v.echec)?.echec,
      sessions: sessions.filter((s) => s.recap_id === recapId && (s.type === "mettre_en_scene" || s.type === "decorer")),
    };
  }, (d) => d.sessions.some((s) => s.etat === "en_cours") || d.visuel?.film.etat === "en_cours");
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
      <a href={`#/recaps/${recap.id}`} className="text-sm text-on-surface-variant hover:underline">← {recap.titre}</a>
      <h2 className="mt-4 text-xl titre wrap-anywhere">{cible?.nom ?? "Récap"} en images</h2>
      <Alerte>{erreur}</Alerte>
      {!cible?.versions.some((x) => x.choisie) && <Alerte style={attention}>Il faut d'abord écrire une histoire. <a href={`#/recaps/${recap.id}`} className="underline">Y aller</a></Alerte>}
      {info?.a_revoir && <Alerte style={attention}>À revoir : l'histoire a changé depuis ce visuel. Refais-le pour qu'il la suive.</Alerte>}
      {donnees.echec && <Alerte>{donnees.echec}</Alerte>}
      {sessions.length > 0 && <ul className="mt-4 space-y-2">{sessions.map((s) => <CarteSession key={s.id} session={s} apres={recharger} />)}</ul>}

      {v && (
        <div className="mt-6 grid gap-6 sm:grid-cols-[18rem_1fr]">
          <Apercu key={v.id} titre={`Aperçu : ${v.titre}`} adresse={adressePage(v.id)} scene={scene} />
          <div>
            {versions.length > 1 && (
              <label className="mb-4 block text-sm">
                Version
                <select value={v.id} onChange={(e) => ouvrir(Number(e.target.value))} className={champ}>
                  {versions.map((x) => <option key={x.id} value={x.id}>{x.version} · {x.moteur ?? "par l'app"} · {moment(`${x.cree_le}Z`)}{x.choisie ? " · choisie" : ""}</option>)}
                </select>
              </label>
            )}
            {!v.choisie && <button onClick={() => garder(v.id)} className={`mb-4 ${bouton}`}>Garder cette version</button>}
            <FilmVisuel visuel={v} apres={recharger} />
            <Partage key={v.id} visuel={v.id} />
            {v.marque.reglages.decors === "dessins" && v.scenes.some((s) => s.decor && !s.dessine) && <Decors visuel={v} moteurs={donnees.moteurs} apres={recharger} />}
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
  marques: Awaited<ReturnType<typeof studio.marques>>["marques"]; signature: number | null; musiques: Awaited<ReturnType<typeof studio.musiques>>; moteurs: Awaited<ReturnType<typeof travail.moteurs>>;
};

function Creer({ donnees: d, apres, recharger }: { donnees: Donnees; apres: (id?: number) => Promise<void>; recharger: () => Promise<void> }) {
  const v = d.visuel;
  const [habillage, setHabillage] = useState({
    marque: d.marques.find((m) => m.id === v?.marque.id)?.id ?? d.signature ?? d.marques[0]!.id, musique: v ? v.musique ?? "" : d.musiques[0]?.id ?? "",
  });
  const [moteur, setMoteur] = useState(0);
  const { message, enCours, agir } = useAction();
  const moteurs = d.moteurs.filter((m) => "mettre_en_scene" in m.travaux);
  const choisi = moteurs.find((m) => m.id === moteur);
  const demande = () => {
    const m = d.marques.find((x) => x.id === habillage.marque)!;
    return { marque_id: m.id, roles: palette(m), musique: habillage.musique || null, personne_id: d.cible!.personne_id };
  };
  const creer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const indications = String(new FormData(evt.currentTarget).get("indications") ?? "").trim() || null;
    void agir(async () => {
      const { id } = await studio.creer(d.recap.id, { ...demande(), ...(moteur > 0 && { moteur_id: moteur, indications, ...(v && { depuis: v.id }) }) });
      await apres(id);
    });
  };
  const rhabiller = () => agir(async () => {
    const { id } = await studio.creer(d.recap.id, { ...demande(), depuis: v!.id });
    await apres(id);
  });

  return (
    <form onSubmit={creer} className={`mt-6 ${carte}`}>
      <h3 className="mb-3 titre">{v ? "Changer l'habillage, ou tout refaire" : "Mettre en images"}</h3>
      <ChoixHabillage marques={d.marques} musiques={d.musiques} {...habillage} changer={(h) => setHabillage({ ...habillage, ...h })} recharger={recharger} />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <ChoixModele nom="Mise en scène" sans="Par l'app, tout de suite" moteurs={moteurs} valeur={moteur} changer={setMoteur} />
        {choisi && <label className="block text-sm">Indications, si tu en as<input name="indications" maxLength={1000} placeholder="Plus de photos, moins de texte…" className={champ} /></label>}
      </div>
      {choisi?.en_ligne && <p className="mt-3 text-sm text-on-surface-variant">Partent vers {choisi.nom} : l'histoire avec des numéros à la place des noms, le format des photos et ce qu'on y voit. Aucune photo.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {v && <button type="button" disabled={enCours} onClick={rhabiller} className={bouton}>Changer la signature et la musique</button>}
        <button disabled={enCours} className={v ? boutonCadre : bouton}>{enCours ? "Un instant…" : v ? "Refaire la mise en scène" : "Mettre en images"}</button>
        <p role="status" className="text-sm text-error">{message}</p>
      </div>
    </form>
  );
}

function Decors({ visuel: v, moteurs, apres }: { visuel: Visuel; moteurs: Donnees["moteurs"]; apres: () => Promise<void> }) {
  const [moteur, setMoteur] = useState(0);
  const { message, enCours, agir } = useAction();
  const dessiner = () => agir(async () => {
    await studio.decorer(v.id, moteur);
    await apres();
  });
  return (
    <div className={`mt-4 ${carte}`}>
      <h3 className="mb-2 titre">Dessins</h3>
      <p className="mb-2 text-sm text-on-surface-variant">Un modèle peut dessiner {v.scenes.filter((s) => s.decor && !s.dessine).length} petit(s) décor(s) prévus par la mise en scène.</p>
      <ChoixModele moteurs={moteurs.filter((m) => "decorer" in m.travaux)} valeur={moteur} changer={setMoteur} />
      <button disabled={enCours || !moteur} onClick={dessiner} className={`mt-3 ${boutonCadre}`}>Dessiner</button>
      <p role="status" className="text-sm text-error">{message}</p>
    </div>
  );
}
