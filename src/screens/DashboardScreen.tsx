import React, { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { listByOrg } from "../lib/data";
import { Link } from "react-router";
import { Briefcase, CheckCircle2, CreditCard, Users } from "lucide-react";

export default function DashboardScreen() {
  const { user, settings } = useAuth();
  const [stats, setStats] = useState({ projects: 0, tasksOpen: 0, invoicesUnpaid: 0, customers: 0 });
  const [recentTasks, setRecentTasks] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const [projects, tasks, invoices, customers] = await Promise.all([
          listByOrg("projects", user.orgId),
          listByOrg("tasks", user.orgId),
          listByOrg("invoices", user.orgId),
          listByOrg("customers", user.orgId),
        ]);
        setStats({
          projects: projects.length,
          tasksOpen: tasks.filter((t: any) => t.status !== "done").length,
          invoicesUnpaid: invoices.filter((i: any) => i.status !== "paid").length,
          customers: customers.length,
        });
        setRecentTasks(tasks.slice(0, 5));
      } catch (e) {
        console.error(e);
      }
    })();
  }, [user]);

  const cards = [
    { label: "Projects", value: stats.projects, icon: Briefcase, to: "/projects" },
    { label: "Open Tasks", value: stats.tasksOpen, icon: CheckCircle2, to: "/tasks" },
    { label: "Unpaid Invoices", value: stats.invoicesUnpaid, icon: CreditCard, to: "/finances" },
    { label: "Customers", value: stats.customers, icon: Users, to: "/crm" },
  ];

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">
          Welcome, {user?.name}
        </h1>
        <p className="text-slate-400 mt-1">
          {settings?.org_name || user?.orgCode} · SM3-Flow dashboard
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            to={c.to}
            className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 hover:border-indigo-500/30 transition-colors"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{c.label}</span>
              <c.icon className="w-5 h-5 text-indigo-400" />
            </div>
            <p className="text-3xl font-black text-white">{c.value}</p>
          </Link>
        ))}
      </div>

      <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6">
        <h2 className="text-sm font-bold text-white uppercase tracking-widest mb-4">Recent Tasks</h2>
        <div className="space-y-2">
          {recentTasks.map((t) => (
            <div key={t.id} className="flex justify-between items-center py-3 border-b border-slate-800/40 last:border-0">
              <span className="text-sm text-slate-200">{t.title}</span>
              <span className="text-[10px] uppercase font-bold text-indigo-300 bg-indigo-500/10 px-2 py-1 rounded">{t.status}</span>
            </div>
          ))}
          {recentTasks.length === 0 && <p className="text-slate-500 text-sm">No tasks yet. Create a project to get started.</p>}
        </div>
      </div>
    </div>
  );
}
