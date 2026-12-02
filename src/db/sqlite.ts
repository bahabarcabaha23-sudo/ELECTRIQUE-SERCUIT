import initSqlJs from 'sql.js';
import type { Database } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import type { Comp, End, Wire } from '../engine/types';

export interface ProjectRow { id: number; name: string; folder: string; updated: string }
const SCHEMA = `
CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, folder TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS components(project_id INTEGER NOT NULL, id TEXT NOT NULL, type TEXT NOT NULL, x REAL, y REAL, rotation INTEGER,
  volts REAL, ohms REAL, closed INTEGER, PRIMARY KEY(project_id, id));
CREATE TABLE IF NOT EXISTS wires(project_id INTEGER NOT NULL, idx INTEGER NOT NULL, a TEXT NOT NULL, b TEXT NOT NULL, corner TEXT NOT NULL DEFAULT '', PRIMARY KEY(project_id, idx));`;

// قاعدة SQLite تعمل داخل المتصفح (WASM) وتُحفظ نسختها الثنائية في IndexedDB
const idb = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('circuit-lab', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function readBytes(): Promise<Uint8Array | undefined> {
  const d = await idb();
  return new Promise((ok, no) => { const q = d.transaction('kv').objectStore('kv').get('sqlite'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
}
async function writeBytes(b: Uint8Array) {
  const d = await idb();
  return new Promise<void>((ok, no) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(b, 'sqlite'); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
}
let dbp: Promise<Database> | null = null;
const getDb = () => (dbp ??= (async () => {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const saved = await readBytes(), db = saved ? new SQL.Database(saved) : new SQL.Database();
  db.run(SCHEMA);
  // ترقية القواعد القديمة: إضافة عمود المجلد
  if (!db.exec('PRAGMA table_info(projects)')[0].values.some((v) => v[1] === 'folder')) db.run("ALTER TABLE projects ADD COLUMN folder TEXT NOT NULL DEFAULT ''");
  if (!db.exec('PRAGMA table_info(wires)')[0].values.some((v) => v[1] === 'corner')) db.run("ALTER TABLE wires ADD COLUMN corner TEXT NOT NULL DEFAULT ''");
  return db;
})());
const persist = async (db: Database) => writeBytes(db.export());

export async function saveProject(name: string, comps: Comp[], wires: Wire[], id?: number, folder = ''): Promise<number> {
  const db = await getDb(), now = new Date().toISOString();
  db.run('BEGIN');
  try {
    if (id) { db.run('UPDATE projects SET name=?, folder=?, updated_at=? WHERE id=?', [name, folder, now, id]); db.run('DELETE FROM components WHERE project_id=?', [id]); db.run('DELETE FROM wires WHERE project_id=?', [id]); }
    else { db.run('INSERT INTO projects(name, folder, updated_at) VALUES(?,?,?)', [name, folder, now]); id = Number(db.exec('SELECT last_insert_rowid()')[0].values[0][0]); }
    comps.forEach((c) => db.run('INSERT INTO components VALUES(?,?,?,?,?,?,?,?,?)', [id!, c.id, c.t, c.x, c.y, c.r, c.V ?? null, c.R ?? null, c.on ? 1 : 0]));
    wires.forEach((w, i) => db.run('INSERT INTO wires(project_id,idx,a,b,corner) VALUES(?,?,?,?,?)', [id!, i, JSON.stringify(w.a), JSON.stringify(w.b), w.corner ?? '']));
    db.run('COMMIT');
  } catch (e) { db.run('ROLLBACK'); throw e; }
  await persist(db); return id!;
}
export async function listProjects(): Promise<ProjectRow[]> {
  const r = (await getDb()).exec('SELECT id, name, folder, updated_at FROM projects ORDER BY folder, updated_at DESC');
  return r.length ? r[0].values.map((v) => ({ id: Number(v[0]), name: String(v[1]), folder: String(v[2]), updated: String(v[3]) })) : [];
}
export async function loadProject(id: number): Promise<{ comps: Comp[]; wires: Wire[] }> {
  const db = await getDb();
  const cs = db.exec('SELECT id,type,x,y,rotation,volts,ohms,closed FROM components WHERE project_id=?', [id]);
  const ws = db.exec('SELECT a,b,corner FROM wires WHERE project_id=? ORDER BY idx', [id]);
  const comps = (cs[0]?.values ?? []).map((v): Comp => ({ id: String(v[0]), t: String(v[1]) as Comp['t'], x: Number(v[2]), y: Number(v[3]), r: Number(v[4]),
    ...(v[5] !== null ? { V: Number(v[5]) } : {}), ...(v[6] !== null ? { R: Number(v[6]) } : {}), ...(String(v[1]) === 'switch' ? { on: v[7] === 1 } : {}) }));
  const wires = (ws[0]?.values ?? []).map((v): Wire => ({ a: JSON.parse(String(v[0])) as End, b: JSON.parse(String(v[1])) as End, ...(v[2] === 'hv' || v[2] === 'vh' ? { corner: v[2] } : {}) }));
  return { comps, wires };
}
export async function deleteProject(id: number) {
  const db = await getDb();
  ['components', 'wires'].forEach((t) => db.run(`DELETE FROM ${t} WHERE project_id=?`, [id]));
  db.run('DELETE FROM projects WHERE id=?', [id]); await persist(db);
}
