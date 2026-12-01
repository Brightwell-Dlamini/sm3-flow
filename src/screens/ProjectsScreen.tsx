import React, { useEffect, useState } from "react";
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, writeBatch, where, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Clock, FolderPlus, MessageSquare, Settings } from "lucide-react";
import { toast } from "sonner";
import AddTaskModal from "../components/AddTaskModal";
import AddProjectModal from "../components/AddProjectModal";
import ViewTaskModal from "../components/ViewTaskModal";
import EditProjectModal from "../components/EditProjectModal";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

function formatTimeAgo(dateString: string) {
    if (!dateString) return 'Just now';
    const date = new Date(dateString);
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    // ensure negative numbers don't break
    if (seconds < 0) return 'Just now';
    let interval = Math.floor(seconds / 31536000);
    if (interval >= 1) return interval + "y ago";
    interval = Math.floor(seconds / 2592000);
    if (interval >= 1) return interval + "mo ago";
    interval = Math.floor(seconds / 86400);
    if (interval >= 1) return interval + "d ago";
    interval = Math.floor(seconds / 3600);
    if (interval >= 1) return interval + "h ago";
    interval = Math.floor(seconds / 60);
    if (interval >= 1) return interval + "m ago";
    return seconds < 30 ? 'Just now' : Math.floor(seconds) + "s ago";
}

const TimeAgo = ({ date }: { date: any }) => {
    const [, setTick] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setTick(i => i + 1), 60000);
        return () => clearInterval(t);
    }, []);
    
    let dateStr = '';
    if (date?.toDate) dateStr = date.toDate().toISOString();
    else if (typeof date === 'string') dateStr = date;
    
    return <span>{formatTimeAgo(dateStr)}</span>;
};

export default function ProjectsScreen() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [localProjects, setLocalProjects] = useState<any[]>([]);
  const [sharedProjects, setSharedProjects] = useState<any[]>([]);
  const [collaborations, setCollaborations] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isEditProjectModalOpen, setIsEditProjectModalOpen] = useState(false);
  const [viewingTask, setViewingTask] = useState<any>(null);
  const [downloadPeriod, setDownloadPeriod] = useState("All");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  const [activeTab, setActiveTab] = useState<'board' | 'sharing'>('board');
  const [activeCollaborators, setActiveCollaborators] = useState<any[]>([]);
  const [newCollaboratorEmail, setNewCollaboratorEmail] = useState("");
  const [isAddingCollaborator, setIsAddingCollaborator] = useState(false);

  const selectedProject = projects.find(p => p.id === selectedProjectId);
  const isOwnerOrg = selectedProject && selectedProject.orgCode === user?.orgCode;
  const isProjectAdmin = isOwnerOrg && ['super_admin', 'admin'].includes(user?.role as string);

  const targetOrgCode = selectedProject?.orgCode || user?.orgCode;
  const isCollaborator = targetOrgCode !== user?.orgCode;
  const hasEditPermission = ['super_admin', 'admin'].includes(user?.role as string) || isCollaborator;

  // 1. Fetch local projects
  useEffect(() => {
    if (!user) return;
    const px = onSnapshot(query(collection(db, 'organizations', user.orgCode, 'projects')), (snap) => {
        let dbProjects = snap.docs.map(doc => ({ id: doc.id, orgCode: user.orgCode, ...doc.data() } as any));
        if (user.role === 'employee') {
             dbProjects = dbProjects.filter(p => p.members?.includes(user.uid) || p.owner === user.uid);
        }
        setLocalProjects(dbProjects);
    });
    return () => px();
  }, [user]);

  // 2. Fetch shared project collaborations where this user's email is registered
  useEffect(() => {
    if (!user?.email) return;
    const qCol = query(collection(db, 'collaborations'), where('collaboratorEmail', '==', user.email.toLowerCase()));
    const unsubCol = onSnapshot(qCol, (snap) => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
        setCollaborations(list);
    }, (err) => {
        console.error("Collaborations Fetch Error:", err);
    });
    return () => unsubCol();
  }, [user]);

  // 3. Dynamically set up listeners for each of the shared projects
  useEffect(() => {
    if (collaborations.length === 0) {
        setSharedProjects([]);
        return;
    }

    const unsubs: (() => void)[] = [];
    const fetchedMap = new Map<string, any>();

    collaborations.forEach((col) => {
        const projectRef = doc(db, 'organizations', col.orgCode, 'projects', col.projectId);
        const unsub = onSnapshot(projectRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                fetchedMap.set(col.projectId, {
                    id: col.projectId,
                    orgCode: col.orgCode,
                    isShared: true,
                    ...data,
                    title: `${data.title} (Shared)`
                });
            } else {
                fetchedMap.delete(col.projectId);
            }
            setSharedProjects(Array.from(fetchedMap.values()));
        }, (err) => {
            console.warn(`Failed to listen to shared project ${col.projectId}:`, err);
        });
        unsubs.push(unsub);
    });

    return () => {
        unsubs.forEach(unsub => unsub());
    };
  }, [collaborations]);

  // 4. Merge local and shared projects & select default
  useEffect(() => {
    const combined = [...localProjects, ...sharedProjects];
    setProjects(combined);
    
    if (combined.length > 0) {
        if (!selectedProjectId || !combined.find(p => p.id === selectedProjectId)) {
            setSelectedProjectId(combined[0].id);
        }
    } else {
        setSelectedProjectId("");
    }
  }, [localProjects, sharedProjects, selectedProjectId]);

  // 5. Fetch tasks for selected project using its respective orgCode
  useEffect(() => {
    if (!user || !selectedProjectId) return;

    const targetOrgCode = selectedProject?.orgCode || user.orgCode;

    const q = query(collection(db, 'organizations', targetOrgCode, 'tasks'));
    const unsub = onSnapshot(q, (snapshot) => {
        let dbTasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
        dbTasks = dbTasks.filter(t => t.projectId === selectedProjectId || (!t.projectId && selectedProjectId === 'default-project'));
        if (user.role === 'employee' && targetOrgCode === user.orgCode) {
            dbTasks = dbTasks.filter((t: any) => t.assignedTo === user.uid);
        }
        setTasks(dbTasks);
    });
    return () => unsub();
  }, [user, selectedProjectId, selectedProject?.orgCode]);

  // 6. Fetch external collaborators for active project sharing tab
  useEffect(() => {
    if (!user || !selectedProjectId || !isProjectAdmin) {
        setActiveCollaborators([]);
        return;
    }
    const qCol = query(
        collection(db, 'collaborations'), 
        where('projectId', '==', selectedProjectId),
        where('orgCode', '==', user.orgCode)
    );
    const unsub = onSnapshot(qCol, (snap) => {
        setActiveCollaborators(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => console.error("Error fetching project collaborators:", err));

    return () => unsub();
  }, [user, selectedProjectId, isProjectAdmin]);

  const moveTask = async (taskId: string, newStatus: string) => {
      try {
          const targetOrgCode = selectedProject?.orgCode || user!.orgCode;
          await updateDoc(doc(db, 'organizations', targetOrgCode, 'tasks', taskId), { status: newStatus });
      } catch(e: any) {
          toast.error(e.message);
      }
  };

  const deleteTask = async (taskId: string) => {
      try {
          const targetOrgCode = selectedProject?.orgCode || user!.orgCode;
          await deleteDoc(doc(db, 'organizations', targetOrgCode, 'tasks', taskId));
          toast.success("Task deleted");
      } catch(e: any) {
          toast.error("Permission denied");
      }
  };

  const getTasksByStatus = (status: string) => tasks.filter(t => t.status === status).sort((a,b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const handleDragEnd = async (result: any) => {
      const { source, destination, draggableId } = result;
      if (!destination) return;
      if (source.droppableId === destination.droppableId && source.index === destination.index) return;

      const targetOrgCode = selectedProject?.orgCode || user!.orgCode;
      const isCollaborator = targetOrgCode !== user?.orgCode;
      const hasEditPermission = ['super_admin', 'admin'].includes(user?.role as string) || isCollaborator;

      const task = tasks.find(t => t.id === draggableId);
      if (task && task.status !== 'done' && !hasEditPermission) {
          toast.error("Active tickets can only be edited by authorized collaborators and admins");
          return;
      }

      const destStatus = destination.droppableId;
      const destTasks = getTasksByStatus(destStatus);
      
      let newSortOrder = Date.now();
      if (destTasks.length === 0) {
          newSortOrder = 1000;
      } else if (destination.index === 0) {
          newSortOrder = (destTasks[0].sortOrder || 1000) - 1000;
      } else if (destination.index >= destTasks.length) {
          newSortOrder = (destTasks[destTasks.length - 1].sortOrder || 1000) + 1000;
      } else {
          const prev = destTasks[destination.index - 1].sortOrder || 0;
          const next = destTasks[destination.index].sortOrder || 0;
          newSortOrder = prev + (next - prev) / 2;
      }

      try {
          const batch = writeBatch(db);
          const taskRef = doc(db, 'organizations', targetOrgCode, 'tasks', draggableId);
          batch.update(taskRef, {
              status: destStatus,
              sortOrder: newSortOrder,
              updatedAt: new Date().toISOString()
          });
          await batch.commit();
      } catch (err: any) {
          toast.error("Failed to reorder: " + err.message);
      }
  };

  const Column = ({ title, status }: { title: string, status: string }) => (
      <div className="bg-[#0a0c14] border border-slate-800/60 rounded-2xl flex flex-col h-[70vh] shadow-xl">
          <div className="p-4 border-b border-slate-800/60 flex items-center justify-between bg-slate-900/40 rounded-t-2xl">
              <h3 className="text-sm font-bold text-white uppercase tracking-widest">{title}</h3>
              <span className="bg-slate-800 text-slate-300 text-xs px-2 py-1 rounded-lg font-mono">{getTasksByStatus(status).length}</span>
          </div>
          <Droppable droppableId={status}>
              {(provided, snapshot) => (
                  <div 
                      ref={provided.innerRef} 
                      {...provided.droppableProps}
                      className={`flex-1 overflow-y-auto p-4 space-y-3 hide-scrollbar transition-colors ${snapshot.isDraggingOver ? 'bg-indigo-900/10' : ''}`}
                  >
                      {getTasksByStatus(status).map((task, index) => (
                          // @ts-ignore
                          <Draggable key={task.id} draggableId={task.id} index={index}>
                              {(provided, snapshot) => (
                                  <div 
                                       ref={provided.innerRef}
                                       {...provided.draggableProps}
                                       {...provided.dragHandleProps}
                                       onClick={() => setViewingTask(task)}
                                       className={`bg-slate-800/40 border p-4 rounded-xl group transition-all cursor-grab active:cursor-grabbing ${snapshot.isDragging ? 'border-indigo-500 shadow-2xl shadow-indigo-500/20 rotate-2' : 'border-slate-700/50 hover:bg-slate-700/60'}`}
                                       style={provided.draggableProps.style}
                                  >
                                      <div className="flex justify-between items-start mb-2">
                                           <p className="text-sm font-bold text-slate-200 leading-snug pr-4">{task.title}</p>
                                           {hasEditPermission && (
                                               <button onClick={(e) => { 
                                                    e.stopPropagation(); 
                                                    if (task.status !== 'done' && !hasEditPermission) {
                                                        toast.error("Active tickets can only be deleted by authorized collaborators and admins");
                                                        return;
                                                    }
                                                    deleteTask(task.id); 
                                                }} className="text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">
                                                   <Trash2 className="w-4 h-4" />
                                               </button>
                                           )}
                                      </div>
                                      <div className="flex items-center justify-between mt-4">
                                          <div className="flex items-center gap-2">
                                              <div className="flex items-center gap-1 text-[10px] text-slate-500">
                                                  <Clock className="w-3 h-3" />
                                                  <TimeAgo date={task.updatedAt || task.createdAt} />
                                              </div>
                                              {task.notes && task.notes.length > 0 && (
                                                  <div className="flex items-center gap-1 text-[10px] text-indigo-400 font-medium ml-2">
                                                      <MessageSquare className="w-3 h-3" />
                                                      {task.notes.length}
                                                  </div>
                                              )}
                                          </div>
                                      </div>
                                  </div>
                              )}
                          </Draggable>
                      ))}
                      {provided.placeholder}
                  </div>
              )}
          </Droppable>
      </div>
  );

  // Sync viewingTask with latest tasks list
  const currentViewingTask = viewingTask ? tasks.find(t => t.id === viewingTask.id) || viewingTask : null;

  useEffect(() => {
      setActiveTab('board');
  }, [selectedProjectId]);

  const handleAddCollaborator = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newCollaboratorEmail.trim() || !selectedProjectId) return;
      
      const email = newCollaboratorEmail.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          toast.error("Please enter a valid email address");
          return;
      }

      setIsAddingCollaborator(true);
      try {
          const colId = `${user!.orgCode}_${selectedProjectId}_${email}`;
          await setDoc(doc(db, 'collaborations', colId), {
              projectId: selectedProjectId,
              orgCode: user!.orgCode,
              projectTitle: selectedProject?.title || "Untitled Project",
              collaboratorEmail: email,
              sharedBy: user!.email,
              createdAt: new Date().toISOString()
          });
          toast.success(`Project shared with ${email} successfully!`);
          setNewCollaboratorEmail("");
      } catch (err: any) {
          toast.error("Failed to share project: " + err.message);
      } finally {
          setIsAddingCollaborator(false);
      }
  };

  const handleRevokeCollaborator = async (colId: string) => {
      try {
          await deleteDoc(doc(db, 'collaborations', colId));
          toast.success("Collaborator access revoked successfully");
      } catch (err: any) {
          toast.error("Failed to revoke access: " + err.message);
      }
  };

  const renderSharingTab = () => {
      return (
          <div className="bg-[#0a0c14] border border-slate-800/60 rounded-3xl p-6 md:p-8 space-y-8 animate-in fade-in zoom-in-95 duration-200">
              <div className="max-w-xl">
                  <h3 className="text-xl font-bold text-white mb-2">Share Project</h3>
                  <p className="text-sm text-slate-400 leading-relaxed mb-6">
                      Invite external collaborators to view and edit this specific project. They must be registered with their email on the platform to log in and access the shared workspace.
                  </p>
                  
                  <form onSubmit={handleAddCollaborator} className="flex gap-3">
                      <input 
                          type="email"
                          required
                          value={newCollaboratorEmail}
                          onChange={e => setNewCollaboratorEmail(e.target.value)}
                          placeholder="collaborator@example.com"
                          className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                      />
                      <Button type="submit" disabled={isAddingCollaborator} className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl px-6 py-3 font-bold text-sm shrink-0">
                          {isAddingCollaborator ? "Sharing..." : "Share Access"}
                      </Button>
                  </form>
              </div>

              <div className="border-t border-slate-800/80 pt-6">
                  <h4 className="text-sm font-bold text-slate-300 uppercase tracking-widest mb-4">Active Collaborators</h4>
                  {activeCollaborators.length === 0 ? (
                      <p className="text-sm text-slate-500 italic py-4">No external collaborators invited yet.</p>
                  ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {activeCollaborators.map(c => (
                              <div key={c.id} className="bg-slate-900/40 border border-slate-800/60 rounded-2xl p-4 flex items-center justify-between gap-4">
                                  <div className="min-w-0">
                                      <p className="text-sm font-semibold text-slate-200 truncate">{c.collaboratorEmail}</p>
                                      <p className="text-[10px] text-slate-500 mt-1">Invited by: {c.sharedBy || 'Admin'}</p>
                                  </div>
                                  <button 
                                      onClick={() => handleRevokeCollaborator(c.id)}
                                      className="p-2 text-slate-500 hover:text-rose-400 hover:bg-slate-800/40 rounded-xl transition-colors shrink-0"
                                      title="Revoke Access"
                                  >
                                      <Trash2 className="w-4 h-4" />
                                  </button>
                              </div>
                          ))}
                      </div>
                  )}
              </div>
          </div>
      );
  };

  const downloadTasks = () => {
      let filteredTasks = tasks;
      const now = new Date();
      if (downloadPeriod !== 'All') {
          filteredTasks = tasks.filter(task => {
              const recordDate = new Date(task.createdAt || task.updatedAt || Date.now());
              if (downloadPeriod === 'This Month') {
                  return recordDate >= new Date(now.getFullYear(), now.getMonth(), 1);
              } else if (downloadPeriod === 'This Quarter') {
                  const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
                  return recordDate >= new Date(now.getFullYear(), quarterStartMonth, 1);
              } else if (downloadPeriod === 'This Half-Year') {
                  const halfYearStartMonth = now.getMonth() >= 6 ? 6 : 0;
                  return recordDate >= new Date(now.getFullYear(), halfYearStartMonth, 1);
              } else if (downloadPeriod === 'This Year') {
                  return recordDate >= new Date(now.getFullYear(), 0, 1);
              } else if (downloadPeriod === 'Custom') {
                  const start = customStartDate ? new Date(customStartDate) : new Date(0);
                  const end = customEndDate ? new Date(customEndDate) : new Date('9999-12-31');
                  end.setHours(23, 59, 59, 999);
                  return recordDate >= start && recordDate <= end;
              }
              return true;
          });
      }

      let csv = 'Title,Status,Created At,Description\n';
      filteredTasks.forEach(row => {
          csv += `"${row.title}",${row.status},${new Date(row.createdAt || Date.now()).toLocaleDateString()},"${row.description?.replace(/"/g, '""') || ''}"\n`;
      });
      
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `project-tasks-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500 h-full flex flex-col">
       <div className="flex justify-between items-end shrink-0">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2 text-white">Projects</h1>
            <div className="flex gap-4 items-center">
                <select 
                    value={selectedProjectId}
                    onChange={e => setSelectedProjectId(e.target.value)}
                    className="bg-slate-900 border border-slate-700 text-sm focus-visible:ring-indigo-500 p-2 rounded-xl outline-none text-slate-300 min-w-[200px]"
                >
                    {projects.length === 0 && <option value="">No Projects Available</option>}
                    {projects.map(p => (
                        <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                </select>
                {selectedProjectId && hasEditPermission && (
                    <>
                        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 hidden md:flex h-10">
                            <Clock className="w-4 h-4 text-slate-500" />
                            <input 
                                type="date" 
                                title="Start Date"
                                value={projects.find(p => p.id === selectedProjectId)?.startDate || ''} 
                                onChange={async (e) => {
                                    try {
                                        const targetOrg = selectedProject?.orgCode || user!.orgCode;
                                        await updateDoc(doc(db, 'organizations', targetOrg, 'projects', selectedProjectId), { startDate: e.target.value });
                                        toast.success("Project start date updated");
                                    } catch(err) { toast.error("Update failed"); }
                                }}
                                className="bg-transparent text-xs text-slate-300 focus:outline-none w-28" 
                            />
                            <span className="text-slate-500 text-xs">-</span>
                            <input 
                                type="date" 
                                title="End Date"
                                value={projects.find(p => p.id === selectedProjectId)?.endDate || ''} 
                                onChange={async (e) => {
                                    try {
                                        const targetOrg = selectedProject?.orgCode || user!.orgCode;
                                        await updateDoc(doc(db, 'organizations', targetOrg, 'projects', selectedProjectId), { endDate: e.target.value });
                                        toast.success("Project end date updated");
                                    } catch(err) { toast.error("Update failed"); }
                                }}
                                className="bg-transparent text-xs text-slate-300 focus:outline-none w-28" 
                            />
                        </div>
                        <Button 
                            variant="outline" 
                            onClick={() => setIsEditProjectModalOpen(true)} 
                            className="bg-slate-900 border-slate-700 hover:bg-slate-800 text-slate-300 h-10 px-3 rounded-xl flex items-center gap-2 shrink-0"
                        >
                            <Settings className="w-4 h-4 text-indigo-400" />
                            <span className="text-xs font-bold uppercase tracking-wider">Edit Project</span>
                        </Button>
                    </>
                )}
            </div>
          </div>
          <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 hidden lg:flex">
                   <select value={downloadPeriod} onChange={(e) => setDownloadPeriod(e.target.value)} className="bg-slate-900 border border-slate-700 text-slate-300 rounded px-2 py-2 text-sm focus:outline-none">
                       <option value="All">All Time</option>
                       <option value="This Month">This Month</option>
                       <option value="This Quarter">This Quarter</option>
                       <option value="This Half-Year">This Half-Year</option>
                       <option value="This Year">This Year</option>
                       <option value="Custom">Custom</option>
                   </select>
                   {downloadPeriod === 'Custom' && (
                       <div className="flex items-center gap-2">
                           <input type="date" value={customStartDate} onChange={e => setCustomStartDate(e.target.value)} className="bg-slate-900 border border-slate-700 text-slate-300 rounded px-2 py-1 text-sm focus:outline-none max-w-[125px]" />
                           <span className="text-slate-500">to</span>
                           <input type="date" value={customEndDate} onChange={e => setCustomEndDate(e.target.value)} className="bg-slate-900 border border-slate-700 text-slate-300 rounded px-2 py-1 text-sm focus:outline-none max-w-[125px]" />
                       </div>
                   )}
                   <Button variant="outline" onClick={downloadTasks} className="bg-slate-900 border-slate-700 text-slate-300 hover:text-white shrink-0">
                       Download CSV
                   </Button>
              </div>
              {['admin', 'super_admin'].includes(user?.role as string) && (
                  <Button variant="outline" onClick={() => setIsProjectModalOpen(true)} className="bg-slate-800/40 border-slate-700 hover:bg-slate-700">
                      <FolderPlus className="w-4 h-4 mr-2" /> Add Project
                  </Button>
              )}
              <Button onClick={() => setIsTaskModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-500">
                  <Plus className="w-4 h-4 mr-2" /> Add Task
              </Button>
          </div>
       </div>

       {isProjectAdmin && (
           <div className="flex border-b border-slate-800/60 shrink-0 gap-6">
               <button 
                   onClick={() => setActiveTab('board')}
                   className={`pb-3 text-sm font-bold border-b-2 transition-all ${activeTab === 'board' ? 'border-indigo-500 text-white animate-pulse' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
               >
                   Kanban Board
               </button>
               <button 
                   onClick={() => setActiveTab('sharing')}
                   className={`pb-3 text-sm font-bold border-b-2 transition-all ${activeTab === 'sharing' ? 'border-indigo-500 text-white animate-pulse' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
               >
                   Collaboration Sharing
               </button>
           </div>
       )}

       {activeTab === 'sharing' && isProjectAdmin ? (
           renderSharingTab()
       ) : (
           <DragDropContext onDragEnd={handleDragEnd}>
               <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 min-h-0">
                   <Column title="To Do" status="todo" />
                   <Column title="In Progress" status="in_progress" />
                   <Column title="Done" status="done" />
               </div>
           </DragDropContext>
       )}

        <AddTaskModal 
            isOpen={isTaskModalOpen} 
            onClose={() => setIsTaskModalOpen(false)} 
            projectId={selectedProjectId} 
            projectOrgCode={selectedProject?.orgCode}
        />
        <AddProjectModal isOpen={isProjectModalOpen} onClose={() => setIsProjectModalOpen(false)} />
        <EditProjectModal 
            isOpen={isEditProjectModalOpen} 
            onClose={() => setIsEditProjectModalOpen(false)} 
            project={selectedProject}
            projectOrgCode={selectedProject?.orgCode}
            onProjectDeleted={() => {
                const remaining = projects.filter(p => p.id !== selectedProjectId);
                if (remaining.length > 0) {
                    setSelectedProjectId(remaining[0].id);
                } else {
                    setSelectedProjectId("");
                }
            }}
        />
        <ViewTaskModal 
            isOpen={!!viewingTask} 
            onClose={() => setViewingTask(null)} 
            task={currentViewingTask} 
            projectOrgCode={selectedProject?.orgCode}
        />
    </div>
  );
}
