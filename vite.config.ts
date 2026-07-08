import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? '/exchange-skills-live/' : '/',
  server: {
    host: "0.0.0.0", // Allow access from any IP
    port: 8080,
    strictPort: true, // Don't try other ports if 8080 is busy
    hmr: {
      host: 'localhost' // Use the active dev server port for HMR
    }
  },
  plugins: [
    react(),
    mode === 'development' &&
    componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
