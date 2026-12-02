import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Briefcase } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { fetchProjects } from "../lib/data";
import { supabase } from "../lib/supabase";
import AddProjectModal from "../components/AddProjectModal";
import EditProjectModal from "../components/EditProjectModal";

export default function ProjectsScreen() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [editProject, setEditProject] = useState<any>(null);

  const load = async () => {
    if (!user?.orgId) return;
    try {
      const data = await fetchProjects(user.orgId);
      setProjects(data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    load();
    if (!user?.orgId) return;
    const ch = supabase
      .channel(`projects-${user.orgId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects', filter: `org_id=eq.${user.orgId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  return (
    <div className="p-6 md:p-8 max-w-[1200px] mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Projects</h1>
          <p className="text-sm text-slate-400">Manage your organisation projects</p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="bg-indigo-600 hover:bg-indigo-500">
          <Plus className="w-4 h-4 mr-2" /> New Project
        </Button>
      </div>

      {projects.length === 0 ? (
        <div className="text-center py-20 text-slate-500">
          <Briefcase className="w-12 h-12 mx-auto mb-4 opacity-40" />
          <p className="text-sm">No projects yet. Create your first project to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <Card key={p.id} className="bg-[#0a0c14] border-slate-800/60 hover:border-slate-700 transition-colors cursor-pointer" onClick={() => setEditProject(p)}>
              <CardHeader className="pb-2">
                <div className="flex justify-between items-start">
                  <CardTitle className="text-white text-base">{p.title}</CardTitle>
                  <Badge variant="outline" className="text-[10px] capitalize border-slate-700 text-slate-400">{p.status}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-slate-500 line-clamp-2 mb-3">{p.description || 'No description'}</p>
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>Progress: {p.progress || 0}%</span>
                  <span>{p.budget ? `$${p.budget}` : ''}</span>
                </div>
                <div className="mt-2 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${p.progress || 0}%` }} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AddProjectModal open={showAdd} onClose={() => setShowAdd(false)} onCreated={load} />
      <EditProjectModal project={editProject} open={!!editProject} onClose={() => setEditProject(null)} onUpdated={load} />
    </div>
  );
}
