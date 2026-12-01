import React, { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, orderBy } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../contexts/AuthContext";
import { CheckCircle2, Circle, Clock, Trash2, Plus, Paperclip, Pencil, X, Check, ChevronDown, AlignLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AddTaskModal from "../components/AddTaskModal";

export default function TaskListScreen() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const location = useLocation();

  useEffect(() => {
     if (location.search.includes('taskId=')) {
         const params = new URLSearchParams(location.search);
         const newTaskId = params.get('taskId');
         if (newTaskId) {
             setExpandedId(newTaskId);
             setTimeout(() => {
                 const el = document.getElementById(`task-${newTaskId}`);
                 if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
             }, 500);
         }
     }
  }, [location.search, tasks.length]);

  useEffect(() => {
     if (!user) return;
     const q = query(collection(db, 'organizations', user!.orgCode, 'tasks'));
     const unsub = onSnapshot(q, (snap) => {
         let dbTasks = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
         if (user.role === 'employee') {
             dbTasks = dbTasks.filter((t: any) => t.assignedTo === user.uid);
         }
         dbTasks.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
         setTasks(dbTasks);
     });

     const uunsub = onSnapshot(collection(db, 'organizations', user!.orgCode, 'users'), (snap) => {
         setUsers(snap.docs.map(d => ({ uid: d.id, ...d.data() })));
     });

     return () => {
         unsub();
         uunsub();
     };
  }, [user]);

  const getAssignedName = (uid: string) => {
      if (!uid) return "Unassigned";
      if (uid === user?.uid) return "You";
      const found = users.find(u => u.uid === uid);
      return found ? found.name : "User ID: " + uid.substring(0,8);
  };

  const toggleStatus = async (task: any) => {
      if (task.status !== 'done' && !['super_admin', 'admin'].includes(user?.role as string)) {
          toast.error("Active tickets can only be edited by super admin and admin");
          return;
      }
      try {
          const newStatus = task.status === 'done' ? 'todo' : 'done';
          await updateDoc(doc(db, 'organizations', user!.orgCode, 'tasks', task.id), { status: newStatus });
      } catch(e: any) {
          toast.error(e.message);
      }
  };
  
  const deleteTask = async (id: string) => {
      const task = tasks.find(t => t.id === id);
      if (task && task.status !== 'done' && !['super_admin', 'admin'].includes(user?.role as string)) {
          toast.error("Active tickets can only be deleted by super admin and admin");
          return;
      }
      try {
          await deleteDoc(doc(db, 'organizations', user!.orgCode, 'tasks', id));
          toast.success("Task deleted");
      } catch(e: any) {
          toast.error("Permission denied");
      }
  };

  const startEdit = (t: any) => {
      setEditingId(t.id);
      setEditTitle(t.title);
  };

  const saveEdit = async (id: string) => {
      try {
          await updateDoc(doc(db, 'organizations', user!.orgCode, 'tasks', id), {
              title: editTitle
          });
          toast.success("Task updated");
          setEditingId(null);
      } catch(e: any) {
          toast.error("Failed to update task");
      }
  };

  return (
      <div className="p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
          <div className="flex justify-between items-end">
            <div>
                <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Task Overview</h1>
                <p className="text-slate-400">Complete view of your active assignments and pending deliverables.</p>
            </div>
            <Button onClick={() => setIsModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-500">
                <Plus className="w-4 h-4 mr-2" /> New Task
            </Button>
          </div>

          <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl overflow-hidden p-2">
              {tasks.length === 0 ? (
                  <p className="text-sm text-slate-500 p-8 text-center bg-slate-900/20 rounded-2xl">No tasks available.</p>
              ) : (
                  <div className="space-y-1">
                      {tasks.map((task) => {
                          const isHighlighted = location.search.includes(`taskId=${task.id}`);
                          const isExpanded = expandedId === task.id;
                          return (
                          <div 
                              key={task.id} 
                              id={`task-${task.id}`}
                              className={`flex flex-col p-4 rounded-xl transition-all cursor-pointer ${isHighlighted ? 'ring-2 ring-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.3)]' : ''} ${task.status === 'done' ? 'bg-slate-900/30 opacity-60 hover:opacity-100' : 'bg-slate-800/40 hover:bg-slate-800/60'} border border-slate-700/50`}
                              onClick={(e) => {
                                  if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('a') || (e.target as HTMLElement).closest('input')) return;
                                  setExpandedId(isExpanded ? null : task.id);
                              }}
                          >
                              <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-4 flex-1">
                                      <button onClick={() => toggleStatus(task)} className="focus:outline-none shrink-0 group">
                                          {task.status === 'done' 
                                              ? <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                                              : <Circle className="w-6 h-6 text-slate-500 group-hover:text-indigo-400 transition-colors" />
                                          }
                                      </button>
                                      <div className="flex-1 max-w-xl">
                                          {editingId === task.id ? (
                                              <div className="flex items-center gap-2">
                                                  <Input value={editTitle} onChange={e => setEditTitle(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-sm text-slate-200 font-bold" />
                                                  <button onClick={() => saveEdit(task.id)} className="text-emerald-500 hover:text-emerald-400 p-1 bg-emerald-500/10 rounded-md"><Check className="w-4 h-4" /></button>
                                                  <button onClick={() => setEditingId(null)} className="text-slate-500 hover:text-white p-1 bg-slate-800 rounded-md"><X className="w-4 h-4" /></button>
                                              </div>
                                          ) : (
                                              <div className="flex items-center gap-2">
                                                  <p className={`font-bold text-slate-200 ${task.status === 'done' && 'line-through text-slate-500'}`}>{task.title}</p>
                                                  {task.description && <AlignLeft className="w-3.5 h-3.5 text-slate-500" />}
                                              </div>
                                          )}
  
                                          <div className="flex items-center gap-3 mt-1">
                                              {task.dueDate && <span className="text-[10px] text-rose-400 flex items-center gap-1"><Clock className="w-3 h-3" /> Due {new Date(task.dueDate).toLocaleDateString()}</span>}
                                              {task.attachmentName && (
                                                  <a 
                                                      href={task.attachmentUrl} 
                                                      target="_blank" 
                                                      rel="noopener noreferrer" 
                                                      download={task.attachmentName} 
                                                      onClick={(e) => {
                                                          if (task.attachmentUrl?.startsWith('data:')) {
                                                              e.preventDefault();
                                                              e.stopPropagation();
                                                              const a = document.createElement('a');
                                                              a.href = task.attachmentUrl;
                                                              a.download = task.attachmentName || 'download';
                                                              document.body.appendChild(a);
                                                              a.click();
                                                              document.body.removeChild(a);
                                                          }
                                                      }}
                                                      className="text-[10px] text-indigo-400 hover:text-indigo-300 transition-colors flex items-center gap-1 cursor-pointer underline underline-offset-2">
                                                      <Paperclip className="w-3 h-3" /> {task.attachmentName}
                                                  </a>
                                              )}
                                          </div>
                                      </div>
                                  </div>
                                  <div className="flex items-center gap-4 shrink-0">
                                      <select 
                                          value={task.status} 
                                          disabled={task.status !== 'done' && !['super_admin', 'admin'].includes(user?.role as string)}
                                          onChange={async (e) => {
                                              if (task.status !== 'done' && !['super_admin', 'admin'].includes(user?.role as string)) {
                                                  toast.error("Active tickets can only be edited by super admin and admin");
                                                  return;
                                              }
                                              try {
                                                  await updateDoc(doc(db, 'organizations', user!.orgCode, 'tasks', task.id), { status: e.target.value, updatedAt: new Date().toISOString() });
                                                  toast.success("Progress Updated");
                                              } catch (err: any) {
                                                  toast.error("Failed to update status");
                                              }
                                          }}
                                          onClick={(e) => e.stopPropagation()}
                                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full border outline-none cursor-pointer appearance-none ${
                                              task.status === 'done' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' :
                                              task.status === 'in_progress' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' :
                                              'bg-slate-800 text-slate-400 border-slate-700'
                                          }`}
                                      >
                                          <option value="todo" className="bg-slate-900 border-none text-slate-300">TO DO</option>
                                          <option value="in_progress" className="bg-slate-900 border-none text-amber-500">IN PROGRESS</option>
                                          <option value="done" className="bg-slate-900 border-none text-emerald-500">DONE</option>
                                      </select>
                                      {['admin', 'super_admin'].includes(user?.role as string) && editingId !== task.id && (
                                          <div className="flex gap-1">
                                              <button onClick={() => startEdit(task)} className="text-slate-500 hover:text-indigo-400 p-2 shrink-0"><Pencil className="w-4 h-4" /></button>
                                              <button onClick={() => deleteTask(task.id)} className="text-slate-500 hover:text-red-400 p-2 shrink-0"><Trash2 className="w-4 h-4" /></button>
                                          </div>
                                      )}
                                      <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                  </div>
                              </div>
                              
                              {/* Expanded Content */}
                              {isExpanded && (
                                  <div className="mt-4 pt-4 border-t border-slate-800/60 text-sm ml-10 animate-in slide-in-from-top-2 duration-200">
                                      <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Task Details</p>
                                      {task.description ? (
                                          <div className="whitespace-pre-wrap text-slate-300 leading-relaxed font-medium">{task.description}</div>
                                      ) : (
                                          <p className="text-slate-500 italic">No description provided for this task.</p>
                                      )}
                                      {task.assignedTo && (
                                          <div className="mt-4 flex items-center gap-2">
                                              <span className="text-xs text-slate-500">Assigned To:</span>
                                              <span className="text-xs font-bold bg-indigo-500/10 border border-indigo-500/20 px-2 py-1 rounded text-indigo-300">{getAssignedName(task.assignedTo)}</span>
                                          </div>
                                      )}
                                  </div>
                              )}
                          </div>
                          );
                      })}
                  </div>
              )}
          </div>
          
          <AddTaskModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
      </div>
  );
}
