import React from 'react';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';

interface Props {
  task: any;
  onClose: () => void;
}

export default function ViewTaskModal({ task, onClose }: Props) {
  if (!task) return null;
  return (
    <div className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#0a0c14] border border-slate-700 rounded-3xl p-6 max-w-lg w-full shadow-2xl relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-500 hover:text-white">
          <X size={18} />
        </button>
        <h2 className="text-lg font-bold text-white mb-2">{task.title}</h2>
        <p className="text-sm text-slate-400 mb-4">{task.description || 'No description'}</p>
        <div className="flex gap-3 text-xs text-slate-500">
          <span className="capitalize">Status: {task.status?.replace('_', ' ')}</span>
          {task.due_date && <span>Due: {new Date(task.due_date).toLocaleDateString()}</span>}
        </div>
        <div className="mt-6 flex justify-end">
          <Button variant="outline" onClick={onClose} className="border-slate-700">Close</Button>
        </div>
      </div>
    </div>
  );
}
