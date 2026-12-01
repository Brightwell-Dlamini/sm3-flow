# SM3-Flow v2

Multi-tenant business operating system (projects, tasks, CRM, finances, helpdesk, timesheets, and more).

## Stack

- React 19 + Vite + Tailwind CSS
- Supabase (Auth + Postgres + Realtime)
- Deployed on Vercel

## Setup

1. Create a Supabase project.
2. In the SQL Editor, run the full contents of `supabase/schema.sql`.
3. Copy `.env.example` to `.env` and set:

```
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

4. Install and run:

```bash
npm install
npm run dev
```

## Production (Vercel)

- Framework: Vite
- Build: `npm run build`
- Output: `dist`
- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in project environment variables.

## Auth model

- Users sign in with organization code + email/password.
- New organizations register as **Pending** until a super admin approves them in **Super Admin**.
- Roles: `super_admin`, `admin`, `finance`, `employee`, `support`.
- All application data is read and written via Supabase tables under the signed-in organization. There is no mock or seed data in the application code.

## Creating the first super admin

After running the schema, create a user in Supabase Auth (or via the app registration flow), then in the SQL Editor:

```sql
-- Replace with real IDs from auth.users and organizations
INSERT INTO public.organizations (code, name, status)
VALUES ('platform', 'Platform', 'Approved')
ON CONFLICT (code) DO UPDATE SET status = 'Approved';

INSERT INTO public.organization_members (organization_id, user_id, role, status)
SELECT o.id, u.id, 'super_admin', 'Approved'
FROM public.organizations o
CROSS JOIN auth.users u
WHERE o.code = 'platform' AND u.email = 'you@example.com'
ON CONFLICT (organization_id, user_id) DO UPDATE
SET role = 'super_admin', status = 'Approved';
```

Adjust email and org code as needed.
