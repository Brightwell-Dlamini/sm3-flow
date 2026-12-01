import React, { useState, useEffect } from 'react';
import { Target, Bell } from 'lucide-react';
import { collection, query, where, onSnapshot, updateDoc, doc, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router';

export default function NotificationDropdown() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState<any[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const audioCtxRef = React.useRef<AudioContext | null>(null);

    const playNotificationSound = () => {
        try {
            if (!audioCtxRef.current) {
                audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
            }
            if (audioCtxRef.current.state === 'suspended') {
                audioCtxRef.current.resume();
            }
            const oscillator = audioCtxRef.current.createOscillator();
            const gainNode = audioCtxRef.current.createGain();
            
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(880, audioCtxRef.current.currentTime); // A5
            oscillator.frequency.exponentialRampToValueAtTime(1760, audioCtxRef.current.currentTime + 0.1);
            
            gainNode.gain.setValueAtTime(0, audioCtxRef.current.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.3, audioCtxRef.current.currentTime + 0.05);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtxRef.current.currentTime + 0.2);
            
            oscillator.connect(gainNode);
            gainNode.connect(audioCtxRef.current.destination);
            
            oscillator.start(audioCtxRef.current.currentTime);
            oscillator.stop(audioCtxRef.current.currentTime + 0.2);
        } catch (e) {
            console.error("Audio play failed:", e);
        }
    };

    useEffect(() => {
        if (!user) return;
        const q = query(
            collection(db, 'organizations', user!.orgCode, 'notifications'), 
            where('userId', '==', user.uid),
            orderBy('createdAt', 'desc'),
            limit(10)
        );
        let firstRun = true;
        const unsub = onSnapshot(q, (snap) => {
            const currentNotifications = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
            setNotifications(prev => {
                if (!firstRun) {
                    const prevIds = new Set(prev.map(n => n.id));
                    const hasNewUnread = currentNotifications.some(n => !prevIds.has(n.id) && !n.read);
                    if (hasNewUnread) {
                        playNotificationSound();
                    }
                }
                firstRun = false;
                return currentNotifications;
            });
        }, (err) => console.log("Notification Snapshot Error:", err));
        return () => unsub();
    }, [user]);

    const unreadCount = notifications.filter(n => !n.read).length;

    const handleClick = async (n: any) => {
        if (!n.read) {
            try {
                await updateDoc(doc(db, 'organizations', user!.orgCode, 'notifications', n.id), { read: true });
            } catch (e) {
                console.error("Failed to mark as read", e);
            }
        }
        setIsOpen(false);
        if (n.link) {
            if (n.link.startsWith('#')) {
                window.location.hash = n.link;
            } else {
                navigate(n.link);
            }
        }
    };

    return (
        <div className="relative">
             <div 
                 className="p-2 hover:bg-slate-800/60 rounded-full transition-colors relative cursor-pointer group"
                 onClick={() => setIsOpen(!isOpen)}
             >
                 <Bell className="w-5 h-5 text-slate-400 group-hover:text-white transition-colors" />
                 {unreadCount > 0 && (
                     <div className="absolute top-1 right-1 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-[#05060a]"></div>
                 )}
             </div>

             {isOpen && (
                 <>
                     <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}></div>
                     <div className="fixed top-[80px] left-1/2 -translate-x-1/2 w-[calc(100vw-32px)] max-w-[320px] md:absolute md:top-full md:left-auto md:-translate-x-0 md:right-0 md:mt-2 md:w-80 bg-[#0a0c14] border border-slate-800/60 rounded-2xl shadow-xl shadow-black/50 overflow-hidden z-50">
                         <div className="flex items-center justify-between p-4 border-b border-slate-800/60">
                             <h3 className="font-bold text-white">Notifications</h3>
                             <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full">{unreadCount} new</span>
                         </div>
                         <div className="max-h-80 overflow-y-auto">
                             {notifications.length === 0 ? (
                                 <div className="p-8 text-center text-slate-500 text-sm">No notifications</div>
                             ) : (
                                 notifications.map(n => (
                                     <div 
                                         key={n.id} 
                                         onClick={() => handleClick(n)}
                                         className={`p-4 border-b border-slate-800/60 hover:bg-slate-800/40 cursor-pointer transition-colors ${!n.read ? 'bg-indigo-500/5' : ''}`}
                                     >
                                         <p className={`text-sm ${!n.read ? 'text-white font-semibold' : 'text-slate-400'}`}>{n.title}</p>
                                         <p className="text-xs text-slate-500 mt-1">{n.message}</p>
                                     </div>
                                 ))
                             )}
                         </div>
                     </div>
                 </>
             )}
        </div>
    );
}
