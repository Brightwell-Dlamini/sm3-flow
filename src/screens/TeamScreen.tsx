import React, { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { fetchTeam } from "../lib/data";
import { supabase } from "../lib/supabase";
import { Badge } from "@/components/ui/badge";

export default function TeamScreen() {
  const { user } = useAuth();
  const [members, setMembers] = useState<any[]>([]);

  useEffect(() => {
    if (!user?.orgId) return;
    const load = async () => {
      try { setMembers(await fetchTeam(user.orgId)); } catch (e) { console.error(e); }
    };
    load();
    const ch = supabase.channel(`team-${user.orgId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `org_id=eq.${user.orgId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  return (
    <div className="p-6 md:p-8 max-w-[1000px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Team</h1>
        <p className="text-sm text-slate-400">Organisation members and roles</p>
      </div>
      {members.length === 0 ? (
        <div className="text-center py-20 text-slate-500">
          <Users className="w-12 h-12 mx-auto mb-4 opacity-40" />
          <p className="text-sm">No team members yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {members.map(m => (
            <div key={m.id} className="flex justify-between items-center p-4 bg-[#0a0c14] border border-slate-800/60 rounded-2xl">
              <div>
                <p className="text-sm font-semibold text-slate-200">{m.name}</p>
                <p className="text-xs text-slate-500">{m.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-[10px] capitalize border-slate-700 text-slate-400">{m.role}</Badge>
                <Badge variant="outline" className={`text-[10px] border-slate-700 ${m.status === 'Approved' ? 'text-emerald-400' : 'text-amber-400'}`}>{m.status}</Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
