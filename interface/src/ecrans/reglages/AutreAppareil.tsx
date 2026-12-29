import { useAction } from "@/api/useAction";
import type { useDonnees } from "@/api/useDonnees";
import { wifi, type AccesWifi } from "@/api/wifi";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Copier } from "@/bibliotheque/Copier";
import { moment } from "@/communs/textes";
import { t } from "@/langues";
import { Section } from "./Section";

/** L'app sur un autre appareil du même wifi : fermée par défaut, et refermée quand on coupe l'app. */
export function AutreAppareil({ suivi: { donnees: acces, erreur, recharger } }: { suivi: ReturnType<typeof useDonnees<AccesWifi>> }) {
  const { message, enCours, agir } = useAction();
  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    await recharger();
  });

  return (
    <Section
      id="wifi"
      explication={t("Un téléphone, une tablette ou un autre ordinateur, relié au même wifi.")}
      aide={t("Tu y retrouves tout ce qui est ici, et tu peux y déposer des photos. Relier une IA, ouvrir l'adresse en ligne et couper l'app se font seulement sur cet ordinateur.")}
    >
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {acces && (
        <Carte className="mt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">{acces.ouvert ? t("Accès par le wifi : ouvert") : t("Accès par le wifi : fermé")}</p>
            {acces.ouvert
              ? <Bouton disabled={enCours} onClick={() => faire(wifi.fermer)}>{t("Fermer")}</Bouton>
              : <Bouton disabled={enCours} onClick={() => faire(wifi.ouvrir)} genre="cadre">{enCours ? t("Ouverture…") : t("Ouvrir")}</Bouton>}
          </div>
          <p className="mt-1 text-sm text-on-surface-variant">{t("Sur le wifi, rien n'est chiffré : ouvre-le chez toi, pas sur un wifi public.")}</p>
          {acces.ouvert && (
            <>
              <div className="mt-4 grid gap-5 sm:grid-cols-[12rem_1fr]">
                <img src={`data:image/svg+xml,${encodeURIComponent(acces.qr!)}`} alt={t("QR code pour ouvrir Recap")} className="size-48 rounded-lg" />
                <div className="min-w-0">
                  <p className="text-sm">{t("Avec un téléphone ou une tablette, scanne ce code. Il change dès qu'il a servi.")}</p>
                  <Copier nom={t("Sur un ordinateur, ouvre cette adresse")} texte={acces.adresse!} />
                  <p className="mt-3 text-sm">{t("et donne ce code")}</p>
                  <p className="font-mono text-xl tracking-widest select-all">{acces.code}</p>
                </div>
              </div>
              <p className="mt-4 text-sm text-on-surface-variant">{t("Garde l'ordinateur allumé et l'app ouverte : tout s'arrête quand tu coupes l'app.")}</p>
              <details className="mt-1">
                <Bouton en="summary" genre="discret" className="-mx-2 inline-block cursor-pointer">{t("La page ne s'ouvre pas ?")}</Bouton>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  <li>{t("Les deux appareils doivent être sur le même wifi. Un wifi « invité » les empêche souvent de se voir.")}</li>
                  <li>{t("Le pare-feu de cet ordinateur doit laisser entrer Recap. Son port est le dernier nombre de l'adresse.")}</li>
                  <li>{t("Un VPN, sur l'un ou l'autre, peut aussi bloquer.")}</li>
                </ul>
              </details>
            </>
          )}
          <p role="status" className="text-sm text-error">{message}</p>
        </Carte>
      )}
      {acces && acces.appareils.length > 0 && (
        <ul aria-label={t("Appareils connectés")} className="mt-3 space-y-2">
          {acces.appareils.map((a) => (
            <Carte en="li" key={a.id} className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">{a.nom}</p>
                <p className="text-sm text-on-surface-variant">{t("connecté depuis le {date}", { date: moment(a.depuis) })}</p>
              </div>
              <Bouton disabled={enCours} onClick={() => faire(() => wifi.couper(a.id))} genre="discret">{t("Couper")}</Bouton>
            </Carte>
          ))}
        </ul>
      )}
    </Section>
  );
}
