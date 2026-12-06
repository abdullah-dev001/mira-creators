# P00 — Project setup

**Goal:** an empty app that builds, with the folder structure, tooling and Supabase CLI ready. No features.

**Read:** `CLAUDE.md` only.

## Build
1. `npm create vite@latest` → React + TypeScript. Node version must meet the current Vite minimum (check the Vite docs). Use the latest stable versions of every package; do not pin old majors.
2. Install: `tailwindcss @tailwindcss/vite`, `react-router`, `@tanstack/react-query @tanstack/react-query-devtools`, `zustand`, `@supabase/supabase-js`, `react-hook-form @hookform/resolvers zod`, `lucide-react`, `date-fns`, `clsx tailwind-merge`, `@fontsource-variable/fraunces @fontsource-variable/dm-sans`.
   Dev: `eslint` (flat config, typescript-eslint, react-hooks), `prettier`, `prettier-plugin-tailwindcss`, `vitest`, `supabase` (CLI as dev dependency).
3. `tsconfig`: `strict: true`, path alias `@/*` → `src/*` (also in `vite.config.ts`).
4. Folder structure:
```
src/
  app/            router.tsx, providers.tsx, query-client.ts, guards.tsx
  lib/            supabase.ts, database.types.ts (generated), format.ts, cn.ts, constants.ts
  components/ui/  (P01)
  components/layout/ (P03)
  features/       auth/ brands/ creators/ projects/ campaigns/ deliverables/ messages/ reports/ money/ notifications/ services/ leads/ website/
                  each feature: api.ts (query keys + fetchers + hooks), components/, pages/, schemas.ts
  stores/         ui.ts (zustand)
  styles/         index.css, tokens.css (copy from design/tokens/tokens.css)
public/           icons/ (P15), og-image.png
supabase/         config.toml, migrations/, seed.sql, functions/, tests/
docs/             plan/, PROGRESS.md
design/           (this kit's design folder)
brand/            (this kit's brand folder)
```
5. `supabase init`. Add npm scripts:
   - `db:start` → `supabase start`, `db:reset` → `supabase db reset`, `db:types` → `supabase gen types typescript --local > src/lib/database.types.ts`, `db:new` → `supabase migration new`, `db:push` → `supabase db push`
   - `dev`, `build`, `preview`, `lint`, `format`, `test`
6. `src/lib/supabase.ts`: typed client from `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY`; throw a clear error if missing. `.env.example` committed, `.env.local` ignored.
7. `src/app/query-client.ts`: `new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, gcTime: 30 * 60_000, refetchOnWindowFocus: true, retry: 1 }, mutations: { retry: 0 } } })`.
8. `providers.tsx`: QueryClientProvider (+ devtools in dev), RouterProvider.
9. Copy `CLAUDE.md` to the repo root and `docs/` folder from the kit. Create `docs/PROGRESS.md` from the template.
10. `git init`, `.gitignore` (node_modules, dist, .env*, supabase/.temp, supabase/.branches).

## Done when
- [ ] `npm run dev` shows a blank page with "Mira." in Fraunces.
- [ ] `npm run build` and `npm run lint` pass.
- [ ] `supabase start` runs locally (or a remote dev project is linked) and `npm run db:types` writes the file.
- [ ] PROGRESS.md updated, commit `chore: project setup`.

## Don't
Build any UI components, pages or migrations yet.
