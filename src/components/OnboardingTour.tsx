import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';

export default function OnboardingTour() {
  const { user } = useAuth();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!user) return;
    const seen = localStorage.getItem(`onboarding-${user.uid}`);
    if (!seen) setShow(true);
  }, [user]);

  const dismiss = () => {
    if (user) localStorage.setItem(`onboarding-${user.uid}`, '1');
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#0a0c14] border border-slate-700 rounded-3xl p-8 max-w-md w-full shadow-2xl relative">
        <button onClick={dismiss} className="absolute top-4 right-4 text-slate-500 hover:text-white">
          <X size={18} />
        </button>
        <h2 className="text-xl font-bold text-white mb-2">Welcome to SM3-Flow</h2>
        <p className="text-sm text-slate-400 mb-6">
          Your organisation workspace is ready. Data is loaded directly from Supabase.
          Start by creating projects, tasks, and inviting team members from the Settings area.
        </p>
        <Button onClick={dismiss} className="w-full bg-indigo-600 hover:bg-indigo-500">
          Get Started
        </Button>
      </div>
    </div>
  );
}
