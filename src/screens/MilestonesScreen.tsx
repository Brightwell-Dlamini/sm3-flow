import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Target, Plus } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { fetchMilestones } from "../lib/data";
import { supabase } from "../lib/supabase";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export default function MilestonesScreen() {
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState('');

  const load = async () => {
    if (!user?.orgId) return;
    try { setItems(await fetchMilestones(user.orgId)); } catch (e) { console.error(e); }
  };

  useEffect(() => {
    load();
    if (!user?.orgId) return;
    const ch = supabase.channel(`ms-${user.orgId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'milestones', filter: `org_id=eq.${user.orgId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  const add = async () => {
    if (!user?.orgId || !title.trim()) return;
    const { error } = await supabase.from('milestones').insert({
      org_id: user.orgId, title: title.trim(), status: 'pending'
    });
    if (error) toast.error(error.message);
    else { toast.success('Milestone added'); setTitle(''); }
  };

  return (
    <div className="p-6 md:p-8 max-w-[1000px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Milestones</h1>
        <p className="text-sm text-slate-400">Track key project milestones</p>
      </div>
      <div className="flex gap-2">
        <Input placeholder="Milestone title" value={title} onChange={e => setTitle(e.target.value)} className="bg-slate-900/50 border-slate-700 text-white" />
        <Button onClick={add} className="bg-indigo-600"><Plus className="w-4 h-4" /></Button>
      </div>
      {items.length === 0 ? (
        <div className="text-center py-20 text-slate-500">
          <Target className="w-12 h-12 mx-auto mb-4 opacity-40" />
          <p className="text-sm">No milestones yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map(m => (
            <div key={m.id} className="flex justify-between items-center p-4 bg-[#0a0c14] border border-slate-800/60 rounded-2xl">
              <p className="text-sm font-semibold text-slate-200">{m.title}</p>
              <Badge variant="outline" className="text-[10px] capitalize border-slate-700 text-slate-400">{m.status}</Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
