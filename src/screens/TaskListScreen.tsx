import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, ListTodo } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { fetchTasks, updateTaskStatus } from "../lib/data";
import { supabase } from "../lib/supabase";
import AddTaskModal from "../components/AddTaskModal";
import { toast } from "sonner";

export default function TaskListScreen() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);

  const load = async () => {
    if (!user?.orgId) return;
    try {
      let data = await fetchTasks(user.orgId);
      if (user.role === 'employee') data = data.filter((t: any) => t.assigned_to === user.uid);
      setTasks(data);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    load();
    if (!user?.orgId) return;
    const ch = supabase.channel(`tasks-${user.orgId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `org_id=eq.${user.orgId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  const toggle = async (id: string, status: string) => {
    try {
      await updateTaskStatus(id, status === 'done' ? 'todo' : 'done');
      toast.success('Task updated');
    } catch (e: any) { toast.error(e.message); }
  };

  return (
    <div className="p-6 md:p-8 max-w-[1000px] mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Task List</h1>
          <p className="text-sm text-slate-400">All tasks across projects</p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="bg-indigo-600 hover:bg-indigo-500">
          <Plus className="w-4 h-4 mr-2" /> New Task
        </Button>
      </div>

      {tasks.length === 0 ? (
        <div className="text-center py-20 text-slate-500">
          <ListTodo className="w-12 h-12 mx-auto mb-4 opacity-40" />
          <p className="text-sm">No tasks yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.map(t => (
            <div key={t.id} className="flex items-center justify-between p-4 bg-[#0a0c14] border border-slate-800/60 rounded-2xl">
              <div className="flex items-center gap-3 min-w-0">
                <button onClick={() => toggle(t.id, t.status)} className="text-slate-500 hover:text-indigo-400">
                  {t.status === 'done' ? '✓' : '○'}
                </button>
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${t.status === 'done' ? 'line-through text-slate-500' : 'text-slate-200'}`}>{t.title}</p>
                  <p className="text-[10px] text-slate-500 truncate">{t.description}</p>
                </div>
              </div>
              <Badge variant="outline" className="text-[10px] capitalize border-slate-700 text-slate-400 shrink-0">
                {t.status?.replace('_', ' ')}
              </Badge>
            </div>
          ))}
        </div>
      )}
      <AddTaskModal open={showAdd} onClose={() => setShowAdd(false)} onCreated={load} />
    </div>
  );
}
