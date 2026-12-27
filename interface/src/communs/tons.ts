import { t } from "@/langues";

/** Un ton se résume lui-même, sur sa ligne « En une phrase », ou « In one sentence ». Celui du créateur peut ne plus en avoir. */
export const enUnePhrase = (contenu: string) => /^\*\*(?:En une phrase :|In one sentence:)\*\*\s*(.+)$/m.exec(contenu)?.[1];

/** La première phrase d'exemple d'un ton, sans ses guillemets : c'est elle qui le fait entendre. */
export function exempleDe(contenu: string) {
  const [, exemples] = contenu.split(/^## (?:Exemples|Examples)\s*$/m);
  return exemples && /^[->]\s*(?:«\s*(.+?)\s*»|"(.+?)")\s*$/m.exec(exemples)?.slice(1).find(Boolean);
}

/** Un ton écrit en trois réponses, avec les mêmes titres que ceux de l'app : il se lit et se corrige ensuite comme eux. */
export function composerTon({ voix, regles, exemple }: { voix: string; regles: string; exemple: string }) {
  const enLigne = (x: string) => x.replace(/\s+/g, " ").trim();
  const sansGuillemets = enLigne(exemple).replace(/^[«"“]\s*|\s*[»"”]$/g, "");
  return [
    t("**En une phrase :** {voix}", { voix: enLigne(voix) }),
    regles.trim() && `${t("## À suivre")}\n${regles.trim()}`,
    sansGuillemets && `${t("## Exemples")}\n${t("Ils montrent le ton. Ne pas les recopier ni réutiliser leurs faits.")}\n\n- ${t("« {texte} »|dans un ton", { texte: sansGuillemets })}`,
  ].filter(Boolean).join("\n\n");
}
