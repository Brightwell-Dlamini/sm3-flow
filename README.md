# SM3-Flow

Self-operating business system for multi-tenant organisations.

## Stack

- React + Vite + TypeScript
- Tailwind CSS
- Supabase (Auth + PostgreSQL + Realtime)

## Setup

1. Create a Supabase project at https://supabase.com
2. In the SQL Editor, run the full contents of `supabase/schema.sql`
3. Copy `.env.example` to `.env` and fill in:
   ```
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```
4. Install and run:
   ```
   npm install
   npm run dev
   ```

## Notes

- All data is loaded from Supabase. Tables start empty; the UI shows empty states until records are created.
- Firebase, SQLite, Express backend, and all AI features have been removed.
- Authentication uses Supabase Auth with organisation codes and role-based access.
- Super Admin bootstrap: organisation code `allflows001`, email/username `allflows`.

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm run preview` — preview production build
