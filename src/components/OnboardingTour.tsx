import React, { useState, useEffect } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LayoutDashboard, CheckSquare, CalendarDays, BrainCircuit, Settings, ChevronRight } from 'lucide-react';

const TOUR_STEPS = [
    {
        title: "Personalize your experience",
        content: "Help us customize your workspace.",
        isCustomization: true
    },
    {
        title: "Dashboard Overview",
        content: "Track high-level statistics and real-time updates.",
        actionIcon: <LayoutDashboard className="w-8 h-8 text-indigo-500 mb-4" />,
        actionTitle: "Your Command Center",
        actionDesc: "View pending items, recent activities, and organizational performance at a glance.",
        buttonText: "Explore Metrics"
    },
    {
        title: "Projects & Tasks",
        content: "Organize tasks via drag-and-drop and track progress.",
        actionIcon: <CheckSquare className="w-8 h-8 text-emerald-500 mb-4" />,
        actionTitle: "Stay Organized",
        actionDesc: "Create Kanban boards, assign tickets, and set deadlines effortlessly.",
        buttonText: "Create a Task"
    },
    {
        title: "Milestones & Timeline",
        content: "Track larger goals and schedule them accurately.",
        actionIcon: <CalendarDays className="w-8 h-8 text-rose-500 mb-4" />,
        actionTitle: "Strategic Planning",
        actionDesc: "Use the Optimizer to generate roadmaps and hit every single deadline.",
        buttonText: "View Timeline"
    },
    {
        title: "AI Business Engine",
        content: "Ask questions about your data to gain insights instantly.",
        actionIcon: <BrainCircuit className="w-8 h-8 text-blue-500 mb-4" />,
        actionTitle: "Decision Intelligence",
        actionDesc: "Leverage SM3-Flow AI to analyze trends, suggest actions, and draft content.",
        buttonText: "Ask AI"
    },
    {
        title: "Settings & Setup",
        content: "Admins can configure Themes, Logos, and Localization here.",
        actionIcon: <Settings className="w-8 h-8 text-slate-700 mb-4" />,
        actionTitle: "Make it Yours",
        actionDesc: "Set your currency, manage team permissions, and unify your workspace.",
        buttonText: "Configure Workspace"
    }
];

export default function OnboardingTour() {
    const { user } = useAuth();
    const [isVisible, setIsVisible] = useState(false);
    const [step, setStep] = useState(0);

    // Customization state
    const [preferredName, setPreferredName] = useState("");
    const [language, setLanguage] = useState("English");
    const [description, setDescription] = useState("Working professional");

    useEffect(() => {
        if (!user) return;
        setPreferredName(user.name?.split(' ')[0] || "");
        const checkTourStatus = async () => {
            try {
                const userDoc = await getDoc(doc(db, 'organizations', user.orgCode, 'users', user.uid));
                if (userDoc.exists()) {
                    const data = userDoc.data();
                    if (!data.hasSeenTour) {
                        setIsVisible(true);
                    }
                }
            } catch (err: any) {
                console.error("Failed to fetch tour status:", err);
            }
        };
        checkTourStatus();
    }, [user]);

    const handleNext = async () => {
        if (TOUR_STEPS[step].isCustomization && user) {
            try {
                if (preferredName) {
                    await updateDoc(doc(db, 'organizations', user.orgCode, 'users', user.uid), {
                        name: preferredName,
                        preferredLanguage: language,
                        personDescription: description
                    });
                }
            } catch (e) {
                console.error(e);
            }
        }
        setStep(s => s + 1);
    };

    const completeTour = async () => {
        setIsVisible(false);
        if (user) {
            try {
                await updateDoc(doc(db, 'organizations', user.orgCode, 'users', user.uid), {
                    hasSeenTour: true
                });
            } catch (e) {}
        }
    };

    if (!isVisible) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className={`bg-[#151515] border border-slate-800 shadow-2xl shadow-black/80 w-full max-w-xl min-h-[550px] rounded-3xl p-6 relative flex flex-col justify-between`}>
                
                {TOUR_STEPS[step].isCustomization ? (
                    <div className="flex-1 flex flex-col mt-4">
                         <h2 className="text-2xl font-bold text-center text-white mb-2">Hey {user?.name?.split(' ')[0]}, let's personalize your experience</h2>
                         <p className="text-center text-slate-400 text-sm mb-8">Help us customize SM3-Flow for you</p>

                         <div className="space-y-5 flex-1 max-w-sm mx-auto w-full">
                              <div className="space-y-2">
                                  <label className="text-xs font-bold text-slate-300">What would you like us to call you?</label>
                                  <Input value={preferredName} onChange={e => setPreferredName(e.target.value)} className="bg-[#1c1c1c] border-slate-800 text-slate-200 h-10 px-4" />
                              </div>
                              <div className="space-y-2">
                                  <label className="text-xs font-bold text-slate-300">Language</label>
                                  <select value={language} onChange={e => setLanguage(e.target.value)} className="w-full bg-[#1c1c1c] border border-slate-800 text-sm text-slate-200 focus-visible:ring-indigo-500 p-2.5 px-4 rounded-xl outline-none appearance-none">
                                      <option value="English">us English</option>
                                      <option value="Spanish">es Spanish</option>
                                      <option value="French">fr French</option>
                                  </select>
                              </div>
                              <div className="space-y-2">
                                  <label className="text-xs font-bold text-slate-300">What describes you best?</label>
                                  <select value={description} onChange={e => setDescription(e.target.value)} className="w-full bg-[#1c1c1c] border border-slate-800 text-sm text-slate-200 focus-visible:ring-indigo-500 p-2.5 px-4 rounded-xl outline-none appearance-none">
                                      <option value="Working professional">💼 Working professional</option>
                                      <option value="Business Owner">🏢 Business Owner</option>
                                      <option value="Freelancer">🎨 Freelancer</option>
                                  </select>
                              </div>
                         </div>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col mt-4">
                        <h2 className="text-2xl font-bold text-center text-white mb-2">{TOUR_STEPS[step].title}</h2>
                        <p className="text-center text-slate-400 text-sm mb-8">{TOUR_STEPS[step].content}</p>
                        
                        <div className="bg-white rounded-3xl p-8 text-black flex-1 flex flex-col shadow-inner justify-center items-center text-center">
                              {TOUR_STEPS[step].actionIcon}
                              <h3 className="text-xl font-bold mb-2">{TOUR_STEPS[step].actionTitle}</h3>
                              <p className="text-slate-500 text-sm max-w-sm mb-8">{TOUR_STEPS[step].actionDesc}</p>
                              
                              <div className="mt-auto w-full flex justify-center">
                                  <div className="px-6 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-sm font-semibold text-slate-500 flex items-center gap-2 cursor-default">
                                      {TOUR_STEPS[step].buttonText} <ChevronRight className="w-4 h-4" />
                                  </div>
                              </div>
                        </div>
                    </div>
                )}

                <div className="flex items-center mt-8 justify-between max-w-xl mx-auto w-full relative">
                    <div className="w-20">
                        {step > 0 && (
                            <button onClick={() => setStep(s => s - 1)} className="text-slate-400 hover:text-white transition-colors text-sm font-semibold pl-2">
                                Back
                            </button>
                        )}
                    </div>
                    
                    <div className="flex gap-1.5 absolute left-1/2 -translate-x-1/2">
                        {TOUR_STEPS.map((_, i) => (
                            <div key={i} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-6 bg-white' : 'w-1.5 bg-slate-700'}`} />
                        ))}
                    </div>
                    
                    <div className="w-28 text-right flex justify-end">
                        {step < TOUR_STEPS.length - 1 ? (
                            <Button onClick={handleNext} className="bg-white hover:bg-slate-200 text-black font-semibold rounded-full px-6 transition-all">
                                Continue
                            </Button>
                        ) : (
                            <Button onClick={completeTour} className="bg-white hover:bg-slate-200 text-black font-semibold rounded-full px-6 transition-all">
                                Get Started
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
