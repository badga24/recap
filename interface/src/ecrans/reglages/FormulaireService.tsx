import { useEffect, useState, type FormEvent } from "react";
import { travail } from "@/api/analyse";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Case, Etiquette, Saisie } from "@/bibliotheque/Champs";

/** Des réglages de départ. L'adresse et le modèle restent modifiables. */
const SERVICES = {
  claude: { nom: "Claude", protocole: "anthropic", adresse: "", modele: "claude-opus-5-6", cle: true },
  openai: { nom: "OpenAI", protocole: "openai", adresse: "https://api.openai.com/v1", modele: "", cle: true },
  mistral: { nom: "Mistral", protocole: "openai", adresse: "https://api.mistral.ai/v1", modele: "", cle: true },
  autre: { nom: "", protocole: "openai", adresse: "https://", modele: "", cle: true },
  ollama: { nom: "Ollama", protocole: "openai", adresse: "http://localhost:11434/v1", modele: "", cle: false },
  lmstudio: { nom: "LM Studio", protocole: "openai", adresse: "http://localhost:1234/v1", modele: "", cle: false },
} as const;

export type Service = keyof typeof SERVICES;

/** Un modèle que l'app appelle elle-même : avec une clé, ou servi par une app de l'ordinateur. */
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
        nom: texte("nom"), protocole: depart.protocole, adresse: texte("adresse") || null, modele: texte("modele"),
        images: lu.has("images"), cle: texte("cle") || null,
      });
      await apres();
    });
  };

  return (
    <Carte en="form" onSubmit={ajouter} className="space-y-3">
      {!depart.cle && <p className="text-sm text-on-surface-variant">Ouvre d'abord {depart.nom}, avec un modèle déjà téléchargé. Rien ne sort de chez toi.</p>}
      <Etiquette>Nom<Saisie name="nom" required defaultValue={depart.nom} maxLength={60} /></Etiquette>
      {depart.protocole === "openai" && <Etiquette>Adresse<Saisie name="adresse" required type="url" defaultValue={depart.adresse} /></Etiquette>}
      <Etiquette>
        Modèle, tel que ce service le nomme
        <Saisie name="modele" required defaultValue={depart.modele} list="proposes" autoComplete="off" />
      </Etiquette>
      <datalist id="proposes">{proposes.map((m) => <option key={m} value={m} />)}</datalist>
      {depart.cle && <Etiquette>Clé<Saisie name="cle" type="password" required autoComplete="off" /></Etiquette>}
      <Case className="text-sm" name="images" defaultChecked>Ce modèle sait regarder des images</Case>
      <Bouton disabled={enCours}>Relier</Bouton>
      <p role="status" className="text-sm text-error">{message}</p>
    </Carte>
  );
}
