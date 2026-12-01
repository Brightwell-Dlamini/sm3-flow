import React, { useState } from 'react';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Eye, EyeOff, Building2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import PuzzleCaptcha from '../components/PuzzleCaptcha';

export default function LoginScreen() {
    const { setOrgCode } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [orgCode, setOrgCodeInput] = useState('');
    const [isLogin, setIsLogin] = useState(true);
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [captchaVerified, setCaptchaVerified] = useState(false);

    const [rememberMe, setRememberMe] = useState(false);
    
    // Convert "username" to an email if no @ present
    const formatEmail = (input: string, org: string) => {
        if (input.includes('@')) return input;
        return `${input.toLowerCase().replace(/\s+/g, '')}@${org.toLowerCase().replace(/\s+/g, '')}.com`;
    };

    const handleForgotPassword = () => {
         toast.info("Password reset link sent to your email. (Simulated)");
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!orgCode.trim()) {
            return toast.error("Organization Code is required.");
        }
        const cleanedOrgCode = orgCode.trim().toLowerCase();
        
        // Super admin default override
        const isSuperAdminLogin = (email.toLowerCase() === 'allflows' || email.toLowerCase() === 'allflows@allflows.com') && cleanedOrgCode === 'allflows001';
        const finalEmail = isSuperAdminLogin ? 'allflows@allflows001.com' : formatEmail(email, cleanedOrgCode);
        const finalPassword = password;

        setLoading(true);
        try {
            if (isLogin) {
                // Verify Org exists (unless we are initializing Super Admin)
                const orgRef = doc(db, 'organizations', cleanedOrgCode);
                const orgSnap = await getDoc(orgRef);
                
                if (!orgSnap.exists() && isSuperAdminLogin) {
                    // We need to create the superadmin environment
                    // Fallthrough to creation
                } else if (!orgSnap.exists()) {
                    throw new Error("Organization does not exist.");
                } else {
                     // Check org status
                     if (orgSnap.data()?.status && orgSnap.data()?.status !== 'Approved') {
                          throw new Error(`Organization is ${orgSnap.data()?.status}. Please contact Super Admin.`);
                     }
                }

                let creds;
                try {
                    creds = await signInWithEmailAndPassword(auth, finalEmail, finalPassword);
                } catch (err: any) {
                    if (isSuperAdminLogin && (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential' || err.code === 'auth/invalid-login-credentials')) {
                         // Auto create super admin
                         creds = await createUserWithEmailAndPassword(auth, finalEmail, finalPassword);
                    } else {
                         throw err;
                    }
                }
                
                const userDocRef = doc(db, 'organizations', cleanedOrgCode, 'users', creds.user.uid);
                const userDocSnap = await getDoc(userDocRef);
                
                if (!userDocSnap.exists()) {
                    if (isSuperAdminLogin) {
                         // Build out super admin data
                         if (!orgSnap.exists()) {
                             await setDoc(orgRef, {
                                 name: 'AllFlows',
                                 code: 'allflows001',
                                 status: 'Approved',
                                 createdAt: new Date().toISOString()
                             });
                         } else {
                             // If it exists but we are logging in, we can ensure it's approved.
                             // But we must do it AFTER user doc is created, otherwise we don't have super_admin rights.
                         }
                         await setDoc(userDocRef, {
                             uid: creds.user.uid,
                             email: finalEmail,
                             name: 'AllFlows',
                             role: 'super_admin',
                             status: 'Approved'
                         });
                         if (orgSnap.exists()) {
                             await updateDoc(orgRef, { status: 'Approved' });
                         }
                    } else {
                        await signOut(auth);
                        throw new Error(`Access Denied: You are not a member of ${cleanedOrgCode}.`);
                    }
                } else {
                     if (userDocSnap.data()?.status && userDocSnap.data()?.status !== 'Approved') {
                          await signOut(auth);
                          if (userDocSnap.data()?.status === 'Suspended') {
                              throw new Error("Your account has been suspended. Contact your admin for more information.");
                          } else {
                              throw new Error(`Account is ${userDocSnap.data()?.status}. Waiting for approval.`);
                          }
                     }
                }

                setOrgCode(cleanedOrgCode);
                toast.success('Signed in successfully');
            } else {
                // Check if org already exists
                const orgRef = doc(db, 'organizations', cleanedOrgCode);
                const orgSnap = await getDoc(orgRef);
                if (orgSnap.exists()) {
                    throw new Error(`Organization '${cleanedOrgCode}' already exists. Please login.`);
                }

                const creds = await createUserWithEmailAndPassword(auth, finalEmail, finalPassword);
                
                // Create the organization as pending
                await setDoc(orgRef, {
                    name: cleanedOrgCode.toUpperCase(),
                    code: cleanedOrgCode,
                    status: 'Pending',
                    createdAt: new Date().toISOString()
                });

                // Create the user as admin for this organization but pending
                let role = 'admin';
                
                await setDoc(doc(db, 'organizations', cleanedOrgCode, 'users', creds.user.uid), {
                    uid: creds.user.uid,
                    email: finalEmail,
                    name: email.includes('@') ? email.split('@')[0] : email,
                    role,
                    status: 'Pending'
                });

                // Set default settings
                await setDoc(doc(db, 'organizations', cleanedOrgCode, 'settings', 'app'), {
                    theme: 'dark',
                    logoURL: `https://api.dicebear.com/7.x/shapes/svg?seed=${cleanedOrgCode}`,
                    orgName: cleanedOrgCode.toUpperCase(),
                    currency: 'USD ($)',
                    localization: 'English (US)',
                    vatRate: '20'
                });

                toast.success('Registration successful. Your organization is pending Super Admin approval.');
                setIsLogin(true); // switch to login view
            }
        } catch(err: any) {
            if (err.message && err.message.includes('client is offline')) {
                toast.error('Network check: Unable to connect to database. Please check your internet connection or disable adblockers/VPNs that might block Data streams.');
            } else {
                toast.error(err.message || 'Authentication failed');
            }
            if (err.code === 'auth/operation-not-allowed') {
                 toast.error('Email/Password login is not enabled. Please enable it in the Firebase Console.');
            }
        } finally {
            setLoading(false);
        }
    };

    const mockLogin = async (mockEmail: string, role: string) => {
        const defaultOrg = role === 'super_admin' ? 'allflows001' : 'sm3flows';
        const mockPass = role === 'super_admin' ? '12345678' : 'password123';
        
        setEmail(mockEmail);
        setPassword(mockPass);
        setOrgCodeInput(defaultOrg);
        
        try {
            setLoading(true);
            const isSuperAdminLogin = role === 'super_admin';
            const finalEmail = isSuperAdminLogin ? 'allflows@allflows001.com' : formatEmail(mockEmail, defaultOrg);
            
            let creds;
            try {
                creds = await signInWithEmailAndPassword(auth, finalEmail, mockPass);
            } catch (err: any) {
                if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential' || err.code === 'auth/invalid-login-credentials') {
                     creds = await createUserWithEmailAndPassword(auth, finalEmail, mockPass);
                } else {
                     throw err;
                }
            }

            const orgRef = doc(db, 'organizations', defaultOrg);
            const orgSnap = await getDoc(orgRef);
            if (!orgSnap.exists()) {
                await setDoc(orgRef, {
                    name: isSuperAdminLogin ? 'AllFlows' : 'SM3 Flows',
                    code: defaultOrg,
                    status: 'Approved',
                    createdAt: new Date().toISOString()
                });
            }

            const userDocRef = doc(db, 'organizations', defaultOrg, 'users', creds.user.uid);
            const userSnap = await getDoc(userDocRef);
            
            if (!userSnap.exists()) {
                await setDoc(userDocRef, {
                    uid: creds.user.uid,
                    email: finalEmail,
                    name: mockEmail.split('@')[0],
                    role: role,
                    status: 'Approved'
                });
            } else if (userSnap.data()?.role !== role || userSnap.data()?.status !== 'Approved') {
                // Warning: This could throw permission denied if the user isn't already an admin trying to upgrade themselves
                try {
                    await updateDoc(userDocRef, {
                        role: role,
                        status: 'Approved'
                    });
                } catch(e) {
                    console.error("Could not auto-upgrade role. Please delete user and try again.");
                }
            }

            if (orgSnap.exists() && isSuperAdminLogin) {
                // Ensure the organization status is also approved. Must happen after user doc so admin status takes effect.
                await updateDoc(orgRef, { status: 'Approved' });
            }

            setOrgCode(defaultOrg);
            toast.success("Mock signed in!");
        } catch (e: any) {
            if (e.message && e.message.includes('client is offline')) {
                toast.error('Network check: Unable to connect to database. Please check your internet connection or disable adblockers/VPNs.');
            } else {
                toast.error(e.message || "Mock login failed.");
            }
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#05060a] p-4 font-sans">
            <div className="w-full max-w-md bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
                {/* Glow */}
                <div className="absolute top-[-50px] left-[-50px] w-40 h-40 bg-indigo-600/20 rounded-full blur-[80px] pointer-events-none z-0"></div>

                <div className="relative z-10">
                    <div className="flex flex-col items-center gap-3 mb-8 justify-center">
                        <img src="/logo.png" alt="SF Logo" className="h-24 w-auto object-contain drop-shadow-2xl" onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            e.currentTarget.nextElementSibling?.classList.remove('hidden');
                            e.currentTarget.nextElementSibling?.classList.add('flex');
                        }} />
                        <div className="hidden items-center justify-center w-16 h-16 bg-gradient-to-br from-indigo-600 to-blue-500 rounded-2xl shadow-lg shadow-indigo-500/20">
                            <span className="text-white font-black text-2xl tracking-tighter">SF</span>
                        </div>
                        <span className="font-bold text-white tracking-tight text-2xl italic mt-2">SM3-Flow <span className="text-indigo-400 font-normal text-sm">v2</span></span>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Label className="text-slate-400 text-xs uppercase tracking-wider font-bold">Organization Code</Label>
                            <div className="relative">
                                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                                <Input 
                                    type="text" 
                                    required
                                    value={orgCode}
                                    onChange={e => setOrgCodeInput(e.target.value)}
                                    className="bg-[#05060a] border-slate-800/60 text-slate-200 focus-visible:ring-indigo-500 pl-10" 
                                    placeholder="acmecorp"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label className="text-slate-400 text-xs uppercase tracking-wider font-bold">Username or Email</Label>
                            <Input 
                                type="text" 
                                required
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                className="bg-[#05060a] border-slate-800/60 text-slate-200 focus-visible:ring-indigo-500" 
                                placeholder="name@company.com or username"
                            />
                        </div>
                        <div className="space-y-2 relative">
                            <Label className="text-slate-400 text-xs uppercase tracking-wider font-bold">Password</Label>
                            <div className="relative">
                                <Input 
                                    type={showPassword ? "text" : "password"} 
                                    required
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    className="bg-[#05060a] border-slate-800/60 text-slate-200 focus-visible:ring-indigo-500 pr-10" 
                                />
                                <button 
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-300"
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>

                        {isLogin && (
                            <div className="flex items-center justify-between">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        checked={rememberMe}
                                        onChange={(e) => setRememberMe(e.target.checked)}
                                        className="w-4 h-4 rounded border-slate-700 bg-[#05060a] text-indigo-500 focus:ring-indigo-500/50"
                                    />
                                    <span className="text-xs text-slate-400">Remember Me</span>
                                </label>
                                <button 
                                    type="button" 
                                    onClick={handleForgotPassword}
                                    className="text-xs text-indigo-400 hover:text-indigo-300"
                                >
                                    Forgot Password?
                                </button>
                            </div>
                        )}

                        <PuzzleCaptcha onSuccess={() => setCaptchaVerified(true)} />

                        <Button type="submit" disabled={loading || !captchaVerified} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 border-none py-6 rounded-xl text-md font-bold disabled:opacity-50 disabled:cursor-not-allowed">
                            {loading ? 'Authenticating...' : (isLogin ? 'Access Organization Dashboard' : 'Register Organization Account')}
                        </Button>
                    </form>

                    <div className="mt-6 pt-6 border-t border-slate-800/60">
                         <div className="text-center mb-4">
                            <button type="button" onClick={() => setIsLogin(!isLogin)} className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">
                                {isLogin ? "Don't have an org? Register Organization" : "Already have an org? Login"}
                            </button>
                        </div>
                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest text-center mb-3">Mock Accounts</h4>
                        <div className="grid grid-cols-2 gap-2">
                            <Button type="button" variant="outline" onClick={() => mockLogin('max@sm3flows.com', 'admin')} className="text-[10px] bg-slate-800/40 border border-slate-700/50 hover:bg-slate-700/50 text-slate-300 h-8">Admin</Button>
                            <Button type="button" variant="outline" onClick={() => mockLogin('acc@sm3flows.com', 'finance')} className="text-[10px] bg-slate-800/40 border border-slate-700/50 hover:bg-slate-700/50 text-slate-300 h-8">Finance</Button>
                            <Button type="button" variant="outline" onClick={() => mockLogin('allflows', 'super_admin')} className="text-[10px] bg-indigo-900/40 border border-indigo-700/50 hover:bg-indigo-700/50 text-indigo-300 h-8 font-bold">Super Admin</Button>
                            <Button type="button" variant="outline" onClick={() => mockLogin('support@sm3flows.com', 'support')} className="text-[10px] bg-slate-800/40 border border-slate-700/50 hover:bg-slate-700/50 text-slate-300 h-8">Support</Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
