# Project conventions

- TanStack Start with file-based routing (`src/routes`). Keep `src/routes/__root.tsx` and its `<Outlet />`; `src/routeTree.gen.ts` is generated, never edit it.
- Server-only code (secrets, webhooks, database writes) goes in server functions (`createServerFn`, in `*.functions.ts` files) or `*.server.ts` modules. Never `server-only` (that is Next.js).
- Keep `src/start.ts` (error handling and CSRF protection), `src/server.ts` and the error boundaries in `__root.tsx`.
- Design tokens (oklch colours, radius) live in `src/styles.css`: change the theme there. UI primitives are shadcn/ui in `src/components/ui`; import with the `@/` alias (= `src/`).
- Local assets only (`public/`): no hot-linked placeholder images. Every page sets its own `head()` title and description.
- A package used in the browser: also list it in `optimizeDeps.include` in `vite.config.ts` (otherwise the first page that imports it makes the dev server rebundle and reload).
- Keep the editor support: the `.visual-edit/` folder and `editor()` first in the Vite plugins of `vite.config.ts`. Dev only, managed by the platform: never edit or remove.
- Do not rewrite published Git history.

## Deploying

Runs anywhere from the same code (Nitro, `nitro({ defaultPreset: "bun" })` in `vite.config.ts`): don't hard-code a preset or output folder. Asked to deploy, give the user the steps for their host:

- Vercel / Netlify: import the repo; detected on their build, nothing to change. Build `bun run build` (Netlify: publish folder `dist`). Edge Functions are not needed.
- Cloudflare: Workers Builds is detected (else `NITRO_PRESET=cloudflare-module`); then `npx wrangler deploy` (the build writes the wrangler config, `nodejs_compat` on). Workers are not full Node: no file system, native modules or long-running work.
- Any server, VPS, Docker, Railway, Render, Fly: `bun install && bun run build && bun run start` (port from `PORT`, default 3000). `NITRO_PRESET=node-server` for Node instead of Bun.
- Every host: add the `.env` keys in its dashboard (`VITE_` ones before building). Serverless hosts (Vercel, Netlify, Cloudflare) don't keep files or long jobs between requests: store files and state in a database or storage, not on disk.

## Notes

<!-- Lasting decisions and the user's preferences, one short line each: the design brief (audience, tone, accent colour, fonts, corners), brand facts, "never do X". Follow them; add one when something lasting is decided. -->
