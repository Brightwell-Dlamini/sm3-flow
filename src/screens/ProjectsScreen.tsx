import React, { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, FolderPlus } from "lucide-react";
import { toast } from "sonner";
import { deleteRow, insertRow, subscribeToOrgTable, updateRow } from "../lib/data";

export default function ProjectsScreen() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [taskTitle, setTaskTitle] = useState("");

  useEffect(() => {
    if (!user) return;
    return subscribeToOrgTable("projects", user.orgId, (rows) => {
      setProjects(rows);
      if (rows.length && !selectedProjectId) setSelectedProjectId(rows[0].id);
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    return subscribeToOrgTable("tasks", user.orgId, setTasks);
  }, [user]);

  const projectTasks = tasks.filter((t) => t.project_id === selectedProjectId);

  const addProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    try {
      const p = await insertRow("projects", {
        organization_id: user.orgId,
        title: title.trim(),
        status: "active",
        progress: 0,
        owner_id: user.uid,
      });
      setTitle("");
      setSelectedProjectId((p as any).id);
      toast.success("Project created");
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedProjectId || !taskTitle.trim()) return;
    try {
      await insertRow("tasks", {
        organization_id: user.orgId,
        project_id: selectedProjectId,
        title: taskTitle.trim(),
        status: "todo",
        assigned_to: user.uid,
      });
      setTaskTitle("");
      toast.success("Task added");
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const moveTask = async (id: string, status: string) => {
    try {
      await updateRow("tasks", id, { status });
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const removeTask = async (id: string) => {
    try {
      await deleteRow("tasks", id);
      toast.success("Task deleted");
    } catch {
      toast.error("Permission denied");
    }
  };

  const columns = [
    { key: "todo", label: "To Do" },
    { key: "in_progress", label: "In Progress" },
    { key: "done", label: "Done" },
  ];

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Projects</h1>
          <p className="text-slate-400 text-sm mt-1">Kanban board backed by Supabase</p>
        </div>
        <form onSubmit={addProject} className="flex gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New project title"
            className="bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-indigo-500/50"
          />
          <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500">
            <FolderPlus className="w-4 h-4 mr-2" /> Add Project
          </Button>
        </form>
      </div>

      <div className="flex gap-2 flex-wrap">
        {projects.map((p) => (
          <button
            key={p.id}
            onClick={() => setSelectedProjectId(p.id)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
              selectedProjectId === p.id
                ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-300"
                : "bg-slate-900/50 border-slate-800 text-slate-400 hover:border-slate-700"
            }`}
          >
            {p.title}
          </button>
        ))}
        {projects.length === 0 && <p className="text-slate-500 text-sm">No projects yet. Create one above.</p>}
      </div>

      {selectedProjectId && (
        <>
          <form onSubmit={addTask} className="flex gap-2 max-w-lg">
            <input
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="New task title"
              className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
            <Button type="submit" className="bg-indigo-600 hover:bg-indigo-500">
              <Plus className="w-4 h-4 mr-2" /> Task
            </Button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {columns.map((col) => (
              <div key={col.key} className="bg-[#0a0c14] border border-slate-800/60 rounded-2xl flex flex-col min-h-[50vh]">
                <div className="p-4 border-b border-slate-800/60 flex justify-between items-center">
                  <h3 className="text-sm font-bold text-white uppercase tracking-widest">{col.label}</h3>
                  <span className="bg-slate-800 text-slate-300 text-xs px-2 py-1 rounded-lg font-mono">
                    {projectTasks.filter((t) => t.status === col.key).length}
                  </span>
                </div>
                <div className="p-4 space-y-3 flex-1 overflow-y-auto">
                  {projectTasks
                    .filter((t) => t.status === col.key)
                    .map((t) => (
                      <div key={t.id} className="bg-slate-800/40 border border-slate-700/50 p-4 rounded-xl group">
                        <div className="flex justify-between gap-2">
                          <p className="text-sm font-bold text-slate-200">{t.title}</p>
                          <button onClick={() => removeTask(t.id)} className="text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex gap-2 mt-3">
                          {columns
                            .filter((c) => c.key !== t.status)
                            .map((c) => (
                              <button
                                key={c.key}
                                onClick={() => moveTask(t.id, c.key)}
                                className="text-[10px] px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-400 hover:text-indigo-300"
                              >
                                → {c.label}
                              </button>
                            ))}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
