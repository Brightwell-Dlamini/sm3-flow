import React, { useEffect, useState } from "react";
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Mail, Phone, Users, Pencil, Check, X } from "lucide-react";
import { toast } from "sonner";

export default function CRMScreen() {
  const { user } = useAuth();
  const [customers, setCustomers] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [notes, setNotes] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editCompany, setEditCompany] = useState("");
  const [editNotes, setEditNotes] = useState("");

  useEffect(() => {
     if (!user || user.role === 'employee' || user.role === 'support') return;

     const q = query(collection(db, 'organizations', user!.orgCode, 'customers'));
     const unsub = onSnapshot(q, (snap) => {
         let dbCustomers = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
         if (user.role !== 'admin' && user.role !== 'super_admin') dbCustomers = dbCustomers.filter((c: any) => c.ownerId === user.uid);
         setCustomers(dbCustomers);
     });
     return () => unsub();
  }, [user]);

  const handleAdd = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
          await addDoc(collection(db, 'organizations', user!.orgCode, 'customers'), {
              name,
              email,
              phone,
              company,
              notes,
              ownerId: user?.uid,
              salesStage: "Lead",
              createdAt: new Date().toISOString()
          });
          setName("");
          setEmail("");
          setPhone("");
          setCompany("");
          setNotes("");
          toast.success(`Customer created`);
      } catch(e: any) {
          toast.error(e.message || `Error creating customer`);
      }
  };

  const deleteCust = async (id: string) => {
      try {
          await deleteDoc(doc(db, 'organizations', user!.orgCode, 'customers', id));
          toast.success("Deleted successfully");
      } catch(e: any) {
          toast.error("Permission denied");
      }
  };

  const updateStage = async (id: string, salesStage: string) => {
      try {
          await updateDoc(doc(db, 'organizations', user!.orgCode, 'customers', id), { salesStage });
      } catch(e: any) {
          toast.error(e.message);
      }
  };

  const startEdit = (c: any) => {
      setEditingId(c.id);
      setEditName(c.name);
      setEditEmail(c.email);
      setEditPhone(c.phone || "");
      setEditCompany(c.company || "");
      setEditNotes(c.notes || "");
  };

  const saveEdit = async (id: string) => {
      try {
          await updateDoc(doc(db, 'organizations', user!.orgCode, 'customers', id), {
              name: editName,
              email: editEmail,
              phone: editPhone,
              company: editCompany,
              notes: editNotes
          });
          toast.success("Customer updated");
          setEditingId(null);
      } catch(e: any) {
          toast.error("Failed to update customer");
      }
  };

  if (user?.role === 'employee' || user?.role === 'support') {
      return <div className="p-8 text-center text-slate-500">You do not have access to CRM.</div>;
  }

  return (
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Customers</h1>
            <p className="text-slate-400">Manage relations and deal stages.</p>
          </div>

          <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6">
              <form onSubmit={handleAdd} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                      <div className="space-y-2">
                           <label className="text-[10px] font-bold text-slate-500 uppercase">Name</label>
                           <Input value={name} onChange={e => setName(e.target.value)} required className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="Acme Corp" />
                      </div>
                      <div className="space-y-2">
                           <label className="text-[10px] font-bold text-slate-500 uppercase">Email</label>
                           <Input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="contact@acme.com" />
                      </div>
                      <div className="space-y-2">
                           <label className="text-[10px] font-bold text-slate-500 uppercase">Phone</label>
                           <Input value={phone} onChange={e => setPhone(e.target.value)} className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="+1..." />
                      </div>
                      <div className="space-y-2">
                           <label className="text-[10px] font-bold text-slate-500 uppercase">Company</label>
                           <Input value={company} onChange={e => setCompany(e.target.value)} className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="Acme Inc" />
                      </div>
                  </div>
                  <div className="flex gap-4 items-end">
                      <div className="space-y-2 flex-1">
                           <label className="text-[10px] font-bold text-slate-500 uppercase">Internal Notes</label>
                           <Input value={notes} onChange={e => setNotes(e.target.value)} className="bg-slate-900 border-slate-800/60 text-slate-200" placeholder="Preferences, deals, info..." />
                      </div>
                      <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500 h-10 px-8 shrink-0"><Plus className="w-4 h-4 mr-2" /> Add Customer</Button>
                  </div>
              </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {customers.map(c => (
                  <div key={c.id} className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 flex flex-col hover:border-slate-700/80 transition-colors h-full">
                      <div className="flex justify-between items-start mb-4">
                          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold text-lg">
                              {c.name?.substring(0, 2).toUpperCase()}
                          </div>
                          {(['admin', 'super_admin'].includes(user.role as string) || c.ownerId === user.uid) && editingId !== c.id && (
                              <div className="flex gap-2">
                                  <button onClick={() => startEdit(c)} className="text-slate-500 hover:text-indigo-400 p-2"><Pencil className="w-4 h-4" /></button>
                                  <button onClick={() => deleteCust(c.id)} className="text-slate-500 hover:text-red-400 p-2"><Trash2 className="w-4 h-4" /></button>
                              </div>
                          )}
                          {(user.role === 'admin' || c.ownerId === user.uid) && editingId === c.id && (
                              <div className="flex gap-2">
                                  <button onClick={() => saveEdit(c.id)} className="text-emerald-500 hover:text-emerald-400 p-2"><Check className="w-4 h-4" /></button>
                                  <button onClick={() => setEditingId(null)} className="text-slate-500 hover:text-red-400 p-2"><X className="w-4 h-4" /></button>
                              </div>
                          )}
                      </div>

                      {editingId === c.id ? (
                          <div className="space-y-3 mb-4 flex-1">
                              <div><label className="text-[10px] text-slate-500 uppercase font-bold">Name</label><Input value={editName} onChange={e => setEditName(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-sm text-slate-200 mt-1" /></div>
                              <div><label className="text-[10px] text-slate-500 uppercase font-bold">Email</label><Input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-sm text-slate-400 mt-1" /></div>
                              <div><label className="text-[10px] text-slate-500 uppercase font-bold">Phone</label><Input value={editPhone} onChange={e => setEditPhone(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-sm text-slate-400 mt-1" /></div>
                              <div><label className="text-[10px] text-slate-500 uppercase font-bold">Company</label><Input value={editCompany} onChange={e => setEditCompany(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-sm text-slate-400 mt-1" /></div>
                              <div><label className="text-[10px] text-slate-500 uppercase font-bold">Notes</label><Input value={editNotes} onChange={e => setEditNotes(e.target.value)} className="bg-slate-900 border-slate-800 h-8 text-sm text-slate-400 mt-1" /></div>
                          </div>
                      ) : (
                          <div className="flex-1">
                              <h4 className="text-lg font-bold text-slate-200 mb-1">{c.name}</h4>
                              <p className="text-xs text-slate-400 flex items-center gap-2 mb-2"><Mail className="w-3 h-3" /> {c.email}</p>
                              {c.phone && <p className="text-xs text-slate-400 flex items-center gap-2 mb-2"><Phone className="w-3 h-3" /> {c.phone}</p>}
                              {c.company && <p className="text-xs text-slate-400 flex items-center gap-2 mb-2"><Users className="w-3 h-3" /> {c.company}</p>}
                              {c.notes && <p className="text-xs text-slate-500 mt-2 bg-slate-900/50 p-2 rounded-lg italic">"{c.notes}"</p>}
                          </div>
                      )}
                      
                      <div className="mt-auto pt-4 border-t border-slate-800/60 flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-500 uppercase">Stage</span>
                          <select value={c.salesStage || 'Lead'} onChange={e => updateStage(c.id, e.target.value)} className="bg-slate-900 text-[10px] text-indigo-300 font-bold px-3 py-1.5 rounded-lg border border-indigo-500/30 outline-none uppercase tracking-wider">
                              <option value="Lead">Lead</option>
                              <option value="Contacted">Contacted</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Closed Won">Closed Won</option>
                              <option value="Closed Lost">Closed Lost</option>
                          </select>
                      </div>
                  </div>
              ))}
              {customers.length === 0 && <p className="text-sm text-slate-500 col-span-full">No customers found.</p>}
          </div>
      </div>
  );
}
