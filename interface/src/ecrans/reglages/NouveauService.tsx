import { useState, type FormEvent } from "react";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Case, Etiquette, Saisie } from "@/bibliotheque/Champs";
import { travail } from "@/donnees/analyse";
import { useAction } from "@/donnees/useAction";

/** Des réglages de départ. L'adresse et le modèle restent modifiables. */
const MODELES = {
  claude: { titre: "Claude (clé Anthropic)", nom: "Claude", protocole: "anthropic", adresse: "", modele: "claude-opus-5-6", cle: true },
  openai: { titre: "OpenAI (clé)", nom: "OpenAI", protocole: "openai", adresse: "https://api.openai.com/v1", modele: "", cle: true },
  mistral: { titre: "Mistral (clé)", nom: "Mistral", protocole: "openai", adresse: "https://api.mistral.ai/v1", modele: "", cle: true },
  ollama: { titre: "Ollama, sur cet ordinateur", nom: "Ollama", protocole: "openai", adresse: "http://localhost:11434/v1", modele: "", cle: false },
  lmstudio: { titre: "LM Studio, sur cet ordinateur", nom: "LM Studio", protocole: "openai", adresse: "http://localhost:1234/v1", modele: "", cle: false },
  autre: { titre: "Un autre service compatible", nom: "", protocole: "openai", adresse: "https://", modele: "", cle: true },
} as const;

export function NouveauService({ apres }: { apres: () => Promise<void> }) {
  const [choix, setChoix] = useState<keyof typeof MODELES | "">("");
  const [proposes, setProposes] = useState<string[]>([]);
  const { message, enCours, agir } = useAction();
  const depart = choix ? MODELES[choix] : undefined;

  const choisir = async (c: typeof choix) => {
    setChoix(c);
    setProposes(c && !MODELES[c].cle ? await travail.modelesProposes(MODELES[c].adresse).catch(() => []) : []);
  };
  const ajouter = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const texte = (n: string) => String(lu.get(n) ?? "").trim();
    if (await agir(async () => {
      await travail.ajouterService({
        nom: texte("nom"), protocole: depart!.protocole, adresse: texte("adresse") || null, modele: texte("modele"),
        images: lu.has("images"), cle: texte("cle") || null,
      });
      await apres();
    })) setChoix("");
  };

  return (
    <section aria-labelledby="service">
      <h3 id="service" className="text-lg titre">Relier un autre modèle</h3>
      <p className="mt-1 text-sm text-on-surface-variant">Avec ta clé, ou un modèle déjà lancé sur ton ordinateur. La clé est gardée dans le trousseau du système, jamais avec tes données.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {(Object.keys(MODELES) as (keyof typeof MODELES)[]).map((c) => (
          <Bouton key={c} aria-pressed={choix === c} onClick={() => choisir(choix === c ? "" : c)} genre="cadre" choisi={choix === c}>{MODELES[c].titre}</Bouton>
        ))}
      </div>
      {depart && (
        <Carte en="form" key={choix} onSubmit={ajouter} className="mt-3 space-y-3">
          <Etiquette>Nom<Saisie name="nom" required defaultValue={depart.nom} maxLength={60} /></Etiquette>
          {depart.protocole === "openai" && <Etiquette>Adresse<Saisie name="adresse" required type="url" defaultValue={depart.adresse} /></Etiquette>}
          <Etiquette>
            Modèle, tel que ce service le nomme
            <Saisie name="modele" required defaultValue={depart.modele} list="proposes" autoComplete="off" />
          </Etiquette>
          <datalist id="proposes">{proposes.map((m) => <option key={m} value={m} />)}</datalist>
          {depart.cle && <Etiquette>Clé<Saisie name="cle" type="password" required autoComplete="off" /></Etiquette>}
          <Case className="text-sm" name="images" defaultChecked>Ce modèle sait regarder des images</Case>
          <Bouton disabled={enCours}>Ajouter</Bouton>
          <p role="status" className="text-sm text-error">{message}</p>
        </Carte>
      )}
    </section>
  );
}
