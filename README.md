# SM3-Flow v2

Production-oriented multi-tenant business operating system (projects, tasks, CRM, finances, helpdesk, timesheets, automations, AI).

## Stack

- **Frontend**: React 19 + Vite + Tailwind + React Router
- **Auth & Database**: Supabase (Auth + Postgres + Realtime)
- **Deploy**: Vercel

## Quick start

1. Create a Supabase project.
2. Open the SQL Editor and run the entire contents of `supabase/schema.sql`.
3. Copy `.env.example` to `.env` and fill in:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
4. Install and run:
   ```bash
   npm install
   npm run dev
   ```

## Production (Vercel)

- Repository is linked to Vercel project `sm3-flow`.
- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Set the same `VITE_SUPABASE_*` environment variables in the Vercel project settings.

## Roles

- `super_admin` — platform-level (AllFlows)
- `admin` — organization admin
- `finance` — finances module
- `employee` — tasks / timesheets
- `support` — helpdesk

## Migration notes

Firebase Auth/Firestore and the local SQLite Express server have been removed in favour of Supabase. Screens that still reference the old Firebase `collection` / `doc` APIs need to be updated to use the Supabase client (`src/lib/supabase.ts`) and the new table names. Auth and login are fully on Supabase.

## Super Admin bootstrap

Login with organization code `allflows001` and username/email `allflows` (password of your choice on first use). The login flow will create the org and super_admin membership if they do not yet exist (subject to RLS policies in `schema.sql`).
