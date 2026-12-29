import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { reglageLangue } from "@/api/langue";
import { situer } from "@/api/programme";
import { parler } from "@/langues";
import "@/bibliotheque/theme.css";

// La langue d'abord : les écrans lisent leurs textes en se chargeant. Si l'app ne répond pas, ils le diront en français.
const [langue] = await Promise.all([reglageLangue.lire().then((r) => r.langue, () => "fr"), situer()]);
parler(langue);
const { App } = await import("./App");

createRoot(document.getElementById("racine")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
