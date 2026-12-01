import React, { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, Zap, CheckCircle2, Clock, ListTodo, Circle, CheckCircle, Flame, UserCircle, RefreshCw, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { collection, query, orderBy, limit, onSnapshot, doc, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../contexts/AuthContext";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import ViewTaskModal from "../components/ViewTaskModal";

const GREETINGS = [
    "let's go beyond boundaries!",
    "ready to crush this week's goals?",
    "time to elevate your performance.",
    "let's build something amazing.",
    "focus and execute.",
    "let's make today count.",
    "driving forward to success."
];

export default function DashboardScreen() {
  const getWeeklyGreeting = () => {
      // simple calculation based on current week of the year
      const now = new Date();
      const start = new Date(now.getFullYear(), 0, 1);
      const diff = now.getTime() - start.getTime();
      const oneWeek = 1000 * 60 * 60 * 24 * 7;
      const weekPattern = Math.floor(diff / oneWeek);
      return GREETINGS[weekPattern % GREETINGS.length];
  };

  const { user, settings } = useAuth();
  const currencySymbol = settings?.currency?.match(/\((.*?)\)/)?.[1] || "$";
  const [data, setData] = useState<any>({ tasks: [], invoices: [], projects: [], metrics: { active_tasks: 0, unpaid_invoices: 0 } });
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [insight, setInsight] = useState("");
  const [isLoadingInsight, setIsLoadingInsight] = useState(false);
  const [taskViewFilter, setTaskViewFilter] = useState<"me" | "all">("me");

  const updateTaskStatus = async (id: string, newStatus: string) => {
    try {
       await updateDoc(doc(db, 'organizations', user!.orgCode, 'tasks', id), { status: newStatus });
       toast.success(`Task status updated to ${newStatus.replace('_', ' ')}`);
    } catch (e: any) {
       toast.error(e.message || "Failed to update task status");
    }
  };

  useEffect(() => {
    if (!user) return;

    // Listen to Tasks
    let qTasks;
    if (user.role === 'employee') {
        // Can't orderBy desc on a different field than the where clause unless index exists. We'll filter client side.
        qTasks = query(collection(db, 'organizations', user!.orgCode, 'tasks'));
    } else {
        qTasks = query(collection(db, 'organizations', user!.orgCode, 'tasks'), orderBy("createdAt", "desc"), limit(100));
    }
    const unsubTasks = onSnapshot(qTasks, (snapshot) => {
      let dbTasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
      
      if (user.role === 'employee') {
          dbTasks = dbTasks.filter((t: any) => t.assignedTo === user.uid);
          // Sort after filtering since we couldn't query it directly easily without indexes
          dbTasks.sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
          dbTasks = dbTasks.slice(0, 100);
      }
      
      const active = dbTasks.filter((t: any) => t.status !== 'done').length;
      
      setData((prev: any) => ({
        ...prev,
        tasks: dbTasks.slice(0, 10), // Only show 10 in event logs
        allTasks: dbTasks,
        metrics: { ...prev.metrics, active_tasks: active }
      }));
    }, (error) => console.error(error));

    // Listen to Invoices (Only Admin and Finance)
    let unsubInvoices = () => {};
    if (['admin', 'super_admin'].includes(user.role as string) || user.role === 'finance') {
      const qInvoices = query(collection(db, 'organizations', user!.orgCode, 'invoices'), orderBy("createdAt", "desc"), limit(20));
      unsubInvoices = onSnapshot(qInvoices, (snapshot) => {
        const dbInvoices = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
        const unpaid = dbInvoices.filter((t: any) => t.status !== 'paid').length;

        setData((prev: any) => ({
          ...prev,
          invoices: dbInvoices,
          metrics: { ...prev.metrics, unpaid_invoices: unpaid }
        }));
      }, (error) => console.error(error));
    }

    // Listen to Projects
    const qProjects = query(collection(db, 'organizations', user!.orgCode, 'projects'), orderBy("createdAt", "desc"));
    const unsubProjects = onSnapshot(qProjects, (snapshot) => {
      let dbProjects = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
      if (user.role === 'employee') {
          dbProjects = dbProjects.filter((p: any) => p.members?.includes(user.uid) || p.owner === user.uid);
      }
      setData((prev: any) => ({ ...prev, projects: dbProjects }));
    }, (err) => console.log("Projects Snapshot Error:", err));

    return () => {
      unsubTasks();
      unsubInvoices();
      unsubProjects();
    };
  }, [user]);

  const getInsight = async () => {
    setIsLoadingInsight(true);
    try {
      const res = await fetch("/api/ai/insights");
      const dt = await res.json();
      setInsight(dt.insight);
    } catch (e) {
      toast.error("Failed to load insight.");
    } finally {
      setIsLoadingInsight(false);
    }
  };

  const runAutopilot = async () => {
    toast.info("Autopilot initiated...");
    try {
      const res = await fetch("/api/autopilot/run", { method: "POST" });
      const result = await res.json();
      toast.success(`Autopilot ran: ${result.actionsTaken?.length || 0} actions taken.`);
    } catch (err) {
      try {
         const batch = writeBatch(db);
         const overdueTasks = data.tasks.filter((t: any) => t.status === 'todo');
         overdueTasks.forEach((t: any) => {
             batch.update(doc(db, 'organizations', user!.orgCode, 'tasks', t.id), { status: 'in_progress' });
         });
         await batch.commit();
         toast.success(`Autopilot fallback ran: ${overdueTasks.length} tasks escalated locally.`);
      } catch (fallbackErr) {
         toast.error("Failed to run Autopilot");
      }
    }
  };

  const markTaskDone = async (id: string) => {
    try {
       await updateDoc(doc(db, 'organizations', user!.orgCode, 'tasks', id), { status: 'done' });
       toast.success("Task marked as done.");
    } catch (e: any) {
       toast.error(e.message || "Failed to complete task");
    }
  };

  // Prepare Chart Data
  const tasksByStatus = [
      { name: 'To Do', value: data.allTasks?.filter((t: any) => t.status === 'todo').length || 0, color: '#6366f1' },
      { name: 'In Progress', value: data.allTasks?.filter((t: any) => t.status === 'in_progress').length || 0, color: '#f59e0b' },
      { name: 'Done', value: data.allTasks?.filter((t: any) => t.status === 'done').length || 0, color: '#10b981' }
  ];

  const projectBudgets = data.projects?.slice(0, 5).map((p: any) => ({
      name: p.title.substring(0, 10) + '...',
      budget: p.budget || 0,
      progress: p.progress || 0
  })) || [];

  // Filter and summarize tasks
  const displayedTasks = taskViewFilter === "me" 
    ? (data.allTasks || []).filter((t: any) => t.assignedTo === user?.uid)
    : (data.allTasks || []);

  const totalCount = displayedTasks.length;
  const todoCount = displayedTasks.filter((t: any) => t.status === "todo").length;
  const inProgressCount = displayedTasks.filter((t: any) => t.status === "in_progress").length;
  const doneCount = displayedTasks.filter((t: any) => t.status === "done").length;
  const activeCount = todoCount + inProgressCount;
  const progressPercent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const getTaskBriefingText = () => {
    if (totalCount === 0) {
      return "No tasks currently assigned. Enjoy your clear runway or create a new task to get started!";
    }
    
    let message = "";
    if (taskViewFilter === "me") {
      message = `You are currently assigned ${totalCount} task${totalCount > 1 ? 's' : ''} on your personal dashboard. `;
      if (doneCount === totalCount) {
        message += "Outstanding job! You've successfully completed 100% of your current deliverables. Great work!";
      } else {
        message += `So far, you’ve completed ${doneCount} of them (${progressPercent}%), with `;
        if (inProgressCount > 0 && todoCount > 0) {
          message += `${inProgressCount} currently in progress and ${todoCount} pending to do.`;
        } else if (inProgressCount > 0) {
          message += `${inProgressCount} currently in progress.`;
        } else {
          message += `${todoCount} remaining. Let's tackle them!`;
        }
      }
    } else {
      message = `The organization has ${totalCount} task${totalCount > 1 ? 's' : ''} registered on the boards right now. `;
      if (doneCount === totalCount) {
        message += "Amazing work! Every single organizational task is 100% completed!";
      } else {
        message += `The team completed ${doneCount} task${doneCount > 1 ? 's' : ''} (${progressPercent}%), leaving ${activeCount} active ticket${activeCount > 1 ? 's' : ''} to resolve (${todoCount} to-do, ${inProgressCount} in-progress).`;
      }
    }
    return message;
  };

  return (
    <div className="p-8 max-w-[1200px] mx-auto space-y-8 animate-in fade-in duration-500 relative z-10">
      <div className="flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Hi {user?.name?.split(' ')[0] || 'there'}, {getWeeklyGreeting()}</h1>
          <p className="text-slate-400 text-sm">Today Engine — What matters now across your business.</p>
        </div>
        <div className="flex gap-3 items-center">
            <span className="hidden md:block text-[10px] text-slate-500 max-w-[150px] text-right font-medium leading-tight">
                Autopilot resolves pending items & escalates tasks automatically.
            </span>
            <Button variant="outline" onClick={getInsight} disabled={isLoadingInsight} className="bg-slate-800/40 border border-slate-700/50 text-xs font-bold text-slate-300 tracking-wide transition-all italic hover:bg-slate-700/50">
                {isLoadingInsight ? "Analyzing..." : <><Sparkles className="w-4 h-4 mr-2" /> Quick Insight</>}
            </Button>
            <Button onClick={runAutopilot} className="bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 border-none group relative">
                <Zap className="w-4 h-4 mr-2" /> Run Autopilot
            </Button>
        </div>
      </div>

      {insight && (
          <section className="bg-slate-900/30 border border-slate-800/80 rounded-3xl p-8 backdrop-blur-md flex flex-col">
              <div className="flex justify-between items-start mb-8">
                  <div className="flex gap-4 items-start text-white max-w-2xl">
                      <Sparkles className="w-6 h-6 shrink-0 mt-1 text-indigo-400" />
                      <div>
                        <h3 className="text-xl font-bold tracking-tight mb-2">Today's Strategic Impact</h3>
                        <p className="text-sm font-medium leading-relaxed text-slate-300">{insight}</p>
                      </div>
                  </div>
                  <div className="text-right">
                    <span className="text-4xl font-black text-indigo-400 tabular-nums">92.4%</span>
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Efficiency Score</p>
                  </div>
              </div>
          </section>
      )}

      {/* Dynamic Tasks Summary Widget */}
      <section className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden transition-all duration-300">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-[80px] pointer-events-none"></div>
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-slate-800/40 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20 shadow-inner">
              <ListTodo className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                My Task Briefing
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Real-time task counters and progress diagnostics</p>
            </div>
          </div>
          
          {user?.role !== 'employee' && (
            <div className="flex bg-slate-900/60 p-1 rounded-xl border border-slate-800/80 shrink-0 self-start sm:self-auto">
              <button 
                onClick={() => setTaskViewFilter("me")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${taskViewFilter === 'me' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
              >
                Assigned to Me
              </button>
              <button 
                onClick={() => setTaskViewFilter("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${taskViewFilter === 'all' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
              >
                All Team Tasks
              </button>
            </div>
          )}
        </div>

        <div className="mb-6 bg-slate-900/30 border border-slate-800/50 rounded-2xl p-4 flex items-start gap-3">
          <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-xs md:text-sm text-slate-300 font-medium leading-relaxed">
            {getTaskBriefingText()}
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-slate-900/40 border border-slate-800/40 rounded-2xl p-4 hover:border-slate-800 transition-colors">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Total Scope</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-white">{totalCount}</span>
              <span className="text-xs text-slate-400 font-medium font-mono">tickets</span>
            </div>
          </div>

          <div className="bg-slate-900/40 border border-amber-500/10 rounded-2xl p-4 hover:border-amber-500/20 transition-colors">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">In Progress</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-amber-400">{inProgressCount}</span>
              <span className="text-xs text-slate-400 font-medium font-mono">active</span>
            </div>
          </div>

          <div className="bg-slate-900/40 border border-indigo-500/10 rounded-2xl p-4 hover:border-indigo-500/20 transition-colors">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">To Do List</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-indigo-400">{todoCount}</span>
              <span className="text-xs text-slate-400 font-medium font-mono">pending</span>
            </div>
          </div>

          <div className="bg-slate-900/40 border border-emerald-500/10 rounded-2xl p-4 hover:border-emerald-500/20 transition-colors">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Completion</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-emerald-400">{doneCount}</span>
              <span className="text-xs text-slate-400 font-bold text-emerald-500/80 font-mono">
                {progressPercent}% Complete
              </span>
            </div>
          </div>
        </div>

        <div className="mb-6">
          <div className="flex justify-between items-center mb-1.5 text-xs font-bold text-slate-400">
            <span>Overall Progress Ratio</span>
            <span className="text-indigo-400 font-mono">{progressPercent}%</span>
          </div>
          <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800/40">
            <div 
              className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500 rounded-full transition-all duration-500" 
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">
            {taskViewFilter === "me" ? "Your Actionable Queue" : "Organization Action Queue"}
          </h4>
          
          <div className="max-h-[250px] overflow-y-auto space-y-2.5 pr-2 custom-scrollbar">
            {displayedTasks.length === 0 ? (
              <div className="p-8 text-center text-slate-500 bg-slate-900/20 rounded-2xl border border-slate-850 text-xs">
                No tickets currently match this view filter. You're completely clear!
              </div>
            ) : (
              displayedTasks.map((task: any) => (
                <div 
                  key={task.id} 
                  className={`flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-2xl border transition-all gap-3 ${
                    task.status === 'done' 
                      ? 'bg-slate-900/10 border-slate-900/45 opacity-60' 
                      : 'bg-slate-900/40 border-slate-800/60 hover:bg-slate-900/60 hover:border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 pr-4">
                    <button 
                      onClick={() => updateTaskStatus(task.id, task.status === 'done' ? 'todo' : 'done')}
                      className="focus:outline-none shrink-0"
                    >
                      {task.status === 'done' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-500 hover:text-indigo-400 transition-colors" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p className={`text-xs md:text-sm font-semibold truncate ${task.status === 'done' ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                        {task.title}
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 items-center">
                        <span className="text-[10px] text-slate-500 font-medium font-mono select-all">
                          ID: #{task.id.slice(0, 6).toUpperCase()}
                        </span>
                        {task.dueDate && (
                          <span className="flex items-center gap-1 text-[10px] text-slate-500">
                            <Clock className="w-3 h-3" /> Due {new Date(task.dueDate).toLocaleDateString()}
                          </span>
                        )}
                        {task.status !== 'done' && (
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase leading-none ${
                            task.status === 'in_progress' ? 'bg-amber-400/10 text-amber-400 border border-amber-400/20' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {task.status.replace('_', ' ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    {task.status !== 'done' && (
                      <button 
                        onClick={() => {
                          if (task.status === 'todo') {
                            updateTaskStatus(task.id, 'in_progress');
                            setSelectedTask({ ...task, status: 'in_progress' });
                          } else {
                            updateTaskStatus(task.id, 'done');
                          }
                        }}
                        className="p-1 px-2.5 text-[10px] font-bold text-indigo-400 hover:bg-indigo-500/10 rounded-lg border border-indigo-500/20 transition-all flex items-center gap-1 shadow-sm"
                      >
                        {task.status === 'todo' ? (
                          <>Start Work</>
                        ) : (
                          <>Complete</>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {['admin', 'super_admin'].includes(user?.role as string) ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Pie Chart for Tasks */}
              <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 shadow-xl">
                  <h4 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Global Task Distribution</h4>
                  <div className="h-64">
                      {tasksByStatus.every(t => t.value === 0) ? (
                          <div className="h-full flex items-center justify-center text-slate-500 text-sm">No tasks data</div>
                      ) : (
                          <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                  <Pie data={tasksByStatus} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={80} stroke="none">
                                      {tasksByStatus.map((entry, index) => (
                                          <Cell key={`cell-${index}`} fill={entry.color} />
                                      ))}
                                  </Pie>
                                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', borderRadius: '8px' }} />
                              </PieChart>
                          </ResponsiveContainer>
                      )}
                  </div>
                  <div className="flex justify-center gap-6 mt-4">
                      {tasksByStatus.map(t => (
                          <div key={t.name} className="flex items-center gap-2">
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: t.color }}></span>
                              <span className="text-xs text-slate-400">{t.name} ({t.value})</span>
                          </div>
                      ))}
                  </div>
              </div>
              
              {/* Bar Chart for Budgets */}
              <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 shadow-xl">
                  <h4 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Project Budgets (Top 5 Active)</h4>
                  <div className="h-64">
                       {projectBudgets.length === 0 ? (
                           <div className="h-full flex items-center justify-center text-slate-500 text-sm">No project data</div>
                       ) : (
                           <ResponsiveContainer width="100%" height="100%">
                               <BarChart data={projectBudgets}>
                                   <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                                   <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                                   <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(value) => `${currencySymbol}${value}`} />
                                   <Tooltip cursor={{ fill: '#334155', opacity: 0.4 }} contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', borderRadius: '8px' }} />
                                   <Bar dataKey="budget" fill="#6366f1" radius={[4, 4, 0, 0]} />
                               </BarChart>
                           </ResponsiveContainer>
                       )}
                  </div>
              </div>
          </div>
      ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-gradient-to-br from-indigo-900/40 to-slate-900/40 border border-indigo-500/20 rounded-3xl p-6 backdrop-blur-sm">
                <h4 className="text-xs font-bold text-indigo-300 uppercase tracking-widest mb-3">Active Tasks</h4>
                <div className="flex items-end gap-1 mb-2">
                   <span className="text-3xl font-black text-white">{data.metrics?.active_tasks || 0}</span>
                </div>
                <p className="text-[11px] text-slate-400">Total tasks currently pending completion by your team.</p>
            </div>
            <div className="bg-slate-900/30 border border-slate-800/80 rounded-3xl p-6 flex flex-col justify-center">
                <div className="flex items-center gap-4">
                    <div className="flex-1">
                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Unpaid Invoices</h4>
                        <p className="text-xl font-bold text-white">{data.metrics?.unpaid_invoices || 0}</p>
                        <p className="text-[11px] text-slate-400 mt-2">Invoices awaiting payment processing.</p>
                    </div>
                    <div className="w-16 h-16 shrink-0 rounded-full border-4 border-slate-800 border-t-indigo-500 flex items-center justify-center">
                        <span className="text-[10px] font-bold text-indigo-400">Wait</span>
                    </div>
                </div>
            </div>
          </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 flex flex-col overflow-hidden shadow-xl min-h-[400px]">
            <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-6 flex items-center gap-2"><Clock className="w-4 h-4" /> Event Observer: Tasks</h3>
            <div className="space-y-6 flex-1 overflow-y-auto pr-2">
                {data.tasks.map((task: any) => (
                    <div key={task.id} className="flex gap-4">
                        <div className={`w-1 h-10 rounded-full shrink-0 ${task.status === 'done' ? 'bg-emerald-500' : 'bg-indigo-500'}`}></div>
                        <div className="flex-1">
                            <div className="flex justify-between items-start">
                              <p className="text-xs font-bold text-slate-200">TASK.{task.status.toUpperCase()}</p>
                              {task.status !== 'done' && (
                                <Button size="sm" variant="ghost" onClick={() => markTaskDone(task.id)} className="h-5 p-0 px-2 text-[10px] hover:bg-emerald-500/20 hover:text-emerald-400 text-slate-500 rounded-md">Mark Done</Button>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 mb-1">Entity: Task #{task.id.substring(0, 8)} • Due: {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'N/A'}</p>
                            <p className="text-xs text-slate-400 leading-snug">Payload: {task.title} {task.attachmentName ? `- Attach: ${task.attachmentName}` : ''}</p>
                        </div>
                    </div>
                ))}
            </div>
        </div>

        {(user?.role === 'admin' || user?.role === 'finance') && (
            <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 flex flex-col overflow-hidden shadow-xl min-h-[400px]">
                <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-6 flex items-center gap-2"><Clock className="w-4 h-4" /> Event Observer: Ledgers</h3>
                <div className="space-y-6 flex-1 overflow-y-auto pr-2">
                    {data.invoices.map((inv: any) => (
                         <div key={inv.id} className="flex gap-4">
                            <div className={`w-1 h-10 rounded-full shrink-0 ${inv.status === 'paid' ? 'bg-emerald-500' : 'bg-slate-700'}`}></div>
                            <div className="flex-1">
                                <p className="text-xs font-bold text-slate-200">INVOICE.{inv.status.toUpperCase()}</p>
                                <p className="text-[11px] text-slate-500 mb-1">Entity: Invoice #{inv.id.substring(0, 8)} • Customer: {inv.customerId?.substring(0,8) || 'Unknown'}</p>
                                <p className="text-xs text-slate-400 leading-snug">Amount expected: <span className="font-bold text-white">{currencySymbol}{inv.amount}</span></p>
                            </div>
                        </div>
                    ))}
                    {data.invoices.length === 0 && <p className="text-sm text-slate-500">No ledgers to display.</p>}
                </div>
            </div>
        )}
      </div>

      {/* Projects Display for everyone */}
      <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 flex flex-col overflow-hidden shadow-xl min-h-[400px]">
          <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-6 flex items-center gap-2"><Sparkles className="w-4 h-4" /> Organization Projects</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.projects.map((proj: any) => (
                  <div key={proj.id} className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-5 hover:bg-slate-900 transition-colors">
                      <div className="flex justify-between items-start mb-3">
                          <h4 className="text-sm font-bold text-slate-200">{proj.title}</h4>
                          <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-md ${proj.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'}`}>
                              {proj.status}
                          </span>
                      </div>
                      <div className="space-y-4">
                          <div>
                              <div className="flex justify-between text-xs mb-1">
                                  <span className="text-slate-400 font-medium">Progress</span>
                                  <span className="text-slate-200 font-bold">{proj.progress || 0}%</span>
                              </div>
                              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                  <div className="h-full bg-indigo-500 rounded-full transition-all duration-500" style={{ width: `${proj.progress || 0}%` }}></div>
                              </div>
                          </div>
                      </div>
                  </div>
              ))}
              {data.projects.length === 0 && <p className="text-sm text-slate-500 col-span-full">No active projects available.</p>}
          </div>
      </div>
      {selectedTask && (
        <ViewTaskModal 
          isOpen={!!selectedTask} 
          onClose={() => setSelectedTask(null)} 
          task={selectedTask} 
        />
      )}
    </div>
  );
}
