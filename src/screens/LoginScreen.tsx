import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';
import {
  Eye,
  EyeOff,
  Building2,
  Mail,
  Lock,
  ArrowRight,
  Loader2,
  Shield,
  Sparkles,
  Workflow,
  BarChart3,
  Users,
} from 'lucide-react';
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
  const [rememberMe, setRememberMe] = useState(true);

  const formatEmail = (input: string, org: string) => {
    if (input.includes('@')) return input.toLowerCase().trim();
    return `${input.toLowerCase().replace(/\s+/g, '')}@${org.toLowerCase().replace(/\s+/g, '')}.com`;
  };

  const handleForgotPassword = async () => {
    if (!email.trim() || !orgCodeInput.trim()) {
      toast.error('Enter organization code and email first');
      return;
    }
    const finalEmail = formatEmail(email, orgCodeInput);
    const { error } = await supabase.auth.resetPasswordForEmail(finalEmail, {
      redirectTo: `${window.location.origin}/`,
    });
    if (error) toast.error(error.message);
    else toast.success('If an account exists for that email, a reset link has been sent.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgCodeInput.trim()) {
      return toast.error('Organization code is required.');
    }

    const cleanedOrgCode = orgCodeInput.trim().toLowerCase();
    const finalEmail = formatEmail(email, cleanedOrgCode);

    setLoading(true);
    try {
      if (isLogin) {
        const { data: org, error: orgLookupError } = await supabase
          .from('organizations')
          .select('*')
          .eq('code', cleanedOrgCode)
          .maybeSingle();

        if (orgLookupError) throw orgLookupError;
        if (!org) throw new Error('Organization does not exist.');
        if (org.status !== 'Approved') {
          throw new Error(`Organization is ${org.status}. Contact your administrator.`);
        }

        const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
          email: finalEmail,
          password,
        });

        if (signInError) throw signInError;
        if (!authData.user) throw new Error('Sign in failed.');

        const { data: member, error: memberError } = await supabase
          .from('organization_members')
          .select('status, role')
          .eq('user_id', authData.user.id)
          .eq('organization_id', org.id)
          .maybeSingle();

        if (memberError) throw memberError;
        if (!member) {
          await supabase.auth.signOut();
          throw new Error(`Access denied: you are not a member of ${cleanedOrgCode}.`);
        }
        if (member.status !== 'Approved') {
          await supabase.auth.signOut();
          throw new Error(
            member.status === 'Suspended'
              ? 'Your account has been suspended. Contact your administrator.'
              : `Account is ${member.status}. Waiting for approval.`
          );
        }

        await supabase.from('profiles').upsert({
          id: authData.user.id,
          email: finalEmail,
          full_name: authData.user.user_metadata?.full_name || finalEmail.split('@')[0],
        });

        setOrgCode(cleanedOrgCode);
        toast.success('Welcome back');
      } else {
        const { data: existingOrg } = await supabase
          .from('organizations')
          .select('id')
          .eq('code', cleanedOrgCode)
          .maybeSingle();

        if (existingOrg) {
          throw new Error(`Organization '${cleanedOrgCode}' already exists. Please sign in.`);
        }

        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email: finalEmail,
          password,
        });

        if (signUpError) throw signUpError;
        if (!signUpData.user) throw new Error('Registration failed.');

        const displayName = email.includes('@') ? email.split('@')[0] : email.trim();

        await supabase.from('profiles').upsert({
          id: signUpData.user.id,
          email: finalEmail,
          full_name: displayName,
        });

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

        const { error: memberInsertError } = await supabase.from('organization_members').insert({
          organization_id: newOrg.id,
          user_id: signUpData.user.id,
          role: 'admin',
          status: 'Pending',
        });
        if (memberInsertError) throw memberInsertError;

        await supabase.from('organization_settings').insert({
          organization_id: newOrg.id,
          theme: 'dark',
          logo_url: null,
          org_name: cleanedOrgCode.toUpperCase(),
          currency: 'USD ($)',
          localization: 'English (US)',
          vat_rate: '20',
        });

        toast.success('Organization registered. Awaiting administrator approval.');
        setIsLogin(true);
        setCaptchaVerified(false);
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const fieldClass =
    'w-full h-12 rounded-xl bg-white/[0.03] border border-white/[0.08] text-slate-100 placeholder:text-slate-600 pl-11 pr-4 text-sm outline-none transition-all duration-200 focus:border-indigo-500/50 focus:bg-white/[0.05] focus:ring-4 focus:ring-indigo-500/10';

  return (
    <div className="min-h-screen w-full flex bg-[#07080f] text-slate-200 font-sans antialiased">
      {/* Left brand panel — desktop */}
      <aside className="hidden lg:flex lg:w-[46%] xl:w-[48%] relative flex-col justify-between overflow-hidden px-12 xl:px-16 py-12 border-r border-white/[0.06]">
        {/* Atmosphere */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-indigo-600/25 blur-[120px]" />
          <div className="absolute bottom-0 right-0 w-[380px] h-[380px] rounded-full bg-violet-600/15 blur-[110px]" />
          <div className="absolute top-1/2 left-1/3 w-64 h-64 rounded-full bg-cyan-500/10 blur-[90px]" />
          <div
            className="absolute inset-0 opacity-[0.35]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, rgba(148,163,184,0.12) 1px, transparent 0)',
              backgroundSize: '28px 28px',
            }}
          />
        </div>

        <div className="relative z-10">
          <div className="inline-flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 shadow-lg shadow-indigo-500/30 flex items-center justify-center ring-1 ring-white/20">
              <span className="text-white font-black text-sm tracking-tight">SF</span>
            </div>
            <div>
              <p className="text-white font-semibold tracking-tight text-lg leading-none">SM3-Flow</p>
              <p className="text-[11px] text-slate-500 mt-1 uppercase tracking-[0.18em]">Operations OS</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-500/10 px-3 py-1 text-[11px] font-medium text-indigo-200">
            <Sparkles className="w-3.5 h-3.5" />
            Multi-tenant business platform
          </div>

          <h1 className="text-4xl xl:text-[2.75rem] font-semibold text-white tracking-tight leading-[1.15]">
            Run projects, people, and money in one calm workspace.
          </h1>

          <p className="text-slate-400 text-[15px] leading-relaxed">
            Sign in with your organization code to access live data secured by your workspace roles.
            No demo accounts — only real teams and real records.
          </p>

          <ul className="space-y-4 pt-2">
            {[
              { icon: Workflow, title: 'Projects & tasks', desc: 'Kanban and lists tied to your org' },
              { icon: Users, title: 'CRM & team', desc: 'Customers and memberships, role-aware' },
              { icon: BarChart3, title: 'Finance pulse', desc: 'Invoices and expenses from the ledger' },
            ].map((item) => (
              <li key={item.title} className="flex gap-3 items-start">
                <div className="mt-0.5 h-9 w-9 rounded-xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-center text-indigo-300 shrink-0">
                  <item.icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-100">{item.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-[11px] text-slate-600">
          Secured with Supabase Auth · Row-level isolation per organization
        </p>
      </aside>

      {/* Right form panel */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 relative">
        <div className="pointer-events-none absolute inset-0 lg:hidden">
          <div className="absolute -top-20 right-0 w-72 h-72 rounded-full bg-indigo-600/20 blur-[100px]" />
        </div>

        <div className="w-full max-w-[420px] relative z-10">
          {/* Mobile brand */}
          <div className="lg:hidden flex items-center gap-3 mb-10">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
              <span className="text-white font-black text-xs">SF</span>
            </div>
            <div>
              <p className="text-white font-semibold tracking-tight">SM3-Flow</p>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest">Operations OS</p>
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-2xl sm:text-[1.65rem] font-semibold text-white tracking-tight">
              {isLogin ? 'Sign in to your workspace' : 'Register an organization'}
            </h2>
            <p className="text-sm text-slate-500 mt-2 leading-relaxed">
              {isLogin
                ? 'Use the organization code issued for your company, then your email and password.'
                : 'Create a new organization. Access stays pending until a platform admin approves it.'}
            </p>
          </div>

          {/* Mode switch */}
          <div className="mb-7 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06] grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => {
                setIsLogin(true);
                setCaptchaVerified(false);
              }}
              className={`h-10 rounded-lg text-sm font-medium transition-all ${
                isLogin
                  ? 'bg-white/[0.08] text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setIsLogin(false);
                setCaptchaVerified(false);
              }}
              className={`h-10 rounded-lg text-sm font-medium transition-all ${
                !isLogin
                  ? 'bg-white/[0.08] text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider pl-0.5">
                Organization code
              </label>
              <div className="relative">
                <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  required
                  value={orgCodeInput}
                  onChange={(e) => setOrgCodeInput(e.target.value)}
                  className={fieldClass}
                  placeholder="e.g. platform or acme"
                  autoComplete="organization"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider pl-0.5">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={fieldClass}
                  placeholder="you@company.com"
                  autoComplete="username"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between pl-0.5">
                <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Password
                </label>
                {isLogin && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 transition-colors"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${fieldClass} pr-11`}
                  placeholder="••••••••"
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isLogin && (
              <label className="flex items-center gap-2.5 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-600 bg-transparent text-indigo-500 focus:ring-indigo-500/40"
                />
                <span className="text-xs text-slate-400">Keep me signed in on this device</span>
              </label>
            )}

            <div className="pt-1">
              <PuzzleCaptcha
                key={isLogin ? 'login' : 'register'}
                onSuccess={() => setCaptchaVerified(true)}
              />
            </div>

            <button
              type="submit"
              disabled={loading || !captchaVerified}
              className="group w-full h-12 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/25 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none transition-all flex items-center justify-center gap-2 mt-1"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Please wait
                </>
              ) : (
                <>
                  {isLogin ? 'Sign in' : 'Create organization'}
                  <ArrowRight className="w-4 h-4 opacity-80 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
            <Shield className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Access is scoped to your organization. New registrations require platform approval before
              anyone on that workspace can sign in.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
