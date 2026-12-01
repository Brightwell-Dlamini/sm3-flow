import React, { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { toast } from "sonner";

export default function SuperAdminDashboard() {
  const { user } = useAuth();
  const [orgs, setOrgs] = useState<any[]>([]);

  useEffect(() => {
    if (user?.role !== "super_admin") return;
    (async () => {
      const { data } = await supabase.from("organizations").select("*").order("created_at", { ascending: false });
      setOrgs(data || []);
    })();
  }, [user]);

  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("organizations").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      setOrgs((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
      toast.success(`Organization ${status}`);
    }
  };

  if (user?.role !== "super_admin") {
    return <div className="p-8 text-center text-slate-500">Super Admin only.</div>;
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Super Admin</h1>
      <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl divide-y divide-slate-800/40">
        {orgs.map((o) => (
          <div key={o.id} className="flex justify-between items-center p-4">
            <div>
              <p className="text-sm font-bold text-slate-200">{o.name}</p>
              <p className="text-xs text-slate-500 font-mono">{o.code}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold text-slate-400">{o.status}</span>
              {o.status !== "Approved" && (
                <button onClick={() => setStatus(o.id, "Approved")} className="text-[10px] px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  Approve
                </button>
              )}
              {o.status !== "Suspended" && (
                <button onClick={() => setStatus(o.id, "Suspended")} className="text-[10px] px-2 py-1 rounded bg-red-500/10 text-red-400 border border-red-500/30">
                  Suspend
                </button>
              )}
            </div>
          </div>
        ))}
        {orgs.length === 0 && <p className="p-6 text-slate-500 text-sm">No organizations yet.</p>}
      </div>
    </div>
  );
}
