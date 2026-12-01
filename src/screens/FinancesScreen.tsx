import React, { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, DollarSign, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { toast } from "sonner";
import { deleteRow, insertRow, subscribeToOrgTable, updateRow } from "../lib/data";

export default function FinancesScreen() {
  const { user, settings } = useAuth();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("invoice");
  const [desc, setDesc] = useState("");
  const currencySymbol = settings?.currency?.match(/\((.*?)\)/)?.[1] || "$";

  useEffect(() => {
    if (!user) return;
    if (user.role !== "admin" && user.role !== "finance" && user.role !== "super_admin") return;
    const u1 = subscribeToOrgTable("invoices", user.orgId, setInvoices);
    const u2 = subscribeToOrgTable("expenses", user.orgId, setExpenses);
    return () => {
      u1();
      u2();
    };
  }, [user]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const num = parseFloat(amount);
    if (isNaN(num)) return toast.error("Invalid amount");
    try {
      if (type === "invoice") {
        await insertRow("invoices", {
          organization_id: user.orgId,
          amount: num,
          status: "pending",
        });
      } else {
        await insertRow("expenses", {
          organization_id: user.orgId,
          amount: num,
          description: desc,
        });
      }
      setAmount("");
      setDesc("");
      toast.success(`${type} recorded`);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const totalAssets = invoices.filter((i) => i.status === "paid").reduce((a, c) => a + Number(c.amount), 0);
  const totalExpenses = expenses.reduce((a, c) => a + Number(c.amount), 0);

  if (user?.role !== "admin" && user?.role !== "finance" && user?.role !== "super_admin") {
    return <div className="p-8 text-center text-slate-500">You do not have access to Finances.</div>;
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">Financial Sync</h1>
        <p className="text-slate-400">Assets and ledger (Supabase)</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#0a0c14] border border-slate-800/60 p-6 rounded-3xl">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2">
            <ArrowUpRight className="w-4 h-4 text-emerald-500" /> Total Assets (Paid)
          </p>
          <p className="text-3xl font-black text-white">
            {currencySymbol}
            {totalAssets.toFixed(2)}
          </p>
        </div>
        <div className="bg-[#0a0c14] border border-slate-800/60 p-6 rounded-3xl">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2">
            <ArrowDownRight className="w-4 h-4 text-red-500" /> Total Expenses
          </p>
          <p className="text-3xl font-black text-white">
            {currencySymbol}
            {totalExpenses.toFixed(2)}
          </p>
        </div>
        <div className="bg-indigo-600/10 border border-indigo-500/30 p-6 rounded-3xl">
          <p className="text-xs font-bold text-indigo-300 uppercase tracking-widest mb-2 flex items-center gap-2">
            <DollarSign className="w-4 h-4" /> Net
          </p>
          <p className={`text-3xl font-black ${totalAssets - totalExpenses >= 0 ? "text-emerald-400" : "text-red-400"}`}>
            {currencySymbol}
            {(totalAssets - totalExpenses).toFixed(2)}
          </p>
        </div>
      </div>

      <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6">
        <form onSubmit={handleAdd} className="flex flex-wrap gap-4 items-end">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-500 uppercase">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className="bg-slate-900 border border-slate-800 text-sm text-slate-200 p-2 rounded-lg h-10 outline-none">
              <option value="invoice">Invoice</option>
              <option value="expense">Expense</option>
            </select>
          </div>
          <div className="space-y-2 flex-1 min-w-[160px]">
            <label className="text-[10px] font-bold text-slate-500 uppercase">{type === "invoice" ? "Note" : "Description"}</label>
            <Input value={desc} onChange={(e) => setDesc(e.target.value)} className="bg-slate-900 border-slate-800/60 text-slate-200" />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-500 uppercase">Amount</label>
            <Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required className="bg-slate-900 border-slate-800/60 text-slate-200" />
          </div>
          <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500 h-10 px-8">
            <Plus className="w-4 h-4 mr-2" /> Add
          </Button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6">
          <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-4">Invoices</h3>
          <div className="space-y-3 max-h-[400px] overflow-y-auto">
            {invoices.map((inv) => (
              <div key={inv.id} className="flex justify-between items-center bg-slate-800/40 p-3 rounded-xl border border-slate-700/50">
                <p className="text-sm font-bold text-slate-200">
                  {currencySymbol}
                  {Number(inv.amount).toFixed(2)}
                </p>
                <div className="flex items-center gap-3">
                  <select
                    value={inv.status}
                    onChange={(e) => updateRow("invoices", inv.id, { status: e.target.value })}
                    className="bg-slate-900 text-[10px] text-slate-300 px-2 py-1 rounded border border-slate-700 outline-none"
                  >
                    <option value="pending">Pending</option>
                    <option value="paid">Paid</option>
                    <option value="overdue">Overdue</option>
                  </select>
                  <button onClick={() => deleteRow("invoices", inv.id).then(() => toast.success("Deleted"))} className="text-slate-500 hover:text-red-400">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {invoices.length === 0 && <p className="text-slate-500 text-sm">No invoices</p>}
          </div>
        </div>
        <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6">
          <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-4">Expenses</h3>
          <div className="space-y-3 max-h-[400px] overflow-y-auto">
            {expenses.map((ex) => (
              <div key={ex.id} className="flex justify-between items-center bg-slate-800/40 p-3 rounded-xl border border-slate-700/50">
                <div>
                  <p className="text-sm font-bold text-slate-200">
                    {currencySymbol}
                    {Number(ex.amount).toFixed(2)}
                  </p>
                  <p className="text-[10px] text-slate-500">{ex.description}</p>
                </div>
                <button onClick={() => deleteRow("expenses", ex.id).then(() => toast.success("Deleted"))} className="text-slate-500 hover:text-red-400">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {expenses.length === 0 && <p className="text-slate-500 text-sm">No expenses</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
