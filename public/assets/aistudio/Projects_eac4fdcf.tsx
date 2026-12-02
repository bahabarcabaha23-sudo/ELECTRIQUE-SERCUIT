import { useEffect, useMemo, useState } from 'react';
import { deleteProject, listProjects, loadProject, saveProject } from '../db/sqlite';
import type { ProjectRow } from '../db/sqlite';
import { canPick, isAbort, openFromFile, saveToFile } from '../db/files';
import { store } from '../store';
export const confirmDiscard = () => !store.isDirty() || window.confirm('توجد تغييرات غير محفوظة ستُفقد. هل تريد المتابعة؟');

/** حفظ باسم: اختيار مكان التخزين (قاعدة التطبيق + مجلد، أو ملف على الجهاز) */
export function SaveDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (m: string) => void }) {
  const p = store.project;
  const [name, setName] = useState(p.name === 'مشروع جديد' ? '' : p.name), [where, setWhere] = useState<'db' | 'file'>(p.where === 'file' ? 'file' : 'db');
  const [folder, setFolder] = useState(p.folder), [folders, setFolders] = useState<string[]>([]), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { listProjects().then((r) => setFolders([...new Set(r.map((x) => x.folder).filter(Boolean))])).catch(() => {}); }, []);
  const save = async () => {
    const n = name.trim(); if (!n) return setMsg('اكتب اسماً للمشروع أولاً.');
    setBusy(true);
    try {
      if (where === 'db') {
        const f = folder.trim(), id = await saveProject(n, store.comps, store.wires, undefined, f);
        store.setProject(id, n, f, 'db'); onSaved(`تم حفظ «${n}»${f ? ` في المجلد «${f}»` : ''} داخل قاعدة التطبيق ✓`);
      } else {
        const saved = await saveToFile(n, store.comps, store.wires, true);
        store.setProject(null, saved, '', 'file'); onSaved(canPick() ? `تم حفظ الملف «${saved}.circuit» في المكان الذي اخترته ✓` : `تم تنزيل «${saved}.circuit» إلى مجلد التنزيلات ✓`);
      }
      onClose();
    } catch (e) { if (!isAbort(e)) setMsg('تعذّر الحفظ: ' + e); setBusy(false); }
  };
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={(e) => e.stopPropagation()}>
      <h3>🗂 حفظ المشروع</h3>
      <label>اسم المشروع<input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} /></label>
      <label>مكان التخزين</label>
      <div className="opts">
        <button className={where === 'db' ? 'on' : ''} onClick={() => setWhere('db')}>🗄 داخل التطبيق<small>قاعدة SQLite مع مجلدات</small></button>
        <button className={where === 'file' ? 'on' : ''} onClick={() => setWhere('file')}>💻 ملف على جهازي<small>اختر الموقع والمجلد بنفسك</small></button>
      </div>
      {where === 'db' ? (
        <label>المجلد (اختر مجلداً موجوداً أو اكتب اسم مجلد جديد)
          <input list="folders" placeholder="مثال: الأقسام / السنة الأولى" value={folder} onChange={(e) => setFolder(e.target.value)} />
          <datalist id="folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
        </label>
      ) : <p className="tip">{canPick() ? 'ستظهر نافذة النظام لاختيار الموقع والمجلد، وبعدها يحفظ زر «حفظ» في نفس الملف مباشرة.' : 'متصفحك لا يدعم اختيار المجلد: سيُنزَّل الملف إلى مجلد التنزيلات (فعّل «السؤال عن مكان الحفظ» في إعدادات المتصفح لاختيار المجلد).'}</p>}
      {msg && <div className="st me">{msg}</div>}
      <div className="ac"><button className="primary" disabled={busy} onClick={save}>{where === 'db' ? '💾 حفظ' : '💾 اختيار المكان والحفظ…'}</button><button onClick={onClose}>إلغاء</button></div>
    </div></div>
  );
}

/** فتح: المشاريع المخزّنة مرتبة حسب المجلدات + فتح ملف من الجهاز */
export function OpenDialog({ onClose }: { onClose: () => void }) {
  const [rows, setRows] = useState<ProjectRow[]>([]), [msg, setMsg] = useState('');
  const refresh = () => listProjects().then(setRows).catch((e) => setMsg('تعذّر قراءة القاعدة: ' + e));
  useEffect(() => { refresh(); }, []);
  const groups = useMemo(() => { const m = new Map<string, ProjectRow[]>(); rows.forEach((r) => m.set(r.folder, [...(m.get(r.folder) ?? []), r])); return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ar')); }, [rows]);
  const open = async (r: ProjectRow) => {
    if (!confirmDiscard()) return;
    try { const p = await loadProject(r.id); store.load(p.comps, p.wires, { id: r.id, name: r.name, folder: r.folder, where: 'db' }); onClose(); } catch (e) { setMsg('تعذّر الفتح: ' + e); }
  };
  const del = async (r: ProjectRow) => {
    if (!window.confirm(`حذف المشروع «${r.name}» نهائياً؟`)) return;
    await deleteProject(r.id); if (store.project.where === 'db' && store.project.id === r.id) store.setProject(null, r.name); refresh();
  };
  const openFile = async () => {
    try { const p = await openFromFile(); if (!confirmDiscard()) return; store.load(p.comps, p.wires, { name: p.name, where: 'file' }); onClose(); }
    catch (e) { if (!isAbort(e)) setMsg('تعذّر فتح الملف: ' + (e instanceof Error ? e.message : e)); }
  };
  return (
    <div className="modal" onClick={onClose}><div className="dlg" onClick={(e) => e.stopPropagation()}>
      <h3>📂 فتح مشروع</h3>
      <button onClick={openFile}>💻 فتح ملف من جهازي (.circuit)…</button>
      {msg && <div className="st me">{msg}</div>}
      <h4>المشاريع المخزّنة داخل التطبيق</h4>
      {groups.map(([f, list]) => (<div key={f}><h5>📁 {f || 'بدون مجلد'}</h5><ul>{list.map((r) => (
        <li key={r.id}><span>{r.name}{store.project.where === 'db' && store.project.id === r.id ? ' ✓' : ''}<small className="mut"> — {new Date(r.updated).toLocaleString('ar')}</small></span>
          <button onClick={() => open(r)}>فتح</button><button onClick={() => del(r)}>حذف</button></li>))}</ul></div>))}
      {!rows.length && <p className="mut">لا توجد مشاريع محفوظة بعد.</p>}
      <button onClick={onClose}>إغلاق</button>
    </div></div>
  );
}
