import React, { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";

export default function NotificationDropdown() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.uid)
        .order("created_at", { ascending: false })
        .limit(20);
      setItems(data || []);
    })();
  }, [user]);

  const unread = items.filter((i) => !i.read).length;

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="relative p-2 text-slate-400 hover:text-white rounded-lg bg-slate-800/30">
        <Bell size={18} />
        {unread > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-indigo-500 rounded-full" />}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 bg-[#0a0c14] border border-slate-700 rounded-2xl shadow-xl z-50 max-h-96 overflow-y-auto">
            <div className="p-3 border-b border-slate-800 text-xs font-bold text-slate-400 uppercase tracking-widest">Notifications</div>
            {items.length === 0 && <p className="p-4 text-sm text-slate-500">No notifications</p>}
            {items.map((n) => (
              <div key={n.id} className="p-3 border-b border-slate-800/50 last:border-0">
                <p className="text-sm font-semibold text-slate-200">{n.title}</p>
                <p className="text-xs text-slate-500 mt-1">{n.message}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
