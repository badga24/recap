import logo from "../../../docs/logo/logo.svg?raw";
import signe from "../../../docs/logo/signe.svg?raw";
import { classes } from "@/bibliotheque/en";

/** Dessiné dans la page, et non en <img> : ses couleurs sont alors des variables de theme.css, qui suivent le mode clair ou sombre. */
const teinter = (svg: string) => svg.replaceAll("#3D1D36", "var(--logo-trait)").replaceAll("#A03A76", "var(--logo-clin)");
const DESSINS = { logo: teinter(logo), signe: teinter(signe) };

/** logo : le signe et le nom. signe : le visage seul. Lui donner sa taille. */
export const Logo = ({ genre = "logo", className }: { genre?: keyof typeof DESSINS; className?: string }) => (
  <span className={classes("block [&>svg]:h-full", className)} dangerouslySetInnerHTML={{ __html: DESSINS[genre] }} />
);
