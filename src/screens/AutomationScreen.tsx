import React from "react";
import { Workflow } from "lucide-react";

export default function AutomationScreen() {
  return (
    <div className="p-6 md:p-8 max-w-[1000px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Automations</h1>
        <p className="text-sm text-slate-400">Rules and event-driven workflows</p>
      </div>
      <div className="text-center py-20 text-slate-500">
        <Workflow className="w-12 h-12 mx-auto mb-4 opacity-40" />
        <p className="text-sm">No automation rules configured yet.</p>
        <p className="text-xs mt-2 text-slate-600">Rules are stored in the Supabase <code>rules</code> table.</p>
      </div>
    </div>
  );
}
