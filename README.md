# Mindspace

A personal knowledge management PWA to capture, organize, connect, and revisit bookmarks, notes, files, and ideas.

[**Live Demo**](https://mindspace-cn77.vercel.app/) · [GitHub Repository](https://github.com/riya-sharma01/Mindspace)
## Preview

![Mindspace Dashboard](assets/mindspace-dashboard.png)

## Overview

Mindspace is an installable personal workspace that transforms scattered information into an organized knowledge library. Save useful resources, group them into projects, connect related content, and revisit information when it matters.

## Features

- **Quick Capture** – Save links, notes, text snippets, and files.
- **Knowledge Library** – Organize resources with tags, filters, and search.
- **Projects** – Group related resources and ideas in one place.
- **Reminders** – Schedule reminders to revisit saved content.
- **Review & Archive** – Rediscover forgotten resources, archive items, and restore them when needed.
- **Resource Connections** – Link related resources and discover relationships through shared tags.
- **Board & List Views** – Browse saved resources in different layouts.
- **Offline Capture** – Queue supported saves locally with IndexedDB and sync when online.
- **PWA Support** – Installable experience with responsive layouts and an offline app shell.
- **Data Export** – Export personal data in JSON format.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 15, React, TypeScript |
| Styling | Tailwind CSS |
| Backend & Database | Supabase, PostgreSQL |
| Authentication | Supabase Auth |
| Offline Storage | IndexedDB |
| Deployment | Vercel |

## Security & Data Protection

- PostgreSQL Row Level Security (RLS) with owner-specific access policies.
- Private resource storage with signed download URLs.
- Protected routes and secure authentication/session handling.
- Service-role credentials restricted to server-side operations.

## Getting Started

### Prerequisites

- Node.js
- npm
- A Supabase project

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/riya-sharma01/Mindspace.git
   cd Mindspace
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create `.env.local` using `.env.example` and configure your Supabase credentials.

4. Run the SQL migrations in `supabase/migrations/` in the documented order.

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000).

## Project Status

### Implemented

- Authentication and protected routes
- Resource capture and library management
- Projects, notes, and tags
- Reminders and review workflows
- Archive, restore, and JSON data export
- Resource connections and board/list views
- Offline save queue and PWA support

### Planned

- Visual knowledge graph
- AI-powered knowledge assistant
- Semantic search
- Offline editing and conflict resolution
- Version history and collaboration

## Technical Notes

<details>
<summary><strong>Database migrations</strong></summary>

| Migration | Purpose |
|---|---|
| `0001_foundation.sql` | Initial schema and RLS |
| `0002_core.sql` | Resources, files, projects, tags, and storage |
| `0003_reminders.sql` | Reminder functionality |
| `0004_review.sql` | Review and archive features |
| `0005_relationships.sql` | Resource relationships |

</details>

<details>
<summary><strong>Offline limitations</strong></summary>

Mindspace supports offline capture for selected resource types using IndexedDB. Queued saves sync when connectivity returns.

Offline browsing, file access, and editing are not fully supported yet.

</details>

---

Built as an ongoing project to explore personal knowledge management, full-stack development, and offline-first web applications.
## Link previews
YouTube (thumbnail derived from the id), Spotify, TikTok, Vimeo and SoundCloud return a title and picture through their official oEmbed feeds when you save; the picture is copied into your own storage. Instagram, Facebook and X do not share previews. Existing saves are not updated; re-save or add a cover picture. No migration needed.

## Preview fallback
If a site has no oEmbed feed (or it fails), Mindspace reads the page's own sharing tags (title and picture), the way chat apps do. Requests only go to public addresses; private networks are blocked at every redirect. Use "Refresh preview" on a saved link to retry and see why a preview is missing.

## v7: save first, rediscover, progress
- Run `supabase/migrations/0006_done.sql` BEFORE deploying (lists now read `done_at`).
- Sharing a link from another app saves it instantly, then shows a "Got it" screen where note, category and reminder are optional.
- Rediscover: swipe through your oldest unopened saves (keep, archive, do it today, did it). Boards: each category shows "x of y done". Saves can be marked done from their page.
