import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Paperclip, Calendar, User as UserIcon } from 'lucide-react';
import { toast } from "sonner";

interface AddTaskModalProps {
    isOpen: boolean;
    onClose: () => void;
    projectId?: string;
    projectOrgCode?: string;
}

export default function AddTaskModal({ isOpen, onClose, projectId = 'default-project', projectOrgCode }: AddTaskModalProps) {
    const { user } = useAuth();
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [assignedTo, setAssignedTo] = useState('');
    const [dueDate, setDueDate] = useState('');
    const [fileName, setFileName] = useState('');
    const [fileUrl, setFileUrl] = useState('');
    const [users, setUsers] = useState<any[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        const fetchUsers = async () => {
             const targetOrg = projectOrgCode || user!.orgCode;
             const q = query(collection(db, 'organizations', targetOrg, 'users'));
             const snap = await getDocs(q);
             setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
        };
        fetchUsers();
    }, [isOpen, projectOrgCode]);

    if (!isOpen) return null;

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 1024 * 1024) { // 1MB limit for firestore
                 toast.error("File is too large. Max 1MB allowed.");
                 return;
            }
            setFileName(file.name);
            const reader = new FileReader();
            reader.onloadend = () => {
                setFileUrl(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const clearFile = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setFileName('');
        setFileUrl('');
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const targetOrg = projectOrgCode || user!.orgCode;
            const docRef = await addDoc(collection(db, 'organizations', targetOrg, 'tasks'), {
                title,
                description,
                assignedTo: assignedTo || user?.uid,
                projectId,
                dueDate: dueDate || new Date().toISOString(),
                attachmentName: fileName || null,
                attachmentUrl: fileUrl || null,
                status: 'todo',
                createdAt: new Date().toISOString()
            });

            if (assignedTo && assignedTo !== user?.uid) {
                await addDoc(collection(db, 'organizations', targetOrg, 'notifications'), {
                    userId: assignedTo,
                    title: "New Task Assigned",
                    message: `You were assigned: ${title}`,
                    read: false,
                    link: "/tasks?taskId=" + docRef.id,
                    createdAt: new Date().toISOString()
                });
            }

            toast.success("Task created and assigned successfully!");
            onClose();
            // Reset form
            setTitle('');
            setDescription('');
            setAssignedTo('');
            setDueDate('');
            setFileName('');
        } catch (error: any) {
            toast.error(error.message || "Failed to create task");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose}></div>
            <div className="bg-[#0a0c14] border border-slate-800/80 rounded-3xl w-full max-w-lg relative z-10 shadow-2xl animate-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center p-6 border-b border-slate-800/80">
                    <h2 className="text-xl font-bold text-white">Create New Task</h2>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800/60 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    <div className="space-y-2">
                         <label className="text-xs font-bold uppercase tracking-widest text-slate-500">Task Title</label>
                         <Input 
                             required
                             value={title} 
                             onChange={e => setTitle(e.target.value)} 
                             className="bg-slate-900 border-slate-800 focus-visible:ring-indigo-500 text-white" 
                             placeholder="e.g. Design responsive layout"
                         />
                    </div>
                    <div className="space-y-2">
                         <label className="text-xs font-bold uppercase tracking-widest text-slate-500">Description</label>
                         <textarea 
                             value={description} 
                             onChange={e => setDescription(e.target.value)} 
                             className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 min-h-[80px]" 
                             placeholder="Add more details about this task..."
                         />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1"><UserIcon className="w-3 h-3"/> Assignee</label>
                            <select 
                                value={assignedTo} 
                                onChange={e => setAssignedTo(e.target.value)} 
                                className="w-full bg-slate-900 border border-slate-800 text-sm text-slate-200 focus-visible:ring-indigo-500 p-3 rounded-xl outline-none"
                            >
                                <option value="">Select Team Member</option>
                                {users.map(u => (
                                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1"><Calendar className="w-3 h-3"/> Due Date</label>
                            <Input 
                                type="date"
                                required
                                value={dueDate} 
                                onChange={e => setDueDate(e.target.value)} 
                                className="bg-slate-900 border-slate-800 text-slate-300 w-full" 
                            />
                        </div>
                    </div>

                     <div className="space-y-2">
                         <label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1"><Paperclip className="w-3 h-3"/> Attachments (PDF, JPEG, PNG)</label>
                         <div className="w-full bg-slate-900 border-2 border-dashed border-slate-800 hover:border-slate-700/80 transition-colors rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer relative overflow-hidden">
                             <input 
                                 type="file" 
                                 accept=".pdf, .jpg, .jpeg, .png" 
                                 onChange={handleFileChange}
                                 className="absolute inset-0 opacity-0 cursor-pointer"
                             />
                             {fileName ? (
                                 <div className="flex items-center gap-2 relative z-10 w-full justify-center">
                                     <span className="text-sm font-medium text-emerald-400 truncate max-w-[80%]">{fileName}</span>
                                     <button onClick={clearFile} className="p-1 rounded-full hover:bg-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"><X className="w-4 h-4" /></button>
                                 </div>
                             ) : (
                                 <span className="text-xs font-medium text-slate-400">Click to upload file (Max 1MB)</span>
                             )}
                         </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-800/80">
                        <Button type="button" variant="ghost" onClick={onClose} className="hover:bg-slate-800 text-slate-300">Cancel</Button>
                        <Button type="submit" disabled={isSubmitting} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold">
                            {isSubmitting ? "Creating..." : "Create Task"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
