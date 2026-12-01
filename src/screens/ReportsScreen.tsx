import { useAuth } from "../contexts/AuthContext";
import React, { useEffect, useState } from "react";
import { BarChart as BarChartIcon, Activity, Layers, Users, AlertTriangle } from "lucide-react";
import { collection, query, onSnapshot } from "firebase/firestore";
import { db } from "../lib/firebase";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from 'recharts';

export default function ReportsScreen() {
    const { user } = useAuth();
    const [tasks, setTasks] = useState<any[]>([]);
    const [users, setUsers] = useState<any[]>([]);
    const [concerns, setConcerns] = useState<any[]>([]);

    useEffect(() => {
        if (!user) return;
        const qTasks = query(collection(db, 'organizations', user!.orgCode, 'tasks'));
        const unsubTasks = onSnapshot(qTasks, (snapshot) => {
            const t = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
            setTasks(t);
        });

        const qUsers = query(collection(db, 'organizations', user!.orgCode, 'users'));
        const unsubUsers = onSnapshot(qUsers, (snapshot) => {
            const u = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
            setUsers(u);
        });

        const qBugs = query(collection(db, 'organizations', user!.orgCode, 'bugs'));
        const unsubBugs = onSnapshot(qBugs, (snapshot) => {
            const issues = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
            const activeConcerns = issues.filter(i => (i.type === 'Concern' || i.type === 'Blocker') && i.status !== 'Done' && i.status !== 'Resolved');
            setConcerns(activeConcerns);
        });

        return () => {
             unsubTasks();
             unsubUsers();
             unsubBugs();
        };
    }, []);

    // Calculate workload: group tasks by user
    const userTaskCounts = users.map(u => {
         const assignedTasks = tasks.filter(t => t.assignedTo === u.id && t.status !== 'done');
         return {
             name: u.name || 'Unknown',
             tasks: assignedTasks.length
         };
    }).filter(u => u.tasks > 0).sort((a,b) => b.tasks - a.tasks);

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500 relative z-10">
            <div>
                 <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Admin Reports</h1>
                 <p className="text-slate-400">Employee workload and operational concerns overview.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Workload Visualization */}
                <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 h-[400px] flex flex-col shadow-xl">
                     <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-6">Employee Workload (Active Tasks)</h3>
                     <div className="flex-1 w-full relative">
                          {userTaskCounts.length === 0 ? (
                               <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-sm">No active tasks assigned</div>
                          ) : (
                               <ResponsiveContainer width="100%" height="100%">
                                   <BarChart data={userTaskCounts} layout="vertical" margin={{ top: 0, right: 0, left: 30, bottom: 0 }}>
                                       <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={true} vertical={false} />
                                       <XAxis type="number" stroke="#475569" fontSize={10} tickLine={false} axisLine={false} />
                                       <YAxis type="category" dataKey="name" stroke="#cbd5e1" fontSize={11} tickLine={false} axisLine={false} />
                                       <Tooltip cursor={{ fill: '#1e293b', opacity: 0.4 }} contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', borderRadius: '8px' }} />
                                       <Bar dataKey="tasks" radius={[0, 4, 4, 0]}>
                                          {userTaskCounts.map((entry, index) => (
                                              <Cell key={`cell-${index}`} fill={entry.tasks > 5 ? '#ef4444' : entry.tasks > 3 ? '#f59e0b' : '#6366f1'} />
                                          ))}
                                       </Bar>
                                   </BarChart>
                               </ResponsiveContainer>
                          )}
                     </div>
                </div>

                {/* Concerns Feed */}
                <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 h-[400px] flex flex-col shadow-xl">
                     <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-6 flex items-center gap-2">
                         <AlertTriangle className="w-4 h-4 text-amber-500" />
                         Employee Concerns & Blockers
                     </h3>
                     <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                         {concerns.length === 0 ? (
                             <div className="h-full flex items-center justify-center text-slate-500 text-sm">No reported concerns.</div>
                         ) : concerns.map(c => (
                             <div key={c.id} className="p-4 bg-slate-900 border border-slate-800/80 rounded-2xl flex gap-4">
                                 <div className={`w-1 shrink-0 rounded-full ${c.priority === 'High' || c.priority === 'Critical' ? 'bg-rose-500' : 'bg-amber-500'}`}></div>
                                 <div>
                                     <div className="flex items-center gap-2 mb-1">
                                         <span className="font-bold text-sm text-slate-200">{c.reportedByName || c.reportedBy}</span>
                                         <span className={`text-[9px] uppercase tracking-widest font-bold px-1.5 py-0.5 rounded-md ${c.priority === 'High' || c.priority === 'Critical' ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'}`}>
                                            {c.priority} Priority
                                         </span>
                                         <span className="text-[9px] uppercase tracking-widest font-bold px-1.5 py-0.5 rounded-md bg-blue-500/20 text-blue-400">
                                            {c.type}
                                         </span>
                                     </div>
                                     <h4 className="text-sm font-bold text-slate-300">{c.title}</h4>
                                     <p className="text-slate-400 text-xs mt-1">{c.description}</p>
                                 </div>
                             </div>
                         ))}
                     </div>
                </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                 <div className="p-6 bg-slate-900/50 border border-slate-800 rounded-2xl">
                      <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Total Tasks Tracking</p>
                      <p className="text-3xl font-black text-white">{tasks.length}</p>
                 </div>
                 <div className="p-6 bg-slate-900/50 border border-slate-800 rounded-2xl">
                      <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Team Utilization</p>
                      <p className="text-3xl font-black text-white">{users.length > 0 ? Math.round((userTaskCounts.length / users.length) * 100) : 0}%</p>
                 </div>
                 <div className="p-6 bg-slate-900/50 border border-slate-800 rounded-2xl">
                      <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Open Blockers</p>
                      <p className="text-3xl font-black text-rose-400">{concerns.length}</p>
                 </div>
            </div>
        </div>
    );
}
