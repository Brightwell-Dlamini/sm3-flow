import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { X, Target, Clock } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Link } from 'react-router';

export default function TaskPopup() {
    const { user } = useAuth();
    const [tasks, setTasks] = useState<any[]>([]);
    const [isVisible, setIsVisible] = useState(false);
    const [hasChecked, setHasChecked] = useState(false);

    useEffect(() => {
        if (!user || user.role === 'admin' || hasChecked) return;
        
        const q = query(
            collection(db, 'organizations', user!.orgCode, 'tasks'),
            where('assignedTo', '==', user.uid),
            where('status', 'in', ['todo', 'in_progress'])
        );
        
        const unsub = onSnapshot(q, (snap) => {
            const t = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
            if (t.length > 0 && !hasChecked) {
                setTasks(t);
                setIsVisible(true);
                setHasChecked(true); // only show once per login session
            }
        }, (err) => console.log("Task Snapshot Error:", err));

        return () => unsub();
    }, [user, hasChecked]);

    if (!isVisible || tasks.length === 0) return null;

    return (
        <div className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-bottom-5 duration-500 max-w-sm w-full">
            <div className="bg-[#0a0c14] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden relative">
                <div className="p-4 border-b border-slate-800/80 flex items-center justify-between bg-indigo-600/10">
                    <div className="flex items-center gap-2">
                        <Target className="w-5 h-5 text-indigo-400" />
                        <h3 className="font-bold text-white">Your Assigned Tasks</h3>
                    </div>
                    <button onClick={() => setIsVisible(false)} className="text-slate-400 hover:text-white transition-colors">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="p-4 max-h-60 overflow-y-auto space-y-3 hide-scrollbar">
                     {tasks.map(task => (
                         <div key={task.id} className="bg-slate-800/40 border border-slate-700/50 p-3 rounded-xl flex justify-between items-start">
                             <div>
                                 <p className="text-sm font-bold text-slate-200">{task.title}</p>
                                 <div className="flex items-center gap-1 mt-1">
                                     <Clock className="w-3 h-3 text-slate-500" />
                                     <span className="text-[10px] uppercase font-bold text-slate-500">{task.status.replace('_', ' ')}</span>
                                 </div>
                             </div>
                         </div>
                     ))}
                </div>
                <div className="p-4 bg-slate-900/40 border-t border-slate-800/80 flex justify-end gap-3">
                     <Button variant="ghost" onClick={() => setIsVisible(false)} className="text-slate-400 hover:text-white">Dismiss</Button>
                     <Link to="/projects">
                         <Button onClick={() => setIsVisible(false)} className="bg-indigo-600 hover:bg-indigo-500">Go to Projects</Button>
                     </Link>
                </div>
            </div>
        </div>
    );
}
