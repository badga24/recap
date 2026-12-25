import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // En développement, l'API vient de l'app lancée à côté : recap --sans-navigateur
  // L'hôte n'est pas réécrit, sinon le serveur croirait à un autre site.
  // Les polices et le logo sont hors de interface/.
  server: { fs: { allow: [".."] }, host: "127.0.0.1", proxy: { "/api": { target: "http://127.0.0.1:8756", changeOrigin: false } } },
});
