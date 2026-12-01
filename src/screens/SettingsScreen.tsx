import React, { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";

export default function SettingsScreen() {
  const { user, settings, refreshMembership } = useAuth();
  const [orgName, setOrgName] = useState(settings?.org_name || "");
  const [currency, setCurrency] = useState(settings?.currency || "USD ($)");
  const [theme, setTheme] = useState(settings?.theme || "dark");
  const [saving, setSaving] = useState(false);

  if (user?.role !== "admin" && user?.role !== "super_admin") {
    return <div className="p-8 text-center text-slate-500">Admin access required.</div>;
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("organization_settings").upsert({
        organization_id: user.orgId,
        org_name: orgName,
        currency,
        theme,
      });
      if (error) throw error;
      await refreshMembership();
      toast.success("Settings saved");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-8 max-w-xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Settings</h1>
      <form onSubmit={save} className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase">Organization Name</label>
          <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="bg-slate-900 border-slate-800 text-slate-200" />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase">Currency</label>
          <Input value={currency} onChange={(e) => setCurrency(e.target.value)} className="bg-slate-900 border-slate-800 text-slate-200" placeholder="USD ($)" />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase">Theme</label>
          <select value={theme} onChange={(e) => setTheme(e.target.value)} className="w-full bg-slate-900 border border-slate-800 text-slate-200 rounded-lg p-2">
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </div>
        <Button type="submit" disabled={saving} className="bg-indigo-600 hover:bg-indigo-500 w-full">
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </form>
    </div>
  );
}
