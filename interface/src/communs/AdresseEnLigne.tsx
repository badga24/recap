import type { FormEvent } from "react";
import { portes, type Exterieur } from "@/api/connexions";
import { aDistance } from "@/api/programme";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Saisie } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { phrase, t } from "@/langues";

/** La porte vers l'extérieur : fermée par défaut, et refermée quand on coupe l'app. */
export function AdresseEnLigne({ exterieur: e, apres }: { exterieur: Exterieur; apres: () => Promise<void> }) {
  const { message, enCours, agir } = useAction();
  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    await apres();
  });
  const choisir = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const adresse = String(new FormData(evt.currentTarget).get("adresse") ?? "").trim();
    void faire(() => portes.choisirAdresse(adresse || null));
  };
  if (aDistance()) return <p className="text-sm">{t("Ouvre d'abord l'adresse en ligne, sur l'ordinateur où Recap est installé.")}</p>;
  const possible = e.fixe !== null || e.tunnel_installe;

  return (
    <Carte>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">{e.ouverte ? t("Adresse en ligne : ouverte") : t("Adresse en ligne : fermée")}</p>
        {e.ouverte
          ? <Bouton disabled={enCours} onClick={() => faire(portes.fermer)}>{t("Fermer")}</Bouton>
          : possible && <Bouton disabled={enCours} onClick={() => faire(portes.ouvrir)} genre="cadre">{enCours ? t("Ouverture…") : t("Ouvrir")}</Bouton>}
      </div>
      {e.ouverte
        ? <p className="mt-1 text-sm text-on-surface-variant wrap-anywhere">{e.adresse}. {t("Garde l'ordinateur allumé et l'app ouverte : tout s'arrête quand tu coupes l'app.")}</p>
        : <p className="mt-1 text-sm text-on-surface-variant">{t("Elle sert aux IA en ligne et aux liens de partage. On n'y trouve ni tes photos, ni tes réglages : seulement ce que tu relies ou partages.")}</p>}
      {!e.fixe && e.tunnel_installe && <p className="mt-1 text-sm text-on-surface-variant">{t("Elle passe par Cloudflare et change à chaque ouverture : les anciens liens ne marchent plus.")}</p>}
      {!possible && (
        <p className="mt-2 text-sm">
          {phrase("Pour l'ouvrir, installe <a>cloudflared</a>, gratuit et sans compte, puis recharge cette page.", {
            a: (x) => <LienTexte href="https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/" target="_blank" rel="noreferrer">{x}</LienTexte>,
          })}
        </p>
      )}
      <details className="mt-2">
        <Bouton en="summary" genre="discret" className="-mx-2 inline-block cursor-pointer">{t("J'ai déjà une adresse à moi")}</Bouton>
        <form onSubmit={choisir} className="mt-1">
          <Etiquette>
            {t("Adresse, qui doit mener au port 8757 de cet ordinateur")}
            <Saisie name="adresse" type="url" key={e.fixe} defaultValue={e.fixe ?? ""} placeholder="https://recap.exemple.fr" />
          </Etiquette>
          <Bouton disabled={enCours} genre="cadre" className="mt-2">{t("Enregistrer")}</Bouton>
        </form>
      </details>
      <p role="status" className="text-sm text-error">{message}</p>
    </Carte>
  );
}
