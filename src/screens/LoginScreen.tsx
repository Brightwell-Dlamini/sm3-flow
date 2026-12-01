import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Eye, EyeOff, Building2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import PuzzleCaptcha from '../components/PuzzleCaptcha';

export default function LoginScreen() {
  const { setOrgCode } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orgCodeInput, setOrgCodeInput] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const formatEmail = (input: string, org: string) => {
    if (input.includes('@')) return input.toLowerCase();
    return `${input.toLowerCase().replace(/\s+/g, '')}@${org.toLowerCase().replace(/\s+/g, '')}.com`;
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      toast.error('Enter your email first');
      return;
    }
    const finalEmail = formatEmail(email, orgCodeInput || 'temp');
    const { error } = await supabase.auth.resetPasswordForEmail(finalEmail, {
      redirectTo: `${window.location.origin}/`,
    });
    if (error) toast.error(error.message);
    else toast.success('Password reset link sent (if the account exists).');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgCodeInput.trim()) {
      return toast.error('Organization Code is required.');
    }

    const cleanedOrgCode = orgCodeInput.trim().toLowerCase();
    const isSuperAdminLogin =
      (email.toLowerCase() === 'allflows' || email.toLowerCase() === 'allflows@allflows.com') &&
      cleanedOrgCode === 'allflows001';

    const finalEmail = isSuperAdminLogin ? 'allflows@allflows001.com' : formatEmail(email, cleanedOrgCode);

    setLoading(true);
    try {
      if (isLogin) {
        // Verify org exists (unless super-admin bootstrap)
        const { data: org } = await supabase
          .from('organizations')
          .select('*')
          .eq('code', cleanedOrgCode)
          .maybeSingle();

        if (!org && !isSuperAdminLogin) {
          throw new Error('Organization does not exist.');
        }
        if (org && org.status !== 'Approved' && !isSuperAdminLogin) {
          throw new Error(`Organization is ${org.status}. Please contact Super Admin.`);
        }

        const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
          email: finalEmail,
          password,
        });

        if (signInError) {
          // Bootstrap super admin if needed
          if (isSuperAdminLogin && (signInError.message.includes('Invalid') || signInError.message.includes('not found'))) {
            const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
              email: finalEmail,
              password,
            });
            if (signUpError) throw signUpError;

            // Create org + member (requires service role or permissive RLS for first bootstrap;
            // for production, run the seed SQL or use a one-time edge function)
            if (signUpData.user) {
              await bootstrapSuperAdmin(signUpData.user.id, finalEmail);
            }
          } else {
            throw signInError;
          }
        } else if (authData.user) {
          // Ensure membership exists for super admin
          if (isSuperAdminLogin) {
            await bootstrapSuperAdmin(authData.user.id, finalEmail);
          } else {
            // Verify membership
            const { data: member } = await supabase
              .from('organization_members')
              .select('status, role')
              .eq('user_id', authData.user.id)
              .eq('organization_id', org!.id)
              .maybeSingle();

            if (!member) {
              await supabase.auth.signOut();
              throw new Error(`Access Denied: You are not a member of ${cleanedOrgCode}.`);
            }
            if (member.status !== 'Approved') {
              await supabase.auth.signOut();
              throw new Error(
                member.status === 'Suspended'
                  ? 'Your account has been suspended. Contact your admin.'
                  : `Account is ${member.status}. Waiting for approval.`
              );
            }
          }
        }

        setOrgCode(cleanedOrgCode);
        toast.success('Signed in successfully');
      } else {
        // Register new organization
        const { data: existingOrg } = await supabase
          .from('organizations')
          .select('id')
          .eq('code', cleanedOrgCode)
          .maybeSingle();

        if (existingOrg) {
          throw new Error(`Organization '${cleanedOrgCode}' already exists. Please login.`);
        }

        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email: finalEmail,
          password,
        });

        if (signUpError) throw signUpError;
        if (!signUpData.user) throw new Error('Sign up failed');

        // Create org as Pending + admin member as Pending
        // Note: RLS may require a temporary policy or service role for self-registration.
        // For production, prefer an Edge Function or admin-approved flow.
        const { data: newOrg, error: orgError } = await supabase
          .from('organizations')
          .insert({
            code: cleanedOrgCode,
            name: cleanedOrgCode.toUpperCase(),
            status: 'Pending',
          })
          .select()
          .single();

        if (orgError) throw orgError;

        await supabase.from('profiles').upsert({
          id: signUpData.user.id,
          email: finalEmail,
          full_name: email.includes('@') ? email.split('@')[0] : email,
        });

        await supabase.from('organization_members').insert({
          organization_id: newOrg.id,
          user_id: signUpData.user.id,
          role: 'admin',
          status: 'Pending',
        });

        await supabase.from('organization_settings').insert({
          organization_id: newOrg.id,
          theme: 'dark',
          logo_url: `https://api.dicebear.com/7.x/shapes/svg?seed=${cleanedOrgCode}`,
          org_name: cleanedOrgCode.toUpperCase(),
          currency: 'USD ($)',
          localization: 'English (US)',
          vat_rate: '20',
        });

        toast.success('Registration successful. Your organization is pending Super Admin approval.');
        setIsLogin(true);
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  async function bootstrapSuperAdmin(userId: string, finalEmail: string) {
    // Ensure profile
    await supabase.from('profiles').upsert({
      id: userId,
      email: finalEmail,
      full_name: 'AllFlows',
    });

    let { data: org } = await supabase
      .from('organizations')
      .select('*')
      .eq('code', 'allflows001')
      .maybeSingle();

    if (!org) {
      const { data: created } = await supabase
        .from('organizations')
        .insert({ code: 'allflows001', name: 'AllFlows', status: 'Approved' })
        .select()
        .single();
      org = created;
    } else if (org.status !== 'Approved') {
      await supabase.from('organizations').update({ status: 'Approved' }).eq('id', org.id);
    }

    if (org) {
      const { data: existingMember } = await supabase
        .from('organization_members')
        .select('id')
        .eq('organization_id', org.id)
        .eq('user_id', userId)
        .maybeSingle();

      if (!existingMember) {
        await supabase.from('organization_members').insert({
          organization_id: org.id,
          user_id: userId,
          role: 'super_admin',
          status: 'Approved',
        });
      } else {
        await supabase
          .from('organization_members')
          .update({ role: 'super_admin', status: 'Approved' })
          .eq('id', existingMember.id);
      }

      await supabase.from('organization_settings').upsert({
        organization_id: org.id,
        org_name: 'AllFlows',
        theme: 'dark',
        currency: 'USD ($)',
        localization: 'English (US)',
        vat_rate: '20',
      });
    }
  }

  const mockLogin = async (mockEmail: string, role: string) => {
    const defaultOrg = role === 'super_admin' ? 'allflows001' : 'sm3flows';
    const mockPass = role === 'super_admin' ? '12345678' : 'password123';

    setEmail(mockEmail);
    setPassword(mockPass);
    setOrgCodeInput(defaultOrg);

    try {
      setLoading(true);
      const isSuper = role === 'super_admin';
      const finalEmail = isSuper ? 'allflows@allflows001.com' : formatEmail(mockEmail, defaultOrg);

      let { data, error } = await supabase.auth.signInWithPassword({
        email: finalEmail,
        password: mockPass,
      });

      if (error) {
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email: finalEmail,
          password: mockPass,
        });
        if (signUpError) throw signUpError;
        data = signUpData as any;
      }

      const userId = data?.user?.id;
      if (!userId) throw new Error('Auth failed');

      await supabase.from('profiles').upsert({
        id: userId,
        email: finalEmail,
        full_name: mockEmail.split('@')[0],
      });

      let { data: org } = await supabase
        .from('organizations')
        .select('*')
        .eq('code', defaultOrg)
        .maybeSingle();

      if (!org) {
        const { data: created } = await supabase
          .from('organizations')
          .insert({
            code: defaultOrg,
            name: isSuper ? 'AllFlows' : 'SM3 Flows',
            status: 'Approved',
          })
          .select()
          .single();
        org = created;
      }

      if (org) {
        const { data: member } = await supabase
          .from('organization_members')
          .select('id')
          .eq('organization_id', org.id)
          .eq('user_id', userId)
          .maybeSingle();

        if (!member) {
          await supabase.from('organization_members').insert({
            organization_id: org.id,
            user_id: userId,
            role,
            status: 'Approved',
          });
        } else {
          await supabase
            .from('organization_members')
            .update({ role, status: 'Approved' })
            .eq('id', member.id);
        }

        await supabase.from('organization_settings').upsert({
          organization_id: org.id,
          org_name: isSuper ? 'AllFlows' : 'SM3 Flows',
          theme: 'dark',
          currency: 'USD ($)',
          localization: 'English (US)',
          vat_rate: '20',
        });
      }

      setOrgCode(defaultOrg);
      toast.success('Mock signed in!');
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || 'Mock login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#05060a] p-4 font-sans">
      <div className="w-full max-w-md bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-[-50px] left-[-50px] w-40 h-40 bg-indigo-600/20 rounded-full blur-[80px] pointer-events-none z-0"></div>

        <div className="relative z-10">
          <div className="flex flex-col items-center gap-3 mb-8 justify-center">
            <img
              src="/logo.png"
              alt="SF Logo"
              className="h-24 w-auto object-contain drop-shadow-2xl"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                e.currentTarget.nextElementSibling?.classList.remove('hidden');
                e.currentTarget.nextElementSibling?.classList.add('flex');
              }}
            />
            <div className="hidden items-center justify-center w-16 h-16 bg-gradient-to-br from-indigo-600 to-blue-500 rounded-2xl shadow-lg shadow-indigo-500/20">
              <span className="text-white font-black text-2xl tracking-tighter">SF</span>
            </div>
            <span className="font-bold text-white tracking-tight text-2xl italic mt-2">
              SM3-Flow <span className="text-indigo-400 font-normal text-sm">v2</span>
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label className="text-slate-400 text-xs uppercase tracking-wider font-bold">Organization Code</Label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <Input
                  type="text"
                  required
                  value={orgCodeInput}
                  onChange={(e) => setOrgCodeInput(e.target.value)}
                  className="bg-[#05060a] border-slate-800/60 text-slate-200 focus-visible:ring-indigo-500 pl-10"
                  placeholder="acmecorp"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-400 text-xs uppercase tracking-wider font-bold">Username or Email</Label>
              <Input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-[#05060a] border-slate-800/60 text-slate-200 focus-visible:ring-indigo-500"
                placeholder="name@company.com or username"
              />
            </div>

            <div className="space-y-2 relative">
              <Label className="text-slate-400 text-xs uppercase tracking-wider font-bold">Password</Label>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-[#05060a] border-slate-800/60 text-slate-200 focus-visible:ring-indigo-500 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-300"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isLogin && (
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-[#05060a] text-indigo-500 focus:ring-indigo-500/50"
                  />
                  <span className="text-xs text-slate-400">Remember Me</span>
                </label>
                <button type="button" onClick={handleForgotPassword} className="text-xs text-indigo-400 hover:text-indigo-300">
                  Forgot Password?
                </button>
              </div>
            )}

            <PuzzleCaptcha onSuccess={() => setCaptchaVerified(true)} />

            <Button
              type="submit"
              disabled={loading || !captchaVerified}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 border-none py-6 rounded-xl text-md font-bold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Authenticating...' : isLogin ? 'Access Organization Dashboard' : 'Register Organization Account'}
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-800/60">
            <div className="text-center mb-4">
              <button type="button" onClick={() => setIsLogin(!isLogin)} className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">
                {isLogin ? "Don't have an org? Register Organization" : 'Already have an org? Login'}
              </button>
            </div>
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest text-center mb-3">Mock Accounts</h4>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" onClick={() => mockLogin('max@sm3flows.com', 'admin')} className="text-[10px] bg-slate-800/40 border border-slate-700/50 hover:bg-slate-700/50 text-slate-300 h-8">
                Admin
              </Button>
              <Button type="button" variant="outline" onClick={() => mockLogin('acc@sm3flows.com', 'finance')} className="text-[10px] bg-slate-800/40 border border-slate-700/50 hover:bg-slate-700/50 text-slate-300 h-8">
                Finance
              </Button>
              <Button type="button" variant="outline" onClick={() => mockLogin('emp@sm3flows.com', 'employee')} className="text-[10px] bg-slate-800/40 border border-slate-700/50 hover:bg-slate-700/50 text-slate-300 h-8">
                Employee
              </Button>
              <Button type="button" variant="outline" onClick={() => mockLogin('allflows', 'super_admin')} className="text-[10px] bg-slate-800/40 border border-slate-700/50 hover:bg-slate-700/50 text-slate-300 h-8">
                Super Admin
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
