import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";

export default defineConfig({
  plugins: [react()],
  base: "./",
  // Allow importing the shared engine and types from the repo root.
  server: { fs: { allow: ["../.."] } },
  build: {
    outDir: "build",
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        "entry": resolve(__dirname, "jira-global-page.html"),
        "entry-2": resolve(__dirname, "jira-issue-panel.html"),
      },
    },
  },
});
