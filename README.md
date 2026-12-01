# Mindspace (Phase 1: Foundation)

Next.js 15 + TypeScript + Tailwind + Supabase (Postgres, Auth). Installable PWA shell.

## What works in this phase
- Registration with email verification, sign in, sign out (Supabase Auth)
- Route protection via middleware; secure session cookies
- Postgres schema with row-level security (`supabase/migrations/0001_foundation.sql`)
- Responsive shell: collapsible sidebar (desktop), bottom nav (mobile), light/dark theme using your palettes
- Settings: AI on/off and review cadence, saved to the database
- PWA: manifest, icons, service worker (app-shell + offline page), update prompt (production build only)

## Not built yet (shown honestly as "Planned for Phase N" in the UI)
Capture, library, projects, notes, search, AI, graph, sync/offline data, device revocation, password reset, onboarding, landing page, tests. `device_sessions`, `activity_logs` and `tags` tables exist but have no UI yet.

## Setup
1. Create a Supabase project. In the SQL editor, run `supabase/migrations/0001_foundation.sql`.
2. Auth > URL Configuration: set Site URL to your URL and add `<site>/auth/callback` as a redirect URL.
3. `cp .env.example .env.local` and fill in the project URL and anon key (Settings > API).
4. `npm install && npm run dev` (open http://localhost:3000)
5. Production check of the PWA: `npm run build && npm start`, then install from the browser.

## Security notes
- Only the anon key is used, and RLS is enabled on every table with owner-only policies. `activity_logs` is append-only.
- Keep any service-role key server-only; it is not used in Phase 1.
- Backups: enable Supabase daily backups / PITR on your plan; test a restore before storing real data.

## Next: Phase 2
Resources, files and storage buckets (with RLS), inbox capture, library views, projects, notes and ideas.
