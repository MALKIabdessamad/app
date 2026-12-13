import { editor } from "./.visual-edit/vite-plugin";
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

export default defineConfig(({ command }) => ({
  server: {
    host: "0.0.0.0",
    port: 8080,
    strictPort: true,
    allowedHosts: true,
    // Transformed before the first visit, so the first page load isn't waiting on them.
    warmup: {
      clientFiles: ["./src/routes/**/*.tsx", "./src/components/**/*.tsx"],
    },
  },
  // Prebundled up front: a package found only once a page imports it makes Vite rebundle and
  // reload the page. Add a package here when it is used in the browser.
  optimizeDeps: {
    include: [
      "@hookform/resolvers/zod",
      "@radix-ui/react-accordion",
      "@radix-ui/react-alert-dialog",
      "@radix-ui/react-avatar",
      "@radix-ui/react-checkbox",
      "@radix-ui/react-collapsible",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-label",
      "@radix-ui/react-popover",
      "@radix-ui/react-progress",
      "@radix-ui/react-radio-group",
      "@radix-ui/react-scroll-area",
      "@radix-ui/react-select",
      "@radix-ui/react-separator",
      "@radix-ui/react-slider",
      "@radix-ui/react-slot",
      "@radix-ui/react-switch",
      "@radix-ui/react-tabs",
      "@radix-ui/react-toggle",
      "@radix-ui/react-toggle-group",
      "@radix-ui/react-tooltip",
      "@tanstack/react-query",
      "class-variance-authority",
      "clsx",
      "date-fns",
      "lucide-react",
      "react-hook-form",
      "recharts",
      "sonner",
      "tailwind-merge",
      "zod",
    ],
  },
  resolve: {
    dedupe: ["react", "react-dom", "@tanstack/react-router"],
    tsconfigPaths: true,
  },
  plugins: [
    editor(),
    tailwindcss(),
    tanstackStart({
      server: { entry: "server" },
      importProtection: {
        behavior: "error",
        client: { files: ["**/server/**"], specifiers: ["server-only"] },
      },
    }),
    ...(command === "build"
      ? [
          // Builds for wherever it's built: Vercel, Netlify and Cloudflare are detected on their
          // own build servers; NITRO_PRESET picks another (e.g. cloudflare-module, node-server);
          // anywhere else it's a Bun server in .output/ (`bun run start`).
          nitro({ defaultPreset: "bun" }),
        ]
      : []),
    react(),
  ],
}));
