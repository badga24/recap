import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Alerte } from "@/bibliotheque/Alerte";
import { bouton, boutonCadre, boutonDiscret, carte, champ, pastille, pastilleCochee } from "@/bibliotheque/styles";
import { Apercu } from "@/communs/Apercu";
import { ChoixModele } from "@/communs/ChoixModele";
import { couleursDe, palette } from "@/communs/palette";
import { travail } from "@/donnees/analyse";
import { raison } from "@/donnees/client";
import { recits } from "@/donnees/recaps";
import { useAction } from "@/donnees/useAction";
import { useDonnees } from "@/donnees/useDonnees";
import { studio, type Marque } from "@/donnees/visuels";
import { ReglagesMarque } from "./ReglagesMarque";

const NOUVELLE = "#B93A0B";
const ENREGISTRE = "Enregistré.";

/** La signature du créateur, dans le code une « marque » : des couleurs, une ambiance écrite, et des réglages qu'on voit tout de suite. */
export function PageMarque({ id }: { id: number }) {
  const { donnees, erreur, recharger } = useDonnees(async () => {
    const [{ marques, signature, possibles }, moteurs] = await Promise.all([studio.marques(), travail.moteurs()]);
    return { marques, signature, possibles, moteurs: moteurs.filter((m) => "deduire_marque" in m.travaux && m.genre !== "mcp") };
  });
  const depart = donnees?.marques.find((m) => m.id === id) ?? donnees?.marques[0];
  return (
    <main className="mt-6">
      <a href="#/" className="text-sm text-on-surface-variant hover:underline">← Accueil</a>
      <Alerte reessayer={recharger}>{erreur}</Alerte>
      {depart && donnees && (
        <>
          <h2 className="mt-4 text-2xl titre">Ta signature</h2>
          <p className="mt-1 text-on-surface-variant">Tes couleurs, tes formes, ton ambiance : ce qui fait qu'on reconnaît un récap de toi.</p>
          <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
            {([["Les tiennes", false], ["Partir d'un modèle", true]] as const).map(([titre, fourni]) => {
              const liste = donnees.marques.filter((m) => m.fourni === fourni);
              return liste.length > 0 && (
                <nav key={titre} aria-label={titre}>
                  <p className="text-sm text-on-surface-variant">{titre}</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {liste.map((m) => (
                      <a key={m.id} href={`#/marques/${m.id}`} aria-current={m.id === depart.id ? "page" : undefined} className={m.id === depart.id ? pastilleCochee : pastille}>
                        {m.nom}{m.id === donnees.signature && liste.length > 1 && " · ta signature"}
                      </a>
                    ))}
                  </div>
                </nav>
              );
            })}
          </div>
          <Edition key={depart.id} depart={depart} signature={donnees.signature} moteurs={donnees.moteurs} possibles={donnees.possibles} recharger={recharger} />
        </>
      )}
    </main>
  );
}

type Props = { depart: Marque; signature: number | null; moteurs: Awaited<ReturnType<typeof travail.moteurs>>; possibles: Record<string, string[]>; recharger: () => Promise<void> };

function Edition({ depart, signature, moteurs, possibles, recharger }: Props) {
  const [m, setM] = useState(depart);
  const [moteur, setMoteur] = useState(0);
  const [retour, setRetour] = useState<string[]>([]);
  const [html, setHtml] = useState("");
  const { message, setMessage, enCours, agir } = useAction();
  const modifier = (x: Partial<Marque>) => setM((avant) => ({ ...avant, ...x }));
  const couleurs = m.couleurs;
  const roles = useMemo(() => palette({ couleurs, reglages: m.reglages, roles_imposes: m.roles_imposes }), [couleurs, m.reglages, m.roles_imposes]);
  const changee = JSON.stringify(m) !== JSON.stringify(depart);

  useEffect(() => {
    let suivie = true;
    const minuteur = setTimeout(async () => {
      const h = await studio.exemple(m.reglages, roles).catch(() => "");
      if (suivie) setHtml(h);
    }, 250);
    return () => { suivie = false; clearTimeout(minuteur); };
  }, [m.reglages, roles]);

  const deduire = () => agir(async () => {
    const verrouilles = Object.fromEntries(m.verrouilles.map((n) => [n, m.reglages[n]!]));
    const { couleurs_suggerees, questions, reglages, origines, univers, consigne_decors, interdits } = await studio.deduire({ texte: m.texte, couleurs, verrouilles, moteur_id: moteur });
    modifier({ reglages, origines, univers, consigne_decors, interdits, ...(couleurs.length === 0 && couleurs_suggerees.length > 0 && { couleurs: couleurs_suggerees }) });
    setRetour(questions);
  });
  const enregistrer = (copie: boolean) => agir(async () => {
    const { id, fourni, ...contenu } = m;
    if (copie) {
      const nom = m.nom !== depart.nom ? m.nom : signature === null ? "Ma signature" : `${m.nom} (copie)`;
      const { id: nouvelle } = await studio.ajouterMarque({ ...contenu, nom });
      await recharger();
      location.hash = `#/marques/${nouvelle}`;
    } else {
      await studio.modifierMarque(id, contenu);
      await recharger();
      setMessage(ENREGISTRE);
    }
  });
  const signer = () => agir(async () => {
    await studio.signer(depart.id);
    await recharger();
  });
  const supprimer = () => confirm(`Supprimer la signature « ${depart.nom} » ? Les visuels déjà faits ne changent pas.`) && agir(async () => {
    await recits.supprimerGuide(depart.id);
    await recharger();
    location.hash = "#/marques/0";
  });
  const depuisPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      modifier({ couleurs: await couleursDe(f) });
    } catch (x) {
      setMessage(x instanceof DOMException ? "Cette image ne s'ouvre pas dans le navigateur. Essaie un JPEG ou un PNG." : raison(x));
    }
  };
  const mot = (texte: string) => modifier({ texte: `${m.texte.trim()} ${texte}`.trim() });

  return (
    <div className="mt-6 grid gap-6 md:grid-cols-[1fr_18rem] lg:gap-10">
      <div className="order-2 space-y-4 md:order-1">
        <label className="block text-sm">Nom<input value={m.nom} maxLength={60} onChange={(e) => modifier({ nom: e.target.value })} className={champ} /></label>

        <fieldset className={carte}>
          <legend className="sr-only">Couleurs</legend>
          <p className="titre">Couleurs</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {couleurs.map((c, n) => (
              <span key={n} className="flex items-center rounded-lg border border-outline-variant">
                <input type="color" aria-label={`Couleur ${n + 1}`} value={c} onChange={(e) => modifier({ couleurs: couleurs.map((x, i) => (i === n ? e.target.value : x)) })} className="size-10 cursor-pointer rounded-lg bg-transparent p-1" />
                <button type="button" aria-label={`Retirer la couleur ${n + 1}`} onClick={() => modifier({ couleurs: couleurs.filter((_, i) => i !== n) })} className="px-2 text-on-surface-variant">×</button>
              </span>
            ))}
            {couleurs.length < 3 && <button type="button" onClick={() => modifier({ couleurs: [...couleurs, NOUVELLE] })} className={boutonCadre}>Ajouter</button>}
            <label className={`cursor-pointer ${boutonCadre}`}>Prendre celles d'une photo<input type="file" accept="image/*" onChange={depuisPhoto} className="sr-only" /></label>
          </div>
          <div aria-hidden="true" className="mt-3 flex h-6 overflow-hidden rounded-lg border border-outline-variant">
            {[roles.fond, roles.accent_doux, roles.accent, roles.accent2, roles.texte].map((c, n) => <span key={n} className="flex-1" style={{ background: c }} />)}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {(["fond", "accent"] as const).map((r) => (
              <label key={r} className="flex items-center gap-2">
                <input type="checkbox" checked={r in m.roles_imposes} onChange={(e) => {
                  const { [r]: _, ...reste } = m.roles_imposes;
                  modifier({ roles_imposes: e.target.checked ? { ...reste, [r]: roles[r] } : reste });
                }} />
                Choisir {r === "fond" ? "le fond" : "l'accent"}
                {m.roles_imposes[r] && <input type="color" aria-label={`Couleur imposée : ${r}`} value={m.roles_imposes[r]} onChange={(e) => modifier({ roles_imposes: { ...m.roles_imposes, [r]: e.target.value } })} className="size-8 cursor-pointer bg-transparent" />}
              </label>
            ))}
          </div>
        </fieldset>

        <div className={carte}>
          <label className="block titre">
            L'ambiance, avec tes mots
            <textarea value={m.texte} rows={5} maxLength={3000} onChange={(e) => modifier({ texte: e.target.value })} placeholder="Chaleureux, un peu rétro, des formes rondes. Que ça bouge, mais sans donner le tournis." className={`${champ} font-sans font-normal`} />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => mot("Plus calme.")} className={boutonCadre}>Plus calme</button>
            <button type="button" onClick={() => mot("Plus joyeux.")} className={boutonCadre}>Plus joyeux</button>
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1"><ChoixModele nom="Déduire les réglages avec" moteurs={moteurs} valeur={moteur} changer={setMoteur} /></div>
            <button type="button" disabled={enCours || !moteur || m.texte.trim().length < 5} onClick={deduire} className={boutonCadre}>{enCours ? "Un instant…" : "Déduire"}</button>
          </div>
          <p className="mt-2 text-sm text-on-surface-variant">Ce texte et tes couleurs partent vers le modèle, rien d'autre. Tu peux aussi tout régler toi-même, ci-dessous.</p>
          {retour.length > 0 && <ul className="mt-2 list-disc pl-5 text-sm">{retour.map((q) => <li key={q}>{q}</li>)}</ul>}
        </div>

        <ReglagesMarque marque={m} possibles={possibles} modifier={modifier} />
      </div>

      <div className="order-1 md:order-2">
        <div className="md:sticky md:top-4">
          <div className="flex flex-wrap gap-2">
            {!depart.fourni && <button disabled={enCours || !changee} onClick={() => enregistrer(false)} className={bouton}>Enregistrer</button>}
            <button disabled={enCours} onClick={() => enregistrer(true)} className={depart.fourni ? bouton : boutonCadre}>{depart.fourni ? "Enregistrer ma version" : "Dupliquer"}</button>
            {!depart.fourni && depart.id !== signature && <button disabled={enCours} onClick={signer} className={boutonCadre}>En faire ma signature</button>}
            {!depart.fourni && <button disabled={enCours} onClick={supprimer} className={boutonDiscret}>Supprimer</button>}
          </div>
          <p role="status" className={`my-2 min-h-5 text-sm wrap-anywhere ${message === ENREGISTRE ? "text-success" : "text-error"}`}>{message}</p>
          {html && <Apercu titre="Aperçu de la signature" html={html} />}
        </div>
      </div>
    </div>
  );
}
