
# Mindspace

A personal knowledge management PWA to capture, organize, connect, and revisit bookmarks, notes, files, and ideas.

[**Live Demo**](https://mindspace-cn77.vercel.app/) · [GitHub Repository](https://github.com/riya-sharma01/Mindspace)

## Overview

Mindspace is an installable personal workspace designed to help users save useful information and turn scattered resources into an organized, searchable knowledge library.

## Features

- **Quick Capture:** Save links, notes, text snippets, and files.
- **Knowledge Library:** Organize saved resources with tags, filters, and search.
- **Projects:** Group related resources and ideas.
- **Reminders:** Schedule reminders to revisit saved content.
- **Review & Archive:** Revisit forgotten resources, archive items, and restore them when needed.
- **Connections:** Link related resources and discover connections through shared tags.
- **Offline Saving:** Queue supported saves locally using IndexedDB and sync when online.
- **PWA Support:** Installable app with responsive layouts and an offline app shell.
- **Data Export:** Download personal data in JSON format.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 15, React, TypeScript |
| Styling | Tailwind CSS |
| Backend & Database | Supabase, PostgreSQL |
| Authentication | Supabase Auth |
| Offline Storage | IndexedDB |
| Deployment | Vercel |

## Security

- Row Level Security (RLS) with owner-specific access policies.
- Private resource storage with signed download URLs.
- Secure authentication and session handling.
- Service-role credentials kept server-side.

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

3. Create a `.env.local` file using `.env.example` and configure your Supabase credentials.

4. Run the SQL migrations in `supabase/migrations/` in the documented order.

5. Start the development server:
   ```bash
   npm run dev
   ```

6. Open `http://localhost:3000`.

## Project Status

**Implemented**
- Authentication and protected routes
- Resource capture and library management
- Projects, notes, tags, and reminders
- Review, archive, and data export
- Resource connections and board/list views
- Offline save queue and PWA support

**Planned**
- Visual knowledge graph
- AI-powered knowledge assistant
- Semantic search
- Offline editing and conflict resolution
- Version history and collaboration

## Technical Documentation

<details>
<summary>Database migrations</summary>

- `0001_foundation.sql` — Initial schema, authentication-related data and RLS.
- `0002_core.sql` — Resources, files, projects, tags and storage.
- `0003_reminders.sql` — Reminder functionality.
- `0004_review.sql` — Review and archive features.
- `0005_relationships.sql` — Resource relationships.

</details>

<details>
<summary>Offline limitations</summary>

Mindspace currently supports offline capture for selected resource types using IndexedDB and syncs queued saves when connectivity returns.

Offline browsing, file access, and editing are not fully supported.

</details>
