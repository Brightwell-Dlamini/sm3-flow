import { useAuth } from "../contexts/AuthContext";
import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Target, CheckCircle, Plus, Pencil, Trash2, Check, X, Folder } from "lucide-react";
import { toast } from "sonner";
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, doc, deleteDoc, getDocs } from "firebase/firestore";
import { db } from "../lib/firebase";

export default function MilestonesScreen() {
    const { user } = useAuth();
    const [milestones, setMilestones] = useState<any[]>([]);
    const [projects, setProjects] = useState<any[]>([]);
    const [tasks, setTasks] = useState<any[]>([]);
    const [newTitle, setNewTitle] = useState("");
    const [newDescription, setNewDescription] = useState("");
    const [newProjectId, setNewProjectId] = useState("");
    const [loading, setLoading] = useState(true);

    const [editingId, setEditingId] = useState<string | null>(null);
    const [editTitle, setEditTitle] = useState("");
    const [editDescription, setEditDescription] = useState("");
    const [editPercentage, setEditPercentage] = useState("");
    const [editProjectId, setEditProjectId] = useState("");

    useEffect(() => {
        if (!user) return;
        
        // Fetch projects
        const qp = query(collection(db, 'organizations', user!.orgCode, 'projects'), orderBy("title", "asc"));
        const unsubP = onSnapshot(qp, (snap) => {
            setProjects(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
        });

        // Fetch tasks
        const qt = query(collection(db, 'organizations', user!.orgCode, 'tasks'));
        const unsubT = onSnapshot(qt, (snap) => {
            setTasks(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
        });

        // Fetch milestones
        const q = query(collection(db, 'organizations', user!.orgCode, 'milestones'), orderBy("createdAt", "asc"));
        const unsub = onSnapshot(q, (snapshot) => {
            setMilestones(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as any)));
            setLoading(false);
        });
        
        return () => { unsub(); unsubP(); unsubT(); };
    }, [user]);

    const toggleStatus = async (m: any) => {
        const newStatus = m.status === 'completed' ? 'pending' : 'completed';
        const newPercentage = newStatus === 'completed' ? 100 : 0;
        try {
             await updateDoc(doc(db, 'organizations', user!.orgCode, 'milestones', m.id), { status: newStatus, percentage: newPercentage });
             // No toast here to avoid spam
        } catch(e) {
             toast.error('Update failed');
        }
    };

    const handleAdd = async () => {
        if (!newTitle.trim()) return;
        try {
            await addDoc(collection(db, 'organizations', user!.orgCode, 'milestones'), {
                title: newTitle,
                description: newDescription,
                projectId: newProjectId || null,
                status: 'pending',
                percentage: 0,
                ownerId: user?.uid,
                createdAt: new Date().toISOString()
            });
            setNewTitle("");
            setNewProjectId("");
            toast.success("Milestone added");
            setNewDescription("");
        } catch(e) {
            toast.error("Failed to add milestone");
        }
    };

    const deleteMilestone = async (id: string) => {
        try {
            await deleteDoc(doc(db, 'organizations', user!.orgCode, 'milestones', id));
            toast.success("Milestone deleted");
        } catch(e: any) {
            toast.error("Permission denied");
        }
    };

    const startEdit = (m: any) => {
        setEditingId(m.id);
        setEditTitle(m.title);
        setEditDescription(m.description || "");
        setEditProjectId(m.projectId || "");
        setEditPercentage((m.percentage || 0).toString());
    };

    const saveEdit = async (id: string) => {
        try {
            const perc = parseInt(editPercentage);
            const status = perc >= 100 ? 'completed' : 'pending';
            await updateDoc(doc(db, 'organizations', user!.orgCode, 'milestones', id), {
                title: editTitle,
                description: editDescription,
                projectId: editProjectId || null,
                percentage: perc,
                status
            });
            toast.success("Milestone updated");
            setEditingId(null);
        } catch(e: any) {
            toast.error("Failed to update milestone");
        }
    };

    // Calculate dynamic percentage
    const getMilestoneProgress = (m: any) => {
        if (m.projectId) {
            const projectTasks = tasks.filter(t => t.projectId === m.projectId);
            if (projectTasks.length > 0) {
                const doneTasks = projectTasks.filter(t => t.status === 'done').length;
                return Math.round((doneTasks / projectTasks.length) * 100);
            }
        }
        return m.percentage || 0;
    };

    return (
        <div className="p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500 relative z-10">
            <div>
                 <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Project Milestones</h1>
                 <p className="text-slate-400">Track high-level goals and project progression.</p>
            </div>

            <div className="flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row gap-4">
                    <Input 
                        placeholder="New Milestone Title..." 
                        value={newTitle} 
                        onChange={e => setNewTitle(e.target.value)}
                        className="flex-1 bg-[#0a0c14] border-slate-800 text-white"
                    />
                    <select 
                        value={newProjectId} 
                        onChange={e => setNewProjectId(e.target.value)}
                        className="w-full sm:w-64 bg-[#0a0c14] border border-slate-800 text-sm text-slate-300 focus-visible:ring-indigo-500 p-2 rounded-md outline-none"
                    >
                        <option value="">No Project Affiliation</option>
                        {projects.map(p => (
                            <option key={p.id} value={p.id}>{p.title}</option>
                        ))}
                    </select>
                </div>
                <div className="flex flex-col sm:flex-row gap-4 mb-4">
                     <textarea
                         placeholder="Description (Optional) - What is happening?"
                         value={newDescription}
                         onChange={e => setNewDescription(e.target.value)}
                         className="flex-1 bg-[#0a0c14] border border-slate-800 text-sm text-slate-300 p-3 rounded-md outline-none h-10 resize-y"
                         rows={1}
                     />
                    <Button onClick={handleAdd} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold h-10 px-6 shrink-0">
                        <Plus className="w-4 h-4 mr-2" /> Add Milestone
                    </Button>
                </div>
            </div>

            {loading ? <div className="text-center text-slate-500 pt-8">Loading milestones...</div> : (
                <div className="relative">
                     {/* Timeline Line */}
                     {milestones.length > 0 && <div className="absolute left-6 top-8 bottom-8 w-[2px] bg-slate-800/60 z-0"></div>}

                     <div className="space-y-6 relative z-10">
                         {milestones.length === 0 && <div className="text-center text-slate-500 py-8">No milestones documented yet.</div>}
                         {milestones.map((m, index) => (
                             <div key={m.id} className="flex items-center gap-6 group">
                                 <button onClick={() => toggleStatus(m)} className="w-12 h-12 rounded-full bg-[#0a0c14] border border-slate-700 flex items-center justify-center shrink-0 z-10 hover:scale-110 transition-transform cursor-pointer shadow-lg shadow-black/50 hover:bg-slate-900">
                                     {m.status === 'completed' 
                                         ? <CheckCircle className="w-6 h-6 text-emerald-500" />
                                         : <Target className="w-6 h-6 text-indigo-500" />
                                     }
                                 </button>
                                 <div className={`flex-1 bg-[#0a0c14] border ${m.status === 'completed' ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-slate-800/60'} rounded-3xl p-6 transition-colors shadow-lg relative`}>
                                     {['admin', 'super_admin'].includes(user?.role as string) && editingId !== m.id && (
                                         <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                             <button onClick={() => startEdit(m)} className="text-slate-500 hover:text-indigo-400 p-1"><Pencil className="w-4 h-4" /></button>
                                             <button onClick={() => deleteMilestone(m.id)} className="text-slate-500 hover:text-red-400 p-1"><Trash2 className="w-4 h-4" /></button>
                                         </div>
                                     )}

                                     <div className="md:pr-12">
                                        {editingId === m.id ? (
                                             <div className="space-y-3 mb-4">
                                                 <Input value={editTitle} onChange={e => setEditTitle(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-sm text-slate-200 font-bold" />
                                                 <textarea
                                                     placeholder="Description - What is happening?"
                                                     value={editDescription}
                                                     onChange={e => setEditDescription(e.target.value)}
                                                     className="w-full bg-slate-900 border border-slate-800 text-sm text-slate-300 p-2 rounded-md outline-none min-h-[60px]"
                                                 />
                                                 <select 
                                                     value={editProjectId} 
                                                     onChange={e => setEditProjectId(e.target.value)}
                                                     className="w-full bg-slate-900 border border-slate-800 text-sm text-slate-300 p-2 rounded-md outline-none"
                                                 >
                                                     <option value="">No Project Affiliation</option>
                                                     {projects.map(p => (
                                                         <option key={p.id} value={p.id}>{p.title}</option>
                                                     ))}
                                                 </select>
                                                 <div className="flex items-center gap-3">
                                                    {!editProjectId && (
                                                        <>
                                                            <span className="text-xs text-slate-400">Progress (%)</span>
                                                            <Input type="number" value={editPercentage} onChange={e => setEditPercentage(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-sm text-slate-200 w-24" />
                                                        </>
                                                    )}
                                                    {editProjectId && <span className="text-xs text-indigo-400">Progress auto-calculated based on project tasks.</span>}
                                                    <button onClick={() => saveEdit(m.id)} className="text-emerald-500 hover:text-emerald-400 p-2 bg-emerald-500/10 rounded-md ml-auto"><Check className="w-4 h-4" /></button>
                                                    <button onClick={() => setEditingId(null)} className="text-slate-500 hover:text-white p-2 bg-slate-800 rounded-md"><X className="w-4 h-4" /></button>
                                                 </div>
                                             </div>
                                         ) : (
                                                 <div className="flex flex-col gap-1 mb-3">
                                                 <div className="flex justify-between items-center">
                                                     <h3 className={`text-lg font-bold pr-4 ${m.status === 'completed' ? 'text-emerald-400' : 'text-white'}`}>{m.title}</h3>
                                                     <span className="text-[10px] font-mono text-slate-500 bg-slate-900 px-2 py-1 rounded">Stage 0{index + 1}</span>
                                                 </div>
                                                 {m.description && (
                                                     <p className="text-sm text-slate-400 mt-1 mb-2 leading-relaxed whitespace-pre-wrap">{m.description}</p>
                                                 )}
                                                 {m.projectId && (
                                                     <div className="flex items-center gap-1 text-[10px] text-slate-500 uppercase tracking-widest font-bold">
                                                         <Folder className="w-3 h-3" /> Project linked
                                                     </div>
                                                 )}
                                             </div>
                                         )}

                                         {editingId !== m.id && (
                                             <div className="h-2 bg-slate-900 rounded-full w-full overflow-hidden border border-slate-800/80">
                                                 <div className={`h-full ${m.status === 'completed' ? 'bg-emerald-500' : 'bg-indigo-500'} transition-all duration-1000`} style={{ width: `${getMilestoneProgress(m)}%` }}></div>
                                             </div>
                                         )}
                                     </div>
                                 </div>
                             </div>
                         ))}
                     </div>
                </div>
            )}
        </div>
    );
}
