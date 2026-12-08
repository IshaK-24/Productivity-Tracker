import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/app-icon.svg", "icons/apple-touch-icon.png"],
      manifest: {
        name: "Daylight — Weekly Productivity",
        short_name: "Daylight",
        description: "A personal, private weekly productivity tracker.",
        theme_color: "#f6f7fb",
        background_color: "#f6f7fb",
        display: "standalone",
        start_url: "./",
        icons: [
          {
            src: "./icons/app-icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "./icons/app-icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
      },
    }),
  ],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.js"],
  },
});
