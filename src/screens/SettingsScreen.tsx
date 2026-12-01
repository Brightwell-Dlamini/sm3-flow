import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { toast } from "sonner";

export default function SettingsScreen() {
  const { user, settings, logout } = useAuth();
  const [orgName, setOrgName] = useState(settings?.org_name || '');
  const [currency, setCurrency] = useState(settings?.currency || 'USD ($)');
  const [theme, setTheme] = useState(settings?.theme || 'dark');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!user?.orgId) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('org_settings').upsert({
        org_id: user.orgId,
        org_name: orgName,
        currency,
        theme,
        localization: settings?.localization || 'English (US)',
        vat_rate: settings?.vat_rate || '20',
        logo_url: settings?.logo_url || '',
      }, { onConflict: 'org_id' });
      if (error) throw error;
      toast.success('Settings saved');
      document.documentElement.setAttribute('data-theme', theme);
    } catch (e: any) {
      toast.error(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-[600px] mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="text-sm text-slate-400">Organisation configuration</p>
      </div>

      <div className="space-y-4 bg-[#0a0c14] border border-slate-800/60 rounded-2xl p-6">
        <div>
          <Label className="text-slate-400 text-xs">Organisation Name</Label>
          <Input value={orgName} onChange={e => setOrgName(e.target.value)} className="bg-slate-900/50 border-slate-700 text-white mt-1" />
        </div>
        <div>
          <Label className="text-slate-400 text-xs">Currency</Label>
          <Input value={currency} onChange={e => setCurrency(e.target.value)} className="bg-slate-900/50 border-slate-700 text-white mt-1" />
        </div>
        <div>
          <Label className="text-slate-400 text-xs">Theme</Label>
          <select value={theme} onChange={e => setTheme(e.target.value)} className="w-full mt-1 bg-slate-900/50 border border-slate-700 text-white rounded-md h-10 px-3">
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </div>
        <Button onClick={save} disabled={saving} className="w-full bg-indigo-600 hover:bg-indigo-500">
          {saving ? 'Saving...' : 'Save Settings'}
        </Button>
      </div>

      <div className="bg-[#0a0c14] border border-slate-800/60 rounded-2xl p-6">
        <p className="text-sm text-slate-400 mb-2">Signed in as <span className="text-white font-semibold">{user?.email}</span></p>
        <p className="text-xs text-slate-500 mb-4">Role: {user?.role} · Org: {user?.orgCode}</p>
        <Button variant="outline" onClick={logout} className="border-slate-700 text-rose-400 hover:bg-rose-500/10">
          Sign Out
        </Button>
      </div>
    </div>
  );
}
