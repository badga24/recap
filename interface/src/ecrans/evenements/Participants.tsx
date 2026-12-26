import { useCallback, useEffect, useState, type FormEvent } from "react";
import { adresseVisage } from "@/api/analyse";
import { api, type Participant, type Personne } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Etiquette, Saisie } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { animer, useNaissances } from "@/bibliotheque/mouvement";
import { Pastille } from "@/bibliotheque/Pastille";
import { nomComplet } from "@/communs/textes";
import { compter, t } from "@/langues";
import { FormulairePersonne } from "./FormulairePersonne";

type Props = { evenement: number; participants: Participant[]; sansNom: number; apres: () => Promise<void> };

/** Une seule liste : les personnes reconnues sur les photos, et celles ajoutées à la main. */
export function Participants({ evenement, participants, sansNom, apres }: Props) {
  const [prenom, setPrenom] = useState("");
  const [connues, setConnues] = useState<Personne[]>([]);
  const [ouverte, setOuverte] = useState<number>();
  const vide = participants.length === 0;
  const [demande, setDemande] = useState(vide);
  const ajout = demande || vide;
  const { message, setMessage, enCours, agir } = useAction();

  const chargerConnues = useCallback(async () => setConnues(await api.personnes()), []);
  // Sans cette liste on peut encore ajouter quelqu'un : pas la peine d'afficher une erreur.
  useEffect(() => void chargerConnues().catch(() => undefined), [chargerConnues]);
  const recharger = async () => void (await Promise.all([apres(), chargerConnues()]));

  const ailleurs = connues.filter((c) => !participants.some((p) => p.id === c.id));
  const naissance = useNaissances(participants.map((p) => p.id));
  const choisie = participants.find((p) => p.id === ouverte);

  const ajouter = async (evt: FormEvent) => {
    evt.preventDefault();
    const nouveau = prenom.trim();
    if (!nouveau) return setMessage(t("Écris un prénom."));
    const homonyme = [...participants, ...ailleurs].some((p) => p.prenom.toLowerCase() === nouveau.toLowerCase());
    if (homonyme && !confirm(t("« {nouveau} » est déjà dans Recap. Ajouter une autre personne du même prénom ?", { nouveau }))) return;
    await agir(async () => {
      await api.creerParticipant(evenement, { prenom: nouveau, nom: null, accord: null, surnoms: [] });
      setPrenom("");
      await recharger();
    });
  };

  return (
    <section aria-labelledby="participants">
      <h3 id="participants" className="text-lg titre">{t("Qui était là")}</h3>
      {!vide ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {participants.map((p) => (
            <li key={p.id} {...naissance(p.id)}>
              <Pastille
                onClick={() => setOuverte(p.id === ouverte ? undefined : p.id)}
                aria-expanded={p.id === ouverte}
                etat={p.id === ouverte ? "ouverte" : "libre"}
                className="flex min-h-11 items-center gap-2"
              >
                {p.visage !== null && <img src={adresseVisage(p.visage)} alt="" loading="lazy" className="-ml-1.5 size-8 shrink-0 rounded-full bg-surface-container object-cover" />}
                <span>
                  {nomComplet(p)}
                  {p.nb_images > 0 && <span className="text-on-surface-variant"> · {compter(p.nb_images, "image")}</span>}
                </span>
              </Pastille>
            </li>
          ))}
          {!ajout && <li><Pastille onClick={() => animer(() => setDemande(true))} etat="proposee" className="min-h-11">{t("+ Ajouter quelqu'un")}</Pastille></li>}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-on-surface-variant">{t("Ajoute les personnes du groupe : le récap parlera d'elles.")}</p>
      )}

      {sansNom > 0 && (
        <p className="mt-3 text-sm"><LienTexte href={`#/evenements/${evenement}/visages`}>{t("Dire qui c'est : {visages}", { visages: compter(sansNom, "visage sans nom") })}</LienTexte></p>
      )}

      {choisie && (
        <FormulairePersonne
          key={choisie.id}
          personne={choisie}
          evenement={evenement}
          apres={recharger}
          fermer={() => setOuverte(undefined)}
        />
      )}

      {ajout && (
        <form onSubmit={ajouter} className="mt-3 flex items-end gap-2">
          <Etiquette className="grow">
            {t("Prénom")}
            <Saisie value={prenom} autoFocus={!vide} onChange={(e) => setPrenom(e.target.value)} maxLength={80} autoComplete="off" />
          </Etiquette>
          <Bouton disabled={enCours}>{t("Ajouter")}</Bouton>
          {!vide && <Bouton type="button" onClick={() => animer(() => setDemande(false))} genre="discret">{t("Fermer")}</Bouton>}
        </form>
      )}
      <p role="status" className="text-sm text-error">{message}</p>

      {ajout && ailleurs.length > 0 && (
        <div className="mt-3">
          <p className="text-sm text-on-surface-variant">{t("Déjà dans Recap :")}</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {ailleurs.map((p) => (
              <li key={p.id}>
                <Pastille
                  disabled={enCours}
                  onClick={() => agir(async () => {
                    await api.inscrire(evenement, p.id);
                    await recharger();
                  })}
                  aria-label={t("Ajouter {nom} à l'événement", { nom: nomComplet(p) })}
                  etat="proposee"
                >
                  + {nomComplet(p)}
                </Pastille>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
