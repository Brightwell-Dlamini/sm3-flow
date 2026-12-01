import React, { useState } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Paperclip, Calendar } from 'lucide-react';
import { toast } from "sonner";

export default function AddProjectModal({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
    const { user } = useAuth();
    const [title, setTitle] = useState('');
    const [budget, setBudget] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [fileName, setFileName] = useState('');
    const [fileUrl, setFileUrl] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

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
            await addDoc(collection(db, 'organizations', user!.orgCode, 'projects'), {
                title,
                status: 'active',
                budget: parseFloat(budget) || 0,
                progress: 0,
                ownerId: user?.uid,
                startDate: startDate || new Date().toISOString(),
                endDate: endDate || null,
                attachmentName: fileName || null,
                attachmentUrl: fileUrl || null,
                createdAt: new Date().toISOString()
            });

            toast.success("Project created successfully!");
            onClose();
            setTitle('');
            setBudget('');
            setStartDate('');
            setEndDate('');
            setFileName('');
        } catch (error: any) {
            toast.error(error.message || "Failed to create project");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose}></div>
            <div className="bg-[#0a0c14] border border-slate-800/80 rounded-3xl w-full max-w-lg relative z-10 shadow-2xl animate-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center p-6 border-b border-slate-800/80">
                    <h2 className="text-xl font-bold text-white">Create New Project</h2>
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

                    <div className="space-y-2">
                         <label className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1"><Paperclip className="w-3 h-3"/> Planning Doc / Brief</label>
                         <div className="w-full bg-slate-900 border-2 border-dashed border-slate-800 hover:border-slate-700/80 transition-colors rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer relative overflow-hidden">
                             <input 
                                 type="file" 
                                 accept=".pdf, .jpg, .jpeg, .png, .docx" 
                                 onChange={handleFileChange}
                                 className="absolute inset-0 opacity-0 cursor-pointer"
                             />
                             {fileName ? (
                                 <div className="flex items-center gap-2 relative z-10 w-full justify-center">
                                     <span className="text-sm font-medium text-emerald-400 truncate max-w-[80%]">{fileName}</span>
                                     <button onClick={clearFile} className="p-1 rounded-full hover:bg-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"><X className="w-4 h-4" /></button>
                                 </div>
                             ) : (
                                 <span className="text-xs font-medium text-slate-400">Click to upload spec doc (Max 1MB)</span>
                             )}
                         </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-800/80">
                        <Button type="button" variant="ghost" onClick={onClose} className="hover:bg-slate-800 text-slate-300">Cancel</Button>
                        <Button type="submit" disabled={isSubmitting} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold">
                            {isSubmitting ? "Creating..." : "Create Project"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
