import type { FormEvent } from "react";
import { commande, portes, type Acces, type Accueil, type Connexion } from "@/api/connexions";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Liste, Saisie } from "@/bibliotheque/Champs";
import { Copier } from "@/bibliotheque/Copier";
import { moment } from "@/communs/textes";

export type AccesCree = { nom: string; enLigne: boolean } & Acces;

/** Une IA qui vient chercher le travail elle-même. « revoir » : tant que son code est encore connu. */
export function LigneAcces({ connexion: x, apres, revoir }: { connexion: Connexion; apres: () => Promise<void>; revoir?: () => void }) {
  const { message, enCours, agir } = useAction();
  const couper = () => confirm(`Couper l'accès de ${x.nom} ? Ce qu'elle a déjà fait est gardé.`) && void agir(async () => {
    await portes.couper(x.id);
    await apres();
  });
  return (
    <Carte en="li">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium wrap-anywhere">{x.nom}</p>
          <p className="text-sm text-on-surface-variant">
            {x.portee === "locale" ? "Installé sur cet ordinateur" : "Lien en ligne"} · {x.voir_images ? "voit les images" : "ne voit pas les images"}
            {x.expire_le && ` · jusqu'au ${moment(`${x.expire_le}Z`)}`}
            {x.vue_le ? ` · dernière activité : ${moment(`${x.vue_le}Z`)}` : " · pas encore utilisée"}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {revoir && <Bouton onClick={revoir} aria-haspopup="dialog" genre="cadre">Comment faire</Bouton>}
          <Bouton disabled={enCours} onClick={couper} genre="discret">Couper</Bouton>
        </div>
      </div>
      <p role="status" className="text-sm text-error">{message}</p>
    </Carte>
  );
}

/** En ligne, l'accès a toujours une fin. */
export function FormulaireAcces({ accueil: a, enLigne, apres }: { accueil: Accueil; enLigne: boolean; apres: (a: AccesCree) => Promise<void> }) {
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
    <form onSubmit={relier} className="space-y-3">
      <p className="text-sm text-on-surface-variant">
        Elle ne voit que les sessions que tu lui confies.
        {!enLigne && " Elle vient chercher le travail et le rend, dans ta propre conversation."}
        {!enLigne && a.apps.length > 0 && ` Trouvées sur cet ordinateur : ${a.apps.join(", ")}.`}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Etiquette>Nom<Saisie name="nom" required maxLength={60} defaultValue={enLigne ? "" : libre ?? ""} placeholder={enLigne ? "ChatGPT" : "Claude Code"} /></Etiquette>
        <Etiquette>
          Accès
          <Liste name="jours" defaultValue={enLigne ? "7" : ""}>
            {!enLigne && <option value="">Jusqu'à ce que je le coupe</option>}
            <option value="1">Un jour</option>
            <option value="7">7 jours</option>
            <option value="30">30 jours</option>
          </Liste>
        </Etiquette>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="images" className="mt-1" />
        <span>Elle peut voir les images des analyses que je lui confie. Sans cela, elle ne reçoit que du texte.</span>
      </label>
      <Bouton disabled={enCours}>{enLigne ? "Créer le lien" : "Créer l'accès"}</Bouton>
      <p role="status" className="text-sm text-error">{message}</p>
    </form>
  );
}

/** Ce qu'il reste à faire dans l'IA. L'app ne garde pas le code de l'accès : il n'est donné qu'à sa création. */
export function ModeAcces({ acces: a }: { acces: AccesCree }) {
  return (
    <>
      <p className="mt-3 text-sm text-on-surface-variant">Garde cette adresse pour toi : elle contient le code de l'accès, et ne pourra plus être relue une fois cette page quittée.</p>
      {a.enLigne
        ? <Copier nom="Lien à donner dans les réglages de ton IA (connecteurs, serveur MCP)" texte={a.adresse} />
        : (
          <>
            <Copier nom="Claude Code, dans un terminal" texte={commande(["claude", "mcp", "add", "--scope", "user", "--transport", "http", "recap", a.adresse])} />
            <Copier nom="Codex, dans un terminal" texte={commande(["codex", "mcp", "add", "recap", "--url", a.adresse])} />
            <Copier nom="Une autre app : l'adresse du serveur MCP" texte={a.adresse} />
            <Copier nom="Si elle ne prend qu'un programme" texte={commande(a.programme)} />
          </>
        )}
      <p className="mt-3 text-sm">Ensuite, choisis « {a.nom} » comme modèle pour une analyse ou une histoire. L'app te donnera la phrase à lui dire.</p>
    </>
  );
}
