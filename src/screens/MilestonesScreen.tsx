import React, { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { subscribeToOrgTable } from "../lib/data";

export default function MilestonesScreen() {
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    return subscribeToOrgTable("milestones", user.orgId, setItems);
  }, [user]);

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Milestones</h1>
      <div className="space-y-2">
        {items.map((m) => (
          <div key={m.id} className="bg-[#0a0c14] border border-slate-800/60 rounded-xl p-4">
            <p className="text-sm font-bold text-slate-200">{m.title}</p>
            <p className="text-xs text-slate-500 mt-1">{m.status}</p>
          </div>
        ))}
        {items.length === 0 && <p className="text-slate-500 text-sm">No milestones yet.</p>}
      </div>
    </div>
  );
}
