import type { AQui } from "./analyse";
import { appeler, envoyer, Refus } from "./client";
import type { Roles } from "./visuels";

export type VersionScene = {
  id: number;
  nom: string;
  phrase: string; // ce qu'on y voit, écrit par l'IA
  voulue: string; // ce que le créateur a demandé : la scène, puis à chaque version ce qu'il voulait y changer
  photos: [number, number]; // au moins, au plus
  gardee: boolean; // ses récaps peuvent s'en servir
  doute: boolean; // l'essai a laissé des remarques
  cree_le: string;
};

/** Une scène écrite par une IA, avec ses versions, de la plus ancienne à la plus récente. */
export type Scene = { id: number; versions: VersionScene[] };

export const scenes = {
  lister: () => appeler<Scene[]>("scenes"),
  demander: (voulue: string, a: AQui) => envoyer<{ session: number }>("scenes", { voulue, ...a }),
  retoucher: (version: number, voulue: string, a: AQui) => envoyer<{ session: number }>(`scenes/${version}/retouches`, { voulue, ...a }),
  garder: (version: number) => appeler<void>(`scenes/${version}/gardee`, { method: "PUT" }),
  supprimer: (scene: number) => appeler<void>(`scenes/${scene}`, { method: "DELETE" }),
  /** La page à montrer. « tirage » : pour voir d'autres photos. */
  apercu: async (version: number, x: { reglages: Record<string, string>; roles: Roles; tirage: number; lance: boolean }) => {
    const r = await fetch(`/api/scenes/${version}/apercu`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(x) });
    if (!r.ok) throw new Refus(r.status, (await r.json().catch(() => null))?.detail);
    return r.text();
  },
};

/** Celle qu'on montre d'abord : la version gardée, sinon la dernière. */
export const versionMontree = (s: Scene) => s.versions.find((v) => v.gardee) ?? s.versions.at(-1)!;
