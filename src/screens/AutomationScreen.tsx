import React, { useState, useCallback, useEffect } from 'react';
import ReactFlow, { 
    Background, 
    Controls, 
    MiniMap,
    addEdge,
    applyNodeChanges,
    applyEdgeChanges,
    Node,
    Edge,
    NodeChange,
    EdgeChange,
    Connection
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Play, Save, Plus } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

const initialNodes: Node[] = [
  {
    id: 'trigger-1',
    type: 'default',
    data: { label: 'Trigger: Task Updated' },
    position: { x: 250, y: 50 },
    style: { border: '1px solid rgba(99, 102, 241, 0.2)', borderRadius: '12px', padding: '12px', background: 'rgba(99, 102, 241, 0.1)', color: '#818cf8', width: 220, fontWeight: 'bold', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' }
  },
];

export default function AutomationScreen() {
  const [nodes, setNodes] = useState<Node[]>(initialNodes);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [ruleName, setRuleName] = useState("New Automation Rule");

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => setNodes((nds) => applyNodeChanges(changes, nds)),
    []
  );
  
  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => setEdges((eds) => applyEdgeChanges(changes, eds)),
    []
  );
  
  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    []
  );

  const addCondition = () => {
    const newNode: Node = {
      id: `condition-${nodes.length + 1}`,
      data: { label: `Condition: Status == 'done'` },
      position: { x: 250, y: nodes.length * 100 + 50 },
      style: { border: '1px dashed rgba(245, 158, 11, 0.3)', borderRadius: '12px', padding: '12px', background: 'rgba(245, 158, 11, 0.05)', color: '#fbbf24', width: 220, fontWeight: 'bold', fontSize: '12px', letterSpacing: '0.05em' }
    };
    setNodes((nds) => [...nds, newNode]);
    toast.info("Added new condition node");
  };

  const addAction = () => {
      const newNode: Node = {
        id: `action-${nodes.length + 1}`,
        data: { label: `Action: Create Invoice` },
        position: { x: 250, y: nodes.length * 100 + 50 },
        style: { border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '12px', padding: '12px', background: 'rgba(16, 185, 129, 0.1)', color: '#34d399', width: 220, fontWeight: 'bold', fontSize: '12px', letterSpacing: '0.05em' }
      };
      setNodes((nds) => [...nds, newNode]);
      toast.info("Added new action node");
  };

  const saveRule = async () => {
      // In a real app we parse nodes/edges into JSON conditions/actions.
      // Here we just mock the save.
      try {
        await axios.post('/api/rules', {
            name: ruleName,
            trigger: 'task.updated',
            conditions: [{ field: 'status', operator: '==', value: 'done' }],
            actions: [{ type: 'create_invoice' }]
        });
        toast.success("Automation Rule saved successfully!");
      } catch (err) {
        toast.error("Failed to save rule.");
      }
  };

  return (
    <div className="h-full flex flex-col animate-in fade-in duration-500 bg-transparent text-slate-200 z-10 relative">
      <div className="border-b border-slate-800/60 bg-[#0a0c14] p-6 flex items-center justify-between z-20 shrink-0">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Automation Engine</h1>
            <p className="text-sm text-slate-400">Drag and drop nodes to build workflows.</p>
          </div>
          <div className="flex items-center gap-3">
              <Input 
                value={ruleName} 
                onChange={(e) => setRuleName(e.target.value)} 
                className="w-64 bg-[#05060a] border-slate-800/60 text-slate-300"
                placeholder="Rule Name"
              />
              <Button onClick={saveRule} className="bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 border-none">
                  <Save className="w-4 h-4 mr-2" /> Save Rule
              </Button>
          </div>
      </div>
      
      <div className="flex-1 relative bg-[#05060a]">
          {/* Toolbar overlay */}
          <Card className="absolute top-4 left-4 z-10 w-64 border-slate-800/80 bg-slate-900/40 backdrop-blur-md rounded-2xl shadow-xl">
              <CardContent className="p-5 space-y-4 pt-5">
                  <div>
                      <Label className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-3 block">Available Nodes</Label>
                      <div className="space-y-3">
                          <Button variant="outline" className="w-full justify-start py-5 border-dashed border-slate-700/60 bg-slate-800/30 hover:bg-slate-800/60 text-slate-300 rounded-xl" onClick={addCondition}>
                              <Plus className="w-4 h-4 mr-2 text-indigo-400" /> <span className="font-semibold text-sm">Condition</span>
                          </Button>
                          <Button variant="outline" className="w-full justify-start py-5 border border-slate-700/60 bg-slate-800/30 hover:bg-slate-800/60 text-slate-300 rounded-xl" onClick={addAction}>
                              <Plus className="w-4 h-4 mr-2 text-emerald-400" /> <span className="font-semibold text-sm">Action</span>
                          </Button>
                      </div>
                  </div>
              </CardContent>
          </Card>

          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            fitView
          >
            <Background color="#334155" gap={16} />
            <Controls className="bg-[#0a0c14] border-slate-800 fill-slate-300 shadow-xl" />
            <MiniMap maskColor="rgba(10, 12, 20, 0.8)" nodeColor="#4f46e5" style={{ backgroundColor: '#05060a', border: '1px solid rgba(30,30,40,0.8)' }} />
          </ReactFlow>
      </div>
    </div>
  );
}
