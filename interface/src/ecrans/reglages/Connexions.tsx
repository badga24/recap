import { useState, type FormEvent } from "react";
import { Alerte } from "@/bibliotheque/Alerte";
import { Copier } from "@/bibliotheque/Copier";
import { bouton, boutonDiscret, carte, champ } from "@/bibliotheque/styles";
import { AdresseEnLigne } from "@/communs/AdresseEnLigne";
import { moment } from "@/communs/textes";
import { commande, portes, type Acces, type Accueil, type Connexion } from "@/donnees/connexions";
import { useAction } from "@/donnees/useAction";
import { useDonnees } from "@/donnees/useDonnees";

/** Les IA qui viennent chercher le travail elles-mêmes. */
export function Connexions() {
  const { donnees, erreur, recharger } = useDonnees(portes.lister);
  const [acces, setAcces] = useState<{ nom: string; enLigne: boolean } & Acces>();
  return (
    <section aria-labelledby="connexions">
      <h3 id="connexions" className="text-lg titre">Relier ton IA</h3>
      <p className="mt-1 text-sm text-on-surface-variant">
        Une app comme Claude Code ou ChatGPT vient chercher le travail et le rend, dans ta propre conversation. Elle ne voit que les sessions que tu lui confies, sans aucun prénom.
      </p>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {donnees && (
        <div className="mt-3 space-y-3">
          {donnees.connexions.length > 0 && <ul className="space-y-2">{donnees.connexions.map((x) => <Ligne key={x.id} connexion={x} apres={async () => {
            if (acces?.id === x.id) setAcces(undefined);
            await recharger();
          }} />)}</ul>}
          {acces && <Mode key={acces.id} acces={acces} />}
          <Relier key={donnees.connexions.length} accueil={donnees} apres={async (a) => {
            setAcces(a);
            await recharger();
          }} />
          <AdresseEnLigne exterieur={donnees.exterieur} apres={recharger} />
        </div>
      )}
    </section>
  );
}

function Ligne({ connexion: x, apres }: { connexion: Connexion; apres: () => Promise<void> }) {
  const { message, enCours, agir } = useAction();
  const couper = () => confirm(`Couper l'accès de ${x.nom} ? Ce qu'elle a déjà fait est gardé.`) && void agir(async () => {
    await portes.couper(x.id);
    await apres();
  });
  return (
    <li className={carte}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium wrap-anywhere">{x.nom}</p>
          <p className="text-sm text-on-surface-variant">
            {x.portee === "locale" ? "Sur cet ordinateur" : "En ligne"} · {x.voir_images ? "voit les images" : "ne voit pas les images"}
            {x.expire_le && ` · jusqu'au ${moment(`${x.expire_le}Z`)}`}
            {x.vue_le ? ` · dernière activité : ${moment(`${x.vue_le}Z`)}` : " · pas encore utilisée"}
          </p>
        </div>
        <button disabled={enCours} onClick={couper} className={boutonDiscret}>Couper</button>
      </div>
      <p role="status" className="text-sm text-error">{message}</p>
    </li>
  );
}

function Relier({ accueil: a, apres }: { accueil: Accueil; apres: (a: { nom: string; enLigne: boolean } & Acces) => Promise<void> }) {
  const [enLigne, setEnLigne] = useState(false);
  const { message, enCours, agir } = useAction();
  const pris = new Set(a.connexions.map((x) => x.nom));
  const libre = a.apps.map((x) => `${x} (reliée)`).find((n) => !pris.has(n));
  const relier = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const nom = String(lu.get("nom") ?? "").trim();
    void agir(async () => {
      const r = await portes.relier({ nom, en_ligne: enLigne, voir_images: lu.has("images"), jours: Number(lu.get("jours")) || null });
      await apres({ ...r, nom, enLigne });
    });
  };
  return (
    <form onSubmit={relier} className={`space-y-3 ${carte}`}>
      <p className="font-medium">Relier une IA</p>
      {a.apps.length > 0 && <p className="text-sm text-on-surface-variant">Trouvées sur cet ordinateur : {a.apps.join(", ")}.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">Nom<input name="nom" required maxLength={60} defaultValue={enLigne ? "" : libre ?? ""} key={String(enLigne)} placeholder="ChatGPT" className={champ} /></label>
        <label className="block text-sm">
          Où elle se trouve
          <select value={enLigne ? "oui" : "non"} onChange={(e) => setEnLigne(e.target.value === "oui")} className={champ}>
            <option value="non">Une app sur cet ordinateur</option>
            <option value="oui" disabled={!a.exterieur.ouverte}>En ligne{a.exterieur.ouverte ? "" : " (ouvre d'abord l'adresse)"}</option>
          </select>
        </label>
        <label className="block text-sm">
          Accès
          <select name="jours" key={String(enLigne)} defaultValue={enLigne ? "7" : ""} className={champ}>
            {!enLigne && <option value="">Jusqu'à ce que je le coupe</option>}
            <option value="1">Un jour</option>
            <option value="7">7 jours</option>
            <option value="30">30 jours</option>
          </select>
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="images" className="mt-1" />
        <span>Elle peut voir les images des analyses que je lui confie. Sans cela, elle ne reçoit que du texte.</span>
      </label>
      <button disabled={enCours} className={bouton}>Créer l'accès</button>
      <p role="status" className="text-sm text-error">{message}</p>
    </form>
  );
}

/** Montré une seule fois : l'app ne garde pas le code de l'accès. */
function Mode({ acces: a }: { acces: { nom: string; enLigne: boolean } & Acces }) {
  return (
    <div className="rounded-xl border border-primary bg-surface p-5">
      <p className="font-medium">{a.nom} : à faire maintenant</p>
      <p className="mt-1 text-sm text-on-surface-variant">Garde cette adresse pour toi : elle contient le code de l'accès, et ne sera plus montrée.</p>
      {a.enLigne
        ? <Copier nom="Adresse du serveur MCP, à donner dans les réglages de ton IA (connecteurs)" texte={a.adresse} />
        : (
          <>
            <Copier nom="Claude Code, dans un terminal" texte={commande(["claude", "mcp", "add", "--scope", "user", "--transport", "http", "recap", a.adresse])} />
            <Copier nom="Codex, dans un terminal" texte={commande(["codex", "mcp", "add", "recap", "--url", a.adresse])} />
            <Copier nom="Une autre app : l'adresse du serveur MCP" texte={a.adresse} />
            <Copier nom="Si elle ne prend qu'un programme" texte={commande(a.programme)} />
          </>
        )}
      <p className="mt-3 text-sm">Ensuite, choisis « {a.nom} » comme modèle pour une analyse ou une histoire. L'app te donnera la phrase à lui dire.</p>
    </div>
  );
}
