import React, { useEffect, useState } from "react";
import { Shield } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function SuperAdminDashboard() {
  const { user } = useAuth();
  const [orgs, setOrgs] = useState<any[]>([]);

  const load = async () => {
    if (user?.role !== 'super_admin') return;
    const { data, error } = await supabase.from('organizations').select('*').order('created_at', { ascending: false });
    if (!error) setOrgs(data || []);
  };

  useEffect(() => { load(); }, [user]);

  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase.from('organizations').update({ status }).eq('id', id);
    if (error) toast.error(error.message);
    else { toast.success(`Organisation ${status}`); load(); }
  };

  if (user?.role !== 'super_admin') {
    return <div className="p-8 text-center text-slate-500">Access restricted to Super Admin.</div>;
  }

  return (
    <div className="p-6 md:p-8 max-w-[1000px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Shield className="w-6 h-6 text-indigo-400" /> Super Admin
        </h1>
        <p className="text-sm text-slate-400">Manage all organisations</p>
      </div>
      {orgs.length === 0 ? (
        <div className="text-center py-20 text-slate-500">
          <p className="text-sm">No organisations registered yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {orgs.map(o => (
            <div key={o.id} className="flex justify-between items-center p-4 bg-[#0a0c14] border border-slate-800/60 rounded-2xl">
              <div>
                <p className="text-sm font-semibold text-slate-200">{o.name}</p>
                <p className="text-xs text-slate-500 font-mono">{o.code}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className={`text-[10px] border-slate-700 ${o.status === 'Approved' ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {o.status}
                </Badge>
                {o.status !== 'Approved' && (
                  <Button size="sm" className="h-7 text-xs bg-indigo-600" onClick={() => setStatus(o.id, 'Approved')}>Approve</Button>
                )}
                {o.status !== 'Suspended' && (
                  <Button size="sm" variant="outline" className="h-7 text-xs border-slate-700 text-rose-400" onClick={() => setStatus(o.id, 'Suspended')}>Suspend</Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
