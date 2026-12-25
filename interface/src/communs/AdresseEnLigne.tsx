import type { FormEvent } from "react";
import { bouton, boutonCadre, boutonDiscret, carte, champ } from "@/bibliotheque/styles";
import { portes, type Exterieur } from "@/donnees/connexions";
import { useAction } from "@/donnees/useAction";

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
  const possible = e.fixe !== null || e.tunnel_installe;

  return (
    <div className={carte}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">Adresse en ligne : {e.ouverte ? "ouverte" : "fermée"}</p>
        {e.ouverte
          ? <button disabled={enCours} onClick={() => faire(portes.fermer)} className={bouton}>Fermer</button>
          : possible && <button disabled={enCours} onClick={() => faire(portes.ouvrir)} className={boutonCadre}>{enCours ? "Ouverture…" : "Ouvrir"}</button>}
      </div>
      {e.ouverte
        ? <p className="mt-1 text-sm text-on-surface-variant wrap-anywhere">{e.adresse}. Garde l'ordinateur allumé et l'app ouverte : tout s'arrête quand tu coupes l'app.</p>
        : <p className="mt-1 text-sm text-on-surface-variant">Elle sert aux IA en ligne et aux liens de partage. On n'y trouve ni tes photos, ni tes réglages : seulement ce que tu relies ou partages.</p>}
      {!e.fixe && e.tunnel_installe && <p className="mt-1 text-sm text-on-surface-variant">Elle passe par Cloudflare et change à chaque ouverture : les anciens liens ne marchent plus.</p>}
      {!possible && (
        <p className="mt-2 text-sm">
          Pour l'ouvrir, installe <a href="https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/" target="_blank" rel="noreferrer" className="text-tertiary underline">cloudflared</a>, gratuit et sans compte, puis recharge cette page.
        </p>
      )}
      <details className="mt-2">
        <summary className={`-mx-2 inline-block cursor-pointer ${boutonDiscret}`}>J'ai déjà une adresse à moi</summary>
        <form onSubmit={choisir} className="mt-1">
          <label className="block text-sm">
            Adresse, qui doit mener au port 8757 de cet ordinateur
            <input name="adresse" type="url" key={e.fixe} defaultValue={e.fixe ?? ""} placeholder="https://recap.exemple.fr" className={champ} />
          </label>
          <button disabled={enCours} className={`mt-2 ${boutonCadre}`}>Enregistrer</button>
        </form>
      </details>
      <p role="status" className="text-sm text-error">{message}</p>
    </div>
  );
}
