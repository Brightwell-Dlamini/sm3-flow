import React, { useState, useEffect, useRef } from "react";
import { collection, query, onSnapshot, addDoc, deleteDoc, doc, orderBy } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Clock, Plus, Trash2, User, Play, Square } from "lucide-react";
import { toast } from "sonner";

export default function TimesheetScreen() {
    const { user } = useAuth();
    const [entries, setEntries] = useState<any[]>([]);
    const [tasks, setTasks] = useState<any[]>([]);
    const [users, setUsers] = useState<any[]>([]);
    const [hours, setHours] = useState("");
    const [description, setDescription] = useState("");
    const [selectedTaskId, setSelectedTaskId] = useState("");

    // Timer state
    const [timerActive, setTimerActive] = useState(false);
    const [timerSeconds, setTimerSeconds] = useState(0);
    const timerInterval = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        if (timerActive) {
            timerInterval.current = setInterval(() => {
                setTimerSeconds(prev => prev + 1);
            }, 1000);
        } else {
            if (timerInterval.current) clearInterval(timerInterval.current);
        }
        return () => {
            if (timerInterval.current) clearInterval(timerInterval.current);
        };
    }, [timerActive]);

    const formatTimer = (totalSeconds: number) => {
        const hrs = Math.floor(totalSeconds / 3600);
        const mins = Math.floor((totalSeconds % 3600) / 60);
        const secs = totalSeconds % 60;
        return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const handleToggleTimer = (e: React.MouseEvent) => {
        e.preventDefault();
        if (!selectedTaskId) {
            toast.error("Please select a task first to start the timer.");
            return;
        }
        if (timerActive) {
            // Stop timer and log
            setTimerActive(false);
            const loggedHours = timerSeconds / 3600;
            if (loggedHours > 0.01) { // Minimum 36 seconds
                setHours(loggedHours.toFixed(2));
                toast.success("Timer stopped. Ready to log.");
            } else {
                toast.error("Timer duration too short to log.");
                setTimerSeconds(0);
            }
        } else {
            // Start timer
            if (timerSeconds === 0) {
                setHours(""); // Clear manual input
            }
            setTimerActive(true);
            toast.success("Timer started!");
        }
    };

    useEffect(() => {
        if (!user) return;
        
        // Fetch Timesheets
        const q = query(collection(db, 'organizations', user!.orgCode, 'timesheets'), orderBy("createdAt", "desc"));
        const unsub = onSnapshot(q, (snap) => {
            let dbEntries = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
            if (user.role !== 'admin' && user.role !== 'super_admin') {
                dbEntries = dbEntries.filter(e => e.userId === user.uid);
            }
            setEntries(dbEntries);
        });

        // Fetch Tasks (for user)
        const qTasks = query(collection(db, 'organizations', user!.orgCode, 'tasks'));
        const unsubTasks = onSnapshot(qTasks, (snap) => {
             const t = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
             setTasks(t);
        });

        // Fetch Users (for resolving names)
        const qUsers = query(collection(db, 'organizations', user!.orgCode, 'users'));
        const unsubUsers = onSnapshot(qUsers, (snap) => {
             const u = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
             setUsers(u);
        });

        return () => { unsub(); unsubTasks(); unsubUsers(); };
    }, [user]);

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await addDoc(collection(db, 'organizations', user!.orgCode, 'timesheets'), {
                userId: user?.uid,
                userName: user?.name,
                hours: parseFloat(hours),
                description,
                taskId: selectedTaskId,
                createdAt: new Date().toISOString()
            });
            setHours("");
            setDescription("");
            setSelectedTaskId("");
            toast.success("Time entry logged");
        } catch (e: any) {
            toast.error(e.message || "Failed to log time");
        }
    };

    const deleteEntry = async (id: string) => {
        try {
            await deleteDoc(doc(db, 'organizations', user!.orgCode, 'timesheets', id));
            toast.success("Entry removed");
        } catch(e: any) {
            toast.error("Permission denied");
        }
    };

    const totalHours = entries.reduce((acc, curr) => acc + (curr.hours || 0), 0);
    const myAvailableTasks = tasks.filter(t => t.assignedTo === user?.uid && t.status !== 'done');

    const getUserName = (uid: string, fallbackName: string) => {
        const u = users.find(x => x.id === uid);
        return u ? u.name : fallbackName || 'Unknown User';
    };

    const getTaskName = (tid: string) => {
        if (!tid) return "";
        const t = tasks.find(x => x.id === tid);
        return t ? t.title : "";
    };

    return (
        <div className="p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
            <div className="flex justify-between items-end">
                 <div>
                     <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Timesheets</h1>
                     <p className="text-slate-400">Log time entries against assigned project tasks.</p>
                 </div>
                 <div className="text-right">
                     <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Total Hours Logged</p>
                     <p className="text-3xl font-black text-indigo-400">{totalHours.toFixed(1)}h</p>
                 </div>
            </div>

            <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 shadow-xl">
                 <form onSubmit={handleAdd} className="flex gap-4 items-end flex-wrap">
                     <div className="space-y-2 flex-[2] min-w-[200px]">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Target Task</label>
                          <select 
                              value={selectedTaskId} 
                              onChange={e => setSelectedTaskId(e.target.value)}
                              className="w-full bg-slate-900 border border-slate-800/60 text-sm text-slate-200 focus-visible:ring-indigo-500 p-3 rounded-xl outline-none"
                          >
                              <option value="">-- General / Unassigned Work --</option>
                              {myAvailableTasks.map(t => (
                                  <option key={t.id} value={t.id}>{t.title.substring(0, 40)}...</option>
                              ))}
                          </select>
                     </div>
                     <div className="space-y-2 flex-1 min-w-[150px]">
                          <label className="text-[10px] font-bold text-slate-500 uppercase flex justify-between">
                              Hours
                              {timerActive && <span className="text-emerald-400 select-none animate-pulse">{formatTimer(timerSeconds)}</span>}
                              {!timerActive && timerSeconds > 0 && <span className="text-slate-400 select-none">{formatTimer(timerSeconds)}</span>}
                          </label>
                          <div className="flex gap-2">
                              <Button type="button" onClick={handleToggleTimer} variant={timerActive ? "destructive" : "secondary"} className={`px-3 h-11 shrink-0 ${!timerActive && 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'}`}>
                                  {timerActive ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                              </Button>
                              <Input type="number" step="0.01" placeholder="e.g. 2.5" value={hours} onChange={e => setHours(e.target.value)} required={!timerActive} disabled={timerActive} className="bg-slate-900 border-slate-800/60 text-slate-200 h-11 flex-1" />
                          </div>
                     </div>
                     <div className="space-y-2 flex-[3] min-w-[300px]">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Detail Notes</label>
                          <Input placeholder="What was achieved?" value={description} onChange={e => setDescription(e.target.value)} required className="bg-slate-900 border-slate-800/60 text-slate-200 h-11" />
                     </div>
                     <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500 h-11 px-8"><Plus className="w-4 h-4 mr-2" /> Log</Button>
                 </form>
            </div>

            <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 shadow-xl">
                 <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-6 border-b border-slate-800/60 pb-4">Global Timesheet Activity</h3>
                 <div className="space-y-3">
                     {entries.map(entry => (
                         <div key={entry.id} className="flex justify-between items-center bg-slate-800/40 p-4 rounded-xl border border-slate-700/50 hover:bg-slate-800/60 transition-colors">
                             <div className="flex gap-4">
                                 <div className="w-10 h-10 bg-slate-900 rounded-full flex items-center justify-center shrink-0 border border-slate-700/50">
                                     <User className="w-4 h-4 text-slate-500" />
                                 </div>
                                 <div>
                                     <div className="flex items-center gap-2 mb-1">
                                         <span className="text-sm font-bold text-emerald-400">{getUserName(entry.userId, entry.userName)}</span>
                                         <span className="text-[10px] text-slate-500">• {new Date(entry.createdAt).toLocaleDateString()}</span>
                                     </div>
                                     <p className="text-sm font-medium text-slate-200 mb-1">{entry.description}</p>
                                     {entry.taskId && (
                                         <p className="text-[10px] text-indigo-400 font-mono bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 inline-block">
                                             TASK: {getTaskName(entry.taskId) || "Deleted Task"}
                                         </p>
                                     )}
                                 </div>
                             </div>
                             <div className="flex items-center gap-4">
                                 <span className="text-sm font-black text-white bg-slate-900 px-3 py-1 rounded-lg border border-slate-800">{entry.hours}h</span>
                                 {(['admin', 'super_admin'].includes(user?.role as string) || user?.uid === entry.userId) && (
                                     <button onClick={() => deleteEntry(entry.id)} className="text-slate-500 hover:text-red-400 p-2 transition-colors"><Trash2 className="w-4 h-4" /></button>
                                 )}
                             </div>
                         </div>
                     ))}
                     {entries.length === 0 && <p className="text-sm text-slate-500 text-center py-4">No time entries found.</p>}
                 </div>
            </div>
        </div>
    );
}
