import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User as SupabaseUser } from '@supabase/supabase-js';
import { supabase, Profile, OrgSettings, UserRole } from '../lib/supabase';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface AppUser {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  orgCode: string;
  orgId: string;
  photoURL?: string;
  lastActive?: string;
}

interface AuthContextType {
  user: AppUser | null;
  firebaseUser: SupabaseUser | null;
  settings: OrgSettings | null;
  loading: boolean;
  logout: () => Promise<void>;
  setOrgCode: (code: string) => void;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [settings, setSettings] = useState<OrgSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [orgCode, setOrgCodeState] = useState<string | null>(localStorage.getItem('orgCode'));

  const setOrgCode = (code: string) => {
    localStorage.setItem('orgCode', code);
    setOrgCodeState(code);
  };

  useEffect(() => {
    let profileChannel: ReturnType<typeof supabase.channel> | null = null;
    let settingsChannel: ReturnType<typeof supabase.channel> | null = null;
    let heartbeatInterval: ReturnType<typeof setInterval> | null = null;

    const loadUserData = async (authUser: SupabaseUser, code: string | null) => {
      if (!code) {
        setUser(null);
        setSettings(null);
        setLoading(false);
        return;
      }

      try {
        const { data: org, error: orgError } = await supabase
          .from('organizations')
          .select('id, code, name, status')
          .eq('code', code.toLowerCase())
          .maybeSingle();

        if (orgError || !org) {
          setUser(null);
          setSettings(null);
          setLoading(false);
          return;
        }

        if (org.status && org.status !== 'Approved') {
          toast.error(`Organization is ${org.status}. Contact Super Admin.`);
          await supabase.auth.signOut();
          setUser(null);
          setSettings(null);
          setLoading(false);
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();

        if (profileError || !profile) {
          setUser(null);
          setSettings(null);
          setLoading(false);
          return;
        }

        if (profile.status && profile.status !== 'Approved') {
          await supabase.auth.signOut();
          setUser(null);
          setSettings(null);
          if (profile.status === 'Suspended') {
            toast.error('Your account has been suspended. Contact your admin for more information.');
          } else {
            toast.error(`Account is ${profile.status}. Waiting for approval.`);
          }
          setLoading(false);
          return;
        }

        setUser({
          uid: profile.id,
          email: profile.email,
          name: profile.name,
          role: profile.role as UserRole,
          orgCode: org.code,
          orgId: org.id,
          photoURL: profile.photo_url || undefined,
          lastActive: profile.last_active || undefined,
        });

        const { data: orgSettings } = await supabase
          .from('org_settings')
          .select('*')
          .eq('org_id', org.id)
          .maybeSingle();

        if (orgSettings) {
          setSettings(orgSettings as OrgSettings);
          if (orgSettings.theme) {
            document.documentElement.setAttribute('data-theme', orgSettings.theme);
          }
        } else {
          setSettings({
            org_id: org.id,
            currency: 'USD ($)',
            theme: 'dark',
            localization: 'English (US)',
            vat_rate: '20',
            logo_url: '',
            org_name: org.name || org.code.toUpperCase(),
          });
        }

        const ping = async () => {
          try {
            await supabase
              .from('profiles')
              .update({ last_active: new Date().toISOString() })
              .eq('id', authUser.id);
          } catch (_) {}
        };
        ping();
        heartbeatInterval = setInterval(ping, 60000);

        profileChannel = supabase
          .channel(`profile:${authUser.id}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'profiles',
              filter: `id=eq.${authUser.id}`,
            },
            (payload) => {
              const p = payload.new as Profile;
              if (p.status && p.status !== 'Approved') {
                supabase.auth.signOut();
                setUser(null);
                toast.error(`Account is ${p.status}.`);
              } else {
                setUser((prev) =>
                  prev
                    ? {
                        ...prev,
                        name: p.name,
                        role: p.role as UserRole,
                        photoURL: p.photo_url || undefined,
                        lastActive: p.last_active || undefined,
                      }
                    : null
                );
              }
            }
          )
          .subscribe();

        settingsChannel = supabase
          .channel(`settings:${org.id}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'org_settings',
              filter: `org_id=eq.${org.id}`,
            },
            (payload) => {
              const s = payload.new as OrgSettings;
              setSettings(s);
              if (s.theme) {
                document.documentElement.setAttribute('data-theme', s.theme);
              }
            }
          )
          .subscribe();
      } catch (err) {
        console.error('Auth load error:', err);
        setUser(null);
        setSettings(null);
      } finally {
        setLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setSupabaseUser(s?.user ?? null);
      if (s?.user) {
        loadUserData(s.user, orgCode);
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setSupabaseUser(s?.user ?? null);
      if (s?.user) {
        setLoading(true);
        loadUserData(s.user, orgCode);
      } else {
        setUser(null);
        setSettings(null);
        setLoading(false);
        if (profileChannel) supabase.removeChannel(profileChannel);
        if (settingsChannel) supabase.removeChannel(settingsChannel);
        if (heartbeatInterval) clearInterval(heartbeatInterval);
      }
    });

    return () => {
      subscription.unsubscribe();
      if (profileChannel) supabase.removeChannel(profileChannel);
      if (settingsChannel) supabase.removeChannel(settingsChannel);
      if (heartbeatInterval) clearInterval(heartbeatInterval);
    };
  }, [orgCode]);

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
    <AuthContext.Provider
      value={{
        user,
        firebaseUser: supabaseUser,
        settings,
        loading,
        logout,
        setOrgCode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
