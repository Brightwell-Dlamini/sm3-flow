import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Session, User as SupabaseUser } from '@supabase/supabase-js';
import { supabase, UserRole, OrgSettings } from '../lib/supabase';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export interface AppUser {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  orgCode: string;
  orgId: string;
  photoURL?: string;
  lastActive?: string;
  status?: string;
}

interface AuthContextType {
  user: AppUser | null;
  session: Session | null;
  settings: OrgSettings | null;
  loading: boolean;
  logout: () => Promise<void>;
  setOrgCode: (code: string) => void;
  refreshMembership: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [settings, setSettings] = useState<OrgSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [orgCode, setOrgCodeState] = useState<string | null>(
    typeof window !== 'undefined' ? localStorage.getItem('orgCode') : null
  );

  const setOrgCode = (code: string) => {
    localStorage.setItem('orgCode', code);
    setOrgCodeState(code);
  };

  const loadMembership = useCallback(async (supabaseUser: SupabaseUser, code: string) => {
    const cleaned = code.trim().toLowerCase();

    // Fetch organization
    const { data: org, error: orgError } = await supabase
      .from('organizations')
      .select('*')
      .eq('code', cleaned)
      .maybeSingle();

    if (orgError || !org) {
      setUser(null);
      setSettings(null);
      return;
    }

    if (org.status && org.status !== 'Approved') {
      await supabase.auth.signOut();
      setUser(null);
      setSettings(null);
      toast.error(`Organization is ${org.status}. Contact Super Admin.`);
      return;
    }

    // Membership + profile
    const { data: member, error: memberError } = await supabase
      .from('organization_members')
      .select('*, profiles:user_id(id, email, full_name, avatar_url)')
      .eq('organization_id', org.id)
      .eq('user_id', supabaseUser.id)
      .maybeSingle();

    if (memberError || !member) {
      setUser(null);
      setSettings(null);
      return;
    }

    if (member.status && member.status !== 'Approved') {
      await supabase.auth.signOut();
      setUser(null);
      setSettings(null);
      if (member.status === 'Suspended') {
        toast.error('Your account has been suspended. Contact your admin.');
      } else {
        toast.error(`Account is ${member.status}. Waiting for approval.`);
      }
      return;
    }

    const profile = member.profiles as any;

    setUser({
      uid: supabaseUser.id,
      email: profile?.email || supabaseUser.email || '',
      name: profile?.full_name || supabaseUser.email?.split('@')[0] || 'User',
      role: member.role as UserRole,
      orgCode: org.code,
      orgId: org.id,
      photoURL: profile?.avatar_url || undefined,
      lastActive: member.last_active || undefined,
      status: member.status,
    });

    // Settings
    const { data: orgSettings } = await supabase
      .from('organization_settings')
      .select('*')
      .eq('organization_id', org.id)
      .maybeSingle();

    if (orgSettings) {
      setSettings(orgSettings as OrgSettings);
      if (orgSettings.theme) {
        document.documentElement.setAttribute('data-theme', orgSettings.theme);
      }
    } else {
      setSettings({
        organization_id: org.id,
        org_name: org.name,
        logo_url: null,
        theme: 'dark',
        currency: 'USD ($)',
        localization: 'English (US)',
        vat_rate: '20',
      });
    }

    // Heartbeat
    await supabase
      .from('organization_members')
      .update({ last_active: new Date().toISOString() })
      .eq('id', member.id);
  }, []);

  const refreshMembership = useCallback(async () => {
    const { data: { session: current } } = await supabase.auth.getSession();
    if (current?.user && orgCode) {
      await loadMembership(current.user, orgCode);
    }
  }, [orgCode, loadMembership]);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      const { data: { session: current } } = await supabase.auth.getSession();
      if (!mounted) return;

      setSession(current);

      if (current?.user && orgCode) {
        await loadMembership(current.user, orgCode);
      } else {
        setUser(null);
        setSettings(null);
      }
      setLoading(false);
    };

    init();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);
      if (newSession?.user && orgCode) {
        await loadMembership(newSession.user, orgCode);
      } else if (!newSession) {
        setUser(null);
        setSettings(null);
      }
      setLoading(false);
    });

    const heartbeat = setInterval(async () => {
      if (user?.uid && user.orgId) {
        await supabase
          .from('organization_members')
          .update({ last_active: new Date().toISOString() })
          .eq('user_id', user.uid)
          .eq('organization_id', user.orgId);
      }
    }, 60000);

    return () => {
      mounted = false;
      subscription.unsubscribe();
      clearInterval(heartbeat);
    };
  }, [orgCode, loadMembership]); // eslint-disable-line react-hooks/exhaustive-deps

  const logout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('orgCode');
    setOrgCodeState(null);
    setUser(null);
    setSettings(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#05060a] text-indigo-500">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, session, settings, loading, logout, setOrgCode, refreshMembership }}>
      {children}
    </AuthContext.Provider>
  );
}
