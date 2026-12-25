import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Vitrine } from "./Vitrine";
import "@/bibliotheque/theme.css";

createRoot(document.getElementById("racine")!).render(
  <StrictMode>
    <Vitrine />
  </StrictMode>,
);
