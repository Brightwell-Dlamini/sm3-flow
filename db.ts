import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.resolve(process.cwd(), 'sm3flow.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');

// Initialize Schema
db.exec(`
-- USERS
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT,
    email TEXT UNIQUE NOT NULL,
    role TEXT CHECK (role IN ('admin','finance','employee','support')),
    productivity_score REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- CUSTOMERS
CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    name TEXT,
    email TEXT,
    phone TEXT,
    risk_score REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- PROJECTS
CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT,
    customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- TASKS
CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT,
    description TEXT,
    project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
    assigned_to TEXT REFERENCES users(id),
    status TEXT CHECK (status IN ('todo','in_progress','done')) DEFAULT 'todo',
    estimated_time INTEGER,
    actual_time INTEGER,
    due_date DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- INVOICES
CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    customer_id TEXT REFERENCES customers(id),
    amount REAL,
    status TEXT CHECK (status IN ('paid','unpaid')) DEFAULT 'unpaid',
    due_date DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- EVENTS (AUTOMATION CORE)
CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    type TEXT,
    entity_type TEXT,
    entity_id TEXT,
    payload TEXT, -- Stored as JSON string
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- AUTOMATION RULES
CREATE TABLE IF NOT EXISTS rules (
    id TEXT PRIMARY KEY,
    name TEXT,
    trigger TEXT,
    conditions TEXT, -- JSON array of conditions
    actions TEXT,    -- JSON array of actions
    active INTEGER DEFAULT 1, -- boolean
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`);

// Seed some data if empty
import { v4 as uuidv4 } from 'uuid';

const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
if (userCount.count === 0) {
    const adminId = uuidv4();
    db.prepare('INSERT INTO users (id, name, email, role) VALUES (?, ?, ?, ?)').run(adminId, 'Admin User', 'admin@sm3flow.com', 'admin');
    
    const customerId = uuidv4();
    db.prepare('INSERT INTO customers (id, name, email, phone) VALUES (?, ?, ?, ?)').run(customerId, 'Acme Corp', 'contact@acme.com', '555-0100');

    const projectId = uuidv4();
    db.prepare('INSERT INTO projects (id, name, customer_id) VALUES (?, ?, ?)').run(projectId, 'Website Redesign', customerId);

    const taskId = uuidv4();
    db.prepare('INSERT INTO tasks (id, title, description, project_id, assigned_to, status, due_date) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        taskId, 'Create Mockups', 'Design 3 initial screens', projectId, adminId, 'todo', new Date(Date.now() + 86400000).toISOString()
    );

    const invoiceId = uuidv4();
    db.prepare('INSERT INTO invoices (id, customer_id, amount, status, due_date) VALUES (?, ?, ?, ?, ?)').run(
        invoiceId, customerId, 5000.00, 'unpaid', new Date(Date.now() + 86400000 * 14).toISOString()
    );

    const ruleId = uuidv4();
    db.prepare(`INSERT INTO rules (id, name, trigger, conditions, actions) VALUES (?, ?, ?, ?, ?)`).run(
        ruleId,
        'Auto Invoice on Task Done',
        'task.updated',
        JSON.stringify([{ field: 'status', operator: '==', value: 'done' }]),
        JSON.stringify([{ type: 'create_invoice' }])
    );
}

export default db;
