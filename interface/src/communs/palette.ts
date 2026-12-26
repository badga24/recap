import {
  argbFromHex, Contrast, DynamicScheme, Hct, hexFromArgb, QuantizerCelebi, Score, TonalPalette, Variant,
} from "@material/material-color-utilities";
import type { Marque, Roles } from "@/api/visuels";

const VARIANTES: Record<string, Variant> = {
  pose: Variant.TONAL_SPOT, vif: Variant.VIBRANT, expressif: Variant.EXPRESSIVE, fidele: Variant.FIDELITY, neutre: Variant.NEUTRAL, mono: Variant.MONOCHROME,
};
const DEFAUT = "#B93A0B";

/** La nuance la plus proche qui se lit sur ce fond : même teinte, plus claire ou plus sombre. */
function lisible(couleur: string, sur: string, minimum = 4.5) {
  const c = Hct.fromInt(argbFromHex(couleur));
  const fond = Hct.fromInt(argbFromHex(sur)).tone;
  if (Contrast.ratioOfTones(c.tone, fond) >= minimum) return couleur;
  const tons = [Contrast.lighter(fond, minimum), Contrast.darker(fond, minimum)].filter((t) => t >= 0);
  const ton = tons.length > 0 ? tons.reduce((a, b) => (Math.abs(a - c.tone) <= Math.abs(b - c.tone) ? a : b)) : fond > 50 ? 0 : 100;
  return hexFromArgb(Hct.from(c.hue, c.chroma, ton).toInt());
}

/** Si un fond de cette couleur demande un texte clair. */
export const estSombre = (hexa: string) => Hct.fromInt(argbFromHex(hexa)).tone < 50;

/** Toute la palette à partir d'une à trois couleurs. Le créateur peut imposer un rôle ; le texte reste lisible quoi qu'il arrive. */
export function palette({ couleurs, reglages, roles_imposes }: Pick<Marque, "couleurs" | "reglages" | "roles_imposes">): Roles {
  const [premiere = DEFAUT, deuxieme, troisieme] = couleurs;
  const teinte = (hexa?: string) => (hexa ? TonalPalette.fromInt(argbFromHex(hexa)) : undefined);
  const sombre = reglages.mode === "sombre";
  const s = new DynamicScheme({
    sourceColorHct: Hct.fromInt(argbFromHex(premiere)), variant: VARIANTES[reglages.variante] ?? Variant.TONAL_SPOT, contrastLevel: 0, isDark: sombre,
    secondaryPalette: teinte(deuxieme), tertiaryPalette: teinte(troisieme ?? deuxieme),
  });
  const fidele = reglages.variante === "fidele";
  const r: Roles = {
    fond: hexFromArgb(s.surface), texte: hexFromArgb(s.onSurface),
    accent: fidele ? premiere : hexFromArgb(s.primary), sur_accent: hexFromArgb(s.onPrimary),
    accent_doux: hexFromArgb(s.primaryPalette.tone(sombre ? 30 : 90)), sur_accent_doux: hexFromArgb(s.primaryPalette.tone(sombre ? 90 : 10)),
    accent2: fidele && deuxieme ? deuxieme : hexFromArgb(s.tertiary), sur_accent2: hexFromArgb(s.onTertiary),
    ...roles_imposes,
  };
  r.accent = lisible(r.accent, r.fond, 3);
  r.texte = lisible(r.texte, r.fond);
  r.sur_accent = lisible(r.sur_accent, r.accent);
  r.sur_accent_doux = lisible(r.sur_accent_doux, r.accent_doux);
  r.sur_accent2 = lisible(r.sur_accent2, r.accent2);
  return r;
}

/** Les couleurs dominantes d'une photo, calculées ici : elle ne quitte pas cette page. */
export async function couleursDe(photo: Blob): Promise<string[]> {
  const image = await createImageBitmap(photo, { resizeWidth: 128, resizeHeight: 128 });
  const dessin = new OffscreenCanvas(128, 128).getContext("2d")!;
  dessin.drawImage(image, 0, 0);
  const { data } = dessin.getImageData(0, 0, 128, 128);
  const pixels = Array.from({ length: data.length / 4 }, (_, i) => ((255 << 24) | (data[i * 4]! << 16) | (data[i * 4 + 1]! << 8) | data[i * 4 + 2]!) >>> 0);
  return Score.score(QuantizerCelebi.quantize(pixels, 128), { desired: 3 }).map(hexFromArgb);
}
