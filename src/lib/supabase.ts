import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    '[sm3-flow] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Auth and data will not work until configured.'
  );
}

export const supabase = createClient(supabaseUrl || 'https://placeholder.supabase.co', supabaseAnonKey || 'placeholder', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export type UserRole = 'super_admin' | 'admin' | 'finance' | 'employee' | 'support';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
}

export interface Organization {
  id: string;
  code: string;
  name: string;
  status: 'Pending' | 'Approved' | 'Suspended';
}

export interface OrgMember {
  id: string;
  organization_id: string;
  user_id: string;
  role: UserRole;
  status: 'Pending' | 'Approved' | 'Suspended';
  last_active: string | null;
}

export interface OrgSettings {
  organization_id: string;
  org_name: string | null;
  logo_url: string | null;
  theme: string | null;
  currency: string | null;
  localization: string | null;
  vat_rate: string | null;
}
