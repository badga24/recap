import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { reglageLangue } from "@/api/langue";
import { parler } from "@/langues";
import "@/bibliotheque/theme.css";

// La langue d'abord : les écrans lisent leurs textes en se chargeant. Si l'app ne répond pas, ils le diront en français.
parler(await reglageLangue.lire().then((r) => r.langue, () => "fr"));
const { App } = await import("./App");

createRoot(document.getElementById("racine")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
