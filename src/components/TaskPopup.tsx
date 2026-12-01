import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { fetchTasks } from '../lib/data';
import { supabase } from '../lib/supabase';

export default function TaskPopup() {
  const { user } = useAuth();
  const [overdue, setOverdue] = useState<any[]>([]);

  useEffect(() => {
    if (!user?.orgId) return;
    const load = async () => {
      try {
        const tasks = await fetchTasks(user.orgId, { assignedTo: user.uid });
        const now = new Date();
        setOverdue(tasks.filter((t: any) => t.status !== 'done' && t.due_date && new Date(t.due_date) < now));
      } catch (_) {}
    };
    load();
    const ch = supabase
      .channel(`taskpopup-${user.uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `org_id=eq.${user.orgId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  if (overdue.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[90] max-w-sm">
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 shadow-xl backdrop-blur-md">
        <p className="text-sm font-bold text-amber-300">
          {overdue.length} overdue task{overdue.length > 1 ? 's' : ''}
        </p>
        <p className="text-xs text-slate-400 mt-1">
          {overdue[0]?.title}{overdue.length > 1 ? ` and ${overdue.length - 1} more` : ''}
        </p>
      </div>
    </div>
  );
}
