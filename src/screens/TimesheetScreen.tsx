import React, { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { insertRow, subscribeToOrgTable } from "../lib/data";

export default function TimesheetScreen() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<any[]>([]);
  const [hours, setHours] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (!user) return;
    return subscribeToOrgTable("timesheets", user.orgId, (rows) => {
      setEntries(rows.filter((r: any) => r.user_id === user.uid || ["admin", "super_admin"].includes(user.role)));
    });
  }, [user]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await insertRow("timesheets", {
        organization_id: user.orgId,
        user_id: user.uid,
        hours: parseFloat(hours) || 0,
        description,
      });
      setHours("");
      setDescription("");
      toast.success("Time logged");
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Timesheet</h1>
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <Input type="number" step="0.25" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Hours" required className="bg-slate-900 border-slate-800 text-slate-200 max-w-[100px]" />
        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What did you work on?" className="bg-slate-900 border-slate-800 text-slate-200 flex-1" />
        <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500">Log</Button>
      </form>
      <div className="space-y-2">
        {entries.map((e) => (
          <div key={e.id} className="bg-[#0a0c14] border border-slate-800/60 rounded-xl p-4 flex justify-between">
            <span className="text-sm text-slate-200">{e.description}</span>
            <span className="text-sm font-mono text-indigo-300">{e.hours}h</span>
          </div>
        ))}
      </div>
    </div>
  );
}
