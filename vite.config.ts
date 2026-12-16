import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Project Pages live at /<repo>/. User/org sites (username.github.io) use /.
// CI sets VITE_BASE_PATH; local dev stays at the site root.
export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  plugins: [react(), tailwindcss()],
});
