import { useEffect, useState, type FormEvent } from "react";
import { travail } from "@/api/analyse";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Case, Etiquette, Saisie } from "@/bibliotheque/Champs";
import { t } from "@/langues";

/** Des réglages de départ. « connus » : l'app connaît déjà ses modèles, et les autres s'ajoutent ensuite. */
const SERVICES = {
  claude: { nom: "Claude", protocole: "anthropic", adresse: "", connus: true, cle: true },
  openai: { nom: "OpenAI", protocole: "openai", adresse: "https://api.openai.com/v1", connus: true, cle: true },
  mistral: { nom: "Mistral", protocole: "openai", adresse: "https://api.mistral.ai/v1", connus: true, cle: true },
  autre: { nom: "", protocole: "openai", adresse: "https://", connus: false, cle: true },
  ollama: { nom: "Ollama", protocole: "openai", adresse: "http://localhost:11434/v1", connus: false, cle: false },
  lmstudio: { nom: "LM Studio", protocole: "openai", adresse: "http://localhost:1234/v1", connus: false, cle: false },
} as const;

export type Service = keyof typeof SERVICES;

/** Une IA que l'app appelle elle-même : avec une clé, ou servi par une app de l'ordinateur. */
export function FormulaireService({ service, apres }: { service: Service; apres: () => Promise<void> }) {
  const depart = SERVICES[service];
  const [proposes, setProposes] = useState<string[]>([]);
  const { message, enCours, agir } = useAction();

  useEffect(() => {
    if (!depart.cle) travail.modelesProposes(depart.adresse).then(setProposes, () => setProposes([]));
  }, [depart]);

  const ajouter = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = (n: string) => String(lu.get(n) ?? "").trim();
    void agir(async () => {
      await travail.ajouterService({
        nom: texte("nom"), protocole: depart.protocole, adresse: texte("adresse") || null, modele: texte("modele") || null,
        images: depart.connus || lu.has("images"), cle: texte("cle") || null,
      });
      await apres();
    });
  };

  return (
    <form onSubmit={ajouter} className="space-y-3">
      {!depart.cle && <p className="text-sm text-on-surface-variant">{t("Ouvre d'abord {nom}, avec un modèle déjà téléchargé.", { nom: depart.nom })}</p>}
      <Etiquette>{t("Nom")}<Saisie name="nom" required defaultValue={depart.nom} maxLength={60} /></Etiquette>
      {depart.protocole === "openai" && <Etiquette>{t("Adresse")}<Saisie name="adresse" required type="url" defaultValue={depart.adresse} /></Etiquette>}
      {!depart.connus && (
        <Etiquette>
          {t("Modèle, tel que ce service le nomme")}
          <Saisie name="modele" required list="proposes" autoComplete="off" />
        </Etiquette>
      )}
      <datalist id="proposes">{proposes.map((m) => <option key={m} value={m} />)}</datalist>
      {depart.cle && <Etiquette>{t("Clé")}<Saisie name="cle" type="password" required autoComplete="off" /></Etiquette>}
      {!depart.connus && <Case className="text-sm" name="images" defaultChecked>{t("Ce modèle sait regarder des images")}</Case>}
      <Bouton disabled={enCours}>{t("Relier")}</Bouton>
      <p role="status" className="text-sm text-error">{message}</p>
    </form>
  );
}
