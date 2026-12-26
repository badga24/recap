import { useState } from "react";
import { travail, type Moteur } from "@/api/analyse";
import type { Evenement } from "@/api/evenements";
import { aDistance } from "@/api/programme";
import { useAction } from "@/api/useAction";
import { Avancement } from "@/bibliotheque/Avancement";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";
import { locale, t } from "@/langues";

const mo = (octets: number) => t("{n} Mo", { n: Math.max(1, Math.round(octets / 1e6)) });
const verdict = (ms: number) => (ms < 2500 ? t("rapide") : ms < 30_000 ? t("lent mais possible") : t("trop lourd"));
const secondes = (ms: number) => `${(ms / 1000).toLocaleString(locale(), { maximumFractionDigits: 1 })} s`;
const SUR_IMAGE = ["visages", "expressions", "postures", "scene"];

export function LigneMoteur({ moteur: m, evenements, apres }: { moteur: Moteur; evenements: Evenement[]; apres: () => Promise<void> }) {
  const [essai, setEssai] = useState("");
  const { message, enCours, agir } = useAction();
  const faire = (action: () => Promise<unknown>) => agir(async () => {
    await action();
    await apres();
  });
  const i = m.installation;
  const rate = message || (typeof i?.etat === "string" && i.etat);
  const famille = SUR_IMAGE.find((f) => f in m.travaux);
  const avecPhotos = evenements.find((e) => e.nb_fichiers > 0);
  const connu = Object.values(m.travaux).find((ms) => ms !== null);
  const essayer = () => {
    if (m.en_ligne && !confirm(t("Envoyer trois photos de « {evenement} » à {nom} pour cet essai ?", { evenement: avecPhotos!.nom, nom: m.nom }))) return;
    void faire(async () => {
      const r = await travail.essayer(m.id, famille!, avecPhotos!.id);
      setEssai(t("{temps} par photo : {verdict}.", { temps: secondes(r.ms_par_unite), verdict: verdict(r.ms_par_unite) }));
    });
  };

  return (
    <Carte en="li">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{m.nom}{m.modele && <span className="font-normal text-on-surface-variant"> · {m.modele}</span>}</p>
          <p className="text-sm text-on-surface-variant">
            {i && `${i.role} · ${mo(i.taille)} · `}{m.genre === "commande" ? t("Installé sur cet ordinateur") : m.detail}
            {connu && ` · ${t("{temps} par élément : {verdict}", { temps: secondes(connu), verdict: verdict(connu) })}`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {i && !i.installe && typeof i.etat !== "number" && <Bouton disabled={enCours} onClick={() => faire(() => travail.installer(i.modele))} genre="cadre">{t("Installer")}</Bouton>}
          {m.pret && famille && avecPhotos && <Bouton disabled={enCours} onClick={essayer} genre="discret">{enCours ? t("Essai…") : t("Essayer")}</Bouton>}
          {i?.installe && <Bouton disabled={enCours} onClick={() => faire(() => travail.desinstaller(i.modele))} genre="discret">{t("Retirer")}</Bouton>}
          {m.genre === "api" && !aDistance() && (
            <Bouton disabled={enCours} onClick={() => confirm(t("Retirer {nom} et effacer sa clé ?", { nom: m.nom })) && faire(() => travail.retirerService(m.id))} genre="discret">{t("Retirer")}</Bouton>
          )}
        </div>
      </div>
      {typeof i?.etat === "number" && <div className="mt-3"><Avancement part={i.etat} nom={t("Installation de {nom}", { nom: m.nom })} /></div>}
      <p role="status" className={`text-sm ${rate ? "text-error" : "text-on-surface-variant"}`}>{rate || essai}</p>
    </Carte>
  );
}
