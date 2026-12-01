import { useAuth } from "../contexts/AuthContext";
import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Compass, Sparkles, Download, Calendar as CalendarIcon, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { collection, query, orderBy, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";

export default function TimelineOptimizerScreen() {
    const { user } = useAuth();
    const [projects, setProjects] = useState<any[]>([]);
    const [tasks, setTasks] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) return;
        const qProj = query(collection(db, 'organizations', user!.orgCode, 'projects'), orderBy("createdAt", "desc"));
        const qTasks = query(collection(db, 'organizations', user!.orgCode, 'tasks'));
        
        const unsubT = onSnapshot(qTasks, (snapshot) => {
             setTasks(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as any)));
        });

        const unsub = onSnapshot(qProj, (snapshot) => {
            const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as any));
            // ensure start/end
            const withDates = list.map(p => ({
                ...p,
                startDate: p.startDate || new Date().toISOString().split('T')[0],
                endDate: p.endDate || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]
            }));
            setProjects(withDates);
            setLoading(false);
        });
        return () => { unsub(); unsubT(); };
    }, []);

    const updateDate = async (id: string, field: string, val: string) => {
        try {
            await updateDoc(doc(db, 'organizations', user!.orgCode, 'projects', id), { [field]: val });
            toast.success("Timeline updated");
        } catch(e) {
            toast.error("Update failed");
        }
    };

    const handleDownload = () => {
        let csv = "data:text/csv;charset=utf-8,Type,Project,Task Title,Status,Start Date,End/Completion Date,Progress\n";
        
        projects.forEach(p => {
             csv += `"Project","${p.title}","","${p.status}","${p.startDate}","${p.endDate}","${p.progress}%"\n`;
             const projTasks = tasks.filter(t => t.projectId === p.id);
             projTasks.forEach(t => {
                 const tStart = t.createdAt?.toDate ? t.createdAt.toDate().toISOString().split('T')[0] : t.createdAt?.substring(0,10) || "";
                 const tEnd = t.updatedAt ? new Date(t.updatedAt).toISOString().split('T')[0] : "";
                 csv += `"Task","${p.title}","${t.title}","${t.status}","${tStart}","${tEnd}",""\n`;
             });
        });
        
        const encodedUri = encodeURI(csv);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "projects_timeline.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success("Timeline downloaded successfully");
    };

    if (loading) return <div className="p-8 text-center text-slate-500">Loading timeline...</div>;

    // Calculate chart boundaries
    const getDaysBetween = (start: string, end: string) => Math.max(1, Math.ceil((new Date(end).getTime() - new Date(start).getTime()) / (1000 * 60 * 60 * 24)));
    
    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500 relative z-10">
            <div className="flex justify-between items-end">
                 <div>
                     <h1 className="text-3xl font-bold tracking-tight mb-2 text-white flex items-center gap-3">
                         <CalendarIcon className="w-8 h-8 text-indigo-400" />
                         Project Timeline
                     </h1>
                     <p className="text-slate-400">Edit temporal boundaries and export schedules.</p>
                 </div>
                 <Button onClick={handleDownload} variant="outline" className="bg-slate-900 border-slate-700 hover:bg-slate-800 text-sm h-10">
                    <Download className="w-4 h-4 mr-2" /> Export CSV
                 </Button>
            </div>

            <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl overflow-hidden shadow-xl p-6 overflow-x-auto min-h-[400px]">
                 <div className="min-w-[800px] flex flex-col gap-4">
                     <div className="grid grid-cols-[300px_150px_150px_1fr] gap-4 mb-2 pb-2 border-b border-slate-800 tracking-widest uppercase text-[10px] font-bold text-slate-500">
                         <div>Project Name</div>
                         <div>Starts</div>
                         <div>Ends</div>
                         <div>Duration (Days)</div>
                     </div>
                     
                     {projects.length === 0 ? (
                         <div className="text-center p-8 text-slate-500">No projects to map.</div>
                     ) : projects.map(p => {
                         const days = getDaysBetween(p.startDate, p.endDate);
                         return (
                             <div key={p.id} className="grid grid-cols-[300px_150px_150px_1fr] gap-4 items-center bg-slate-900/40 p-3 rounded-xl border border-slate-800/80 hover:bg-slate-800/40 transition-colors">
                                 <div className="flex items-center gap-2 overflow-hidden">
                                     {p.status === 'completed' ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" /> : <div className="w-4 h-4 rounded-full border-2 border-indigo-500 shrink-0 border-t-transparent animate-spin-slow"></div>}
                                     <span className="font-bold text-sm text-slate-200 truncate">{p.title}</span>
                                 </div>
                                 
                                 <input 
                                     type="date" 
                                     value={p.startDate} 
                                     disabled={!['admin', 'super_admin'].includes(user?.role as string)}
                                     onChange={(e) => updateDate(p.id, 'startDate', e.target.value)}
                                     className="bg-slate-800 border-slate-700 text-xs px-2 py-1 object-contain rounded text-slate-300 w-32 focus-visible:outline-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                     style={{ colorScheme: 'dark' }}
                                 />
                                 
                                 <input 
                                     type="date" 
                                     value={p.endDate} 
                                     disabled={!['admin', 'super_admin'].includes(user?.role as string)}
                                     onChange={(e) => updateDate(p.id, 'endDate', e.target.value)}
                                     className="bg-slate-800 border-slate-700 text-xs px-2 py-1 object-contain rounded text-slate-300 w-32 focus-visible:outline-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                     style={{ colorScheme: 'dark' }}
                                 />
                                 
                                 <div className="flex items-center h-full">
                                     <div className="relative w-full h-8 bg-slate-800/50 rounded-md overflow-hidden flex items-center">
                                         <div className="absolute left-0 top-0 h-full bg-gradient-to-r from-indigo-500/20 to-blue-500/80 border-r-2 border-indigo-400 group flex items-center" style={{ width: `${Math.min(100, Math.max(5, p.progress || 0))}%` }}>
                                             <span className="text-[10px] font-bold text-white ml-2 drop-shadow-md">{days} Days</span>
                                         </div>
                                     </div>
                                 </div>
                             </div>
                         )
                     })}
                 </div>
            </div>
        </div>
    );
}
