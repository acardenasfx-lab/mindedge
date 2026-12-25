import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const geminiEnvKey = env.VITE_GEMINI_API_KEY || env.GEMINI_API_KEY || "";

  return {
    define: {
      __GEMINI_ENV_KEY__: JSON.stringify(geminiEnvKey),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["favicon.svg", "apple-touch-icon.png", "pwa-192x192.png", "pwa-512x512.png"],
        manifest: {
          name: "MindEdge — Calibración Cognitiva",
          short_name: "MindEdge",
          description:
            "Sistema Local-First de gestión emocional y calibración cognitiva en tiempo real para traders e inversores. Proceso sobre P&L.",
          lang: "es",
          start_url: "/",
          scope: "/",
          display: "standalone",
          orientation: "portrait-primary",
          background_color: "#0b0c0e",
          theme_color: "#0b0c0e",
          categories: ["productivity", "finance", "health"],
          icons: [
            {
              src: "pwa-192x192.png",
              sizes: "192x192",
              type: "image/png",
            },
            {
              src: "pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
            },
            {
              src: "pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"],
          cleanupOutdatedCaches: true,
        },
      }),
    ],
  };
});
