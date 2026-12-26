import { useState } from "react";
import { travail, type Moteur } from "@/api/analyse";
import type { Evenement } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Avancement } from "@/bibliotheque/Avancement";
import { Bouton } from "@/bibliotheque/Bouton";
import { Carte } from "@/bibliotheque/Carte";

const mo = (octets: number) => `${Math.max(1, Math.round(octets / 1e6))} Mo`;
const verdict = (ms: number) => (ms < 2500 ? "rapide" : ms < 30_000 ? "lent mais possible" : "trop lourd");
const secondes = (ms: number) => `${(ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s`;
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
    if (m.en_ligne && !confirm(`Envoyer trois photos de « ${avecPhotos!.nom} » à ${m.nom} pour cet essai ?`)) return;
    void faire(async () => {
      const r = await travail.essayer(m.id, famille!, avecPhotos!.id);
      setEssai(`${secondes(r.ms_par_unite)} par photo : ${verdict(r.ms_par_unite)}.`);
    });
  };

  return (
    <Carte en="li">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{m.nom}{m.modele && <span className="font-normal text-on-surface-variant"> · {m.modele}</span>}</p>
          <p className="text-sm text-on-surface-variant">
            {i && `${i.role} · ${mo(i.taille)} · `}{m.genre === "commande" ? "App sur cet ordinateur" : m.detail}
            {m.genre !== "local" && (m.en_ligne ? " · ta matière lui est envoyée" : " · rien ne sort de chez toi")}
            {connu && ` · ${secondes(connu)} par élément : ${verdict(connu)}`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {i && !i.installe && typeof i.etat !== "number" && <Bouton disabled={enCours} onClick={() => faire(() => travail.installer(i.modele))} genre="cadre">Installer</Bouton>}
          {m.pret && famille && avecPhotos && <Bouton disabled={enCours} onClick={essayer} genre="discret">{enCours ? "Essai…" : "Essayer"}</Bouton>}
          {i?.installe && <Bouton disabled={enCours} onClick={() => faire(() => travail.desinstaller(i.modele))} genre="discret">Retirer</Bouton>}
          {m.genre === "api" && (
            <Bouton disabled={enCours} onClick={() => confirm(`Retirer ${m.nom} et effacer sa clé ?`) && faire(() => travail.retirerService(m.id))} genre="discret">Retirer</Bouton>
          )}
        </div>
      </div>
      {typeof i?.etat === "number" && <div className="mt-3"><Avancement part={i.etat} nom={`Installation de ${m.nom}`} /></div>}
      <p role="status" className={`text-sm ${rate ? "text-error" : "text-on-surface-variant"}`}>{rate || essai}</p>
    </Carte>
  );
}
