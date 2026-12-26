import type { ReactNode } from "react";
import { travail, type Moteur } from "@/api/analyse";
import { useDonnees } from "@/api/useDonnees";
import { Alerte } from "@/bibliotheque/Alerte";
import { Carte } from "@/bibliotheque/Carte";
import { LienTexte } from "@/bibliotheque/LienTexte";

/** Ce que chaque travail envoie. À tenir à jour avec les demandes bâties par src/recap/domaines/ : cette page est une promesse. */
const ENVOIS = [
  ["Analyser tes photos", "Une copie réduite de chaque photo, sans le lieu ni la date enregistrés par l'appareil. Les visages y sont visibles, avec un numéro. D'une vidéo, seulement quelques images, jamais le son."],
  ["Lire tes textes", "Tes anecdotes et le texte de tes documents."],
  ["Écrire une histoire", "Les faits relevés, tes textes, tes consignes, le ton choisi, le nom et la date des événements, et s'il faut écrire « il » ou « elle ». Aucune photo."],
  ["Mettre en images", "L'histoire, le format des photos et ce qu'on y voit. Aucune photo."],
  ["Régler ta signature", "Le texte où tu la décris, et tes couleurs."],
] as const;

const recoit = (m: Moteur) => {
  if (!m.en_ligne) return "Elle travaille sur ton ordinateur.";
  return `En ligne : elle reçoit ce que tu lui confies, ${"scene" in m.travaux ? "photos comprises" : "sans les photos"}.`;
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
      <LienTexte href="#/reglages" genre="retour">← Réglages</LienTexte>
      <h2 className="mt-4 text-2xl titre">Tes données et les IA</h2>
      <p className="mt-2">Tes photos, tes textes et tes récaps sont sur ton ordinateur. Recap n'a ni compte ni serveur : ils n'en sortent que si tu les confies à une IA en ligne, ou si tu partages un récap.</p>
      <Alerte reessayer={recharger}>{erreur}</Alerte>

      {ias && (
        <Partie titre="Tes IA en ce moment">
          <Carte en="ul" className="mt-3 space-y-3">
            {ias.map((m) => (
              <li key={m.id}>
                <p className="font-medium wrap-anywhere">{m.nom}</p>
                <p className="text-sm text-on-surface-variant">{recoit(m)}</p>
              </li>
            ))}
            <li>
              <p className="font-medium">Reconnaissance des visages</p>
              <p className="text-sm text-on-surface-variant">Elle travaille toujours sur ton ordinateur.</p>
            </li>
          </Carte>
          <p className="mt-3 text-sm">
            {ias.length === 0 && "Aucune IA n'est reliée. "}
            <LienTexte href="#/reglages/ia">{ias.length === 0 ? "En relier une" : "Voir tes IA dans les réglages"}</LienTexte>
          </p>
        </Partie>
      )}

      <Partie titre="Ce qu'une IA en ligne reçoit">
        <p className="mt-1 text-sm text-on-surface-variant">Seulement ce qu'il faut pour le travail que tu lui donnes.</p>
        <Carte en="dl" className="mt-3 space-y-3">
          {ENVOIS.map(([travailDemande, contenu]) => (
            <div key={travailDemande} className="sm:grid sm:grid-cols-[11rem_1fr] sm:gap-4">
              <dt className="font-medium">{travailDemande}</dt>
              <dd className="text-sm text-on-surface-variant sm:pt-0.5">{contenu}</dd>
            </div>
          ))}
        </Carte>
        <p className="mt-3 text-sm">Avant d'envoyer une analyse, « Voir un exemple exact » te montre une vraie demande, telle qu'elle partira.</p>
      </Partie>

      <Partie titre="Les noms deviennent des numéros">
        <Carte className="mt-3 space-y-3">
          <div>
            <p className="text-sm text-on-surface-variant">Tu écris</p>
            <p>Karim a encore perdu les clés de Léa.</p>
          </div>
          <div>
            <p className="text-sm text-on-surface-variant">L'IA lit</p>
            <p><b>{"{p4}"}</b> a encore perdu les clés de <b>{"{p7}"}</b>.</p>
          </div>
        </Carte>
        <p className="mt-3">L'app remet les vrais noms dans la réponse. Mais elle ne peut pas tout cacher :</p>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>le nom de quelqu'un que tu n'as pas ajouté, ou un nom mal écrit</li>
          <li>un nom lisible sur une photo, comme un badge ou une banderole</li>
          <li>une adresse, un numéro ou un secret écrit dans un texte</li>
        </ul>
      </Partie>

      <Partie titre="Une fois envoyé">
        <p className="mt-1">Le service suit ses propres règles : combien de temps il garde ce qu'il reçoit, et s'il s'en sert pour entraîner ses modèles. Regarde les réglages de ton compte chez lui, car Recap ne peut rien y effacer.</p>
        <p className="mt-2">Pour que rien ne parte, choisis un modèle qui tourne chez toi, avec Ollama ou LM Studio. Attention : chez Ollama, un modèle dont le nom finit par « cloud » travaille en ligne.</p>
      </Partie>

      <Partie titre="Quand tu partages un récap">
        <p className="mt-1">Qui a la vidéo, la page ou le lien voit les photos choisies et les vrais prénoms. Un lien a une date de fin, ne marche que si l'app est ouverte, et peut être coupé. Il passe par Cloudflare, sauf si tu as ta propre adresse.</p>
      </Partie>

      <Partie titre="Ce qui reste chez toi">
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>Tes fichiers d'origine : l'app travaille sur des copies, et supprimer un événement efface ces copies.</li>
          <li>La liste des noms, et ce qui sert à reconnaître les visages.</li>
          <li>Tes clés, dans le trousseau du système : chacune ne sert qu'à appeler son service.</li>
        </ul>
      </Partie>
    </main>
  );
}
