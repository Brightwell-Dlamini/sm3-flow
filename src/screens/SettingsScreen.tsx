import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Settings, Save, Globe, Palette, CreditCard, User as UserIcon, Database, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import { doc, updateDoc, collection, addDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { sendPasswordResetEmail } from "firebase/auth";

export default function SettingsScreen() {
    const { user } = useAuth();
    const [settings, setSettings] = useState({
        currency: 'USD ($)',
        theme: 'dark',
        localization: 'English (US)',
        vatRate: '20',
        logoURL: '',
        orgName: ''
    });
    const [profile, setProfile] = useState({
        name: user?.name || '',
        photoURL: user?.photoURL || ''
    });

    useEffect(() => {
        if (!user) return;
        // Load settings
        const fetchSettings = async () => {
             try {
                 const { doc, getDoc } = await import('firebase/firestore');
                 const docSnap = await getDoc(doc(db, 'organizations', user!.orgCode, 'settings', "app"));
                 if (docSnap.exists()) {
                     const data = docSnap.data();
                     if (data.theme) {
                         setSettings(s => ({ ...s, theme: data.theme, logoURL: data.logoURL || '', orgName: data.orgName || '', currency: data.currency || 'USD ($)' }));
                         document.documentElement.setAttribute('data-theme', data.theme);
                     }
                 } else {
                     const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
                     setSettings(s => ({ ...s, theme: currentTheme }));
                 }
             } catch (err: any) {
                 console.error("Failed to load settings:", err);
             }
        };
        fetchSettings();
    }, []);

    const handleRemovePhoto = async () => {
        setProfile(p => ({ ...p, photoURL: '' }));
        if (user?.uid) {
            try {
                const { updateDoc } = await import('firebase/firestore');
                await updateDoc(doc(db, 'organizations', user!.orgCode, 'users', user.uid), {
                    photoURL: ''
                });
                toast.success("Profile photo removed");
            } catch (e: any) {
                toast.error("Failed to remove profile photo: " + e.message);
            }
        }
    };

    const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            // Compress Image on frontend to ensure it stays well under the 1MB Firestore string limit.
            const reader = new FileReader();
            reader.onloadend = async () => {
                const img = new Image();
                img.src = reader.result as string;
                img.onload = async () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;
                    const max_size = 300; // Small profile size
                    if (width > height) {
                        if (width > max_size) {
                            height *= max_size / width;
                            width = max_size;
                        }
                    } else {
                        if (height > max_size) {
                            width *= max_size / height;
                            height = max_size;
                        }
                    }
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx?.drawImage(img, 0, 0, width, height);
                    const newPhotoURL = canvas.toDataURL('image/jpeg', 0.8);
                    
                    setProfile(p => ({ ...p, photoURL: newPhotoURL }));
                    
                    if (user?.uid) {
                        try {
                            const { updateDoc } = await import('firebase/firestore');
                            await updateDoc(doc(db, 'organizations', user!.orgCode, 'users', user.uid), {
                                photoURL: newPhotoURL
                            });
                            toast.success("Profile photo updated");
                        } catch (e: any) {
                            toast.error("Failed to save profile photo: " + e.message);
                        }
                    }
                };
            };
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveLogo = async () => {
        setSettings(s => ({ ...s, logoURL: '' }));
        if (['admin', 'super_admin'].includes(user?.role as string)) {
            try {
                const { setDoc } = await import('firebase/firestore');
                await setDoc(doc(db, 'organizations', user!.orgCode, 'settings', 'app'), {
                    logoURL: ''
                }, { merge: true });
                toast.success("Logo removed");
            } catch (e: any) {
                toast.error("Failed to remove logo: " + e.message);
            }
        }
    };

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            // Compress Image on frontend to ensure it stays well under the 1MB Firestore string limit.
            const reader = new FileReader();
            reader.onloadend = async () => {
                const img = new Image();
                img.src = reader.result as string;
                img.onload = async () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;
                    const max_size = 300; // Small logo size
                    if (width > height) {
                        if (width > max_size) {
                            height *= max_size / width;
                            width = max_size;
                        }
                    } else {
                        if (height > max_size) {
                            width *= max_size / height;
                            height = max_size;
                        }
                    }
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx?.drawImage(img, 0, 0, width, height);
                    const newLogoURL = canvas.toDataURL('image/jpeg', 0.8);
                    
                    setSettings(s => ({ ...s, logoURL: newLogoURL }));
                    
                    if (user?.role === 'admin') {
                        try {
                            const { setDoc } = await import('firebase/firestore');
                            await setDoc(doc(db, 'organizations', user!.orgCode, 'settings', 'app'), {
                                logoURL: newLogoURL
                            }, { merge: true });
                            toast.success("Logo updated successfully");
                        } catch (e: any) {
                            toast.error("Failed to save logo automatically: " + e.message);
                        }
                    }
                };
            };
            reader.readAsDataURL(file);
        }
    };

    const handleNameSave = async () => {
        if (profile.name !== user?.name && user?.uid) {
            try {
                const { updateDoc } = await import('firebase/firestore');
                await updateDoc(doc(db, 'organizations', user.orgCode, 'users', user.uid), {
                    name: profile.name
                });
                toast.success("Display name updated");
            } catch (e: any) {
                toast.error("Failed to save name: " + e.message);
            }
        }
    };

    const handleThemeChange = async (newTheme: string) => {
        setSettings({...settings, theme: newTheme});
        document.documentElement.setAttribute('data-theme', newTheme);
        document.documentElement.className = newTheme !== 'dark' ? `theme-${newTheme}` : '';
        
        if (user?.role === 'admin') {
             try {
                 const { setDoc } = await import('firebase/firestore');
                 await setDoc(doc(db, 'organizations', user!.orgCode, 'settings', 'app'), {
                     theme: newTheme
                 }, { merge: true });
             } catch(e) {
                 console.log(e);
             }
        }
    };

    const handleSave = async () => {
        try {
            const { setDoc } = await import('firebase/firestore');
            if (user?.uid) {
               await updateDoc(doc(db, 'organizations', user.orgCode, 'users', user.uid), {
                   name: profile.name,
                   photoURL: profile.photoURL
               });
            }
            if (user?.role === 'admin') {
                await setDoc(doc(db, 'organizations', user!.orgCode, 'settings', 'app'), {
                    theme: settings.theme,
                    logoURL: settings.logoURL,
                    orgName: settings.orgName,
                    currency: settings.currency
                }, { merge: true });
            }
            toast.success("System configurations saved successfully. Reload to see profile changes.");
        } catch (err: any) {
            toast.error("Failed to save changes: " + err.message);
        }
    };

    const generateMockData = async () => {
        try {
            const projectRef = await addDoc(collection(db, 'organizations', user!.orgCode, 'projects'), {
                title: "Mock Website Redesign",
                progress: 50,
                ownerId: user?.uid,
                status: "active",
                createdAt: new Date().toISOString()
            });

            const customerRef = await addDoc(collection(db, 'organizations', user!.orgCode, 'customers'), {
                name: "Mock Client Inc",
                email: "mock@example.com",
                company: "Mock Inc",
                salesStage: "lead",
                ownerId: user?.uid,
                createdAt: new Date().toISOString()
            });

            await addDoc(collection(db, 'organizations', user!.orgCode, 'invoices'), {
                customerId: customerRef.id,
                amount: 3500,
                status: "paid",
                createdAt: new Date().toISOString()
            });

            await addDoc(collection(db, 'organizations', user!.orgCode, 'tasks'), {
                title: "Mock Task: Set up Design System",
                projectId: projectRef.id,
                assignedTo: user?.uid,
                status: "todo",
                createdAt: new Date().toISOString()
            });

            await addDoc(collection(db, 'organizations', user!.orgCode, 'notifications'), {
                userId: user?.uid,
                title: "Welcome to SM3-Flow v2",
                message: "Your profile has been successfully migrated to the production cluster.",
                read: false,
                link: "/",
                createdAt: new Date().toISOString()
            });
            await addDoc(collection(db, 'organizations', user!.orgCode, 'notifications'), {
                userId: user?.uid,
                title: "Task Assigned",
                message: "You have been assigned to 'Mock Task: Set up Design System'",
                read: false,
                link: "/tasks",
                createdAt: new Date().toISOString()
            });
            toast.success("Mock data seeded successfully for testing!");
        } catch(e: any) {
            toast.error("Error seeding data: " + e.message);
            console.error(e);
        }
    };

    return (
        <div className="p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
            <div>
                 <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">System Settings</h1>
                 <p className="text-slate-400">Admin configuration for localization, taxes, branding, and user profile.</p>
            </div>

            <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl overflow-hidden">
                <div className="p-6 border-b border-slate-800/60 flex items-center gap-3">
                     <UserIcon className="w-5 h-5 text-blue-400" />
                     <h2 className="text-lg font-bold text-white">My Profile</h2>
                </div>
                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Display Name</label>
                            <Input 
                                type="text" 
                                value={profile.name} 
                                onChange={e => setProfile({...profile, name: e.target.value})} 
                                onBlur={handleNameSave}
                                className="bg-slate-900 border-slate-800/60 text-slate-200" 
                            />
                        </div>
                        <div className="space-y-2 border-t border-slate-800/60 pt-4">
                             <label className="text-[10px] font-bold text-slate-500 uppercase">Account Security</label>
                             <div className="flex items-center justify-between">
                                 <span className="text-sm text-slate-300">Change Password</span>
                                 <Button variant="outline" size="sm" className="bg-slate-800/40 border-slate-700/50 text-slate-300 hover:text-white" onClick={async () => {
                                      if(user?.email) {
                                           try {
                                               await sendPasswordResetEmail(auth, user.email);
                                               toast.success('Password reset link sent to your email.');
                                           } catch(e: any) {
                                               toast.error('Failed to send reset link.');
                                           }
                                      }
                                 }}>Send Reset Link</Button>
                             </div>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Profile Photo (Max 1MB)</label>
                        <div className="flex items-center gap-4">
                            {profile.photoURL && (
                                <div className="relative group">
                                    <img src={profile.photoURL} alt="Profile preview" className="w-10 h-10 rounded-full object-cover shrink-0" />
                                    <button onClick={handleRemovePhoto} className="absolute inset-0 bg-black/50 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                        <X className="w-4 h-4"/>
                                    </button>
                                </div>
                            )}
                            <input 
                                 type="file" 
                                 accept="image/*"
                                 onChange={handlePhotoUpload} 
                                 className="block w-full text-sm text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-600/10 file:text-indigo-400 hover:file:bg-indigo-600/20 transition-colors" 
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl overflow-hidden">
                <div className="p-6 border-b border-slate-800/60 flex items-center gap-3">
                     <Palette className="w-5 h-5 text-purple-400" />
                     <h2 className="text-lg font-bold text-white">Branding & Theme</h2>
                </div>
                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                    {user?.role === 'admin' && (
                        <>
                            <div className="space-y-2">
                                <label className="text-[10px] font-bold text-slate-500 uppercase">Organization Name</label>
                                <Input 
                                     type="text" 
                                     value={settings.orgName} 
                                     onChange={e => setSettings({...settings, orgName: e.target.value})} 
                                     placeholder="e.g. Acme Corp"
                                     className="bg-slate-900 border-slate-800/60 text-slate-200" 
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-bold text-slate-500 uppercase">System Currency</label>
                                <select 
                                    value={settings.currency} 
                                    onChange={e => setSettings({...settings, currency: e.target.value})} 
                                    className="w-full bg-slate-900 border border-slate-800/60 text-sm text-slate-200 focus-visible:ring-indigo-500 p-3 rounded-xl outline-none"
                                >
                                    <option value="USD ($)">USD ($)</option>
                                    <option value="EUR (€)">EUR (€)</option>
                                    <option value="GBP (£)">GBP (£)</option>
                                    <option value="JPY (¥)">JPY (¥)</option>
                                    <option value="ZAR (R)">ZAR (R)</option>
                                    <option value="SZL (E)">SZL (E)</option>
                                </select>
                            </div>
                        </>
                    )}
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">UI Theme</label>
                        <select 
                            value={settings.theme} 
                            onChange={e => handleThemeChange(e.target.value)} 
                            className="w-full bg-slate-900 border border-slate-800/60 text-sm text-slate-200 focus-visible:ring-indigo-500 p-3 rounded-xl outline-none"
                        >
                            <option value="dark">Dark Mode (Default)</option>
                            <option value="light">Light Mode</option>
                            <option value="midnight">Midnight Blue</option>
                            <option value="cyber">Cyberpunk</option>
                            <option value="rose">Rose Gold</option>
                            <option value="emerald">Emerald</option>
                            <option value="ocean">Ocean</option>
                            <option value="sunset">Sunset</option>
                        </select>
                    </div>
                    {user?.role === 'admin' && (
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold text-slate-500 uppercase">Company Logo (Admin Only)</label>
                            <div className="flex items-center gap-4">
                                {settings.logoURL && (
                                    <div className="relative group">
                                        <img src={settings.logoURL} alt="Logo preview" className="w-10 h-10 rounded-lg object-cover shrink-0" />
                                        <button onClick={handleRemoveLogo} className="absolute inset-0 bg-black/50 text-white rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                            <X className="w-4 h-4"/>
                                        </button>
                                    </div>
                                )}
                                <input 
                                     type="file" 
                                     accept="image/*"
                                     onChange={handleLogoUpload} 
                                     className="block w-full text-sm text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-purple-600/10 file:text-purple-400 hover:file:bg-purple-600/20 transition-colors" 
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl overflow-hidden flex justify-between items-center p-6">
               <div className="flex items-center gap-3">
                   <Database className="w-5 h-5 text-amber-500" />
                   <div>
                       <h2 className="text-lg font-bold text-white leading-none mb-1">Seed Mock Data</h2>
                       <p className="text-xs text-slate-500">Inject 10 tasks, 5 projects, and 5 invoices for testing.</p>
                   </div>
               </div>
               <Button onClick={generateMockData} variant="outline" className="bg-slate-900 hover:bg-slate-800 border-slate-700/50">Generate</Button>
            </div>

            <div className="flex justify-end pt-4">
                <Button onClick={handleSave} className="bg-indigo-600 hover:bg-indigo-500 px-8 h-12 text-md font-bold rounded-xl shadow-lg shadow-indigo-500/20">
                    <Save className="w-4 h-4 mr-2" /> Save Configuration
                </Button>
            </div>
        </div>
    );
}

