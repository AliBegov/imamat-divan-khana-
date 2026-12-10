import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  build: {
    target: "es2020",
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (
              id.includes("/react/") ||
              id.includes("/react-dom/") ||
              id.includes("/scheduler/")
            ) {
              return "vendor-react";
            }
            if (id.includes("/three/")) {
              return "vendor-three";
            }
            if (id.includes("/lucide-react/")) {
              return "vendor-icons";
            }
            return "vendor-misc";
          }
          if (
            id.includes("/src/data/embeddedAmbienceAndScoreAssets.js") ||
            id.includes("/src/data/embeddedSfxAssets.js")
          ) {
            return "assets-audio-bank";
          }
          if (id.includes("/src/data/embeddedMediaAssets.js")) {
            return "assets-media-portraits";
          }
          if (id.includes("/src/data/terrainTexturesData.js")) {
            return "assets-terrain-2d";
          }
          if (id.includes("/src/data/caucasusPbrTextures.js")) {
            return "assets-3d-pbr";
          }
          if (
            id.includes("/src/data/fortressesSculptedAssetsData.js") ||
            id.includes("/src/data/armySculptedAssetsData.js") ||
            id.includes("/src/data/cavalrySculptedRigData.js")
          ) {
            return "assets-3d-sculpted";
          }
          if (
            id.includes("/src/data/campaignData.js") ||
            id.includes("/src/game/naibPoliticsEngine.js") ||
            id.includes("/src/data/historicalEpisodes.js") ||
            id.includes("/src/data/dagestanRealSrtmDem.js") ||
            id.includes("/src/data/srtmReal3DData.js")
          ) {
            return "data-campaign";
          }
          return undefined;
        },
      },
    },
  },
});
