import { useState } from "react";
import type { AQui } from "@/api/analyse";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Etiquette, Zone } from "@/bibliotheque/Champs";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Pastille } from "@/bibliotheque/Pastille";
import { ChoixModele } from "@/communs/ChoixModele";
import { aQui, parDefaut, type Choix } from "@/communs/modeles";
import { phrase, t } from "@/langues";

type Props = { nom: string; exemple: string; idees: string[]; bouton: string; ias: Choix[]; envoyer: (voulue: string, a: AQui) => Promise<unknown> };

/** Dire à une IA ce qu'on veut voir, avec ses mots : une nouvelle scène, ou une retouche. */
export function DemanderScene({ nom, exemple, idees, bouton, ias, envoyer }: Props) {
  const [voulue, setVoulue] = useState("");
  const [cle, setCle] = useState(() => parDefaut(ias, "decorer"));
  const { message, enCours, agir } = useAction();
  const choisi = ias.find((c) => c.cle === cle);

  if (!ias.some((c) => c.moteur.pret)) {
    return <p className="mt-3 text-sm text-on-surface-variant">{phrase("<a>Relie une IA</a> pour qu'elle écrive tes scènes.", { a: (x) => <LienTexte href="#/reglages/ia">{x}</LienTexte> })}</p>;
  }
  return (
    <form
      className="mt-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (choisi && await agir(() => envoyer(voulue.trim(), aQui(choisi)))) setVoulue("");
      }}
    >
      <Etiquette>{nom}<Zone value={voulue} rows={2} maxLength={1000} placeholder={exemple} onChange={(e) => setVoulue(e.target.value)} /></Etiquette>
      <div className="mt-2 flex flex-wrap gap-2">
        {idees.map((x) => <Pastille key={x} type="button" etat="proposee" onClick={() => setVoulue(x)}>{x}</Pastille>)}
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1"><ChoixModele nom={t("Modèle qui écrit la scène")} sans={t("Choisis un modèle")} choix={ias} valeur={cle} changer={setCle} /></div>
        <Bouton disabled={enCours || !choisi || voulue.trim().length < 3}>{bouton}</Bouton>
      </div>
      {choisi?.en_ligne && <p className="mt-3 text-sm text-on-surface-variant">{t("Part vers {nom} : ce que tu écris ici, avec des numéros à la place des noms. Aucune photo.", { nom: choisi.moteur.nom })}</p>}
      <p role="status" className="mt-2 text-sm text-error wrap-anywhere">{message}</p>
    </form>
  );
}
