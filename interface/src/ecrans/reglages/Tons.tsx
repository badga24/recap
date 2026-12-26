import { useState, type FormEvent } from "react";
import { recits, type Ton } from "@/api/recaps";
import { useAction } from "@/api/useAction";
import type { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { Etiquette, Saisie, Zone } from "@/bibliotheque/Champs";
import { Section } from "./Section";

/** Les façons de raconter. Celles de l'app se copient, les tiennes se modifient. */
export function Tons({ suivi: { donnees = [], erreur, recharger } }: { suivi: ReturnType<typeof useDonnees<Ton[]>> }) {
  const [ouvert, setOuvert] = useState<{ id: number | null; nom: string; contenu: string }>();
  const { message, enCours, agir } = useAction();

  const enregistrer = async (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const lu = new FormData(evt.currentTarget);
    const t = { nom: String(lu.get("nom") ?? "").trim(), contenu: String(lu.get("contenu") ?? "").trim() };
    if (await agir(async () => {
      await (ouvert!.id === null ? recits.ajouterTon(t) : recits.modifierTon(ouvert!.id, t));
      await recharger();
    })) setOuvert(undefined);
  };
  const supprimer = (t: Ton) => confirm(`Supprimer le ton « ${t.nom} » ? Les histoires déjà écrites restent.`) && agir(async () => {
    await recits.supprimerGuide(t.id);
    await recharger();
  });

  return (
    <Section
      id="tons"
      explication="La façon de raconter tes histoires."
      aide="Un ton est un texte que l'IA suit pour écrire : qui raconte, ce qui est permis, ce qu'il faut éviter. Tu le choisis au moment d'écrire une histoire. Ceux de l'app ne se modifient pas : copie-en un pour en faire le tien."
    >
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      <ul className="mt-3 space-y-2">
        {donnees.map((t) => (
          <Carte en="li" key={t.id} className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium wrap-anywhere">{t.nom}</span>
            <span>
              <Bouton onClick={() => setOuvert(t.fourni ? { id: null, nom: `${t.nom} (copie)`, contenu: t.contenu } : t)} genre="discret">{t.fourni ? "Copier" : "Modifier"}</Bouton>
              {!t.fourni && <Bouton disabled={enCours} onClick={() => supprimer(t)} genre="discret">Supprimer</Bouton>}
            </span>
          </Carte>
        ))}
      </ul>
      {ouvert && (
        <Carte en="form" key={ouvert.id ?? "nouveau"} onSubmit={enregistrer} className="mt-3">
          <Etiquette>Nom<Saisie name="nom" required defaultValue={ouvert.nom} maxLength={60} /></Etiquette>
          <Etiquette className="mt-3">Comment raconter<Zone name="contenu" required minLength={20} defaultValue={ouvert.contenu} rows={16} className="font-mono text-sm" /></Etiquette>
          <div className="mt-3 flex items-center gap-2">
            <Bouton disabled={enCours}>Enregistrer</Bouton>
            <Bouton type="button" onClick={() => setOuvert(undefined)} genre="discret">Annuler</Bouton>
          </div>
        </Carte>
      )}
      <p role="status" className="text-sm text-error">{message}</p>
    </Section>
  );
}
