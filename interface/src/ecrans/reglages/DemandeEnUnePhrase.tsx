import { useState, type FormEvent } from "react";
import type { Moteur } from "@/api/analyse";
import { api, type FicheSurMesure } from "@/api/evenements";
import { useAction } from "@/api/useAction";
import { Bouton } from "@/bibliotheque/Bouton";
import { Etiquette, Zone } from "@/bibliotheque/Champs";
import { ChoixModele } from "@/communs/ChoixModele";
import { t } from "@/langues";

type Props = {
  phrase: string;
  ecrire: (phrase: string) => void;
  moteurs: Moteur[];
  recevoir: (fiche: FicheSurMesure & { reste: string }) => void;
  passer: () => void;
};

/** La demande telle qu'on la dirait à quelqu'un. Une IA en ligne n'est jamais choisie à la place du créateur. */
export function DemandeEnUnePhrase({ phrase, ecrire, moteurs, recevoir, passer }: Props) {
  const [moteur, setMoteur] = useState(() => moteurs.find((m) => m.pret && !m.en_ligne)?.id ?? 0);
  const { message, enCours, agir } = useAction();
  const demander = (evt: FormEvent) => {
    evt.preventDefault();
    void agir(async () => recevoir(await api.proposerSurMesure(phrase, moteur)));
  };

  return (
    <form onSubmit={demander} className="mt-3 space-y-3">
      <div>
        <Etiquette>
          {t("Dis ce que tu veux repérer")}
          <Zone required minLength={5} maxLength={1000} rows={3} value={phrase} disabled={enCours} onChange={(e) => ecrire(e.target.value)} placeholder={t("Qui porte un déguisement, et lequel ?")} aria-describedby="aide-phrase" />
        </Etiquette>
        <p id="aide-phrase" className="text-sm text-on-surface-variant">{t("L'IA en fait une fiche, que tu relis avant de l'enregistrer. Elle ne voit pas les prénoms.")}</p>
      </div>
      <ChoixModele nom={t("IA qui écrit la fiche")} sans={t("Choisis une IA")} moteurs={moteurs} valeur={moteur} changer={setMoteur} />
      <p role="status" className="text-sm text-error wrap-anywhere">{message}</p>
      <div className="flex items-center justify-end gap-2">
        <Bouton type="button" disabled={enCours} onClick={passer} genre="discret">{t("Remplir moi-même")}</Bouton>
        <Bouton disabled={enCours || moteur === 0 || phrase.trim().length < 5}>{enCours ? t("Un instant…") : t("Continuer")}</Bouton>
      </div>
    </form>
  );
}
