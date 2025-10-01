## Copilot / AI agent instructions — Web3 Wordle Bounty Game

Purpose: concise, repo-specific guidance to help an AI coding agent be productive quickly.

- Project type & entry
  - Vite + React (TypeScript). Entry: `src/main.tsx` -> `src/App.tsx`.
  - Dev: `npm run dev` (Vite, port 3000). Build: `npm run build` -> output to `build/`.
  - `vite.config.ts` defines an alias `@ -> ./src` and several dependency aliases (prefer `@/...` imports).

- Big picture (read together)
  - App shell & routing: `src/App.tsx` (main pages + `WalletProvider`).
  - Wallet/connect layer: `src/components/WalletContext.tsx` + `src/components/WalletConnect.tsx`.
  - Optional wallet integration (dynamic): `src/utils/reown/appkit.ts` — loads AppKit/Hedera adapters only when env is set.
  - Backend: client helpers in `src/utils/supabase/*` and server edge functions in `src/supabase/functions/server/*` (Deno).

- Critical conventions & integration points
  - Supabase client singleton: `src/utils/supabase/client.ts` (imports `projectId` + `publicAnonKey` from `src/utils/supabase/info.tsx`).
  - Hardcoded serverless prefix: all client function calls target `https://${projectId}.supabase.co/functions/v1/make-server-d72b2276${url}` — preserve that path when adding calls.
  - Use the provided hooks `useApi` / `useMutation` in `src/utils/supabase/hooks.ts` for client↔server communication so auth headers and error handling stay consistent.
  - Optional deps pattern: Reown/AppKit and Hedera-related packages are dynamically imported in `appkit.ts` — follow that pattern for other optional heavy deps.

- Environment & secrets
  - Demo keys live in `src/utils/supabase/info.tsx` (projectId + publicAnonKey). Treat them as non-production.
  - Serverless Deno functions read `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from env (see `src/supabase/functions/server/kv_store.tsx`). Do not embed service role keys into client code.
  - Sample `.env.example` / `.env.local` contain `VITE_REOWN_PROJECT_ID` for local Reown testing.

- Developer workflows (commands)
  - Install deps: `npm i` (pnpm lock present; `pnpm install` also works).
  - Dev server (hot reload):

```bash
npm run dev
```

  - Build for production:

```bash
npm run build
```

  - To run or test Supabase server functions locally you need Deno + the Supabase Functions runner and the service role env vars (not included in repo).

- Short examples & checks
  - API fetch example (use hooks when possible):

```js
// underlying pattern used by useApi/useMutation
fetch(`https://${projectId}.supabase.co/functions/v1/make-server-d72b2276/bounties`, { method: 'POST', headers: { Authorization: `Bearer ${publicAnonKey}` }, body: JSON.stringify(payload) })
```

  - Wallet connect flow: `WalletContext` attempts `tryReownConnect()` (reads `VITE_REOWN_PROJECT_ID`) then falls back to a mock address saved to `localStorage.walletAddress`.

- Debugging & PR checklist
  - Verify dev server runs, click Connect, inspect browser console and `localStorage.walletAddress` / `userName`.
  - If you add or change client→server endpoints: use `useApi`/`useMutation`, and keep the `make-server-d72b2276` prefix.
  - If changing env var names, update `.env.example` and `README.md`.
  - If AppKit/Reown behavior changes, check `vite.config.ts` aliases and `build/assets` (AppKit may be pre-bundled in production builds).

Files to open first: `src/App.tsx`, `src/components/WalletContext.tsx`, `src/utils/reown/appkit.ts`, `src/utils/supabase/hooks.ts`, `src/supabase/functions/server/kv_store.tsx`, `vite.config.ts`.

If you'd like, I can add a small checklist for running the Deno serverless functions locally or generate tests that exercise the `useApi` hooks — tell me which you'd prefer.
