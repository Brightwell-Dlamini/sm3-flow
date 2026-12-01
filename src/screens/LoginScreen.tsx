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

        // Ensure profile row exists
        await supabase.from('profiles').upsert({
          id: authData.user.id,
          email: finalEmail,
          full_name: authData.user.user_metadata?.full_name || finalEmail.split('@')[0],
        });

        setOrgCode(cleanedOrgCode);
        toast.success('Signed in successfully');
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

        toast.success('Registration successful. Your organization is pending approval.');
        setIsLogin(true);
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#05060a] p-4 font-sans">
      <div className="w-full max-w-md bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-[-50px] left-[-50px] w-40 h-40 bg-indigo-600/20 rounded-full blur-[80px] pointer-events-none z-0" />

        <div className="relative z-10">
          <div className="flex flex-col items-center gap-3 mb-8 justify-center">
            <div className="flex items-center justify-center w-16 h-16 bg-gradient-to-br from-indigo-600 to-blue-500 rounded-2xl shadow-lg shadow-indigo-500/20">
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
                  placeholder="your-org-code"
                  autoComplete="organization"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-slate-400 text-xs uppercase tracking-wider font-bold">Email or Username</Label>
              <Input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-[#05060a] border-slate-800/60 text-slate-200 focus-visible:ring-indigo-500"
                placeholder="name@company.com"
                autoComplete="username"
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
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-300"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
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
                  <span className="text-xs text-slate-400">Remember me</span>
                </label>
                <button type="button" onClick={handleForgotPassword} className="text-xs text-indigo-400 hover:text-indigo-300">
                  Forgot password?
                </button>
              </div>
            )}

            <PuzzleCaptcha onSuccess={() => setCaptchaVerified(true)} />

            <Button
              type="submit"
              disabled={loading || !captchaVerified}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 border-none py-6 rounded-xl text-md font-bold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading
                ? 'Please wait...'
                : isLogin
                  ? 'Sign in'
                  : 'Register organization'}
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-800/60 text-center">
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
            >
              {isLogin ? 'Need an organization? Register' : 'Already registered? Sign in'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
