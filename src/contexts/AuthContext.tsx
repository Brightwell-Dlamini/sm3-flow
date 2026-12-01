import React, { createContext, useContext, useEffect, useState } from 'react';
import { User as FirebaseUser, onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export type UserRole = 'admin' | 'finance' | 'employee' | 'support' | 'super_admin';

interface AppUser {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  orgCode: string;
  photoURL?: string;
  lastActive?: string;
}

interface OrgSettings {
  currency: string;
  theme: string;
  logoURL: string;
  orgName: string;
  localization: string;
  vatRate: string;
}

interface AuthContextType {
  user: AppUser | null;
  firebaseUser: FirebaseUser | null;
  settings: OrgSettings | null;
  loading: boolean;
  logout: () => Promise<void>;
  setOrgCode: (code: string) => void;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [settings, setSettings] = useState<OrgSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [orgCode, setOrgCodeState] = useState<string | null>(localStorage.getItem('orgCode'));

  const setOrgCode = (code: string) => {
    localStorage.setItem('orgCode', code);
    setOrgCodeState(code);
  };

  useEffect(() => {
    let unsubscribeDoc: () => void;
    let unsubscribeSettings: () => void;
    let heartbeatInterval: NodeJS.Timeout;

    const unsubscribeAuth = onAuthStateChanged(auth, async (fUser) => {
      setFirebaseUser(fUser);
      if (fUser && orgCode) {
        const userRef = doc(db, 'organizations', orgCode, 'users', fUser.uid);
        const settingsRef = doc(db, 'organizations', orgCode, 'settings', 'app');
        
        unsubscribeSettings = onSnapshot(settingsRef, (docSnap) => {
           if(docSnap.exists()) {
             setSettings(docSnap.data() as OrgSettings);
             if (docSnap.data().theme) {
               document.documentElement.setAttribute('data-theme', docSnap.data().theme);
             }
           } else {
             setSettings({
               currency: 'USD ($)',
               theme: 'dark',
               localization: 'English (US)',
               vatRate: '20',
               logoURL: '',
               orgName: orgCode.toUpperCase()
             });
           }
        }, (err) => {
            console.error("Error fetching settings:", err);
            // Don't modify loading state since user doc might succeed, just suppress error
        });

        unsubscribeDoc = onSnapshot(userRef, async (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.status && data.status !== 'Approved') {
                await signOut(auth);
                setUser(null);
                setSettings(null);
                if (data.status === 'Suspended') {
                    toast.error("Your account has been suspended. Contact your admin for more information.");
                } else {
                    toast.error(`Account is ${data.status}. Waiting for approval.`);
                }
            } else {
                setUser({ ...data, orgCode } as AppUser);
            }
          } else {
             setUser(null);
          }
          setLoading(false);
        }, (err) => {
           console.error("Error fetching user role", err);
           setUser(null);
           setLoading(false);
        });

        const ping = async () => {
          try {
            await updateDoc(userRef, { lastActive: new Date().toISOString() });
          } catch (e) {}
        };
        ping();
        heartbeatInterval = setInterval(ping, 60000);
      } else {
        setUser(null);
        setSettings(null);
        setLoading(false);
        if (unsubscribeDoc) unsubscribeDoc();
        if (unsubscribeSettings) unsubscribeSettings();
        if (heartbeatInterval) clearInterval(heartbeatInterval);
      }
    });

    return () => {
        unsubscribeAuth();
        if (unsubscribeDoc) unsubscribeDoc();
        if (unsubscribeSettings) unsubscribeSettings();
        if (heartbeatInterval) clearInterval(heartbeatInterval);
    };
  }, [orgCode]);

  const logout = async () => {
    await signOut(auth);
    localStorage.removeItem('orgCode');
    setOrgCodeState(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#05060a] text-indigo-500">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, firebaseUser, settings, loading, logout, setOrgCode }}>
      {children}
    </AuthContext.Provider>
  );
}
