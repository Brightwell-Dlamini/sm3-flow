import React, { useState, useEffect } from 'react';
import { doc, updateDoc, collection, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Calendar, User as UserIcon, MessageSquare } from 'lucide-react';
import { toast } from "sonner";

interface ViewTaskModalProps {
    isOpen: boolean;
    onClose: () => void;
    task: any;
    projectOrgCode?: string;
}

export default function ViewTaskModal({ isOpen, onClose, task, projectOrgCode }: ViewTaskModalProps) {
    const { user } = useAuth();
    const [newNote, setNewNote] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [users, setUsers] = useState<any[]>([]);

    const targetOrg = projectOrgCode || user?.orgCode;
    const isCollaborator = projectOrgCode && projectOrgCode !== user?.orgCode;
    const hasEditPermission = ['super_admin', 'admin'].includes(user?.role as string) || isCollaborator;

    useEffect(() => {
        if (!user || (!isOpen && !task)) return;
        const orgToUse = projectOrgCode || user.orgCode;
        const unsub = onSnapshot(collection(db, 'organizations', orgToUse, 'users'), (snap) => {
            setUsers(snap.docs.map(d => ({ uid: d.id, ...d.data() })));
        });
        return () => unsub();
    }, [user, isOpen, task, projectOrgCode]);

    const getAssignedName = (uid: string) => {
        if (!uid) return "Unassigned";
        if (uid === user?.uid) return "You";
        const found = users.find(u => u.uid === uid);
        return found ? found.name : "User ID: " + uid.substring(0,8);
    };

    if (!isOpen || !task) return null;

    const handleAddNote = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newNote.trim()) return;
        setIsSubmitting(true);
        try {
            const currentNotes = task.notes || [];
            const noteObj = {
                text: newNote,
                authorId: user?.uid,
                authorName: user?.name,
                createdAt: new Date().toISOString()
            };
            
            const orgToUse = projectOrgCode || user!.orgCode;
            await updateDoc(doc(db, 'organizations', orgToUse, 'tasks', task.id), {
                notes: [...currentNotes, noteObj]
            });
            
            toast.success("Note added!");
            setNewNote('');
        } catch (error: any) {
            toast.error(error.message || "Failed to add note");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteNote = async (noteIndex: number) => {
        if (!hasEditPermission) {
            toast.error("Only authorized collaborators and admins can delete notes");
            return;
        }
        try {
            const newNotes = [...(task.notes || [])];
            newNotes.splice(noteIndex, 1);
            const orgToUse = projectOrgCode || user!.orgCode;
            await updateDoc(doc(db, 'organizations', orgToUse, 'tasks', task.id), { notes: newNotes });
            toast.success("Note deleted");
        } catch(e: any) {
            toast.error("Error deleting note");
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose}></div>
            <div className="bg-[#0a0c14] border border-slate-800/80 rounded-3xl w-full max-w-lg relative z-10 shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh]">
                <div className="flex justify-between items-center p-6 border-b border-slate-800/80 shrink-0">
                    <h2 className="text-xl font-bold text-white pr-4">{task.title}</h2>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800/60 transition-colors shrink-0">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 space-y-6 hide-scrollbar">
                    {task.description && (
                        <div>
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2 block">Description</label>
                            <p className="text-sm text-slate-300 bg-slate-900/50 p-4 rounded-xl border border-slate-800/50 whitespace-pre-wrap">{task.description}</p>
                        </div>
                    )}
                    
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-800/50 flex flex-col gap-1">
                             <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1"><Calendar className="w-3 h-3" /> Due Date</span>
                             <span className="text-sm text-slate-200 font-medium">{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No date'}</span>
                        </div>
                        <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-800/50 flex flex-col gap-1">
                             <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1"><UserIcon className="w-3 h-3" /> Assigned To</span>
                             <span className="text-sm text-slate-200 font-medium truncate">{getAssignedName(task.assignedTo)}</span>
                        </div>
                        <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-800/50 flex flex-col gap-1">
                             <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">Progress</span>
                             <select 
                                value={task.status} 
                                disabled={task.status !== 'done' && !hasEditPermission}
                                onChange={async (e) => {
                                    if (task.status !== 'done' && !hasEditPermission) {
                                        toast.error("Active tickets can only be edited by authorized collaborators and admins");
                                        return;
                                    }
                                    try {
                                        const orgToUse = projectOrgCode || user!.orgCode;
                                        await updateDoc(doc(db, 'organizations', orgToUse, 'tasks', task.id), { status: e.target.value, updatedAt: new Date().toISOString() });
                                        toast.success("Progress Updated");
                                    } catch(err: any) {
                                        toast.error("Failed to update: " + err.message);
                                    }
                                }}
                                className="bg-transparent border-none text-sm text-indigo-400 font-bold outline-none cursor-pointer p-0 m-0 w-full hover:text-indigo-300 disabled:opacity-50 disabled:cursor-not-allowed"
                             >
                                 <option value="todo" className="bg-slate-900">To Do</option>
                                 <option value="in_progress" className="bg-slate-900">In Progress</option>
                                 <option value="done" className="bg-slate-900">Done</option>
                             </select>
                        </div>
                    </div>

                    {task.attachmentName && (
                        <div>
                             <label className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2 block">Attachment</label>
                             <div className="flex flex-col gap-3 bg-slate-900/50 p-3 rounded-xl border border-slate-800/50">
                                 {task.attachmentName.match(/\.(jpg|jpeg|png|gif)$/i) && task.attachmentUrl ? (
                                     <div className="w-full rounded-lg overflow-hidden border border-slate-800">
                                         <img src={task.attachmentUrl} alt={task.attachmentName} className="w-full h-auto object-contain max-h-64 bg-[#05060a]" />
                                     </div>
                                 ) : null}
                                 <div className="flex items-center gap-3">
                                     <a 
                                         href={task.attachmentUrl} 
                                         download={task.attachmentName} 
                                         onClick={(e) => {
                                             if (task.attachmentUrl?.startsWith('data:')) {
                                                 e.preventDefault();
                                                 const a = document.createElement('a');
                                                 a.href = task.attachmentUrl;
                                                 a.download = task.attachmentName || 'download';
                                                 document.body.appendChild(a);
                                                 a.click();
                                                 document.body.removeChild(a);
                                             }
                                         }}
                                         className="flex-1 text-sm text-indigo-400 hover:text-indigo-300 transition-colors cursor-pointer underline underline-offset-2 break-all"
                                     >
                                         {task.attachmentName}
                                     </a>
                                     {hasEditPermission && (
                                         <button 
                                             onClick={async () => {
                                                 try {
                                                     const orgToUse = projectOrgCode || user!.orgCode;
                                                     await updateDoc(doc(db, 'organizations', orgToUse, 'tasks', task.id), {
                                                         attachmentName: null,
                                                         attachmentUrl: null
                                                     });
                                                     toast.success("Attachment removed");
                                                 } catch(e: any) {
                                                     toast.error("Failed to remove attachment");
                                                 }
                                             }} 
                                             title="Remove Attachment"
                                             className="p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400 rounded-lg transition-colors shrink-0"
                                         >
                                             <X className="w-4 h-4" />
                                         </button>
                                     )}
                                 </div>
                             </div>
                        </div>
                    )}

                    <div className="space-y-4">
                        <label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1"><MessageSquare className="w-3 h-3"/> Notes & Updates</label>
                        
                        <div className="space-y-3">
                            {(task.notes || []).map((note: any, idx: number) => (
                                <div key={idx} className="bg-slate-800/40 p-3 rounded-xl border border-slate-700/50 relative group">
                                    <div className="flex justify-between items-start mb-1">
                                        <span className="text-xs font-bold text-indigo-400">{note.authorName || 'Unknown'}</span>
                                        <span className="text-[10px] text-slate-500">{new Date(note.createdAt).toLocaleString()}</span>
                                    </div>
                                    <p className="text-sm text-slate-300 break-words">{note.text}</p>
                                    
                                    {hasEditPermission && (
                                        <button onClick={() => handleDeleteNote(idx)} className="absolute top-2 right-2 text-rose-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity rounded hover:bg-slate-700/50">
                                            <X className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            ))}
                            {(!task.notes || task.notes.length === 0) && (
                                <p className="text-sm text-slate-500 text-center py-4 italic">No notes yet.</p>
                            )}
                        </div>

                        <form onSubmit={handleAddNote} className="flex gap-2 pt-2">
                             <Input 
                                 placeholder="Add a note..." 
                                 value={newNote} 
                                 onChange={e => setNewNote(e.target.value)}
                                 className="bg-slate-900 border-slate-800 text-slate-200 text-sm"
                             />
                             <Button type="submit" disabled={isSubmitting} className="bg-indigo-600 hover:bg-indigo-500">Post</Button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
