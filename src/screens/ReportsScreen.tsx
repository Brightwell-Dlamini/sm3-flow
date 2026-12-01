import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "../contexts/AuthContext";
import { fetchTasks, fetchProjects, fetchInvoices } from "../lib/data";

export default function ReportsScreen() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ tasks: 0, projects: 0, invoices: 0, done: 0 });

  useEffect(() => {
    if (!user?.orgId) return;
    (async () => {
      try {
        const [tasks, projects, invoices] = await Promise.all([
          fetchTasks(user.orgId),
          fetchProjects(user.orgId),
          fetchInvoices(user.orgId),
        ]);
        setStats({
          tasks: tasks.length,
          projects: projects.length,
          invoices: invoices.length,
          done: tasks.filter((t: any) => t.status === 'done').length,
        });
      } catch (e) { console.error(e); }
    })();
  }, [user]);

  return (
    <div className="p-6 md:p-8 max-w-[1000px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Reports</h1>
        <p className="text-sm text-slate-400">Organisation overview</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-[#0a0c14] border-slate-800/60">
          <CardHeader className="pb-2"><CardTitle className="text-xs text-slate-400">Tasks</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-black text-white">{stats.tasks}</p></CardContent>
        </Card>
        <Card className="bg-[#0a0c14] border-slate-800/60">
          <CardHeader className="pb-2"><CardTitle className="text-xs text-slate-400">Completed</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-black text-emerald-400">{stats.done}</p></CardContent>
        </Card>
        <Card className="bg-[#0a0c14] border-slate-800/60">
          <CardHeader className="pb-2"><CardTitle className="text-xs text-slate-400">Projects</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-black text-white">{stats.projects}</p></CardContent>
        </Card>
        <Card className="bg-[#0a0c14] border-slate-800/60">
          <CardHeader className="pb-2"><CardTitle className="text-xs text-slate-400">Invoices</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-black text-white">{stats.invoices}</p></CardContent>
        </Card>
      </div>
      {stats.tasks === 0 && stats.projects === 0 && (
        <p className="text-center text-slate-500 text-sm py-12">No data available yet. Reports will populate as you add records.</p>
      )}
    </div>
  );
}
