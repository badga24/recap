import { useState } from "react";
import type { Moteur } from "@/api/analyse";
import type { Accueil } from "@/api/connexions";
import type { Evenement } from "@/api/evenements";
import { aDistance } from "@/api/programme";
import type { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Tuile } from "@/bibliotheque/Tuile";
import { AdresseEnLigne } from "@/communs/AdresseEnLigne";
import { t } from "@/langues";
import { LigneAcces, type AccesCree } from "./AccesMCP";
import { FenetreRelier, VOIES, type Etape, type Voie } from "./FenetreRelier";
import { LigneFournisseur } from "./LigneFournisseur";
import { Section } from "./Section";

type Props = {
  connexions: ReturnType<typeof useDonnees<Accueil>>;
  machine: { donnees?: { moteurs: Moteur[]; evenements: Evenement[] }; erreur: string; recharger: () => Promise<void> };
};

/** Tout ce qui relie une IA est ici : celles qui le sont déjà et leurs modèles, puis les façons d'en ajouter une, chacune dans sa fenêtre. */
export function RelierIA({ connexions, machine }: Props) {
  const [etape, setEtape] = useState<Etape>();
  // Le code d'un accès n'est donné qu'une fois : gardé ici, il peut être relu tant que la page reste ouverte.
  const [crees, setCrees] = useState<AccesCree[]>([]);
  const recharger = async () => void (await Promise.all([connexions.recharger(), machine.recharger()]));
  const accueil = connexions.donnees;
  // Les modèles locaux ont leur section, les accès MCP leur propre ligne. Une app absente de l'ordinateur n'est pas reliée.
  const moteurs = machine.donnees?.moteurs.filter((m) => m.genre === "api" || (m.genre === "commande" && m.pret)) ?? [];
  const reliees = moteurs.length + (accueil?.connexions.length ?? 0);

  return (
    <Section
      id="ia"
      explication={<>{t("Elle regarde les photos et écrit les histoires.")}{" "}<LienTexte href="#/confidentialite">{t("Ce qu'elle reçoit de toi")}</LienTexte></>}
      aide={t("Il en faut une qui regarde les images et une qui écrit : la même peut faire les deux. Chacune a sa liste de modèles : s'il en manque un, ajoute-le avec son nom exact. Sans IA, tu peux relever à la main ce qu'on voit sur les photos, et l'app met en images. Seule l'écriture des histoires en demande une.")}
    >
      <Alerte reessayer={recharger}>{connexions.erreur || machine.erreur}</Alerte>
      {reliees > 0 && (
        <ul aria-label={t("IA reliées")} className="mt-3 space-y-2">
          {moteurs.map((m) => <LigneFournisseur key={m.id} moteur={m} evenements={machine.donnees!.evenements} apres={machine.recharger} />)}
          {accueil?.connexions.map((x) => {
            const acces = crees.find((a) => a.id === x.id);
            return <LigneAcces key={x.id} connexion={x} apres={recharger} revoir={acces && (() => setEtape({ acces }))} />;
          })}
        </ul>
      )}
      {aDistance() && <p className="mt-3 text-sm">{t("Pour en relier une ou en retirer une, va sur l'ordinateur où Recap est installé.")}</p>}
      {accueil && !aDistance() && (
        <>
          <h4 className="mt-6 font-medium">{reliees > 0 ? t("En relier une autre") : t("Comment la relier ?")}</h4>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            {(Object.keys(VOIES) as Voie[]).map((voie) => (
              <li key={voie}>
                <Tuile genre="debout" Icone={VOIES[voie].Icone} titre={VOIES[voie].titre} detail={VOIES[voie].detail} aria-haspopup="dialog" onClick={() => setEtape({ voie })} />
              </li>
            ))}
          </ul>
          {/* Ouverte, elle reste en vue : on doit toujours pouvoir la fermer. */}
          {accueil.exterieur.ouverte && <div className="mt-3"><AdresseEnLigne exterieur={accueil.exterieur} apres={connexions.recharger} /></div>}
          {etape && (
            <FenetreRelier
              etape={etape}
              aller={setEtape}
              accueil={accueil}
              recharger={recharger}
              cree={(acces) => {
                setCrees([...crees, acces]);
                setEtape({ acces });
              }}
            />
          )}
        </>
      )}
    </Section>
  );
}
