import React, { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";

export default function TeamScreen() {
  const { user } = useAuth();
  const [members, setMembers] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("organization_members")
        .select("*, profiles:user_id(full_name, email, avatar_url)")
        .eq("organization_id", user.orgId);
      setMembers(data || []);
    })();
  }, [user]);

  if (user?.role !== "admin" && user?.role !== "super_admin") {
    return <div className="p-8 text-center text-slate-500">Admin access required.</div>;
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Team</h1>
      <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl divide-y divide-slate-800/60">
        {members.map((m) => (
          <div key={m.id} className="flex items-center justify-between p-4">
            <div>
              <p className="text-sm font-bold text-slate-200">{m.profiles?.full_name || m.profiles?.email}</p>
              <p className="text-xs text-slate-500">{m.profiles?.email}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[10px] uppercase font-bold text-indigo-300 bg-indigo-500/10 px-2 py-1 rounded">{m.role}</span>
              <span className="text-[10px] uppercase font-bold text-slate-400">{m.status}</span>
            </div>
          </div>
        ))}
        {members.length === 0 && <p className="p-6 text-slate-500 text-sm">No members found.</p>}
      </div>
    </div>
  );
}
