# SM3-Flow — Complete setup guide (from zero to first real login)

This guide assumes you already:

1. Created a **Supabase** project  
2. Ran **`supabase/schema.sql`** in the Supabase SQL Editor  
3. Set **`VITE_SUPABASE_URL`** and **`VITE_SUPABASE_ANON_KEY`** on Vercel  

You are now at the point where the website can talk to the database, but **no human account exists yet** that can sign in as a platform administrator. The steps below create that first administrator, configure auth so sign-up works smoothly, and walk you through your first real login.

Read each step fully before doing it. Every step says **what to click**, **what to type**, and **why it matters**.

---

## Table of contents

1. [Understand the pieces](#1-understand-the-pieces)
2. [Confirm Vercel environment variables (and redeploy)](#2-confirm-vercel-environment-variables-and-redeploy)
3. [Configure Supabase Auth (so sign-up is not blocked)](#3-configure-supabase-auth-so-sign-up-is-not-blocked)
4. [Create your first Auth user (your real email)](#4-create-your-first-auth-user-your-real-email)
5. [Promote that user to Super Admin with SQL](#5-promote-that-user-to-super-admin-with-sql)
6. [Sign in to the live app for the first time](#6-sign-in-to-the-live-app-for-the-first-time)
7. [Approve other organizations (when someone registers)](#7-approve-other-organizations-when-someone-registers)
8. [Optional: local development](#8-optional-local-development)
9. [Troubleshooting](#9-troubleshooting)

---

## 1. Understand the pieces

SM3-Flow is multi-tenant. Three ideas matter:

| Concept | Meaning |
|--------|---------|
| **Auth user** | A row in Supabase Auth (email + password). Created by sign-up or in the Auth dashboard. |
| **Organization** | A company/workspace identified by a short **code** (e.g. `platform`, `acme`). Stored in table `organizations`. |
| **Membership** | Links one auth user to one organization with a **role** (`super_admin`, `admin`, `finance`, `employee`, `support`) and a **status** (`Pending`, `Approved`, `Suspended`). Stored in `organization_members`. |

To use the app you need **all three**: a real Auth user, an organization that is **Approved**, and a membership that is **Approved**.

New organizations that register from the login page start as **Pending**. Only a **super_admin** can approve them in the Super Admin screen. That is why the first account must be created carefully with SQL once.

---

## 2. Confirm Vercel environment variables (and redeploy)

**What this achieves:** The built JavaScript on Vercel must know your Supabase project URL and public (anon) key. Without them, login always fails even if the database is perfect.

### Steps

1. Open [https://vercel.com](https://vercel.com) and sign in.  
2. Open your project **sm3-flow**.  
3. Go to **Settings → Environment Variables**.  
4. Confirm these exist for **Production** (and ideally **Preview** too):

   | Name | Value |
   |------|--------|
   | `VITE_SUPABASE_URL` | Looks like `https://abcdefgh.supabase.co` (from Supabase → Project Settings → API → Project URL) |
   | `VITE_SUPABASE_ANON_KEY` | The long **anon** / **public** key (from the same API page — **not** the `service_role` key) |

5. **Important:** Environment variables are baked in at **build** time for Vite. After adding or changing them you must redeploy:

   - Go to **Deployments**  
   - Open the latest successful deployment → … menu → **Redeploy**  
   - Or push any small commit to `main`  

6. Wait until the deployment status is **Ready**.

**Do not** put the `service_role` key in Vercel front-end env vars. That key bypasses security and must never ship to the browser.

---

## 3. Configure Supabase Auth (so sign-up is not blocked)

**What this achieves:** By default Supabase may require email confirmation. Until mail is configured, new users can appear “signed up” but cannot sign in. For first launch we recommend allowing login without confirmed email; you can tighten this later.

### Steps

1. Open [https://supabase.com/dashboard](https://supabase.com/dashboard) and select your project.  
2. In the left sidebar open **Authentication**.  
3. Open **Providers** (or **Sign In / Providers**).  
4. Ensure **Email** is **enabled**.  
5. Open **Authentication → Providers → Email** (or **Auth settings** / **Sign-ups** depending on dashboard version) and set:

   - **Confirm email**: **Off** (for pilot / first launch)  
     - *Why:* You can create users and sign in immediately without waiting for an email link.  
     - *Later:* Turn it **On** and configure custom SMTP when you want production email verification.

6. Under **URL Configuration** (Authentication → URL Configuration):

   - **Site URL**: your live Vercel URL, e.g. `https://sm3-flow.vercel.app` (or your custom domain).  
   - **Redirect URLs**: add the same origin, e.g. `https://sm3-flow.vercel.app/**`  
     - *Why:* Password-reset and magic links only work for URLs you allow.

7. Save if the UI asks you to save.

---

## 4. Create your first Auth user (your real email)

**What this achieves:** Creates the human identity (email + password) in Supabase Auth. The app cannot invent a password for you in SQL; Auth must create the user.

### Option A — Dashboard (recommended)

1. Supabase dashboard → **Authentication** → **Users**.  
2. Click **Add user** → **Create new user**.  
3. Fill in:

   - **Email:** your real email, e.g. `you@company.com`  
   - **Password:** a strong password you will remember  
   - Enable **Auto Confirm User** if the option is shown (so you can sign in immediately)

4. Click **Create user**.  
5. Stay on the Users list. Click your user and **copy the User UID** (a UUID like `a1b2c3d4-...`). You need it in the next step.

### Option B — Register from the app

1. Open your live site.  
2. Switch to **Register organization**.  
3. Choose an organization code (e.g. `platform`), your email, and a password.  
4. Complete the captcha and submit.  
5. Then still do **Step 5** in SQL to mark the org **Approved** and set role **super_admin** (registration alone leaves you Pending).

---

## 5. Promote that user to Super Admin with SQL

**What this achieves:** Creates (or updates) a platform organization, links your Auth user as an **Approved** `super_admin`, creates a profile row, and org settings. After this, the login form will accept your organization code + email + password.

### Steps

1. Supabase dashboard → **SQL Editor** → **New query**.  
2. Paste the script below.  
3. **Replace** the two placeholders:

   - `YOUR_EMAIL_HERE` → the exact email you used in Step 4  
   - `platform` → the organization **code** you want to type on the login screen (letters/numbers only, lowercase is fine; the app lowercases codes)

4. Run the query (Run / Ctrl+Enter).  
5. You should see success with no error. If it says the user was not found, the email does not match Auth — fix the email and re-run.

```sql
-- ============================================================
-- SM3-Flow: bootstrap first super admin
-- Replace YOUR_EMAIL_HERE and optionally the org code 'platform'
-- ============================================================

DO $$
DECLARE
  v_email text := 'YOUR_EMAIL_HERE';   -- e.g. 'you@company.com'
  v_org_code text := 'platform';       -- what you type as Organization Code at login
  v_user_id uuid;
  v_org_id uuid;
BEGIN
  -- 1) Find the Auth user
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower(v_email)
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No auth.users row for %. Create the user under Authentication → Users first.', v_email;
  END IF;

  -- 2) Profile (safe if trigger already created it)
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (v_user_id, lower(v_email), split_part(v_email, '@', 1))
  ON CONFLICT (id) DO UPDATE
    SET email = excluded.email;

  -- 3) Organization (Approved)
  INSERT INTO public.organizations (code, name, status)
  VALUES (lower(v_org_code), initcap(v_org_code), 'Approved')
  ON CONFLICT (code) DO UPDATE
    SET status = 'Approved',
        name = excluded.name
  RETURNING id INTO v_org_id;

  IF v_org_id IS NULL THEN
    SELECT id INTO v_org_id FROM public.organizations WHERE code = lower(v_org_code);
  END IF;

  -- 4) Membership: super_admin + Approved
  INSERT INTO public.organization_members (organization_id, user_id, role, status)
  VALUES (v_org_id, v_user_id, 'super_admin', 'Approved')
  ON CONFLICT (organization_id, user_id) DO UPDATE
    SET role = 'super_admin',
        status = 'Approved';

  -- 5) Default settings for the org
  INSERT INTO public.organization_settings (
    organization_id, org_name, theme, currency, localization, vat_rate
  )
  VALUES (
    v_org_id, initcap(v_org_code), 'dark', 'USD ($)', 'English (US)', '20'
  )
  ON CONFLICT (organization_id) DO UPDATE
    SET org_name = excluded.org_name;

  RAISE NOTICE 'Success. Sign in with org code "%", email "%".', lower(v_org_code), lower(v_email);
END $$;
```

### Verify in the Table Editor (optional but useful)

1. **Table Editor** → `organizations` → you should see code `platform` (or whatever you chose), status **Approved**.  
2. `organization_members` → your user_id, role **super_admin**, status **Approved**.  
3. `profiles` → your email.

---

## 6. Sign in to the live app for the first time

**What this achieves:** Confirms the full chain works: Vercel → browser → Supabase Auth → membership check → dashboard.

### Steps

1. Open your production URL (Vercel project → **Domains**, or the `*.vercel.app` URL).  
2. On the login page enter:

   | Field | Value |
   |-------|--------|
   | **Organization code** | Exactly what you used in SQL (e.g. `platform`) |
   | **Email** | The same email as in Auth |
   | **Password** | The password you set when creating the user |

3. Complete the security slider / captcha.  
4. Click **Sign in**.  
5. You should land on the **Dashboard**. The sidebar should include **Super Admin** because your role is `super_admin`.

If something fails, jump to [Troubleshooting](#9-troubleshooting).

---

## 7. Approve other organizations (when someone registers)

**What this achieves:** Lets real companies self-register, then you unlock them.

### Flow for a new company

1. They open the site → **Register organization**.  
2. They choose a unique org code, email, password.  
3. The app creates:
   - Auth user  
   - `organizations` row with status **Pending**  
   - `organization_members` with role **admin**, status **Pending**  
4. They **cannot** sign in until you approve.

### How you approve

1. Sign in as super admin (Step 6).  
2. Open **Super Admin** in the sidebar.  
3. Find the organization → click **Approve**.  
4. Also approve their membership if needed (if your UI only approves the org, you may need SQL once):

```sql
-- Approve org + all its pending members
UPDATE public.organizations
SET status = 'Approved'
WHERE code = 'their-org-code';

UPDATE public.organization_members m
SET status = 'Approved'
FROM public.organizations o
WHERE m.organization_id = o.id
  AND o.code = 'their-org-code'
  AND m.status = 'Pending';
```

5. Tell them they can sign in with **their** org code + email + password.

---

## 8. Optional: local development

**What this achieves:** Run the same app on your laptop against the same Supabase project.

1. Clone the repo and `cd` into it.  
2. Copy env file:

   ```bash
   cp .env.example .env
   ```

3. Put the **same** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`.  
4. Install and run:

   ```bash
   npm install
   npm run dev
   ```

5. Open the URL Vite prints (usually `http://localhost:5173`).  
6. Sign in with the same org code / email / password as production.

---

## 9. Troubleshooting

| Symptom | Likely cause | What to do |
|--------|--------------|------------|
| Login says organization does not exist | Org code typo, or Step 5 not run | Check `organizations` table; re-run bootstrap SQL |
| Organization is Pending | Org never approved | Super Admin → Approve, or SQL update status to `Approved` |
| Access denied / not a member | No row in `organization_members` | Re-run membership part of bootstrap SQL |
| Invalid login credentials | Wrong password or email confirmation required | Reset password in Auth → Users, or turn Confirm email Off |
| Blank page / network errors to supabase | Env vars missing or deploy not rebuilt | Confirm Vercel env vars → **Redeploy** |
| Registration fails on insert | RLS rejecting inserts | Re-run full `schema.sql`, or temporarily review policies in Authentication / Database → Policies |
| Captcha never enables Sign in | Puzzle not completed | Slide until the piece snaps; or refresh the puzzle |

### Quick health checks in Supabase SQL Editor

```sql
-- List orgs
SELECT code, name, status FROM public.organizations ORDER BY created_at DESC;

-- List members with emails
SELECT o.code, p.email, m.role, m.status
FROM public.organization_members m
JOIN public.organizations o ON o.id = m.organization_id
JOIN public.profiles p ON p.id = m.user_id;
```

---

## Security notes (read once)

- Never commit `.env` or put `service_role` in the front end.  
- The anon key is public by design; **Row Level Security** protects data.  
- After your pilot, tighten registration policies and turn **Confirm email** on with real SMTP.  
- Rotate the database password and service role if they were ever shared in chat or screenshots.

---

## Checklist (print this)

- [ ] Schema applied in SQL Editor  
- [ ] Vercel has `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`  
- [ ] Redeployed after setting env vars  
- [ ] Auth Email provider on; Confirm email off for pilot  
- [ ] Site URL / redirect URLs point at your Vercel domain  
- [ ] Auth user created  
- [ ] Bootstrap SQL run with your email and org code  
- [ ] Signed in successfully on production  
- [ ] Super Admin menu visible  

When every box is checked, you are ready for real users on a controlled pilot.
