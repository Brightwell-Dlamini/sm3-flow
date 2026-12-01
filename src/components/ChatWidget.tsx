import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { collection, query, orderBy, onSnapshot, addDoc, getDocs, where, limit, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { MessageSquare, X, Send, Paperclip, Users, User as UserIcon, Edit2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { useLocation, useNavigate } from 'react-router';

export default function ChatWidget() {
    const { user } = useAuth();
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<any[]>([]);
    const [newMessage, setNewMessage] = useState("");
    const [fileUrl, setFileUrl] = useState("");
    const [fileName, setFileName] = useState("");
    const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
    const [editingText, setEditingText] = useState("");
    const bottomRef = useRef<HTMLDivElement>(null);
    const location = useLocation();
    const navigate = useNavigate();
    
    const [orgUsers, setOrgUsers] = useState<any[]>([]);
    const [selectedRoom, setSelectedRoom] = useState<string>('general'); // 'general' or userId

    useEffect(() => {
         if (location.hash.startsWith('#chat')) {
              setIsOpen(true);
              if (location.hash.includes('roomId=')) {
                  const paramString = location.hash.split('?')[1];
                  const params = new URLSearchParams(paramString);
                  const newRoomId = params.get('roomId');
                  if (newRoomId) setSelectedRoom(newRoomId);
              }
              navigate(location.pathname + location.search, { replace: true });
         }
    }, [location.hash, navigate, location.pathname, location.search]);

    useEffect(() => {
        if (!user) return;
        const fetchUsers = async () => {
             const q = query(collection(db, 'organizations', user!.orgCode, 'users'));
             const snap = await getDocs(q);
             setOrgUsers(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)).filter(u => u.id !== user.uid));
        };
        fetchUsers();
    }, [user]);

    useEffect(() => {
        if (!user || !isOpen) return;

        const roomId = selectedRoom === 'general' ? 'general' : [user.uid, selectedRoom].sort().join('_');

        const q = query(
            collection(db, 'organizations', user!.orgCode, 'chat'),
            where('roomId', '==', roomId),
            orderBy('createdAt', 'asc'),
            limit(100)
        );

        const unsub = onSnapshot(q, (snap) => {
            setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
            setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        }, (err) => console.log("Chat Snapshot Error:", err));

        return () => unsub();
    }, [user, isOpen, selectedRoom]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 1024 * 1024) {
                 toast.error("File is too large. Max 1MB allowed.");
                 return;
            }
            setFileName(file.name);
            const reader = new FileReader();
            reader.onloadend = () => setFileUrl(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const sendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (editingMsgId) {
            if (!editingText.trim()) return;
            try {
                await updateDoc(doc(db, 'organizations', user!.orgCode, 'chat', editingMsgId), {
                    text: editingText,
                    isEdited: true
                });
                setEditingMsgId(null);
                setEditingText("");
            } catch (error) {
                toast.error("Failed to edit message");
            }
            return;
        }

        if (!newMessage.trim() && !fileUrl) return;

        const roomId = selectedRoom === 'general' ? 'general' : [user!.uid, selectedRoom].sort().join('_');

        try {
            await addDoc(collection(db, 'organizations', user!.orgCode, 'chat'), {
                roomId,
                text: newMessage,
                userId: user?.uid,
                userName: user?.name,
                userRole: user?.role,
                attachmentUrl: fileUrl || null,
                attachmentName: fileName || null,
                createdAt: new Date().toISOString()
            });
            
            // if private chat, maybe send a notification to the other user
            if (selectedRoom !== 'general') {
                await addDoc(collection(db, 'organizations', user!.orgCode, 'notifications'), {
                    userId: selectedRoom,
                    title: "New Private Message",
                    message: `${user?.name} sent you a message.`,
                    read: false,
                    link: "#chat?roomId=" + user?.uid,
                    createdAt: new Date().toISOString() // Fixed timestamp creation
                });
            }

            setNewMessage("");
            setFileUrl("");
            setFileName("");
        } catch (error) {
            toast.error("Failed to send message");
        }
    };

    const handleDeleteMessage = async (msgId: string) => {
        try {
            await updateDoc(doc(db, 'organizations', user!.orgCode, 'chat', msgId), {
                isDeleted: true
            });
        } catch (error) {
            toast.error("Failed to delete message");
        }
    };

    const handleEditInit = (msgId: string, text: string) => {
        setEditingMsgId(msgId);
        setEditingText(text);
    };

    if (!user) return null;

    return (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
             {isOpen && (
                 <div className="bg-[#0a0c14] border border-slate-800/80 rounded-2xl shadow-xl w-80 sm:w-96 mb-4 flex flex-col h-[500px] max-h-[80vh] overflow-hidden animate-in slide-in-from-bottom-10 origin-bottom-right duration-300">
                     <div className="p-4 border-b border-slate-800/80 flex items-center justify-between bg-indigo-600/10">
                         <div className="flex items-center gap-2">
                             <MessageSquare className="w-5 h-5 text-indigo-400" />
                             <h3 className="font-bold text-white">Chat</h3>
                         </div>
                         <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-white transition-colors">
                             <X className="w-4 h-4" />
                         </button>
                     </div>

                     <div className="px-4 py-2 bg-slate-900 border-b border-slate-800/80 flex items-center gap-2">
                         <select 
                             value={selectedRoom} 
                             onChange={e => setSelectedRoom(e.target.value)}
                             className="w-full bg-slate-800/50 border border-slate-700 text-sm text-slate-200 p-2 rounded-lg outline-none"
                         >
                             <option value="general">Team Group (General)</option>
                             <optgroup label="Direct Messages">
                                 {orgUsers.map(u => (
                                     <option key={u.id} value={u.id}>{u.name}</option>
                                 ))}
                             </optgroup>
                         </select>
                     </div>
                     
                     <div className="flex-1 overflow-y-auto p-4 space-y-4 hide-scrollbar">
                         {messages.length === 0 && (
                             <p className="text-center text-slate-500 text-sm mt-10">No messages yet. Start the conversation!</p>
                         )}
                         {messages.map(msg => {
                             const isMe = msg.userId === user?.uid;
                             return (
                                 <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                                     <div className={`text-[10px] text-slate-500 mb-1 px-1 flex gap-2 ${isMe ? 'flex-row-reverse' : ''}`}>
                                         <span className="font-bold text-slate-400">{isMe ? 'You' : msg.userName}</span>
                                         <span className="opacity-50">{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit'})}</span>
                                         {msg.isEdited && !msg.isDeleted && <span className="opacity-50 italic">edited</span>}
                                     </div>
                                     <div className={`group relative px-4 py-2 rounded-2xl max-w-[85%] ${isMe ? 'bg-indigo-600 text-white rounded-br-sm' : 'bg-slate-800 text-slate-200 rounded-bl-sm'} shadow-md`}>
                                         {isMe && !msg.isDeleted && (
                                             <div className="absolute top-2 right-full pr-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2">
                                                 <button onClick={() => handleEditInit(msg.id, msg.text || '')} className="text-slate-400 hover:text-indigo-400 p-1" title="Edit">
                                                     <Edit2 className="w-3 h-3" />
                                                 </button>
                                                 <button onClick={() => handleDeleteMessage(msg.id)} className="text-slate-400 hover:text-rose-400 p-1" title="Delete">
                                                     <Trash2 className="w-3 h-3" />
                                                 </button>
                                             </div>
                                         )}
                                         
                                         {msg.isDeleted ? (
                                             <p className="text-sm italic opacity-60">This message was deleted</p>
                                         ) : (
                                             <>
                                                 {msg.text && <p className="text-sm break-words">{msg.text}</p>}
                                                 {msg.attachmentName && (
                                                     <a 
                                                         href={msg.attachmentUrl} 
                                                         download={msg.attachmentName} 
                                                         target="_blank" 
                                                         onClick={(e) => {
                                                             if (msg.attachmentUrl?.startsWith('data:')) {
                                                                 e.preventDefault();
                                                                 const a = document.createElement('a');
                                                                 a.href = msg.attachmentUrl;
                                                                 a.download = msg.attachmentName || 'download';
                                                                 document.body.appendChild(a);
                                                                 a.click();
                                                                 document.body.removeChild(a);
                                                             }
                                                         }}
                                                         className="flex items-center gap-1 mt-2 text-xs font-bold text-indigo-200 hover:text-white underline underline-offset-2 bg-black/20 p-2 rounded-xl" title="Download Attachment">
                                                         <Paperclip className="w-3 h-3 shrink-0" /> <span className="truncate">{msg.attachmentName}</span>
                                                     </a>
                                                 )}
                                             </>
                                         )}
                                     </div>
                                 </div>
                             )
                         })}
                         <div ref={bottomRef} />
                     </div>

                     {fileName && !editingMsgId && (
                         <div className="px-4 py-2 bg-slate-900 border-t border-slate-800 text-xs flex justify-between items-center text-emerald-400 font-bold">
                             <span className="truncate pr-4 flex items-center gap-1"><Paperclip className="w-3 h-3 shrink-0"/> {fileName}</span>
                             <button onClick={() => { setFileName(''); setFileUrl(''); }} className="hover:text-rose-400"><X className="w-3 h-3"/></button>
                         </div>
                     )}

                     {editingMsgId && (
                         <div className="px-4 py-2 bg-slate-800 border-t border-slate-700 text-xs flex justify-between items-center text-sky-400 font-bold">
                             <span>Editing message...</span>
                             <button onClick={() => { setEditingMsgId(null); setEditingText(""); }} className="hover:text-rose-400"><X className="w-3 h-3"/></button>
                         </div>
                     )}

                     <form onSubmit={sendMessage} className="p-3 border-t border-slate-800/80 bg-slate-900 flex items-center gap-2">
                         {!editingMsgId && (
                             <div className="relative flex items-center shrink-0">
                                 <input type="file" onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer w-8 h-full z-10" title="Attach File" />
                                 <button type="button" className="p-2 text-slate-400 hover:text-indigo-400 transition-colors z-0">
                                     <Paperclip className="w-5 h-5" />
                                 </button>
                             </div>
                         )}
                         <Input 
                             value={editingMsgId ? editingText : newMessage} 
                             onChange={e => editingMsgId ? setEditingText(e.target.value) : setNewMessage(e.target.value)} 
                             className="flex-1 bg-slate-800/50 border-slate-700 text-sm text-white" 
                             placeholder={editingMsgId ? "Edit your message..." : "Write a message..."}
                         />
                         <Button type="submit" disabled={editingMsgId ? !editingText.trim() : (!newMessage.trim() && !fileUrl)} size="icon" className="bg-indigo-600 hover:bg-indigo-500 shrink-0 h-9 w-9">
                             <Send className="w-4 h-4" />
                         </Button>
                     </form>
                 </div>
             )}

             <button 
                 title="Internal Chat"
                 onClick={() => setIsOpen(!isOpen)} 
                 className="w-14 h-14 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full flex items-center justify-center shadow-2xl shadow-indigo-500/20 hover:scale-110 transition-transform relative"
             >
                 {isOpen ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
             </button>
        </div>
    );
}
