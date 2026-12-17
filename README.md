# Mindspace (Phase 1 Foundation + Phase 2 Core)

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

## Phase 2 additions
- Run `supabase/migrations/0002_core.sql` in the SQL Editor (after 0001). It creates resources, files, projects, project links, resource tags, and a private `resources` storage bucket (50 MB limit, type allow-list, per-user folders).
- Inbox capture: multi-file upload (drag and drop or picker), links, text snippets; optional reason and tags; exact-duplicate warning by SHA-256 (never auto-deleted).
- Library: list/grid views, search, status and type filters, pagination. Resource page: edit details, tags, status, priority, review date, download via 5-minute signed URL.
- Projects: create, edit, link existing resources (no file copies). Notes & Ideas: create and edit with idea stages. Trash: restore or permanently delete after confirmation.
- Not yet built: timeline/table/category views, bulk actions, version history, Markdown rendering and autosave, backlinks, templates, camera capture, full-text search (Phase 4), project activity feed.

## Quick save and reminders (Phase 2b)
- Run `supabase/migrations/0003_reminders.sql`, then `npm install` (adds `web-push`).
- Home is now one screen: paste a link, tap a category, tap a reminder time, Save. Search is the box at the top; it covers notes, tags, links and titles.
- **Android share menu:** build and install the app (`npm run build && npm start`, over HTTPS for a phone) and "Mindspace" appears in Android's Share sheet. Shared links open `/share` with the link prefilled.
- **Reminders while the app is open:** tap "Turn on reminder notifications" on Home. The app checks every minute.
- **Reminders while the app is closed (web push):** needs `npx web-push generate-vapid-keys`, the VAPID and `SUPABASE_SERVICE_ROLE_KEY` / `CRON_SECRET` values in `.env.local`, a deployed HTTPS site, and a scheduler calling `GET /api/cron/reminders` every minute with header `Authorization: Bearer <CRON_SECRET>` (for example Supabase `pg_cron` + `pg_net`, or any cron service). The service-role key bypasses security: keep it server-side only, never in a `NEXT_PUBLIC_` variable.
- Titles are fetched automatically for YouTube links only. Instagram and TikTok usually block this, so your note and category are what you will search by.

## Phase 2c: review, archive, health, export
- Run `supabase/migrations/0004_review.sql`.
- Review: Forgotten treasures (14+ days unopened, with the reason shown; Open / Still useful / Archive / Not now) and duplicate-link detection. Nothing is changed automatically.
- Digital health: plain counts (no score). Archive: restore or trash. Settings: "Download my data" (JSON records).
- Still not built: knowledge graph, AI assistant, tasks/action center, teams and sharing, offline editing and conflict resolution, version history, semantic search, onboarding.

## Phase 4a: connections
- Run `supabase/migrations/0005_relationships.sql`. Each resource page now has a Connected section: manual connections plus suggestions that share a tag (the shared tag is shown as the reason; no connection is created automatically).
- Not built yet: graph view, AI assistant, semantic search.

## Board view
Saved and Home now show a Pinterest-style board: masonry cards with a thumbnail (YouTube links and your image files), or a colourful placeholder with a category emoji for sites that block previews (Instagram, TikTok). Switch to List in Saved if you prefer rows. No migration needed.

## Design v5
Warm ivory palette, Fraunces serif headings, terracotta accent, paper-cut-out covers, labelled sidebar (laptop) and floating bottom bar with a big plus (phone). Tokens live in `app/globals.css`; swap the variables to restyle everything. No migration.

## Design v5.1
Lavender, peach and sage palette with a violet gradient accent. Change the CSS variables at the top of `app/globals.css` to restyle the whole app.

## Speed
`vercel.json` runs the server in Singapore (`sin1`) to sit next to a Supabase project in Asia-Pacific. If your Supabase region is Mumbai use `bom1`; check it in Supabase > Project Settings > General. Pages now run their database queries in parallel and share one sign-in check per request.

## Offline saving
With no connection, saves (links, note, tags, reminder) are stored in the phone's IndexedDB and sent to your account automatically when you are back online; a pill at the top shows what is waiting. Sharing a reel while offline opens a small save form (`public/offline.html`). Not yet offline: viewing your board, searching, files and editing. Reminder notifications still need a connection.

## Sites without previews
Instagram, TikTok and Facebook do not share a title or thumbnail, so those saves get a friendly name ("Instagram reel"), ask for a note, and let you add your own cover picture from the details page.

## Link previews
YouTube (thumbnail derived from the id), Spotify, TikTok, Vimeo and SoundCloud return a title and picture through their official oEmbed feeds when you save; the picture is copied into your own storage. Instagram, Facebook and X do not share previews. Existing saves are not updated; re-save or add a cover picture. No migration needed.

## Preview fallback
If a site has no oEmbed feed (or it fails), Mindspace reads the page's own sharing tags (title and picture), the way chat apps do. Requests only go to public addresses; private networks are blocked at every redirect. Use "Refresh preview" on a saved link to retry and see why a preview is missing.

## v7: save first, rediscover, progress
- Run `supabase/migrations/0006_done.sql` BEFORE deploying (lists now read `done_at`).
- Sharing a link from another app saves it instantly, then shows a "Got it" screen where note, category and reminder are optional.
- Rediscover: swipe through your oldest unopened saves (keep, archive, do it today, did it). Boards: each category shows "x of y done". Saves can be marked done from their page.

## v8: security and integrity hardening (P0)
- Run `supabase/migrations/0007_hardening.sql` BEFORE deploying (the app now saves through `save_link`, reads `board_stats` / `health_stats`, and the reminder job uses `claim_due_reminders`).
- Link previews: outbound requests only to public addresses; the validated address is the one connected to (DNS rebinding safe); every redirect re-checked; ports 80/443 only; no credentials in URLs; time and size limits; images identified by their bytes (SVG refused). See `lib/net-guard.ts`.
- Saving is atomic and idempotent (one database transaction; the same link within 10 minutes returns the same item).
- The Android share target now POSTs (`/share`). Viewing `/share` never writes. Opening a link no longer goes through a redirect route; it is recorded with a small POST (`/api/opened`).
- Uploads are verified server-side (real size, real image bytes) before they are accepted. Redirect targets are restricted to same-site paths.
- Reminders: each due reminder is claimed by one run, retried up to 5 times, and only marked sent if a device received it. The cron route accepts POST (preferred) and GET.
- Tests: `npm test` (Node 22.6+) runs the security tests. CI (`.github/workflows/ci.yml`) runs typecheck, tests and build on every push.
