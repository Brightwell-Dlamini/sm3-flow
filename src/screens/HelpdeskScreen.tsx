import React, { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { insertRow, subscribeToOrgTable, updateRow } from "../lib/data";

export default function HelpdeskScreen() {
  const { user } = useAuth();
  const [bugs, setBugs] = useState<any[]>([]);
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (!user) return;
    return subscribeToOrgTable("bugs", user.orgId, setBugs);
  }, [user]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    try {
      await insertRow("bugs", {
        organization_id: user.orgId,
        title: title.trim(),
        status: "open",
        reported_by: user.uid,
      });
      setTitle("");
      toast.success("Ticket created");
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Helpdesk</h1>
      <form onSubmit={add} className="flex gap-2">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Issue title" className="bg-slate-900 border-slate-800 text-slate-200" />
        <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500">
          <Plus className="w-4 h-4 mr-2" /> New Ticket
        </Button>
      </form>
      <div className="space-y-2">
        {bugs.map((b) => (
          <div key={b.id} className="bg-[#0a0c14] border border-slate-800/60 rounded-xl p-4 flex justify-between items-center">
            <span className="text-sm text-slate-200">{b.title}</span>
            <select
              value={b.status}
              onChange={(e) => updateRow("bugs", b.id, { status: e.target.value })}
              className="bg-slate-900 text-[10px] text-slate-300 px-2 py-1 rounded border border-slate-700"
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        ))}
        {bugs.length === 0 && <p className="text-slate-500 text-sm">No tickets yet.</p>}
      </div>
    </div>
  );
}
