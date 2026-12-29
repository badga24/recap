import { useState, type ReactNode } from "react";
import type { Ton } from "@/api/recaps";
import { Alerte } from "@/bibliotheque/Alerte";
import { Avancement } from "@/bibliotheque/Avancement";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { CarteChoix } from "@/bibliotheque/CarteChoix";
import { CartePhoto } from "@/bibliotheque/CartePhoto";
import { Case, CaseRonde, Etiquette, Liste, Saisie, Zone } from "@/bibliotheque/Champs";
import { Coche } from "@/bibliotheque/Coche";
import { Composition } from "@/bibliotheque/Composition";
import { Copier } from "@/bibliotheque/Copier";
import { Defilement } from "@/bibliotheque/Defilement";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { IconeAide, IconeBulle, IconeCle, IconeComparer, IconeCouper, IconeCrayon, IconeDocument, IconeEtincelle, IconeFermer, IconeGarder, IconeImage, IconeLecture, IconeLien, IconeOrdinateur, IconePause, IconePlume, IconePlus, IconeRefaire, IconeReglages, IconeRetour, IconeSuite, IconeVisage } from "@/bibliotheque/Icones";
import { Infobulle } from "@/bibliotheque/Infobulle";
import { LienTexte } from "@/bibliotheque/LienTexte";
import { Onglets } from "@/bibliotheque/Onglets";
import { Pastille } from "@/bibliotheque/Pastille";
import { Tuile } from "@/bibliotheque/Tuile";
import { AdresseEnLigne } from "@/communs/AdresseEnLigne";
import { Apercu } from "@/communs/Apercu";
import { CartePersonne, CartesPersonnes, Portrait } from "@/communs/CartePersonne";
import { CarteSession } from "@/communs/CarteSession";
import { ChoixModele } from "@/communs/ChoixModele";
import { FenetreTon } from "@/communs/FenetreTon";
import { enChoix } from "@/communs/modeles";
import { DepuisCeRecap } from "@/communs/DepuisCeRecap";
import { Couleurs } from "./Couleurs";
import { MOTEURS, PERSONNES, SESSION, TON, VUES } from "./donneesFictives";
import { ancre, Fiche } from "./Fiche";

const rien = () => undefined;
const attendre = async () => undefined;
const Rangee = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-2">{children}</div>;

function ExempleCoche() {
  const [faite, setFaite] = useState(false);
  return <Rangee><Bouton genre="cadre" onClick={() => setFaite(!faite)}>Changer</Bouton><span>Nom <Coche faite={faite} /></span></Rangee>;
}

function ExempleOnglets() {
  const [ouvert, setOuvert] = useState(2);
  return (
    <>
      <Onglets
        nom="Versions" panneau="vitrine-version" ouvert={ouvert} ouvrir={setOuvert}
        onglets={[{ id: 2, titre: "Humour", detail: "Claude · 12 juin" }, { id: 1, titre: "Chaleureux", detail: "à la main · 10 juin", retenu: "choisie" }]}
      />
      <p id="vitrine-version" role="tabpanel">{ouvert === 2 ? "La version drôle." : "La version tendre."}</p>
    </>
  );
}

function ExempleFenetre() {
  const [etape, setEtape] = useState(0);
  return (
    <>
      <Bouton genre="cadre" onClick={() => setEtape(1)}>Ouvrir</Bouton>
      {etape > 0 && (
        <Fenetre titre={etape === 1 ? "Choisir un ton" : "Humour"} fermer={() => setEtape(0)} retour={etape === 2 ? () => setEtape(1) : undefined}>
          <div className="mt-4">{etape === 1 ? <Tuile Icone={IconeBulle} titre="Humour" onClick={() => setEtape(2)} /> : <p>La deuxième étape.</p>}</div>
        </Fenetre>
      )}
    </>
  );
}

function ExempleTon() {
  const [ouvert, setOuvert] = useState<{ ton?: Ton }>();
  return (
    <Rangee>
      <Bouton genre="cadre" onClick={() => setOuvert({})}>Nouveau</Bouton>
      <Bouton genre="cadre" onClick={() => setOuvert({ ton: TON })}>Modifier</Bouton>
      {ouvert && <FenetreTon ton={ouvert.ton} fermer={() => setOuvert(undefined)} apres={attendre} />}
    </Rangee>
  );
}

const BIBLIOTHEQUE = [
  <Fiche fichier="bibliotheque/Bouton" exemples={[
    ['genre="principal"', <Rangee><Bouton>Enregistrer</Bouton><Bouton disabled>Un instant…</Bouton></Rangee>],
    ['genre="cadre", choisi', <Rangee><Bouton genre="cadre">Modifier</Bouton><Bouton genre="cadre" choisi>Choisi</Bouton></Rangee>],
    ['genre="discret"', <Rangee><Bouton genre="discret">Annuler</Bouton><Bouton genre="discret" disabled>Annuler</Bouton></Rangee>],
    ["Icone", <Rangee><Bouton Icone={IconePlus}>Ajouter</Bouton><Bouton genre="cadre" Icone={IconeCrayon}>Modifier</Bouton><Bouton genre="discret" Icone={IconeRefaire}>Refaire</Bouton></Rangee>],
    ['genre="icone"', <Bouton genre="icone" aria-label="Réglages"><IconeReglages /></Bouton>],
    ['genre="pose"', <Bouton genre="pose" aria-label="Ajouter"><IconePlus className="size-5" /></Bouton>],
    ['en="a"', <Rangee><Bouton en="a" href="#bibliotheque-Bouton">Mettre en images</Bouton></Rangee>],
  ]}>Une action. « Principal » pour celle de l'écran, une seule à la fois, « cadre » pour les autres, « discret » pour annuler ou retirer.</Fiche>,
  <Fiche fichier="bibliotheque/Pastille" exemples={[
    ["etat", <Rangee><Pastille>Libre</Pastille><Pastille etat="ouverte">Ouverte</Pastille><Pastille etat="cochee">Cochée</Pastille><Pastille etat="proposee">+ Proposée</Pastille><Pastille etat="eteinte">Éteinte</Pastille></Rangee>],
  ]}>Un choix court parmi plusieurs : une personne, un lien, une signature. Son état se dit aussi avec <code>aria-pressed</code> ou <code>aria-expanded</code>.</Fiche>,
  <Fiche fichier="bibliotheque/LienTexte" exemples={[
    ['genre="texte"', <p>Un modèle manque ? <LienTexte href="#bibliotheque-LienTexte">Installe-le dans les réglages.</LienTexte></p>],
    ['genre="retour"', <LienTexte genre="retour" href="#bibliotheque-LienTexte">← Tes événements</LienTexte>],
  ]}>Un lien au milieu d'une phrase, ou vers l'écran d'avant.</Fiche>,
  <Fiche fichier="bibliotheque/Champs" exemples={[
    ["Etiquette, Saisie", <Etiquette>Prénom<Saisie placeholder="Karim" /></Etiquette>],
    ["Etiquette, Liste", <Etiquette>Ton<Liste><option>Humour</option><option>Chaleureux</option></Liste></Etiquette>],
    ["Etiquette, Zone", <Etiquette>Anecdote<Zone rows={3} placeholder="Karim devait garder les clés." /></Etiquette>],
    ["Case", <Case defaultChecked>Garder le dessin</Case>],
    ["CaseRonde", <Rangee><CaseRonde aria-label="Libre" /><CaseRonde aria-label="Cochée" defaultChecked /></Rangee>],
    ['Saisie genre="petite", genre="discrete"', <div className="w-36 space-y-2"><Saisie genre="petite" aria-label="Nom" placeholder="Qui est-ce ?" /><Saisie genre="discrete" aria-label="Nom" defaultValue="Karim" /></div>],
    ['Liste genre="petite"', <Liste genre="petite" aria-label="Modèle"><option>Pas maintenant</option></Liste>],
    ['Liste genre="discrete"', <Liste genre="discrete" aria-label="Relais"><option>Confier le reste à…</option></Liste>],
  ]}>Les champs d'un formulaire. L'étiquette entoure le champ : cliquer sur son nom y amène.</Fiche>,
  <Fiche fichier="bibliotheque/Carte" exemples={[
    ["Carte", <Carte>Un bloc à part.</Carte>],
    ['en="li"', <ul><Carte en="li">Un élément de liste.</Carte></ul>],
    ["cliquable", <Carte cliquable><LienTexte genre="carte" href="#bibliotheque-Carte">Karim</LienTexte> · <LienTexte className="relative" href="#bibliotheque-LienTexte">Un autre lien</LienTexte></Carte>],
  ]}>Un bloc à part, un élément d'une liste ou un formulaire.</Fiche>,
  <Fiche fichier="bibliotheque/CartePhoto" exemples={[
    ['genre="grande"', <div className="max-w-60"><CartePhoto href="#bibliotheque-CartePhoto" sansPhoto="14 juin" titre="Sortie de juin">Un détail</CartePhoto></div>],
    ['genre="petite", en="label", choix', <div className="max-w-36"><CartePhoto en="label" genre="petite" sansPhoto="14 juin" titre="Sortie de juin" choix={<CaseRonde defaultChecked />}>Un détail</CartePhoto></div>],
  ]}>Ce qui se reconnaît à sa photo. Un lien, ou un choix quand on lui donne une case à cocher.</Fiche>,
  <Fiche fichier="bibliotheque/Composition" exemples={[
    ...[1, 2, 3, 4].map((n): [string, ReactNode] => [`photos : ${n}`, <Composition className="aspect-3/2 w-44" photos={VUES.slice(0, n)} />]),
    ...["plein_cadre", "tirage", "decoupees"].map((g): [string, ReactNode] => [`genre="${g}"`, <Composition className="aspect-3/2 w-44" genre={g} photos={VUES} />]),
    ...["anguleux", "arrondi", "pilule"].map((c): [string, ReactNode] => [`coins="${c}"`, <Composition className="aspect-3/2 w-44" coins={c} photos={VUES} />]),
    ["couleurs", <Composition className="aspect-3/2 w-44" couleurs={{ fond: "#2f6f7e", bord: "#cfe8ee" }} photos={VUES} />],
  ]}>Ce qui réunit plusieurs photos : la couverture d'un récap. Les genres et les coins sont ceux d'une signature.</Fiche>,
  <Fiche fichier="bibliotheque/CarteChoix" exemples={[
    ['type="checkbox"', <div className="grid max-w-80 grid-cols-2 gap-3"><CarteChoix defaultChecked>Karim</CarteChoix><CarteChoix>Léa</CarteChoix></div>],
    ['type="radio", name', <div className="grid max-w-80 grid-cols-2 gap-3"><CarteChoix type="radio" name="vitrine-ton" defaultChecked>Humour</CarteChoix><CarteChoix type="radio" name="vitrine-ton">Chaleureux</CarteChoix></div>],
    ['marge="fine"', <div className="max-w-28"><CarteChoix marge="fine" defaultChecked aria-label="Photo"><span className="aspect-square rounded-lg bg-surface-container" /></CarteChoix></div>],
  ]}>Un choix qu'on fait en le regardant : un visage, un ton. Toute la carte se coche. Pour une simple option, une <code>Case</code> suffit.</Fiche>,
  <Fiche fichier="bibliotheque/Tuile" exemples={[
    ['genre="couchee"', <Tuile Icone={IconePlume} titre="Ajouter ta signature" detail="Un récap qui te ressemble" />],
    ['genre="debout"', <div className="max-w-60"><Tuile genre="debout" Icone={IconeCle} titre="Une clé" detail="Claude, OpenAI, Mistral" /></div>],
    ['en="a"', <Tuile en="a" href="#bibliotheque-Tuile" Icone={IconeVisage} titre="Reconnaître les visages" />],
  ]}>Un choix qui mérite une explication : toute la carte se clique. Pour une simple action, un bouton suffit.</Fiche>,
  <Fiche fichier="bibliotheque/Fenetre" exemples={[
    ["titre, fermer, retour", <ExempleFenetre />],
  ]}>Une question, ou quelques étapes, sans quitter l'écran. <code>large</code> : pour un formulaire. <code>quitter</code> : pour demander avant de perdre un texte.</Fiche>,
  <Fiche fichier="bibliotheque/Onglets" exemples={[
    ["onglets, ouvert, retenu", <ExempleOnglets />],
  ]}>Plusieurs vues de la même chose, comme les versions d'une histoire. La coche dit laquelle est retenue. S'il n'y en a qu'une, ne pas les montrer.</Fiche>,
  <Fiche fichier="bibliotheque/Defilement" exemples={[
    ["children", <Defilement><ul className="flex gap-3">{Array.from({ length: 14 }, (_, n) => <li key={n} className="grid h-24 w-36 place-items-center rounded-lg bg-surface-container">{n + 1}</li>)}</ul></Defilement>],
  ]}>Une rangée qui défile de gauche à droite. <code>cle</code> : pour la retrouver où on l'a laissée.</Fiche>,
  <Fiche fichier="bibliotheque/Infobulle" exemples={[
    ["sujet", <div className="relative flex items-center gap-1"><p className="text-lg titre">Tons</p><Infobulle sujet="Tons">Un ton est un texte que l'IA suit pour écrire.</Infobulle></div>],
  ]}>Le détail qu'on veut lire une fois, à côté d'un titre. Une phrase courte dit l'essentiel à l'écran, et ce qu'il faut savoir avant d'agir n'y est jamais caché.</Fiche>,
  <Fiche fichier="bibliotheque/Alerte" exemples={[
    ['genre="erreur", reessayer', <Alerte reessayer={rien}>L'app ne répond pas.</Alerte>],
    ['genre="attention"', <Alerte genre="attention">Il faut d'abord écrire une histoire.</Alerte>],
  ]}>Ce qui a échoué, ou un point à régler. Sans texte, rien ne s'affiche.</Fiche>,
  <Fiche fichier="bibliotheque/Avancement" exemples={[
    ["part={0.4}", <Avancement part={0.4} nom="Photos relevées" />],
    ["part={1}", <Avancement part={1} nom="Photos relevées" />],
  ]}>Un travail qui dure. <code>part</code> va de 0 à 1, et <code>nom</code> est lu par les lecteurs d'écran.</Fiche>,
  <Fiche fichier="bibliotheque/Coche" exemples={[
    ["faite", <ExempleCoche />],
  ]}>« C'est bon ». Elle se dessine quand quelque chose vient d'être fini ou bien rempli. <code>nom</code> : si rien d'autre à l'écran ne le dit.</Fiche>,
  <Fiche fichier="bibliotheque/Copier" exemples={[
    ["nom, texte", <Copier nom="À dire à ton IA" texte="Continue la session 12 de Recap" />],
  ]}>Un texte à emporter ailleurs.</Fiche>,
  <Fiche fichier="bibliotheque/Icones" exemples={[
    ["IconeReglages, IconePlus, IconeCouper", <Rangee><IconeReglages /><IconePlus /><IconeCouper /></Rangee>],
    ["IconeEtincelle, IconePlume, IconeVisage, IconeBulle", <Rangee><IconeEtincelle /><IconePlume /><IconeVisage /><IconeBulle /></Rangee>],
    ["IconeOrdinateur, IconeCle, IconeLien, IconeRetour, IconeFermer, IconeAide", <Rangee><IconeOrdinateur /><IconeCle /><IconeLien /><IconeRetour /><IconeFermer /><IconeAide /></Rangee>],
    ["IconeCrayon, IconeDocument, IconeSuite, IconeLecture, IconePause", <Rangee><IconeCrayon /><IconeDocument /><IconeSuite /><IconeLecture /><IconePause /></Rangee>],
    ["IconeRefaire, IconeComparer, IconeImage, IconeGarder", <Rangee><IconeRefaire /><IconeComparer /><IconeImage /><IconeGarder /></Rangee>],
    ['className="size-10"', <IconePlus className="size-10" />],
  ]}>Dessinées au trait, de la couleur du texte autour.</Fiche>,
];

const COMMUNS = [
  <Fiche fichier="communs/ChoixModele" exemples={[
    ["choix", <ChoixModele choix={enChoix(MOTEURS)} valeur="2/claude-opus-5-6" changer={rien} />],
    ["sans", <ChoixModele choix={enChoix(MOTEURS)} valeur="" changer={rien} sans="L'app, sans modèle" />],
  ]}>Le modèle qui fera le travail, rangé sous son fournisseur. OptionsModeles donne la même liste à une Liste à toi.</Fiche>,
  <Fiche fichier="communs/FenetreTon" exemples={[
    ["ton", <ExempleTon />],
  ]}>Écrire un ton en trois réponses, ou en modifier un. <code>apres</code> reçoit celui qui vient d'être enregistré.</Fiche>,
  <Fiche fichier="communs/CarteSession" exemples={[
    ['etat: "en_cours"', <ul><CarteSession session={SESSION} moteurs={MOTEURS} apres={attendre} /></ul>],
    ['etat: "pause", erreur', <ul><CarteSession session={{ ...SESSION, etat: "pause", erreur: "Le modèle ne répond plus." }} apres={attendre} /></ul>],
    ['etat: "terminee"', <ul><CarteSession session={{ ...SESSION, etat: "terminee", faites: 118, echouees: 2 }} apres={attendre} /></ul>],
    ["ecartee", <ul><CarteSession session={{ ...SESSION, etat: "terminee", faites: 120, ecartee: true }} apres={attendre} /></ul>],
  ]}>Un travail confié à un modèle, où il en est et ce qu'on peut en faire.</Fiche>,
  <Fiche fichier="communs/CartePersonne" exemples={[
    ["CartePersonne", <div className="max-w-36"><CartePersonne personne={PERSONNES[0]!} /></div>],
    ["CartesPersonnes", <CartesPersonnes personnes={PERSONNES} />],
    ["Portrait", <Portrait personne={PERSONNES[0]!} className="size-20" />],
  ]}>Quelqu'un, tous événements confondus. La carte mène à sa fiche.</Fiche>,
  <Fiche fichier="communs/DepuisCeRecap" exemples={[
    ["nouveau", <DepuisCeRecap nouveau={{ photo: 12, video: 1, anecdote: 1 }} />],
  ]}>Ce qui est arrivé depuis que les histoires d'un récap ont été écrites. S'il n'y a rien, rien ne s'affiche.</Fiche>,
  <Fiche fichier="communs/AdresseEnLigne" exemples={[
    ["fermée", <AdresseEnLigne exterieur={{ ouverte: false, adresse: null, fixe: null, tunnel_installe: true }} apres={attendre} />],
    ["ouverte", <AdresseEnLigne exterieur={{ ouverte: true, adresse: "https://recap.exemple.fr", fixe: "https://recap.exemple.fr", tunnel_installe: false }} apres={attendre} />],
    ["sans cloudflared", <AdresseEnLigne exterieur={{ ouverte: false, adresse: null, fixe: null, tunnel_installe: false }} apres={attendre} />],
  ]}>Ouvrir ou fermer l'accès depuis Internet.</Fiche>,
  <Fiche fichier="communs/Apercu" exemples={[
    ["html", <Apercu titre="Exemple" html="<body style='display:grid;place-items:center;height:90vh;font:600 28px sans-serif'>Karim, 2026</body>" />],
  ]}>La page d'un récap, à la taille d'un téléphone.</Fiche>,
];

const Sommaire = ({ titre, fiches }: { titre: string; fiches: typeof BIBLIOTHEQUE }) => (
  <>
    <p className="mt-5 text-on-surface-variant">{titre}</p>
    <ul>
      {fiches.map(({ props: { fichier } }) => (
        <li key={fichier}><a href={`#${ancre(fichier)}`} className="block py-1 hover:underline">{fichier.split("/").pop()}</a></li>
      ))}
    </ul>
  </>
);

/** Les composants de l'app, avec leurs variantes. Pour les contributeurs : npm run dev, puis /bibliotheque.html. */
export function Vitrine() {
  return (
    <div className="mx-auto max-w-7xl gap-12 px-5 py-6 sm:px-8 md:flex">
      <nav aria-label="Composants" className="top-6 max-h-[calc(100vh-3rem)] w-48 shrink-0 self-start overflow-y-auto text-sm md:sticky">
        <a href="#couleurs" className="block py-1 hover:underline">Couleurs</a>
        <Sommaire titre="Bibliothèque" fiches={BIBLIOTHEQUE} />
        <Sommaire titre="Communs" fiches={COMMUNS} />
      </nav>
      <main className="min-w-0 grow">
        <h1 className="text-3xl titre">Bibliothèque de Recap</h1>
        <p className="mt-2 mb-8 max-w-2xl text-on-surface-variant">
          Avant de créer un composant, regarde s'il existe ici. Les règles pour en ajouter un sont dans <code>interface/README.md</code>.
        </p>
        <Couleurs />
        <h2 className="mt-8 mb-4 text-2xl titre">Bibliothèque : ils ne savent rien de Recap</h2>
        {BIBLIOTHEQUE.map((f) => <div key={f.props.fichier}>{f}</div>)}
        <h2 className="mt-8 mb-4 text-2xl titre">Communs : ils servent à plusieurs domaines</h2>
        {COMMUNS.map((f) => <div key={f.props.fichier}>{f}</div>)}
      </main>
    </div>
  );
}
