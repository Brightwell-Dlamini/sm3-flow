import express from "express";
import cors from "cors";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import db from "./db";

// Use environment variable for OpenAI Key to let the user provide it via AI Studio UI
import { OpenAI } from "openai";
const openai = process.env.GEMINI_API_KEY ? new OpenAI({
    apiKey: process.env.GEMINI_API_KEY,
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/"
}) : null;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // === EVENT LOGGER ===
  function logEvent(type: string, entityType: string, entityId: string, payload: any = {}) {
    const id = uuidv4();
    db.prepare(`INSERT INTO events (id, type, entity_type, entity_id, payload) VALUES (?, ?, ?, ?, ?)`)
      .run(id, type, entityType, entityId, JSON.stringify(payload));
  }

  // === AUTOMATION ENGINE ===
  function evaluateCondition(condition: any, data: any) {
    const value = data[condition.field];
    switch (condition.operator) {
      case "==": return value === condition.value;
      case "!=": return value !== condition.value;
      case "<": return new Date(value) < new Date(condition.value);
      default: return false;
    }
  }

  async function runAdvancedAutomation(event: { type: string; payload: any; entity_id: string }) {
    const rules = db.prepare('SELECT * FROM rules WHERE active = 1').all() as any[];

    for (const rule of rules) {
      if (rule.trigger === event.type) {
        const conditions = JSON.parse(rule.conditions || "[]");
        const actions = JSON.parse(rule.actions || "[]");

        const allTrue = conditions.length === 0 || conditions.every((c: any) => evaluateCondition(c, event.payload));

        if (allTrue) {
          console.log(`Rule triggered: ${rule.name || rule.id}`);
          for (const action of actions) {
            if (action.type === "notify") {
              console.log("Notify action executed:", action.target);
              // In a real app, send websocket event or insert notification
            }
            if (action.type === "reassign") {
              console.log("Reassign action executed");
            }
            if (action.type === "create_invoice" && event.payload.project_id) {
               // Find customer via project
               const project = db.prepare('SELECT customer_id FROM projects WHERE id = ?').get(event.payload.project_id) as any;
               if (project && project.customer_id) {
                 const invId = uuidv4();
                 db.prepare('INSERT INTO invoices (id, customer_id, amount, status, due_date) VALUES (?, ?, ?, ?, ?)')
                   .run(invId, project.customer_id, 100, 'unpaid', new Date(Date.now() + 86400 * 14000).toISOString());
                 console.log("Auto-created invoice for customer", project.customer_id);
               }
            }
          }
        }
      }
    }
  }

  // === API ROUTES ===

  app.get("/api/dashboard", (req, res) => {
    const tasks = db.prepare("SELECT * FROM tasks ORDER BY created_at DESC LIMIT 5").all();
    const invoices = db.prepare("SELECT * FROM invoices ORDER BY created_at DESC LIMIT 5").all();
    const metricsResult = db.prepare("SELECT (SELECT COUNT(*) FROM tasks WHERE status != 'done') as active_tasks, (SELECT COUNT(*) FROM invoices WHERE status = 'unpaid') as unpaid_invoices").get();
    res.json({ tasks, invoices, metrics: metricsResult });
  });

  // Tasks API
  app.get("/api/tasks", (req, res) => {
    const tasks = db.prepare("SELECT tasks.*, users.name as assigned_name, projects.name as project_name FROM tasks LEFT JOIN users ON tasks.assigned_to = users.id LEFT JOIN projects ON tasks.project_id = projects.id ORDER BY tasks.created_at DESC").all();
    res.json(tasks);
  });

  app.post("/api/tasks", (req, res) => {
    const { title, description, project_id, assigned_to, due_date } = req.body;
    const id = uuidv4();
    db.prepare("INSERT INTO tasks (id, title, description, project_id, assigned_to, due_date) VALUES (?, ?, ?, ?, ?, ?)")
      .run(id, title, description, project_id, assigned_to, due_date);
    
    const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id);
    logEvent("task.created", "task", id, task);
    runAdvancedAutomation({ type: "task.created", entity_id: id, payload: task });
    
    res.json(task);
  });

  app.patch("/api/tasks/:id", (req, res) => {
    const { status } = req.body;
    const id = req.params.id;
    
    db.prepare("UPDATE tasks SET status = ? WHERE id = ?").run(status, id);
    const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id);
    
    logEvent("task.updated", "task", id, task);
    runAdvancedAutomation({ type: "task.updated", entity_id: id, payload: task });
    
    res.json(task);
  });

  // Invoices API
  app.get("/api/invoices", (req, res) => {
    const invoices = db.prepare("SELECT invoices.*, customers.name as customer_name FROM invoices LEFT JOIN customers ON invoices.customer_id = customers.id ORDER BY invoices.created_at DESC").all();
    res.json(invoices);
  });

  app.patch("/api/invoices/:id", (req, res) => {
    const { status } = req.body;
    const id = req.params.id;
    db.prepare("UPDATE invoices SET status = ? WHERE id = ?").run(status, id);
    res.json({ success: true });
  });

  // Rules API
  app.get("/api/rules", (req, res) => {
    const rules = db.prepare("SELECT * FROM rules").all().map((r: any) => ({
        ...r,
        conditions: JSON.parse(r.conditions || '[]'),
        actions: JSON.parse(r.actions || '[]')
    }));
    res.json(rules);
  });

  app.post("/api/rules", (req, res) => {
    const { name, trigger, conditions, actions } = req.body;
    const id = uuidv4();
    db.prepare("INSERT INTO rules (id, name, trigger, conditions, actions) VALUES (?, ?, ?, ?, ?)")
      .run(id, name, trigger, JSON.stringify(conditions), JSON.stringify(actions));
    res.json({ success: true, id });
  });

  // Events API
  app.get("/api/events", (req, res) => {
     const events = db.prepare("SELECT * FROM events ORDER BY created_at DESC LIMIT 50").all().map((e: any) => ({
         ...e, payload: JSON.parse(e.payload || '{}')
     }));
     res.json(events);
  });

  // AI Endpoint
  app.post("/api/ai", async (req, res) => {
    const { question } = req.body;
    if (!openai) {
       return res.json({ answer: "Warning: AI is not configured. Please set GEMINI_API_KEY in the Environment Secrets." });
    }

    try {
      const metrics = db.prepare("SELECT (SELECT COUNT(*) FROM tasks WHERE status != 'done') as active_tasks, (SELECT COUNT(*) FROM invoices WHERE status = 'unpaid') as unpaid_invoices").get();
      
      const context = `Metrics: ${JSON.stringify(metrics)}`;

      const response = await openai.chat.completions.create({
        model: "gemini-2.5-pro",
        messages: [
          { role: "system", "content": "You are a business manager AI for SM3-Flow v2, a self-operating business system." },
          { role: "user", content: `Context: ${context}\n\nQuestion: ${question}` }
        ]
      });

      res.json({ answer: response.choices[0].message.content });
    } catch(err: any) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // AI Predictive Insights
  app.get("/api/ai/insights", async (req, res) => {
    if (!openai) {
       return res.json({ insight: "AI Insights require GEMINI_API_KEY setup." });
    }
    
    try {
        const metrics = db.prepare("SELECT (SELECT COUNT(*) FROM tasks WHERE status != 'done' AND due_date < datetime('now')) as overdue_tasks, (SELECT COUNT(*) FROM invoices WHERE status = 'unpaid') as unpaid_invoices").get();
        const response = await openai.chat.completions.create({
             model: "gemini-2.5-flash",
             messages: [
               { role: "system", content: "You act as the predictive AI for a business dashboard. Be very concise, maximum 1-2 sentences. Format: 'Insight: ... Recommendation: ...'" },
               { role: "user", content: `Current metrics: ${JSON.stringify(metrics)}. Given this data, what is the most pressing issue and recommendation?` }
             ]
        });
        res.json({ insight: response.choices[0].message.content });
    } catch(err: any) {
        res.status(500).json({ error: err.message });
    }
  });

  // Autopilot Job Simulation
  app.post("/api/autopilot/run", (req, res) => {
      // 1. Find overdo tasks
      const overdue = db.prepare("SELECT * FROM tasks WHERE status != 'done' AND due_date < datetime('now')").all() as any[];
      let actionsTaken = [];
      
      for (const t of overdue) {
          db.prepare("UPDATE tasks SET status = 'in_progress' WHERE id = ?").run(t.id);
          const updated = db.prepare("SELECT * FROM tasks WHERE id = ?").get(t.id);
          logEvent("autopilot.task_escalated", "task", t.id, updated);
          actionsTaken.push(`Escalated task ${t.title} to in_progress`);
      }
      res.json({ success: true, actionsTaken });
  });


  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
