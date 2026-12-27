import { useState, type FormEvent } from "react";
import { api } from "@/api/evenements";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Saisie } from "@/bibliotheque/Champs";
import { Coche } from "@/bibliotheque/Coche";
import { IconePlus } from "@/bibliotheque/Icones";
import { animer } from "@/bibliotheque/mouvement";
import { faireRire } from "@/communs/rire";
import { t } from "@/langues";

/** La carte d'ajout, à plat, avant les événements : on la trouve sans descendre. Le formulaire s'ouvre à sa place. */
export function NouvelEvenement({ premier }: { premier: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const [message, setMessage] = useState("");
  const [nomme, setNomme] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  const creer = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = (nom: string) => String(lu.get(nom) ?? "").trim();
    const [nom, debut, fin] = [texte("nom"), texte("debut"), texte("fin")];
    if (!nom) return setMessage(t("Donne un nom à l'événement."));
    if (debut && fin && fin < debut) return setMessage(t("La fin est avant le début."));
    setEnvoi(true);
    try {
      const { id } = await api.creerEvenement({ nom, debut: debut || null, fin: fin || null });
      location.hash = `#/evenements/${id}`;
      faireRire();
    } catch {
      setMessage(t("L'événement n'a pas pu être créé. Réessaie."));
      setEnvoi(false);
    }
  };

  if (!ouvert) {
    return (
      <li className={premier ? "col-span-full" : ""}>
        <button
          data-voyage="formulaire"
          onClick={() => animer(() => setOuvert(true))}
          className={`${premier ? "min-h-96" : "min-h-60"} group flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-primary-container bg-primary-container p-5 text-center text-on-primary-container hover:border-primary`}
        >
          <span className="mb-3 grid size-14 place-items-center rounded-full bg-primary text-on-primary transition-transform group-hover:scale-110 motion-reduce:transition-none"><IconePlus className="size-7" /></span>
          <span className="text-lg titre">{premier ? t("Ajoute ton premier événement") : t("Ajouter un événement")}</span>
          <span className="text-sm">{premier ? t("Une sortie, une fête, une réunion : commence par là.") : t("Une sortie, une fête, une réunion")}</span>
        </button>
      </li>
    );
  }
  return (
    <li className="col-span-full">
      <Carte en="form" data-voyage="formulaire" onSubmit={creer} noValidate>
        <h3 className="text-lg titre">{t("Nouvel événement")}</h3>
        <Etiquette className="mt-4">
          {t("Nom")} <Coche faite={nomme} />
          <Saisie name="nom" data-voyage="nouveau" onChange={(e) => setNomme(e.target.value.trim() !== "")} autoFocus maxLength={120} placeholder={t("Sortie de juin")} />
        </Etiquette>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Etiquette>
            {t("Début (facultatif)")}
            <Saisie name="debut" type="date" />
          </Etiquette>
          <Etiquette>
            {t("Fin (facultatif)")}
            <Saisie name="fin" type="date" />
          </Etiquette>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Bouton disabled={envoi}>{t("Créer")}</Bouton>
          <Bouton type="button" onClick={() => animer(() => { setOuvert(false); setNomme(false); setMessage(""); })} genre="discret">{t("Annuler")}</Bouton>
          <p role="status" className="text-sm text-error">{message}</p>
        </div>
      </Carte>
    </li>
  );
}
