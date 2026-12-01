import React, { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { subscribeToOrgTable, updateRow } from "../lib/data";

export default function TaskListScreen() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    return subscribeToOrgTable("tasks", user.orgId, (rows) => {
      if (user.role === "employee") {
        setTasks(rows.filter((t: any) => t.assigned_to === user.uid));
      } else {
        setTasks(rows);
      }
    });
  }, [user]);

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Task List</h1>
      <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl divide-y divide-slate-800/40">
        {tasks.map((t) => (
          <div key={t.id} className="flex justify-between items-center p-4">
            <span className="text-sm text-slate-200">{t.title}</span>
            <select
              value={t.status}
              onChange={(e) => updateRow("tasks", t.id, { status: e.target.value })}
              className="bg-slate-900 text-[10px] text-slate-300 px-2 py-1 rounded border border-slate-700"
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
            </select>
          </div>
        ))}
        {tasks.length === 0 && <p className="p-6 text-slate-500 text-sm">No tasks.</p>}
      </div>
    </div>
  );
}
