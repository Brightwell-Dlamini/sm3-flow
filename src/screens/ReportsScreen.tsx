import React from "react";
import { useAuth } from "../contexts/AuthContext";

export default function ReportsScreen() {
  const { user } = useAuth();
  if (user?.role !== "admin" && user?.role !== "super_admin") {
    return <div className="p-8 text-center text-slate-500">Admin access required.</div>;
  }
  return (
    <div className="p-8 max-w-5xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-4">Reports</h1>
      <p className="text-slate-400">Reporting module is ready for custom queries against Supabase.</p>
    </div>
  );
}
