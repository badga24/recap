import { useState } from "react";
import type { Moteur, Trouvaille } from "@/api/analyse";
import type { LienSurMesure } from "@/api/evenements";
import { Bouton } from "@/bibliotheque/Bouton";
import { Case, Etiquette, Zone } from "@/bibliotheque/Champs";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { IconeFermer } from "@/bibliotheque/Icones";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { ChoixModele } from "@/communs/ChoixModele";
import { enChoix, parDefaut } from "@/communs/modeles";
import { compter, phrase, t } from "@/langues";
import { PHOTOS_MAX, useTest, type PhotoATester } from "./useTest";

type Props = { demandes: LienSurMesure[]; moteurs: Moteur[]; fermer: () => void };

/** Essayer une ou plusieurs demandes sur des photos choisies pour ça, ou sur un texte. À part : aucun événement ne change. */
export function TestSurMesure({ demandes, moteurs, fermer }: Props) {
  const [retenues, setRetenues] = useState(demandes.map((d) => d.id));
  const [choix, setChoix] = useState<string>();
  const x = useTest();

  const choisies = demandes.filter((d) => retenues.includes(d.id));
  const surPhotos = choisies.filter((d) => d.source === "image").map((d) => d.id);
  const dansTexte = choisies.filter((d) => d.source === "texte").map((d) => d.id);
  const travaux = [...(surPhotos.length > 0 ? ["essayer_photos"] : []), ...(dansTexte.length > 0 ? ["essayer_textes"] : [])];
  // Une IA reliée par MCP ne vient que d'elle-même : l'app ne peut pas lui envoyer un test.
  const capables = enChoix(moteurs).filter((c) => c.moteur.genre !== "mcp" && travaux.every((f) => c.travaux.includes(f)));
  const modele = capables.find((c) => c.moteur.pret && c.cle === (choix ?? parDefaut(capables, travaux[0] ?? "")));

  const nbPhotos = surPhotos.length > 0 ? x.photos.length : 0;
  const avecTexte = dansTexte.length > 0 && x.texte.trim() !== "";
  const basculer = (id: string) => setRetenues(retenues.includes(id) ? retenues.filter((r) => r !== id) : [...retenues, id]);

  return (
    <Fenetre large titre={t("Tester tes demandes")} fermer={fermer}>
      <p className="mt-1 text-sm text-on-surface-variant">{t("Sur des photos que tu choisis ici. Rien n'est gardé, et tes événements ne changent pas.")}</p>
      <div className="mt-4 space-y-4">
        <fieldset disabled={x.enCours}>
          <legend className="text-sm">{t("Ce qu'il faut chercher")}</legend>
          <div className="mt-1 space-y-1">
            {demandes.map((d) => (
              <Case key={d.id} className="py-1" checked={retenues.includes(d.id)} onChange={() => basculer(d.id)}>
                <span className="min-w-0 wrap-anywhere"><span className="inline-block first-letter:uppercase">{d.libelle}</span> <span className="text-sm text-on-surface-variant">· {d.source === "image" ? t("Sur les photos") : t("Dans les textes")}</span></span>
              </Case>
            ))}
          </div>
        </fieldset>

        {surPhotos.length > 0 && (
          <div>
            <ChoisirPhotos ajouter={x.ajouter} disabled={x.enCours || x.photos.length >= PHOTOS_MAX} />
            {x.photos.length > 0 && (
              <ul aria-live="polite" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {x.photos.map((p) => <Photo key={p.cle} photo={p} demandes={demandes} retirer={x.enCours ? undefined : () => x.retirer(p.cle)} />)}
              </ul>
            )}
          </div>
        )}

        {dansTexte.length > 0 && (
          <div>
            <Etiquette>
              {t("Un texte à essayer")}
              <Zone rows={3} maxLength={5000} disabled={x.enCours} value={x.texte} onChange={(e) => x.ecrire(e.target.value)} placeholder={t("Karim est arrivé déguisé en pirate.")} />
            </Etiquette>
            {x.lu && (
              <div aria-live="polite" className="mt-1 text-sm">
                {x.lu.erreur && <p className="text-error wrap-anywhere">{x.lu.erreur}</p>}
                {x.lu.vu && <Trouves liens={x.lu.liens} trouves={x.lu.vu.trouves} demandes={demandes} personne={x.lu.vu.personnes > 0 ? "" : t("Ce texte ne parle d'aucune personne que tu as ajoutée.")} />}
              </div>
            )}
          </div>
        )}

        {travaux.length > 0 && (capables.some((c) => c.moteur.pret)
          ? <ChoixModele sans={t("Choisis un modèle")} choix={capables} valeur={modele?.cle ?? ""} changer={setChoix} />
          : <p className="text-sm">{phrase("<a>Relie une IA</a> qui sait faire ce travail pour lancer un test.", { a: (y) => <LienTexte href="#/reglages/ia" onClick={fermer}>{y}</LienTexte> })}</p>)}
        {modele?.en_ligne && (nbPhotos > 0 || avecTexte) && (
          <p className="text-sm text-on-surface-variant">
            {nbPhotos > 0 && t("Partent vers {nom} : {images}, en copie réduite, sans lieu ni date. Les visages y sont visibles.", { nom: modele.moteur.nom, images: compter(nbPhotos, "image") })}
            {nbPhotos > 0 && avecTexte && " "}
            {avecTexte && t("Ton texte part vers {nom}, les noms connus étant remplacés par des numéros.", { nom: modele.moteur.nom })}
          </p>
        )}
        <div className="flex justify-end">
          <Bouton type="button" disabled={x.enCours || !modele || (nbPhotos === 0 && !avecTexte)} onClick={() => modele && void x.lancer(modele, surPhotos, dansTexte)}>
            {x.enCours ? t("Test en cours…") : modele?.en_ligne ? t("Envoyer et tester") : t("Tester")}
          </Bouton>
        </div>
      </div>
    </Fenetre>
  );
}

function ChoisirPhotos({ ajouter, disabled }: { ajouter: (f: File[]) => void; disabled: boolean }) {
  const [survol, setSurvol] = useState(false);
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={() => setSurvol(false)}
      onDrop={(e) => {
        e.preventDefault();
        setSurvol(false);
        if (!disabled) ajouter([...e.dataTransfer.files]);
      }}
      className={`block rounded-lg border-2 border-dashed p-4 text-center focus-within:border-primary ${disabled ? "opacity-60" : "cursor-pointer hover:border-primary"} ${
        survol ? "border-primary bg-primary-container" : "border-outline"}`}
    >
      <span className="block font-medium">{t("Ajoute des photos")}</span>
      <span className="block text-sm text-on-surface-variant">{t("Dépose-les ici, ou clique pour les choisir. {n} au plus.", { n: PHOTOS_MAX })}</span>
      <input
        type="file"
        multiple
        disabled={disabled}
        accept=".jpg,.jpeg,.png,.webp,.heic,.heif"
        className="sr-only"
        onChange={(e) => {
          ajouter([...(e.target.files ?? [])]);
          e.target.value = ""; // pour pouvoir rechoisir la même
        }}
      />
    </label>
  );
}

function Photo({ photo: { nom, adresse, enCours, resultat: r }, demandes, retirer }: { photo: PhotoATester; demandes: LienSurMesure[]; retirer?: () => void }) {
  return (
    <li aria-busy={enCours} className="min-w-0 text-sm">
      <div className="relative">
        {/* Après le test : l'image telle que l'IA l'a reçue, avec un numéro sur chaque visage. */}
        <img src={r?.vu?.image ?? adresse} alt={nom} className={`aspect-4/3 w-full rounded-lg bg-surface-container object-contain ${enCours ? "opacity-60" : ""}`} />
        {retirer && (
          <Bouton type="button" onClick={retirer} genre="icone" aria-label={t("Retirer {nom}", { nom })} className="absolute top-1 right-1 size-8! bg-surface! text-on-surface"><IconeFermer className="size-4" /></Bouton>
        )}
      </div>
      {enCours && <p className="mt-1 text-on-surface-variant">{t("Un instant…")}</p>}
      {r?.erreur && <p className="mt-1 text-error wrap-anywhere">{r.erreur}</p>}
      {r?.vu && <Trouves liens={r.liens} trouves={r.vu.trouves} demandes={demandes} personne={r.vu.visages === 0 ? t("Aucun visage trouvé") : ""} />}
    </li>
  );
}

/** Une ligne par demande testée. « personne » : pourquoi celles qui parlent d'une personne n'ont pas pu être cherchées. */
function Trouves({ liens, trouves, demandes, personne }: { liens: string[]; trouves: Trouvaille[]; demandes: LienSurMesure[]; personne: string }) {
  return (
    <dl className="mt-1 space-y-1">
      {demandes.filter((d) => liens.includes(d.id)).map((d) => {
        const siens = trouves.filter((x) => x.lien === d.id);
        return (
          <div key={d.id} className="wrap-anywhere">
            <dt className="font-medium first-letter:uppercase">{d.libelle}</dt>
            {siens.map((x, n) => <dd key={n}>{[x.personne, x.autre && t("avec {nom}", { nom: x.autre }), x.texte && t("« {texte} »", { texte: x.texte })].filter(Boolean).join(" ") || t("Oui")}</dd>)}
            {siens.length === 0 && <dd className="text-on-surface-variant">{(d.concerne === "personne" && personne) || t("Rien trouvé")}</dd>}
          </div>
        );
      })}
    </dl>
  );
}
