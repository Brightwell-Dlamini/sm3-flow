import React, { useEffect, useState } from "react";
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, DollarSign, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router";

export default function FinancesScreen() {
  const { user, settings } = useAuth();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [liabilities, setLiabilities] = useState<any[]>([]);
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("invoice");
  const [descOrCust, setDescOrCust] = useState("");
  const [downloadPeriod, setDownloadPeriod] = useState("All");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const currencySymbol = settings?.currency?.match(/\((.*?)\)/)?.[1] || "$";

  useEffect(() => {
     if (!user) return;

     if (user.role !== 'admin' && user.role !== 'finance' && user.role !== 'super_admin') return;

     const unsubInv = onSnapshot(query(collection(db, 'organizations', user!.orgCode, 'invoices')), (snap) => {
         setInvoices(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
     });
     const unsubExp = onSnapshot(query(collection(db, 'organizations', user!.orgCode, 'expenses')), (snap) => {
         setExpenses(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
     });
     const unsubQuotes = onSnapshot(query(collection(db, 'organizations', user!.orgCode, 'quotes')), (snap) => {
         setQuotes(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
     });
     const unsubLiab = onSnapshot(query(collection(db, 'organizations', user!.orgCode, 'liabilities')), (snap) => {
         setLiabilities(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
     });

     return () => {
         unsubInv();
         unsubExp();
         unsubQuotes();
         unsubLiab();
     };
  }, [user]);

  const handleAdd = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
          const numAmount = parseFloat(amount);
          if (isNaN(numAmount)) return toast.error("Invalid amount");

          if (type === "invoice") {
               await addDoc(collection(db, 'organizations', user!.orgCode, 'invoices'), { amount: numAmount, customerId: descOrCust || 'default-customer', status: "pending", createdAt: new Date().toISOString() });
          } else if (type === "expense") {
               await addDoc(collection(db, 'organizations', user!.orgCode, 'expenses'), { amount: numAmount, description: descOrCust, createdAt: new Date().toISOString() });
          } else if (type === "quote") {
               await addDoc(collection(db, 'organizations', user!.orgCode, 'quotes'), { amount: numAmount, customerId: descOrCust || 'default-customer', status: "pending", createdAt: new Date().toISOString() });
          } else if (type === "liability") {
               await addDoc(collection(db, 'organizations', user!.orgCode, 'liabilities'), { amount: numAmount, description: descOrCust, createdAt: new Date().toISOString() });
          }
          setAmount("");
          setDescOrCust("");
          toast.success(`${type} recorded`);
      } catch(e: any) {
          toast.error(e.message || `Error creating ${type}`);
      }
  };

  const deleteItem = async (col: string, id: string) => {
      try {
          await deleteDoc(doc(db, 'organizations', user!.orgCode, col, id));
          toast.success("Deleted successfully");
      } catch(e: any) {
          toast.error("Permission denied");
      }
  };

  const updateInvoiceStatus = async (id: string, status: string) => {
      try {
          await updateDoc(doc(db, 'organizations', user!.orgCode, 'invoices', id), { status });
      } catch(e: any) {
          toast.error(e.message);
      }
  };

  const totalAssets = invoices.filter(i => i.status === 'paid').reduce((acc, curr) => acc + curr.amount, 0);
  const totalExpenses = expenses.reduce((acc, curr) => acc + curr.amount, 0);
  const totalLiabilities = liabilities.reduce((acc, curr) => acc + curr.amount, 0);
  const netWorth = totalAssets - totalExpenses - totalLiabilities;

  const downloadLedger = () => {
      const allRecords = [
          ...invoices.map(i => ({ type: 'Invoice', date: i.createdAt, amount: i.amount, desc: i.customerId, status: i.status })),
          ...expenses.map(e => ({ type: 'Expense', date: e.createdAt, amount: e.amount, desc: e.description, status: 'completed' })),
          ...quotes.map(q => ({ type: 'Quote', date: q.createdAt, amount: q.amount, desc: q.customerId, status: q.status })),
          ...liabilities.map(l => ({ type: 'Liability', date: l.createdAt, amount: l.amount, desc: l.description, status: 'active' })),
      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      let filteredRecords = allRecords;
      const now = new Date();
      if (downloadPeriod !== 'All') {
          filteredRecords = allRecords.filter(record => {
              const recordDate = new Date(record.date);
              if (downloadPeriod === 'This Month') {
                  return recordDate >= new Date(now.getFullYear(), now.getMonth(), 1);
              } else if (downloadPeriod === 'This Quarter') {
                  const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
                  return recordDate >= new Date(now.getFullYear(), quarterStartMonth, 1);
              } else if (downloadPeriod === 'This Half-Year') {
                  const halfYearStartMonth = now.getMonth() >= 6 ? 6 : 0;
                  return recordDate >= new Date(now.getFullYear(), halfYearStartMonth, 1);
              } else if (downloadPeriod === 'This Year') {
                  return recordDate >= new Date(now.getFullYear(), 0, 1);
              } else if (downloadPeriod === 'Custom') {
                  const start = customStartDate ? new Date(customStartDate) : new Date(0);
                  const end = customEndDate ? new Date(customEndDate) : new Date('9999-12-31');
                  end.setHours(23, 59, 59, 999);
                  return recordDate >= start && recordDate <= end;
              }
              return true;
          });
      }

      let csv = 'Type,Date,Description,Status,Amount\n';
      filteredRecords.forEach(row => {
          csv += `${row.type},${new Date(row.date).toLocaleDateString()},"${row.desc || ''}",${row.status},${row.amount}\n`;
      });
      
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ledger-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
  };

  if (user?.role !== 'admin' && user?.role !== 'finance') {
      return <div className="p-8 text-center text-slate-500">You do not have access to Finances.</div>;
  }

  return (
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500 pb-24">
          <div className="flex justify-between items-start flex-wrap gap-4">
              <div>
                <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Financial Sync</h1>
                <p className="text-slate-400">Assets, Liabilities, and Ledger Control.</p>
              </div>
              <div className="flex gap-3 items-center flex-wrap">
                  <div className="flex items-center gap-2">
                       <select value={downloadPeriod} onChange={(e) => setDownloadPeriod(e.target.value)} className="bg-slate-900 border border-slate-700 text-slate-300 rounded px-3 py-2 text-sm focus:outline-none">
                           <option value="All">All Time</option>
                           <option value="This Month">This Month</option>
                           <option value="This Quarter">This Quarter</option>
                           <option value="This Half-Year">This Half-Year</option>
                           <option value="This Year">This Year</option>
                           <option value="Custom">Custom</option>
                       </select>
                       {downloadPeriod === 'Custom' && (
                           <div className="flex items-center gap-2">
                               <input type="date" value={customStartDate} onChange={e => setCustomStartDate(e.target.value)} className="bg-slate-900 border border-slate-700 text-slate-300 rounded px-3 py-1.5 text-sm focus:outline-none" />
                               <span className="text-slate-500">to</span>
                               <input type="date" value={customEndDate} onChange={e => setCustomEndDate(e.target.value)} className="bg-slate-900 border border-slate-700 text-slate-300 rounded px-3 py-1.5 text-sm focus:outline-none" />
                           </div>
                       )}
                       <Button variant="outline" onClick={downloadLedger} className="bg-slate-900 border-slate-700 text-slate-300 hover:text-white">
                           Download Ledger CSV
                       </Button>
                  </div>
                  {['admin', 'super_admin'].includes(user?.role as string) && (
                      <Link to="/project-setup">
                          <Button variant="outline" className="bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200">
                              Change Currency
                          </Button>
                      </Link>
                  )}
              </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-[#0a0c14] border border-slate-800/60 p-6 rounded-3xl">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2"><ArrowUpRight className="w-4 h-4 text-emerald-500" /> Total Assets</p>
                  <p className="text-3xl font-black text-white">{currencySymbol}{totalAssets.toFixed(2)}</p>
              </div>
              <div className="bg-[#0a0c14] border border-slate-800/60 p-6 rounded-3xl">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2"><ArrowDownRight className="w-4 h-4 text-red-500" /> Total Expenses</p>
                  <p className="text-3xl font-black text-white">{currencySymbol}{totalExpenses.toFixed(2)}</p>
              </div>
              <div className="bg-[#0a0c14] border border-slate-800/60 p-6 rounded-3xl">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2"><ArrowDownRight className="w-4 h-4 text-amber-500" /> Total Liabilities</p>
                  <p className="text-3xl font-black text-white">{currencySymbol}{totalLiabilities.toFixed(2)}</p>
              </div>
              <div className="bg-indigo-600/10 border border-indigo-500/30 p-6 rounded-3xl">
                  <p className="text-xs font-bold text-indigo-300 uppercase tracking-widest mb-2 flex items-center gap-2"><DollarSign className="w-4 h-4" /> Net Worth</p>
                  <p className={`text-3xl font-black ${netWorth >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{currencySymbol}{netWorth.toFixed(2)}</p>
              </div>
          </div>

          <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6">
              <form onSubmit={handleAdd} className="flex flex-wrap md:flex-nowrap gap-4 items-end">
                  <div className="space-y-2 w-full md:w-auto">
                       <label className="text-[10px] font-bold text-slate-500 uppercase">Type</label>
                       <select value={type} onChange={e => setType(e.target.value)} className="w-full bg-slate-900 border border-slate-800/60 text-sm text-slate-200 focus-visible:ring-indigo-500 p-2 rounded-lg h-10 outline-none min-w-[120px]">
                           <option value="invoice">Invoice</option>
                           <option value="expense">Expense</option>
                           <option value="quote">Quote</option>
                           <option value="liability">Liability</option>
                       </select>
                  </div>
                  <div className="space-y-2 flex-1 w-full md:w-auto">
                       <label className="text-[10px] font-bold text-slate-500 uppercase">{type === 'invoice' || type === 'quote' ? 'Customer ID' : 'Description'}</label>
                       <Input value={descOrCust} onChange={e => setDescOrCust(e.target.value)} required className="bg-slate-900 border-slate-800/60 text-slate-200" />
                  </div>
                  <div className="space-y-2 w-full md:w-auto">
                       <label className="text-[10px] font-bold text-slate-500 uppercase">Amount ({currencySymbol})</label>
                       <Input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required className="bg-slate-900 border-slate-800/60 text-slate-200" />
                  </div>
                  <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500 h-10 px-8 w-full md:w-auto"><Plus className="w-4 h-4 mr-2" /> Add Record</Button>
              </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6">
                  <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-6 border-b border-slate-800/60 pb-4">Invoices & Quotes</h3>
                  <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                       {quotes.map(q => (
                           <div key={q.id} className="flex justify-between items-center bg-slate-800/40 p-3 rounded-xl border border-indigo-700/50">
                               <div>
                                   <div className="flex gap-2 items-center mb-1">
                                      <span className="text-[10px] font-bold uppercase text-indigo-400 bg-indigo-500/10 px-1 rounded">Quote</span>
                                      <p className="text-sm font-bold text-slate-200">{currencySymbol}{q.amount}</p>
                                   </div>
                                   <p className="text-[10px] text-slate-500">Cust: {q.customerId?.substring(0,8) || 'N/A'}</p>
                               </div>
                               <div className="flex items-center gap-3">
                                   <span className="text-[10px] text-slate-500 bg-slate-900 px-2 py-1 rounded border border-slate-700">{q.status}</span>
                                   {(['admin', 'super_admin'].includes(user.role as string) || user.role === 'finance') && (
                                      <button onClick={() => deleteItem('quotes', q.id)} className="text-slate-500 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                                   )}
                               </div>
                           </div>
                       ))}
                      {invoices.map(inv => (
                          <div key={inv.id} className="flex justify-between items-center bg-slate-800/40 p-3 rounded-xl border border-slate-700/50">
                              <div>
                                  <div className="flex gap-2 items-center mb-1">
                                      <span className="text-[10px] font-bold uppercase text-emerald-400 bg-emerald-500/10 px-1 rounded">Invoice</span>
                                      <p className="text-sm font-bold text-slate-200">{currencySymbol}{inv.amount}</p>
                                  </div>
                                  <p className="text-[10px] text-slate-500">Cust: {inv.customerId?.substring(0,8) || 'N/A'}</p>
                              </div>
                              <div className="flex items-center gap-3">
                                  <select value={inv.status} onChange={e => updateInvoiceStatus(inv.id, e.target.value)} className="bg-slate-900 text-[10px] text-slate-300 px-2 py-1 rounded border border-slate-700 outline-none">
                                      <option value="pending">Pending</option>
                                      <option value="paid">Paid</option>
                                      <option value="overdue">Overdue</option>
                                  </select>
                                  {(user.role === 'admin' || user.role === 'finance') && (
                                     <button onClick={() => deleteItem('invoices', inv.id)} className="text-slate-500 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                                  )}
                              </div>
                          </div>
                      ))}
                  </div>
              </div>
              <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6">
                  <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-6 border-b border-slate-800/60 pb-4">Expenses & Liabilities</h3>
                  <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                      {liabilities.map(liab => (
                           <div key={liab.id} className="flex justify-between items-center bg-slate-800/40 p-3 rounded-xl border border-amber-700/50">
                               <div>
                                   <div className="flex gap-2 items-center mb-1">
                                      <span className="text-[10px] font-bold uppercase text-amber-400 bg-amber-500/10 px-1 rounded">Liability</span>
                                      <p className="text-sm font-bold text-slate-200">{currencySymbol}{liab.amount}</p>
                                   </div>
                                   <p className="text-[10px] text-slate-500">{liab.description}</p>
                               </div>
                               <div className="flex items-center gap-3">
                                   <span className="text-[10px] text-slate-500 bg-slate-900 px-2 py-1 rounded border border-slate-700">{liab.createdAt?.substring(0,10)}</span>
                                   {(user.role === 'admin' || user.role === 'finance') && (
                                      <button onClick={() => deleteItem('liabilities', liab.id)} className="text-slate-500 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                                   )}
                               </div>
                           </div>
                       ))}
                      {expenses.map(exp => (
                          <div key={exp.id} className="flex justify-between items-center bg-slate-800/40 p-3 rounded-xl border border-slate-700/50">
                              <div>
                                  <div className="flex gap-2 items-center mb-1">
                                      <span className="text-[10px] font-bold uppercase text-rose-400 bg-rose-500/10 px-1 rounded">Expense</span>
                                      <p className="text-sm font-bold text-slate-200">{currencySymbol}{exp.amount}</p>
                                  </div>
                                  <p className="text-[10px] text-slate-500">{exp.description}</p>
                              </div>
                              <div className="flex items-center gap-3">
                                  <span className="text-[10px] text-slate-500 bg-slate-900 px-2 py-1 rounded border border-slate-700">{exp.createdAt?.substring(0,10)}</span>
                                  {(user.role === 'admin' || user.role === 'finance') && (
                                     <button onClick={() => deleteItem('expenses', exp.id)} className="text-slate-500 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                                  )}
                              </div>
                          </div>
                      ))}
                  </div>
              </div>
          </div>
      </div>
  );
}
