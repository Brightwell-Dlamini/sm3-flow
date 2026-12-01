import React, { useEffect, useState } from "react";
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth, UserRole } from "../contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Bug as BugIcon, Clock, CheckCircle, CircleDashed } from "lucide-react";
import { toast } from "sonner";

export default function HelpdeskScreen() {
  const { user } = useAuth();
  const [bugs, setBugs] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("Low");
  const [issueType, setIssueType] = useState("Bug");

  useEffect(() => {
     if (!user) return;
     const q = query(collection(db, 'organizations', user!.orgCode, 'bugs'));
     const unsub = onSnapshot(q, (snap) => {
         let dbBugs = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
         if (user.role === 'employee' || user.role === 'support' || user.role === 'finance') {
             dbBugs = dbBugs.filter((b: any) => b.reportedBy === user.uid);
         }
         setBugs(dbBugs);
     });
     return () => unsub();
  }, [user]);

  const handleAdd = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
          await addDoc(collection(db, 'organizations', user!.orgCode, 'bugs'), {
              title,
              description,
              priority,
              type: issueType,
              reportedBy: user?.uid,
              reportedByName: user?.name,
              status: "Pending",
              createdAt: new Date().toISOString()
          });
          setTitle("");
          setDescription("");
          toast.success(`Ticket reported`);
      } catch(e: any) {
          toast.error(e.message || `Error reporting issue`);
      }
  };

  const deleteBug = async (id: string) => {
      try {
          await deleteDoc(doc(db, 'organizations', user!.orgCode, 'bugs', id));
          toast.success("Issue deleted");
      } catch(e: any) {
          toast.error("Permission denied");
      }
  };

  const updateStatus = async (id: string, status: string) => {
      try {
          await updateDoc(doc(db, 'organizations', user!.orgCode, 'bugs', id), { status });
      } catch(e: any) {
          toast.error(e.message);
      }
  };

  const getStatusIcon = (status: string) => {
      switch(status) {
          case 'Done': return <CheckCircle className="w-5 h-5 text-emerald-500" />;
          case 'Resolved': return <CheckCircle className="w-5 h-5 text-teal-500" />;
          case 'In Progress': return <CircleDashed className="w-5 h-5 text-indigo-500" />;
          case 'Pending': return <BugIcon className="w-5 h-5 text-amber-500" />;
          default: return <BugIcon className="w-5 h-5 text-red-500" />;
      }
  };

  return (
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Helpdesk & Blockers</h1>
            <p className="text-slate-400">Log employee concerns, blockers, and track software issues.</p>
          </div>

          <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6">
              <form onSubmit={handleAdd} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2 md:col-span-1">
                           <label className="text-[10px] font-bold text-slate-500 uppercase">Issue Type</label>
                           <select value={issueType} onChange={e => setIssueType(e.target.value)} className="w-full bg-slate-900 border border-slate-800/60 text-slate-200 rounded-lg p-3 text-sm focus:ring-1 focus:ring-indigo-500 outline-none">
                               <option value="Bug">Bug</option>
                               <option value="Concern">Employee Concern</option>
                               <option value="Blocker">Blocker</option>
                               <option value="Request">Feature Request</option>
                           </select>
                      </div>
                      <div className="space-y-2 md:col-span-2">
                           <label className="text-[10px] font-bold text-slate-500 uppercase">Ticket Title</label>
                           <Input value={title} onChange={e => setTitle(e.target.value)} required className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="e.g. Cannot deploy to staging..." />
                      </div>
                  </div>
                  <div className="space-y-2">
                       <label className="text-[10px] font-bold text-slate-500 uppercase">Priority</label>
                       <select value={priority} onChange={e => setPriority(e.target.value)} className="w-full bg-slate-900 border border-slate-800/60 text-slate-200 rounded-lg p-3 text-sm focus:ring-1 focus:ring-indigo-500 outline-none">
                           <option value="Low">Low</option>
                           <option value="Medium">Medium</option>
                           <option value="High">High</option>
                           <option value="Critical">Critical</option>
                       </select>
                  </div>
                  <div className="space-y-2">
                       <label className="text-[10px] font-bold text-slate-500 uppercase">Description</label>
                       <textarea 
                           value={description} 
                           onChange={e => setDescription(e.target.value)} 
                           required 
                           rows={3}
                           className="w-full bg-slate-900 border border-slate-800/60 text-slate-200 rounded-lg p-3 text-sm focus:ring-1 focus:ring-indigo-500 outline-none resize-none" 
                           placeholder="Detailed description of the bug..." 
                       />
                  </div>
                  <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500"><Plus className="w-4 h-4 mr-2" /> Submit Ticket</Button>
              </form>
          </div>

          <div className="space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-4 border-b border-slate-800/60 pb-2">Active Tickets</h3>
              {bugs.map(bug => (
                  <div key={bug.id} className="bg-[#0a0c14] border border-slate-800/60 rounded-2xl p-5 flex items-start gap-4 hover:border-slate-700/80 transition-colors">
                      <div className="mt-1">{getStatusIcon(bug.status)}</div>
                      <div className="flex-1">
                          <div className="flex justify-between items-start mb-2">
                              <div>
                                  <div className="flex items-center gap-2 mb-1">
                                      <span className={`text-[9px] uppercase tracking-widest font-bold px-1.5 py-0.5 rounded-md ${bug.type === 'Blocker' ? 'bg-rose-500/20 text-rose-400' : bug.type === 'Concern' ? 'bg-amber-500/20 text-amber-400' : 'bg-blue-500/20 text-blue-400'}`}>
                                          {bug.type || 'Bug'}
                                      </span>
                                      <span className="text-[10px] font-bold text-slate-500 border border-slate-700 px-1.5 py-0.5 rounded">{bug.priority} Priority</span>
                                  </div>
                                  <h4 className="text-md font-bold text-slate-200">{bug.title}</h4>
                                  <div className="text-xs text-slate-400 mt-1">Reported by: <span className="font-semibold text-slate-300">{bug.reportedByName || bug.reportedBy}</span></div>
                              </div>
                              <div className="flex items-center gap-3">
                                  <div className="text-[10px] text-slate-500 flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      {new Date(bug.createdAt).toLocaleDateString()}
                                  </div>
                                  <div className="bg-slate-900 border border-slate-700/50 px-2 py-1 rounded text-[10px] font-bold text-slate-300 uppercase">
                                      {bug.status}
                                  </div>
                              </div>
                          </div>
                          <p className="text-sm text-slate-400 leading-relaxed mt-2">{bug.description}</p>
                          <div className="mt-4 flex items-center justify-between">
                               <div className="flex items-center gap-2">
                                   <span className="text-[10px] font-mono bg-slate-800 text-slate-400 px-2 py-1 rounded">Ticket: {bug.id.substring(0,8)}</span>
                               </div>
                               <div className="flex items-center gap-2">
                                   <select 
                                       value={bug.status} 
                                       onChange={(e) => updateStatus(bug.id, e.target.value)}
                                       className="bg-slate-900 border border-slate-700/50 text-slate-300 text-xs rounded p-1.5 focus:outline-none"
                                   >
                                       <option value="Pending">Pending</option>
                                       <option value="In Progress">In Progress</option>
                                       <option value="Resolved">Resolved</option>
                                       <option value="Done">Done</option>
                                   </select>
                                   {(user?.role === 'admin' || user?.role === 'super_admin' || bug.reportedBy === user?.uid) && (
                                       <button onClick={() => deleteBug(bug.id)} className="p-1.5 text-slate-500 hover:text-red-400 transition-colors bg-slate-900 border border-slate-700/50 rounded flex items-center justify-center">
                                           <Trash2 className="w-3.5 h-3.5" />
                                       </button>
                                   )}
                               </div>
                          </div>
                      </div>
                  </div>
              ))}
              {bugs.length === 0 && <p className="text-sm text-slate-500">No issues reported. Systems nominally pure.</p>}
          </div>
      </div>
  );
}
