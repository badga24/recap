import { useState, type FormEvent } from "react";
import { portes } from "@/api/connexions";
import { useAction } from "@/api/useAction";
import { useDonnees } from "@/api/useDonnees";
import { Bouton } from "@/bibliotheque/Bouton";
import { Copier } from "@/bibliotheque/Copier";
import { Fenetre } from "@/bibliotheque/Fenetre";
import { IconeLien } from "@/bibliotheque/Icones";
import { AdresseEnLigne } from "@/communs/AdresseEnLigne";
import { moment } from "@/communs/textes";
import { t } from "@/langues";

/** Un lien vers ce seul visuel, tant que l'ordinateur est allumé. Le bouton, et sa fenêtre : la refermer ne perd pas le lien qu'on vient de créer. */
export function Partage({ visuel }: { visuel: number }) {
  const { donnees, erreur, recharger } = useDonnees(() => portes.partages(visuel));
  const [ouvert, setOuvert] = useState(false);
  const [adresse, setAdresse] = useState("");
  const { message, enCours, agir } = useAction();
  const creer = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    const jours = Number(new FormData(evt.currentTarget).get("jours"));
    void agir(async () => {
      setAdresse((await portes.partager(visuel, jours)).adresse);
      await recharger();
    });
  };
  const couper = (id: number) => agir(async () => {
    await portes.couperPartage(id);
    setAdresse("");
    await recharger();
  });
  return (
    <>
      <Bouton Icone={IconeLien} onClick={() => setOuvert(true)} aria-haspopup="dialog" genre="cadre">{t("Partager")}</Bouton>
      {ouvert && (
        <Fenetre titre={t("Partager par un lien")} fermer={() => setOuvert(false)} large>
          <p className="mt-2 mb-3 text-sm text-on-surface-variant">
            {t("Il ne montre que ce récap, et seulement quand ton ordinateur est allumé. Le plus simple reste d'envoyer la vidéo. Dans les deux cas, la personne qui le reçoit peut le transmettre.")}
          </p>
          {donnees && !donnees.exterieur.ouverte && <AdresseEnLigne exterieur={donnees.exterieur} apres={recharger} />}
          {donnees?.exterieur.ouverte && (
            <form onSubmit={creer} className="flex flex-wrap items-center gap-2">
              <label className="text-sm">{t("Pendant")} <select name="jours" defaultValue="7" className="rounded-lg border border-outline bg-surface px-2 py-2"><option value="1">{t("un jour")}</option><option value="7">{t("7 jours")}</option><option value="30">{t("30 jours")}</option></select></label>
              <Bouton disabled={enCours} genre="cadre">{t("Créer un lien")}</Bouton>
            </form>
          )}
          {adresse && <Copier nom={t("Lien, montré une seule fois")} texte={adresse} />}
          {donnees && donnees.partages.length > 0 && (
            <ul className="mt-3 text-sm">
              {donnees.partages.map((p, n) => (
                <li key={p.id} className="flex items-center justify-between gap-2">
                  {t("Lien {n}, jusqu'au {date}", { n: n + 1, date: moment(`${p.expire_le}Z`) })}
                  <Bouton disabled={enCours} onClick={() => couper(p.id)} genre="discret">{t("Couper")}</Bouton>
                </li>
              ))}
            </ul>
          )}
          <p role="status" className="text-sm text-error">{message || erreur}</p>
        </Fenetre>
      )}
    </>
  );
}
