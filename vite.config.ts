import path from "path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// `vite --mode mock` (npm run dev:mock) swaps Firestore for the in-memory mock in src/mock.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      ...(mode === "mock"
        ? { "firebase/firestore": path.resolve(__dirname, "./src/mock/firestore.ts") }
        : {}),
    },
  },
}));
