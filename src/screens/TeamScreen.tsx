import React, { useEffect, useState } from "react";
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, setDoc } from "firebase/firestore";
import { db, firebaseConfig } from "../lib/firebase";
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { useAuth } from "../contexts/AuthContext";
import { Trash2, UserCircle, Shield, Briefcase, Mail, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export default function TeamScreen() {
  const { user } = useAuth();
  const [members, setMembers] = useState<any[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("employee");
  const [newName, setNewName] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
     if (!user) return;
     const q = query(collection(db, 'organizations', user!.orgCode, 'users'));
     const unsub = onSnapshot(q, (snap) => {
         setMembers(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
     });
     return () => unsub();
  }, [user]);

  const deleteMember = async (id: string) => {
      try {
          await deleteDoc(doc(db, "organizations", user!.orgCode, "users", id));
          toast.success("Member removed");
      } catch(e: any) {
          toast.error(e.message || "Permission restricted");
      }
  };

  const updateRole = async (id: string, role: string) => {
      try {
          await updateDoc(doc(db, "organizations", user!.orgCode, "users", id), { role });
          toast.success("Role updated");
      } catch(e: any) {
          toast.error(e.message || "Permission restricted");
      }
  };

  const getRoleIcon = (role: string) => {
      switch(role) {
          case 'admin': return <Shield className="w-4 h-4 text-purple-400" />;
          case 'finance': return <Briefcase className="w-4 h-4 text-emerald-400" />;
          default: return <UserCircle className="w-4 h-4 text-slate-400" />;
      }
  };

  const isOnline = (lastActive?: string) => {
      if (!lastActive) return false;
      const actTime = new Date(lastActive).getTime();
      return (Date.now() - actTime) < 120000; // less than 2 minutes ago
  };

  const handleCreateMember = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newEmail || !newPassword || !newName) return toast.error("Fill in all fields");
      setIsAdding(true);

      try {
          // Use secondary app to prevent signing out current admin
          const secondaryApp = initializeApp(firebaseConfig, "SecondaryApp_" + Date.now());
          const secondaryAuth = getAuth(secondaryApp);
          
          const creds = await createUserWithEmailAndPassword(secondaryAuth, newEmail, newPassword);
          await signOut(secondaryAuth); // clean up secondary

          await setDoc(doc(db, "organizations", user!.orgCode, "users", creds.user.uid), {
             uid: creds.user.uid,
             email: newEmail,
             name: newName,
             role: newRole,
             status: 'Pending',
             createdAt: new Date().toISOString()
          });

          toast.success("Member added! They must be approved by Super Admin before logging in.");
          setShowAddModal(false);
          setNewEmail("");
          setNewPassword("");
          setNewName("");
          setNewRole("employee");
      } catch (e: any) {
          toast.error(e.message || "Failed to add member");
      } finally {
          setIsAdding(false);
      }
  };

  return (
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500 relative">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Team Directory</h1>
              <p className="text-slate-400">View team members and manage organization access privileges.</p>
            </div>
            {['admin', 'super_admin'].includes(user?.role as string) && (
              <Button onClick={() => setShowAddModal(true)} className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-500/20 px-6 font-bold py-5 border-none">
                  <Plus className="w-5 h-5 mr-2" />
                  Add Member
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4">
              <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl overflow-hidden shadow-xl">
                  <table className="w-full text-left border-collapse">
                      <thead>
                          <tr className="bg-slate-900/40 border-b border-slate-800/60 text-[10px] uppercase tracking-widest text-slate-500">
                              <th className="p-4 font-bold">Member</th>
                              <th className="p-4 font-bold">Email</th>
                              <th className="p-4 font-bold">Status</th>
                              <th className="p-4 font-bold">Access Role</th>
                              <th className="p-4 font-bold">Registered</th>
                              <th className="p-4 font-bold w-24 text-right">Actions</th>
                          </tr>
                      </thead>
                      <tbody>
                          {members.map(m => {
                              const online = isOnline(m.lastActive);
                              return (
                              <tr key={m.id} className="border-b border-slate-800/60 hover:bg-slate-800/20 transition-colors">
                                  <td className="p-4">
                                      <div className="flex items-center gap-3">
                                          <div className="relative">
                                              {m.photoURL ? (
                                                  <img src={m.photoURL} alt={m.name} className="w-10 h-10 rounded-xl object-cover shadow-sm bg-slate-800" />
                                              ) : (
                                                  <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-slate-300 font-bold uppercase shadow-sm">
                                                      {m.name ? m.name.substring(0, 2) : 'UK'}
                                                  </div>
                                              )}
                                              <div className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-[#0a0c14] ${online ? 'bg-emerald-500' : 'bg-slate-600'}`}></div>
                                          </div>
                                          <span className="font-bold text-slate-200">{m.name || 'Unknown User'}</span>
                                      </div>
                                  </td>
                                  <td className="p-4">
                                      <div className="flex items-center gap-2 text-sm text-slate-400">
                                          <Mail className="w-4 h-4" /> {m.email}
                                      </div>
                                  </td>
                                  <td className="p-4">
                                      <div className="flex items-center gap-1.5">
                                          <span className={`w-2 h-2 rounded-full ${online ? 'bg-emerald-500' : 'bg-slate-600'}`}></span>
                                          <span className={`text-xs font-bold ${online ? 'text-emerald-400' : 'text-slate-500'}`}>
                                              {online ? 'Online' : 'Offline'}
                                          </span>
                                      </div>
                                  </td>
                                  <td className="p-4">
                                      <div className="flex items-center gap-2">
                                          {getRoleIcon(m.role)}
                                          <span className="text-xs font-medium text-slate-300 capitalize px-3 py-1.5 border border-transparent">{m.role}</span>
                                      </div>
                                  </td>
                                  <td className="p-4">
                                      <div className="text-sm font-medium text-slate-400">
                                          {m.createdAt ? new Date(m.createdAt).toLocaleDateString() : 'Unknown'}
                                      </div>
                                  </td>
                                  <td className="p-4 text-right">
                                      {['admin', 'super_admin'].includes(user?.role as string) && (
                                          <button onClick={() => deleteMember(m.id)} className="p-2 text-slate-500 hover:text-red-400 bg-slate-900 border border-slate-800 rounded-lg transition-colors inline-block">
                                              <Trash2 className="w-4 h-4" />
                                          </button>
                                      )}
                                  </td>
                              </tr>
                          )})}
                          {members.length === 0 && (
                              <tr>
                                  <td colSpan={5} className="p-4 text-center text-slate-500 text-sm">No team members found.</td>
                              </tr>
                          )}
                      </tbody>
                  </table>
              </div>
          </div>

          {/* Add Member Modal */}
          {showAddModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
                  <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowAddModal(false)}></div>
                  <div className="bg-[#0a0c14] border border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden relative z-10">
                        <div className="absolute top-0 right-0 p-4">
                            <button onClick={() => setShowAddModal(false)} className="text-slate-500 hover:text-white transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-8">
                            <h2 className="text-2xl font-bold text-white mb-2">New Team Member</h2>
                            <p className="text-slate-400 text-sm mb-6">Create an account for a new employee. They can login with this email and password later.</p>

                            <form onSubmit={handleCreateMember} className="space-y-4">
                                <div>
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest block mb-1.5">Full Name</label>
                                    <input 
                                        type="text" 
                                        value={newName} 
                                        onChange={e => setNewName(e.target.value)} 
                                        required
                                        className="w-full bg-[#05060a] border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-indigo-500 transition-colors"
                                        placeholder="e.g. John Doe"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest block mb-1.5">Email Address</label>
                                    <input 
                                        type="email" 
                                        value={newEmail} 
                                        onChange={e => setNewEmail(e.target.value)} 
                                        required
                                        className="w-full bg-[#05060a] border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-indigo-500 transition-colors"
                                        placeholder="john@company.com"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest block mb-1.5">Temporary Password</label>
                                    <input 
                                        type="password" 
                                        value={newPassword} 
                                        onChange={e => setNewPassword(e.target.value)} 
                                        required
                                        minLength={6}
                                        className="w-full bg-[#05060a] border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-indigo-500 transition-colors"
                                        placeholder="Min 6 characters"
                                    />
                                </div>
                                <div style={{ display: 'none' }}>
                                    {/* Super Admin assigns roles during approval */}
                                </div>

                                <div className="pt-4 flex items-center justify-end gap-3">
                                    <Button type="button" variant="ghost" onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">Cancel</Button>
                                    <Button type="submit" disabled={isAdding} className="bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 px-6 rounded-xl font-bold">
                                        {isAdding ? "Adding..." : "Add Member"}
                                    </Button>
                                </div>
                            </form>
                        </div>
                  </div>
              </div>
          )}
      </div>
  );
}
