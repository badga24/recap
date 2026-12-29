import type { FormEvent } from "react";
import { commande, portes, type Acces, type Accueil, type Connexion } from "@/api/connexions";
import { aDistance } from "@/api/programme";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Liste, Saisie } from "@/bibliotheque/Champs";
import { Copier } from "@/bibliotheque/Copier";
import { moment } from "@/communs/textes";
import { t } from "@/langues";

export type AccesCree = { nom: string; enLigne: boolean } & Acces;

/** Une IA qui vient chercher le travail elle-même. « revoir » : tant que son code est encore connu. */
export function LigneAcces({ connexion: x, apres, revoir }: { connexion: Connexion; apres: () => Promise<void>; revoir?: () => void }) {
  const { message, enCours, agir } = useAction();
  const couper = () => confirm(t("Couper l'accès de {nom} ? Ce qu'elle a déjà fait est gardé.", { nom: x.nom })) && void agir(async () => {
    await portes.couper(x.id);
    await apres();
  });
  return (
    <Carte en="li">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium wrap-anywhere">{x.nom}</p>
          <p className="text-sm text-on-surface-variant">
            {x.portee === "locale" ? t("Installé sur cet ordinateur") : t("Lien en ligne")} · {x.voir_images ? t("voit les images") : t("ne voit pas les images")}
            {x.expire_le && ` · ${t("jusqu'au {date}", { date: moment(`${x.expire_le}Z`) })}`}
            {x.vue_le ? ` · ${t("dernière activité : {date}", { date: moment(`${x.vue_le}Z`) })}` : ` · ${t("pas encore utilisée")}`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {revoir && <Bouton onClick={revoir} aria-haspopup="dialog" genre="cadre">{t("Comment faire")}</Bouton>}
          {!aDistance() && <Bouton disabled={enCours} onClick={couper} genre="discret">{t("Couper")}</Bouton>}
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
  const libre = a.apps.map((x) => t("{nom} (reliée)", { nom: x })).find((n) => !pris.has(n));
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
        {t("Elle ne voit que les sessions que tu lui confies.")}
        {!enLigne && ` ${t("Elle vient chercher le travail et le rend, dans ta propre conversation.")}`}
        {!enLigne && a.apps.length > 0 && ` ${t("Trouvées sur cet ordinateur : {apps}.", { apps: a.apps.join(", ") })}`}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Etiquette>{t("Nom")}<Saisie name="nom" required maxLength={60} defaultValue={enLigne ? "" : libre ?? ""} placeholder={enLigne ? "ChatGPT" : "Claude Code"} /></Etiquette>
        <Etiquette>
          {t("Accès")}
          <Liste name="jours" defaultValue={enLigne ? "7" : ""}>
            {!enLigne && <option value="">{t("Jusqu'à ce que je le coupe")}</option>}
            <option value="1">{t("Un jour")}</option>
            <option value="7">{t("7 jours")}</option>
            <option value="30">{t("30 jours")}</option>
          </Liste>
        </Etiquette>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="images" className="mt-1" />
        <span>{t("Elle peut voir les images des analyses que je lui confie. Sans cela, elle ne reçoit que du texte.")}</span>
      </label>
      <Bouton disabled={enCours}>{enLigne ? t("Créer le lien") : t("Créer l'accès")}</Bouton>
      <p role="status" className="text-sm text-error">{message}</p>
    </form>
  );
}

/** Ce qu'il reste à faire dans l'IA. L'app ne garde pas le code de l'accès : il n'est donné qu'à sa création. */
export function ModeAcces({ acces: a }: { acces: AccesCree }) {
  return (
    <>
      <p className="mt-3 text-sm text-on-surface-variant">{t("Garde cette adresse pour toi : elle contient le code de l'accès, et ne pourra plus être relue une fois cette page quittée.")}</p>
      {a.enLigne
        ? <Copier nom={t("Lien à donner dans les réglages de ton IA (connecteurs, serveur MCP)")} texte={a.adresse} />
        : (
          <>
            <Copier nom={t("Claude Code, dans un terminal")} texte={commande(["claude", "mcp", "add", "--scope", "user", "--transport", "http", "recap", a.adresse])} />
            <Copier nom={t("Codex, dans un terminal")} texte={commande(["codex", "mcp", "add", "recap", "--url", a.adresse])} />
            <Copier nom={t("Une autre app : l'adresse du serveur MCP")} texte={a.adresse} />
            <Copier nom={t("Si elle ne prend qu'un programme")} texte={commande(a.programme)} />
          </>
        )}
      <p className="mt-3 text-sm">{t("Ensuite, choisis « {nom} » comme modèle pour une analyse ou une histoire. L'app te donnera la phrase à lui dire.", { nom: a.nom })}</p>
    </>
  );
}
