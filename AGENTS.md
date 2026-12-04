# Project conventions

- TanStack Start with file-based routing (`src/routes`). Keep `src/routes/__root.tsx` and its `<Outlet />`; `src/routeTree.gen.ts` is generated, never edit it.
- Server-only code (secrets, webhooks, database writes) goes in server functions (`createServerFn`, in `*.functions.ts` files) or `*.server.ts` modules. Never `server-only` (that is Next.js).
- Keep `src/start.ts` (error handling and CSRF protection), `src/server.ts` and the error boundaries in `__root.tsx`.
- Design tokens (oklch colours, radius) live in `src/styles.css`: change the theme there. UI primitives are shadcn/ui in `src/components/ui`; import with the `@/` alias (= `src/`).
- Local assets only (`public/`): no hot-linked placeholder images. Every page sets its own `head()` title and description.
- Keep the editor support: the `.siteformer/` folder and `siteformer()` first in the Vite plugins of `vite.config.ts`. Dev only, managed by the platform: never edit or remove.
- Do not rewrite published Git history.
