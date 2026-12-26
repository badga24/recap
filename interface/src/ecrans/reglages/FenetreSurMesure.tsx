import { useState, type FormEvent } from "react";
import type { Moteur } from "@/api/analyse";
import { api, type Evenement, type FicheSurMesure, type LienSurMesure } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Case, Etiquette, Liste, Saisie, Zone } from "@/bibliotheque/Champs";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { t } from "@/langues";
import { DemandeEnUnePhrase } from "./DemandeEnUnePhrase";
import { EssaiSurMesure } from "./EssaiSurMesure";

const VIDE: FicheSurMesure = { libelle: "", regle: "", source: "image", concerne: "personne", precise: "rien", confiance: false };

type Props = { lien?: LienSurMesure; moteurs: Moteur[]; evenements: Evenement[]; fermer: () => void; recharger: () => Promise<void> };

/**
 * Ajouter ou modifier ce que l'IA doit chercher en plus : une phrase, que l'IA traduit en fiche, puis la fiche à relire et à essayer.
 * Où chercher et quoi préciser ne changent plus une fois que ça a servi.
 */
export function FenetreSurMesure({ lien, moteurs, evenements, fermer, recharger }: Props) {
  const appelables = moteurs.filter((m) => m.genre !== "mcp"); // une IA reliée par MCP ne vient que d'elle-même
  const redacteurs = appelables.filter((m) => "textes" in m.travaux);
  const parPhrase = !lien && redacteurs.some((m) => m.pret);
  const [phrase, setPhrase] = useState("");
  const [enPhrase, setEnPhrase] = useState(parPhrase);
  const [reste, setReste] = useState("");
  const [depart] = useState<FicheSurMesure>(() => {
    if (!lien) return VIDE;
    const { id: _id, servi: _servi, ...fiche } = lien;
    return fiche;
  });
  const [fiche, setFiche] = useState(depart);
  const { message, enCours, agir } = useAction();
  const changer = (x: Partial<FicheSurMesure>) => setFiche({ ...fiche, ...x });
  const fige = lien?.servi ?? false;

  const enregistrer = async (evt: FormEvent) => {
    evt.preventDefault();
    if (await agir(async () => {
      await (lien ? api.modifierSurMesure(lien.id, fiche) : api.ajouterSurMesure(fiche));
      await recharger();
    })) fermer();
  };
  const quitter = () => (JSON.stringify(fiche) === JSON.stringify(depart) && !phrase.trim()) || confirm(t("Fermer sans enregistrer tes changements ?"));

  if (enPhrase) {
    return (
      <Fenetre large titre={t("Nouvelle demande")} fermer={fermer} quitter={quitter}>
        <DemandeEnUnePhrase
          phrase={phrase}
          ecrire={setPhrase}
          moteurs={redacteurs}
          recevoir={({ reste: autre, ...proposee }) => {
            setFiche(proposee);
            setReste(autre);
            setEnPhrase(false);
          }}
          passer={() => setEnPhrase(false)}
        />
      </Fenetre>
    );
  }

  return (
    <Fenetre
      large
      titre={lien ? t("Modifier « {nom} »", { nom: lien.libelle }) : t("Ta demande")}
      fermer={fermer}
      quitter={quitter}
      retour={parPhrase ? () => setEnPhrase(true) : undefined}
    >
      <form onSubmit={enregistrer} className="mt-3 space-y-3">
        {reste && <p className="rounded-lg bg-surface-container p-3 text-sm wrap-anywhere">{t("Une demande repère une seule chose. À ajouter ensuite, à part : {reste}", { reste })}</p>}
        <div>
          <Etiquette>
            {t("Ce que l'IA doit repérer")}
            <Zone
              required
              maxLength={1000}
              rows={5}
              value={fiche.regle}
              onChange={(e) => changer({ regle: e.target.value })}
              placeholder={t("Un costume complet ou un accessoire évident. Une simple casquette ne compte pas.")}
              aria-describedby="aide-regle"
            />
          </Etiquette>
          <p id="aide-regle" className="text-sm text-on-surface-variant">
            {fige ? t("Si tu changes ce texte, tout sera à chercher de nouveau. Ce que tu as confirmé ou refusé reste.") : t("Dis quand le noter, et quand ne pas le noter. Les prénoms sont cachés à l'IA.")}
          </p>
        </div>
        <fieldset disabled={fige} className="grid gap-3 disabled:opacity-60 sm:grid-cols-3">
          <Etiquette>
            {t("Où chercher")}
            <Liste value={fiche.source} onChange={(e) => changer({ source: e.target.value as FicheSurMesure["source"] })}>
              <option value="image">{t("Sur les photos")}</option>
              <option value="texte">{t("Dans les textes")}</option>
            </Liste>
          </Etiquette>
          <Etiquette>
            {t("Au sujet de")}
            <Liste
              value={fiche.concerne}
              onChange={(e) => {
                const concerne = e.target.value as FicheSurMesure["concerne"];
                changer({ concerne, precise: concerne === "extrait" && fiche.precise === "personne" ? "rien" : fiche.precise });
              }}
            >
              <option value="personne">{t("Une personne")}</option>
              <option value="extrait">{fiche.source === "image" ? t("La photo entière") : t("Le texte entier")}</option>
            </Liste>
          </Etiquette>
          <Etiquette>
            {t("Ce qu'il faut préciser")}
            <Liste value={fiche.precise} onChange={(e) => changer({ precise: e.target.value as FicheSurMesure["precise"] })}>
              <option value="rien">{t("Rien de plus")}</option>
              <option value="texte">{t("Quoi exactement")}</option>
              {fiche.concerne === "personne" && <option value="personne">{t("Avec qui")}</option>}
            </Liste>
          </Etiquette>
        </fieldset>
        {fige && <p className="text-sm text-on-surface-variant">{t("Où chercher et quoi préciser ne changent plus : cette demande a déjà servi.")}</p>}
        <Etiquette>
          {fiche.concerne === "personne" ? t("Le dire en quelques mots, après un prénom")
            : fiche.source === "image" ? t("Le dire en quelques mots, après « l'image »") : t("Le dire en quelques mots, après « le texte »")}
          <Saisie required maxLength={60} autoComplete="off" value={fiche.libelle} onChange={(e) => changer({ libelle: e.target.value })} placeholder={t("porte un déguisement")} />
        </Etiquette>
        <div>
          <Case checked={fiche.confiance} onChange={(e) => changer({ confiance: e.target.checked })} aria-describedby="aide-confiance" className="text-sm">{t("Utiliser sans me demander")}</Case>
          <p id="aide-confiance" className="text-sm text-on-surface-variant">{t("Sinon, tu confirmes chaque trouvaille dans la relecture.")}</p>
        </div>
        <EssaiSurMesure key={`${fiche.source}-${fiche.concerne}-${fiche.precise}`} fiche={fiche} moteurs={appelables} evenements={evenements} />
        <p role="status" className="text-sm text-error">{message}</p>
        <div className="flex items-center justify-end gap-2">
          <Bouton type="button" onClick={fermer} genre="discret">{t("Annuler")}</Bouton>
          <Bouton disabled={enCours}>{lien ? t("Enregistrer") : t("Ajouter")}</Bouton>
        </div>
      </form>
    </Fenetre>
  );
}
