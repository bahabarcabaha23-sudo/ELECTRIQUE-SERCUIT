import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Board } from './board/Board';
import { store } from './store';
import { useStore } from './useStore';
import { NAMES } from './engine/types';
import type { CompType } from './engine/types';
import { fI, fR, fV } from './engine/format';
import { saveProject } from './db/sqlite';
import { canSaveSilently, isAbort, saveToFile } from './db/files';
import Palette from './ui/Palette';
import Panel from './ui/Panel';
import CanvasView from './ui/CanvasView';
import { OpenDialog, SaveDialog, confirmDiscard } from './ui/Projects';

const Group = ({ title, children }: { title: string; children: ReactNode }) => (<div className="grp"><span className="gl">{title}</span><div className="gb">{children}</div></div>);

export default function App() {
  const st = useStore(), board = useRef<Board | null>(null), [zoom, setZoom] = useState(100), [dlg, setDlg] = useState<null | 'save' | 'open'>(null), [note, setNote] = useState('');
  const say = (t: string) => { setNote(t); setTimeout(() => setNote(''), 5000); };
  const fit = () => { if (!board.current?.fit()) say('اللوحة فارغة: لا توجد دارة لتكبيرها.'); };
  const selectAll = () => { if (st.selectAll()) say(`تم تحديد الدارة كاملة (${st.comps.length} عنصر، ${st.wires.length} سلك). اسحبها لنقلها أو اضغط «تكبير على الدارة».`); else say('لا توجد دارة لتحديدها.'); };
  const add = (t: CompType | 'wire' | 'wire-l') => { const p: [number, number] = [425 + Math.random() * 250, 225 + Math.random() * 200]; if (t === 'wire' || t === 'wire-l') st.addWire(p, t === 'wire-l' ? 'L' : 'straight'); else st.addComp(t, p); };
  /** حفظ سريع في نفس المكان السابق (قاعدة التطبيق أو الملف)، وإلا تُفتح نافذة اختيار المكان */
  const quickSave = async () => {
    const p = st.project;
    try {
      if (p.where === 'db' && p.id) { await saveProject(p.name, st.comps, st.wires, p.id, p.folder); st.setProject(p.id, p.name, p.folder, 'db'); say(`تم حفظ «${p.name}» ✓`); }
      else if (p.where === 'file' && canSaveSilently()) { const n = await saveToFile(p.name, st.comps, st.wires, false); st.setProject(null, n, '', 'file'); say(`تم حفظ الملف «${n}.circuit» ✓`); }
      else setDlg('save');
    } catch (e) { if (!isAbort(e)) say('تعذّر الحفظ: ' + e); }
  };
  const newProject = () => { if (confirmDiscard()) st.clear(); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName; if (tag === 'SELECT' || tag === 'INPUT') return;
      const mod = e.ctrlKey || e.metaKey, ch = e.key.length === 1;
      if (mod && ch && 'sSس'.includes(e.key)) { e.preventDefault(); e.shiftKey ? setDlg('save') : quickSave(); }
      else if (mod && ch && 'oOخ'.includes(e.key)) { e.preventDefault(); setDlg('open'); }
      else if (mod && ch && 'aAش'.includes(e.key)) { e.preventDefault(); selectAll(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') store.removeSelected();
      else if (ch && 'rRقر'.includes(e.key)) store.rotate();
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  const p = st.project, hasSel = st.sel.all || st.sel.comp !== null || st.sel.wire !== null;
  return (
    <div className="app">
      <header>
        <div className="lg"><span>⚡</span><div><b>مختبر الدارات الكهربائية</b><small>منهاج الفيزياء للتعليم المتوسط — تركيب ومحاكاة</small></div></div>
        <span className="pname" title="المشروع الحالي">{p.where === 'file' ? '💻' : p.where === 'db' ? '🗄' : '📄'} {p.folder ? `${p.folder} / ` : ''}{p.name}{st.isDirty() ? ' ●' : ''}</span>
        <Group title="المشروع">
          <button onClick={newProject}>＋ جديد</button>
          <button onClick={() => setDlg('open')} title="Ctrl + O">📂 فتح</button>
          <button className="primary" onClick={quickSave} title="Ctrl + S">💾 حفظ</button>
          <button onClick={() => setDlg('save')} title="Ctrl + Shift + S">🗂 حفظ باسم / اختيار المكان</button>
        </Group>
      </header>
      <main>
        <Palette onAdd={add} />
        <section className="cv">
          <div className="tools">
            <Group title="تحرير">
              <button onClick={() => st.undo()}>↶ تراجع</button>
              <button onClick={selectAll} title="Ctrl + A">▣ تحديد الدارة كاملة</button>
              <button disabled={!hasSel || st.sel.all} onClick={() => st.rotate()} title="R">⟳ تدوير</button>
              <button disabled={!hasSel} onClick={() => st.removeSelected()} title="Delete">🗑 حذف</button>
            </Group>
            <Group title="العرض">
              <button onClick={fit}>⤢ تكبير على الدارة</button>
              <button onClick={() => board.current?.zoomCenter(1.25)} title="تكبير">＋</button>
              <button onClick={() => board.current?.zoomCenter(0.8)} title="تصغير">－</button>
              <button onClick={() => board.current?.resetView()} title="إعادة العرض الكامل">{zoom}%</button>
            </Group>
          </div>
          <CanvasView boardRef={board} onZoom={setZoom} />
          {note && <div className="toast">{note}</div>}
          <div className="meters">
            {st.comps.length === 0 ? <span className="mut">المقاييس (I ، U ، R) ستظهر هنا عند إضافة العناصر وربط الدارة.</span> :
              st.comps.map((c) => { const r = st.sim.results[c.id]; return (
                <div key={c.id} className="chip"><b>{NAMES[c.t]}</b><span className="ltr">{c.t === 'battery' ? `U=${c.V}V ` : c.t === 'voltmeter' ? '' : `R=${fR(c)} `}{c.t !== 'battery' && c.t !== 'ammeter' ? `U=${fV(r?.dv ?? 0)} ` : ''}{c.t !== 'voltmeter' ? `I=${fI(r?.i ?? 0)}` : ''}</span></div>); })}
            <div className={`chip ${st.sim.status === 'closed' ? 'ok' : ''}`}><b>{st.sim.status === 'closed' ? 'الدارة سليمة ومغلقة ✓' : 'قيد التركيب / الفحص'}</b></div>
          </div>
        </section>
        <Panel onFit={fit} />
      </main>
      {dlg === 'save' && <SaveDialog onClose={() => setDlg(null)} onSaved={say} />}
      {dlg === 'open' && <OpenDialog onClose={() => setDlg(null)} />}
    </div>
  );
}
