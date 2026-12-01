import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Supabase environment variables are missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export type UserRole = 'super_admin' | 'admin' | 'finance' | 'employee' | 'support';

export interface Profile {
  id: string;
  org_id: string | null;
  email: string;
  name: string;
  role: UserRole;
  status: string;
  photo_url?: string | null;
  productivity_score?: number;
  last_active?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface OrgSettings {
  id?: string;
  org_id: string;
  currency: string;
  theme: string;
  logo_url: string;
  org_name: string;
  localization: string;
  vat_rate: string;
}

export interface Organization {
  id: string;
  code: string;
  name: string;
  status: string;
  logo_url?: string | null;
  created_at?: string;
}
