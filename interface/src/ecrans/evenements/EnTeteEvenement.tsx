import { useState, type FormEvent } from "react";
import { api, type EvenementOuvert } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Saisie } from "@/bibliotheque/Champs";
import { animer } from "@/bibliotheque/mouvement";
import { periode } from "@/communs/textes";
import { compter, t } from "@/langues";

export function EnTeteEvenement({ evenement: e, apres }: { evenement: EvenementOuvert; apres: () => Promise<void> }) {
  const [ouvert, setOuvert] = useState(false);
  const { message, setMessage, enCours, agir } = useAction();

  const enregistrer = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = (nom: string) => String(lu.get(nom) ?? "").trim();
    const [nom, debut, fin] = [texte("nom"), texte("debut") || null, texte("fin") || null];
    if (!nom) return setMessage(t("Donne un nom à l'événement."));
    if (debut && fin && fin < debut) return setMessage(t("La fin est avant le début."));
    if (await agir(async () => {
      await api.modifierEvenement(e.id, { nom, debut, fin });
      await apres();
    })) animer(() => setOuvert(false));
  };

  const supprimer = () => agir(async () => {
    const { fichiers, liens, histoires } = await api.perteEvenement(e.id);
    const perdu = [compter(fichiers, "fichier"), compter(liens, "lien"), histoires > 0 && t("la matière de {histoires}", { histoires: compter(histoires, "histoire") })].filter(Boolean).join(", ");
    if (!confirm(t("Supprimer « {nom} » ? Seront perdus : {perdu}. Tes fichiers d'origine ne sont pas touchés.", { nom: e.nom, perdu }))) return;
    await api.supprimerEvenement(e.id);
    location.hash = "#/";
  });

  if (!ouvert) {
    return (
      <div className="mt-4 mb-6 flex items-start justify-between gap-3">
        <div>
          <h2 data-voyage={`evenements/${e.id}`} className="w-fit text-xl titre wrap-anywhere">{e.nom}</h2>
          <p className="text-sm text-on-surface-variant">{periode(e)} · {compter(e.fichiers.length, "fichier")}</p>
        </div>
        <Bouton onClick={() => animer(() => setOuvert(true))} genre="discret">{t("Modifier")}</Bouton>
      </div>
    );
  }
  return (
    <Carte en="form" onSubmit={enregistrer} noValidate className="mt-4 mb-6">
      <Etiquette>
        {t("Nom")}
        <Saisie name="nom" defaultValue={e.nom} maxLength={120} />
      </Etiquette>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Etiquette>{t("Début")}<Saisie name="debut" type="date" defaultValue={e.debut ?? ""} /></Etiquette>
        <Etiquette>{t("Fin")}<Saisie name="fin" type="date" defaultValue={e.fin ?? ""} /></Etiquette>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Bouton disabled={enCours}>{t("Enregistrer")}</Bouton>
        <Bouton type="button" onClick={() => animer(() => setOuvert(false))} genre="discret">{t("Annuler")}</Bouton>
        <span className="grow" />
        <Bouton type="button" disabled={enCours} onClick={supprimer} genre="discret">{t("Supprimer l'événement")}</Bouton>
      </div>
      <p role="status" className="mt-1 text-sm text-error">{message}</p>
    </Carte>
  );
}
