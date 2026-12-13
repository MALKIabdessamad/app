# App

TanStack Start on Bun · React 19 · TypeScript (strict) · Tailwind CSS v4 · shadcn/ui.

```sh
bun install
bun run dev      # http://localhost:8080
```

| Command         | What it does                                            |
| --------------- | ------------------------------------------------------- |
| `bun run dev`   | development server                                      |
| `bun run build` | production build (`.output/`, or the host's own folder) |
| `bun run start` | serve the build with Bun                                |
| `bun run test`  | unit tests (Vitest)                                     |
| `bun run lint`  | ESLint and Prettier                                     |

## Structure

- `src/routes` — file-based routes (`__root.tsx` is the shell, `index.tsx` is `/`).
- `src/components/ui` — shadcn/ui components.
- `src/styles.css` — design tokens and global styles.
- `src/start.ts`, `src/server.ts` — request error handling, CSRF protection, server entry.
- `.visual-edit/` — dev-only click-to-edit support, managed by the platform.

## Deploying

One codebase, any host (Nitro): Vercel, Netlify and Cloudflare are detected on their own build;
anywhere else `bun run build && bun run start` runs a Bun server. `NITRO_PRESET` picks another
target (`cloudflare-module`, `node-server`, …). See AGENTS.md for the per-host steps.

No authentication, payments or database are configured: add them when the project needs them.
