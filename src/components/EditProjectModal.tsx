import React, { useState, useEffect } from 'react';
import { doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Calendar, Trash2 } from 'lucide-react';
import { toast } from "sonner";

interface EditProjectModalProps {
    isOpen: boolean;
    onClose: () => void;
    project: any;
    projectOrgCode?: string;
    onProjectDeleted?: () => void;
}

export default function EditProjectModal({ isOpen, onClose, project, projectOrgCode, onProjectDeleted }: EditProjectModalProps) {
    const { user } = useAuth();
    const [title, setTitle] = useState('');
    const [budget, setBudget] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [status, setStatus] = useState('active');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (project) {
            setTitle(project.title || '');
            setBudget(project.budget?.toString() || '');
            setStartDate(project.startDate || '');
            setEndDate(project.endDate || '');
            setStatus(project.status || 'active');
        }
    }, [project]);

    if (!isOpen || !project) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const targetOrg = projectOrgCode || user!.orgCode;
            const projectRef = doc(db, 'organizations', targetOrg, 'projects', project.id);
            await updateDoc(projectRef, {
                title,
                budget: parseFloat(budget) || 0,
                startDate: startDate || new Date().toISOString(),
                endDate: endDate || null,
                status: status
            });

            toast.success("Project updated successfully!");
            onClose();
        } catch (error: any) {
            toast.error(error.message || "Failed to update project");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!window.confirm(`Are you sure you want to delete "${project.title}"? This action cannot be undone.`)) {
            return;
        }
        setIsSubmitting(true);
        try {
            const targetOrg = projectOrgCode || user!.orgCode;
            const projectRef = doc(db, 'organizations', targetOrg, 'projects', project.id);
            await deleteDoc(projectRef);
            toast.success("Project deleted successfully");
            onClose();
            if (onProjectDeleted) {
                onProjectDeleted();
            }
        } catch (error: any) {
            toast.error(error.message || "Failed to delete project");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose}></div>
            <div className="bg-[#0a0c14] border border-slate-800/80 rounded-3xl w-full max-w-lg relative z-10 shadow-2xl animate-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center p-6 border-b border-slate-800/80">
                    <h2 className="text-xl font-bold text-white">Edit Project Details</h2>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800/60 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    <div className="space-y-2">
                         <label className="text-xs font-bold uppercase tracking-widest text-slate-500">Project Title</label>
                         <Input 
                             required
                             value={title} 
                             onChange={e => setTitle(e.target.value)} 
                             className="bg-slate-900 border-slate-800 focus-visible:ring-indigo-500 text-white" 
                             placeholder="e.g. Website Overhaul Q3"
                         />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                             <label className="text-xs font-bold uppercase tracking-widest text-slate-500">Budget ($)</label>
                             <Input 
                                 type="number"
                                 value={budget} 
                                 onChange={e => setBudget(e.target.value)} 
                                 className="bg-slate-900 border-slate-800 focus-visible:ring-indigo-500 text-white" 
                                 placeholder="0.00"
                             />
                        </div>
                        <div className="space-y-2">
                             <label className="text-xs font-bold uppercase tracking-widest text-slate-500">Status</label>
                             <select
                                 value={status}
                                 onChange={e => setStatus(e.target.value)}
                                 className="w-full h-10 px-3 py-2 bg-slate-900 border border-slate-800 rounded-md text-sm text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                             >
                                 <option value="active">Active</option>
                                 <option value="completed">Completed</option>
                                 <option value="on_hold">On Hold</option>
                             </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1"><Calendar className="w-3 h-3"/> Start Date</label>
                            <Input 
                                type="date"
                                required
                                value={startDate} 
                                onChange={e => setStartDate(e.target.value)} 
                                className="bg-slate-900 border-slate-800 text-slate-300 w-full" 
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1"><Calendar className="w-3 h-3"/> End Date</label>
                            <Input 
                                type="date"
                                value={endDate} 
                                onChange={e => setEndDate(e.target.value)} 
                                className="bg-slate-900 border-slate-800 text-slate-300 w-full" 
                            />
                        </div>
                    </div>

                    <div className="flex justify-between items-center pt-4 border-t border-slate-800/80">
                        <Button 
                            type="button" 
                            variant="destructive" 
                            onClick={handleDelete}
                            disabled={isSubmitting}
                            className="bg-rose-950/40 hover:bg-rose-900/60 text-rose-400 border border-rose-900/50"
                        >
                            <Trash2 className="w-4 h-4 mr-2" /> Delete
                        </Button>
                        <div className="flex gap-3">
                            <Button type="button" variant="ghost" onClick={onClose} className="hover:bg-slate-800 text-slate-300">Cancel</Button>
                            <Button type="submit" disabled={isSubmitting} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold">
                                {isSubmitting ? "Saving..." : "Save Changes"}
                            </Button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
}
