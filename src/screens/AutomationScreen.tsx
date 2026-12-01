import React, { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { subscribeToOrgTable } from "../lib/data";

export default function AutomationScreen() {
  const { user } = useAuth();
  const [rules, setRules] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    return subscribeToOrgTable("rules", user.orgId, setRules);
  }, [user]);

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Automations</h1>
      <div className="space-y-2">
        {rules.map((r) => (
          <div key={r.id} className="bg-[#0a0c14] border border-slate-800/60 rounded-xl p-4 flex justify-between">
            <span className="text-sm text-slate-200">{r.name}</span>
            <span className="text-[10px] uppercase text-indigo-300">{r.trigger}</span>
          </div>
        ))}
        {rules.length === 0 && <p className="text-slate-500 text-sm">No automation rules yet.</p>}
      </div>
    </div>
  );
}
