import type { ReactNode } from "react";
import { travail, type Moteur } from "@/api/analyse";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Carte } from "@/bibliotheque/Carte";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { enListe } from "@/communs/textes";
import { phrase, t } from "@/langues";

/** Ce que chaque travail envoie. À tenir à jour avec les demandes bâties par src/recap/domaines/ : cette page est une promesse. */
const ENVOIS = [
  [t("Analyser tes photos"), t("Une copie réduite de chaque photo, sans le lieu ni la date enregistrés par l'appareil. Les visages y sont visibles, avec un numéro. D'une vidéo, seulement quelques images, jamais le son. Et ce que tu fais repérer en plus, avec tes mots.")],
  [t("Lire tes textes"), t("Tes anecdotes et le texte de tes documents. Et ce que tu fais repérer en plus, avec tes mots.")],
  [t("Écrire une histoire"), t("Les faits relevés, tes textes, tes consignes, ce que tu fais repérer en plus, le ton choisi, le nom et la date des événements, et s'il faut écrire « il » ou « elle ». Aucune photo.")],
  [t("Mettre en images"), t("L'histoire, le format des photos et ce qu'on y voit, et la description de tes scènes. Aucune photo.")],
  [t("Écrire une scène"), t("Ce que tu veux voir, avec tes mots, et la scène à retoucher. Aucune photo, aucun texte de tes récaps.")],
  [t("Ce que l'app repère"), t("Ta conversation avec elle et la fiche. Si tu lances un test : les photos ou le texte que tu y mets, comme pour une analyse.")],
  [t("Régler ta signature"), t("Le texte où tu la décris, et tes couleurs. Pour tes motifs : ce que tu veux voir, l'univers, ce qu'on dessine autour et ce qu'il faut éviter.")],
] as const;

const recoit = (m: Moteur) => {
  if (!m.en_ligne) return t("Elle travaille sur ton ordinateur.");
  const ici = m.modeles.filter((x) => !x.en_ligne);
  if (ici.length > 0) return t("Sur ton ordinateur, sauf avec {modeles} : en ligne, elle reçoit ce que tu lui confies.", { modeles: enListe(m.modeles.filter((x) => x.en_ligne).map((x) => x.libelle)) });
  return "scene" in m.travaux ? t("En ligne : elle reçoit ce que tu lui confies, photos comprises.") : t("En ligne : elle reçoit ce que tu lui confies, sans les photos.");
};

function Partie({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h3 className="text-lg titre">{titre}</h3>
      {children}
    </section>
  );
}

/** Où sont les données, et ce qu'une IA en reçoit. Elle dit aussi ce que l'app ne sait pas protéger. */
export function PageConfidentialite() {
  const { donnees, erreur, recharger } = useDonnees(travail.moteurs);
  const ias = donnees?.filter((m) => m.genre !== "local" && m.pret);

  return (
    <main className="mt-6">
      <LienTexte href="#/reglages" genre="retour">{t("← Réglages")}</LienTexte>
      <h2 className="mt-4 text-2xl titre">{t("Tes données et les IA")}</h2>
      <p className="mt-2">{t("Tes photos, tes textes et tes récaps sont sur ton ordinateur. Recap n'a ni compte ni serveur : ils n'en sortent que si tu les confies à une IA en ligne, ou si tu partages un récap.")}</p>
      <Alerte reessayer={recharger}>{erreur}</Alerte>

      {ias && (
        <Partie titre={t("Tes IA en ce moment")}>
          <Carte en="ul" className="mt-3 space-y-3">
            {ias.map((m) => (
              <li key={m.id}>
                <p className="font-medium wrap-anywhere">{m.nom}</p>
                <p className="text-sm text-on-surface-variant">{recoit(m)}</p>
              </li>
            ))}
            <li>
              <p className="font-medium">{t("Reconnaissance des visages")}</p>
              <p className="text-sm text-on-surface-variant">{t("Elle travaille toujours sur ton ordinateur.")}</p>
            </li>
          </Carte>
          <p className="mt-3 text-sm">
            {ias.length === 0 && <>{t("Aucune IA n'est reliée.")}{" "}</>}
            <LienTexte href="#/reglages/ia">{ias.length === 0 ? t("En relier une") : t("Voir tes IA dans les réglages")}</LienTexte>
          </p>
        </Partie>
      )}

      <Partie titre={t("Ce qu'une IA en ligne reçoit")}>
        <p className="mt-1 text-sm text-on-surface-variant">{t("Seulement ce qu'il faut pour le travail que tu lui donnes.")}</p>
        <Carte en="dl" className="mt-3 space-y-3">
          {ENVOIS.map(([travailDemande, contenu]) => (
            <div key={travailDemande} className="sm:grid sm:grid-cols-[11rem_1fr] sm:gap-4">
              <dt className="font-medium">{travailDemande}</dt>
              <dd className="text-sm text-on-surface-variant sm:pt-0.5">{contenu}</dd>
            </div>
          ))}
        </Carte>
        <p className="mt-3 text-sm">{t("Avant d'envoyer une analyse, « Voir un exemple exact » te montre une vraie demande, telle qu'elle partira.")}</p>
      </Partie>

      <Partie titre={t("Les noms deviennent des numéros")}>
        <Carte className="mt-3 space-y-3">
          <div>
            <p className="text-sm text-on-surface-variant">{t("Tu écris")}</p>
            <p>{t("Karim a encore perdu les clés de Léa.")}</p>
          </div>
          <div>
            <p className="text-sm text-on-surface-variant">{t("L'IA lit")}</p>
            <p>{phrase("<b>{karim}</b> a encore perdu les clés de <b>{lea}</b>.", { b: (x) => <b>{x}</b> }, { karim: "{p4}", lea: "{p7}" })}</p>
          </div>
        </Carte>
        <p className="mt-3">{t("L'app remet les vrais noms dans la réponse. Mais elle ne peut pas tout cacher :")}</p>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>{t("le nom de quelqu'un que tu n'as pas ajouté, ou un nom mal écrit")}</li>
          <li>{t("un nom lisible sur une photo, comme un badge ou une banderole")}</li>
          <li>{t("une adresse, un numéro ou un secret écrit dans un texte")}</li>
        </ul>
      </Partie>

      <Partie titre={t("Une fois envoyé")}>
        <p className="mt-1">{t("Le service suit ses propres règles : combien de temps il garde ce qu'il reçoit, et s'il s'en sert pour entraîner ses modèles. Regarde les réglages de ton compte chez lui, car Recap ne peut rien y effacer.")}</p>
        <p className="mt-2">{t("Pour que rien ne parte, choisis un modèle qui tourne chez toi, avec Ollama ou LM Studio. Attention : chez Ollama, un modèle dont le nom finit par « cloud » travaille en ligne.")}</p>
      </Partie>

      <Partie titre={t("Quand tu partages un récap")}>
        <p className="mt-1">{t("Qui a la vidéo, la page ou le lien voit les photos choisies et les vrais prénoms. Un lien a une date de fin, ne marche que si l'app est ouverte, et peut être coupé. Il passe par Cloudflare, sauf si tu as ta propre adresse.")}</p>
      </Partie>

      <Partie titre={t("Quand tu ouvres Recap sur un autre appareil")}>
        <p className="mt-1">{t("Tout passe par ton wifi, jamais par Internet, mais sans chiffrement : fais-le chez toi, pas sur un wifi public. Il faut un code pour entrer, et l'accès se ferme quand tu coupes l'app.")}</p>
      </Partie>

      <Partie titre={t("Ce qui reste chez toi")}>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>{t("Tes fichiers d'origine : l'app travaille sur des copies, et supprimer un événement efface ces copies.")}</li>
          <li>{t("La liste des noms, et ce qui sert à reconnaître les visages.")}</li>
          <li>{t("Tes clés, dans le trousseau du système : chacune ne sert qu'à appeler son service.")}</li>
        </ul>
      </Partie>
    </main>
  );
}
