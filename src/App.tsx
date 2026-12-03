import { useCallback, useEffect, useRef, useState } from 'react';
import type { Board } from './board/Board';
import type { ViewControls } from './board/viewMath';
import { store } from './store';
import { useStore } from './useStore';
import { exerciseStore, useExercises } from './exerciseStore';
import { GRADE_PLAN } from './engine/exercises';
import { NAMES } from './engine/types';
import type { CompType } from './engine/types';
import { fI, fR, fV, fVs } from './engine/format';
import { isCircuitComplete } from './engine/status';
import { saveProject } from './db/sqlite';
import { canSaveSilently, isAbort, saveToFile } from './db/files';
import Palette from './ui/Palette';
import Panel from './ui/Panel';
import ExercisePanel from './ui/ExercisePanel';
import LevelPicker from './ui/LevelPicker';
import CanvasView from './ui/CanvasView';
import RealView from './ui/RealView';
import { OpenDialog, SaveDialog, confirmDiscard } from './ui/Projects';
import ResidentialWorkspace from './ui/residential/ResidentialWorkspace';
import ComponentContextMenu from './ui/guide/ComponentContextMenu';
import ComponentGuideWindow from './ui/guide/ComponentGuideWindow';
import type { ContextMenuRequest, GuideOpenRequest } from './education/types';

type PaneId = 'schem' | 'real';

export default function App() {
  const st = useStore();
  const exStore = useExercises();
  const isExerciseMode = exStore.mode !== 'free';
  const isExerciseModeRef = useRef(isExerciseMode);
  isExerciseModeRef.current = isExerciseMode;
  const [residentialMode, setResidentialMode] = useState(false);
  const residentialModeRef = useRef(residentialMode);
  residentialModeRef.current = residentialMode;

  const board = useRef<Board | null>(null);
  const realControls = useRef<ViewControls | null>(null);
  const hoverPane = useRef<PaneId | null>(null);
  const [dlg, setDlg] = useState<null | 'save' | 'open'>(null);
  const [note, setNote] = useState('');
  const [metersOpen, setMetersOpen] = useState(true);
  const [realEnabled, setRealEnabled] = useState(true);
  const [maxPane, setMaxPane] = useState<null | PaneId>(null);
  const maxPaneRef = useRef<null | PaneId>(null);
  maxPaneRef.current = maxPane;
  const [ctxMenu, setCtxMenu] = useState<ContextMenuRequest | null>(null);
  const [guideReq, setGuideReq] = useState<GuideOpenRequest | null>(null);

  const completeNow = isCircuitComplete(st.sim, st.comps);
  const [debouncedComplete, setDebouncedComplete] = useState(completeNow);
  const showReal = realEnabled && debouncedComplete;
  const showRealRef = useRef(showReal);
  showRealRef.current = showReal;

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedComplete(completeNow), 400);
    return () => window.clearTimeout(id);
  }, [completeNow]);

  useEffect(() => {
    if (!showReal && maxPane === 'real') setMaxPane(null);
  }, [showReal, maxPane]);

  const toastTimer = useRef<number | null>(null);
  const say = useCallback((t: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setNote(t);
    toastTimer.current = window.setTimeout(() => setNote(''), 4000);
  }, []);

  useEffect(() => {
    exerciseStore.onToast = say;
    exerciseStore.onFitBoard = () => {
      if (!board.current?.fit()) board.current?.resetView();
    };
    return () => {
      exerciseStore.onToast = undefined;
      exerciseStore.onFitBoard = undefined;
    };
  }, [say]);

  const emptyFit = useCallback(() => {
    say('اللوحة فارغة: لا توجد دارة لتكبيرها.');
  }, [say]);

  const fit = useCallback(() => {
    if (!board.current?.fit()) emptyFit();
  }, [emptyFit]);

  const selectAll = useCallback(() => {
    if (store.selectAll()) {
      say(`تم تحديد الدارة كاملة (${store.comps.length} عنصر، ${store.wires.length} سلك).`);
    } else {
      say('لا توجد دارة لتحديدها.');
    }
  }, [say]);

  const handleHoverChange = useCallback((id: PaneId | null) => {
    hoverPane.current = id;
  }, []);

  const toggleMax = useCallback((id: PaneId) => {
    setMaxPane((prev) => (prev === id ? null : id));
  }, []);

  const add = (t: CompType | 'wire' | 'wire-l') => {
    if (t === 'wire') {
      const next = store.tool === 'wire' ? 'select' : 'wire';
      store.setTool(next);
      if (next === 'wire') say('وضع السلك المستقيم مفعّل: انقر على نقطة توصيل أولى ثم ثانية (Esc للإلغاء).');
      return;
    }
    const idx = store.comps.length;
    const p: [number, number] = [300 + (idx % 4) * 150, 225 + Math.floor(idx / 4) * 125];
    if (t === 'wire-l') store.addWire(p, 'L');
    else store.addComp(t, p);
  };

  /** حفظ سريع في نفس المكان السابق (قاعدة التطبيق أو الملف)، وإلا تُفتح نافذة اختيار المكان */
  const quickSave = async () => {
    if (isExerciseModeRef.current) return;
    const p = store.project;
    try {
      if (p.where === 'db' && p.id) {
        await saveProject(p.name, store.comps, store.wires, p.id, p.folder);
        store.setProject(p.id, p.name, p.folder, 'db');
        say(`تم حفظ «${p.name}» ✓`);
      } else if (p.where === 'file' && canSaveSilently()) {
        const n = await saveToFile(p.name, store.comps, store.wires, false);
        store.setProject(null, n, '', 'file');
        say(`تم حفظ الملف «${n}.circuit» ✓`);
      } else {
        setDlg('save');
      }
    } catch (e) {
      if (!isAbort(e)) say('تعذّر الحفظ: ' + e);
    }
  };

  const newProject = () => {
    if (isExerciseModeRef.current) return;
    if (confirmDiscard()) store.clear();
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (residentialModeRef.current) return;
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
      const mod = e.ctrlKey || e.metaKey;
      const ch = e.key.length === 1;
      if (e.key === 'Escape') {
        if (board.current?.cancelPendingWire(true)) return;
        if (maxPaneRef.current !== null) {
          setMaxPane(null);
          return;
        }
        store.select(null, null);
        return;
      }
      if (!mod && !e.altKey) {
        const targetId: PaneId =
          maxPaneRef.current ??
          (hoverPane.current === 'real' && showRealRef.current ? 'real' : 'schem');
        const ctrl = targetId === 'real' ? realControls.current : board.current;
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          ctrl?.zoomCenter(1.25);
          return;
        }
        if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          ctrl?.zoomCenter(0.8);
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          if (ctrl && !ctrl.fit()) emptyFit();
          return;
        }
      }
      if (mod && ch && 'sSس'.includes(e.key)) {
        e.preventDefault();
        if (isExerciseModeRef.current) return;
        e.shiftKey ? setDlg('save') : quickSave();
      } else if (mod && ch && 'oOخ'.includes(e.key)) {
        e.preventDefault();
        if (isExerciseModeRef.current) return;
        setDlg('open');
      } else if (mod && ch && 'aAش'.includes(e.key)) {
        e.preventDefault();
        selectAll();
      } else if (mod && ch && 'zZئ'.includes(e.key)) {
        e.preventDefault();
        store.undo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        store.removeSelected();
      } else if (ch && 'rRقر'.includes(e.key)) {
        e.preventDefault();
        store.rotate();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [emptyFit, selectAll]);

  const p = st.project;
  const hasSel = st.sel.all || st.sel.comp !== null || st.sel.wire !== null;
  const canUndo = st.canUndo();
  const isClosed = st.sim.status === 'closed';

  const activeEx = exStore.activeExercise;
  const compCounts: Partial<Record<CompType, number>> = {};
  if (isExerciseMode) {
    for (const c of st.comps) {
      compCounts[c.t] = (compCounts[c.t] ?? 0) + 1;
    }
  }

  const lockProjectActions = isExerciseMode || residentialMode;

  return (
    <div className="app" data-mode={residentialMode ? 'residential' : exStore.mode}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-ico" aria-hidden="true">⚡</span>
          <span className="brand-title">مختبر الدارات الكهربائية</span>
        </div>

        <div className="mode-switch" role="group" aria-label="وضع المختبر">
          <button
            type="button"
            className={!residentialMode && !isExerciseMode ? 'on' : ''}
            aria-pressed={!residentialMode && !isExerciseMode}
            onClick={() => {
              setResidentialMode(false);
              if (isExerciseMode) exerciseStore.exitToFreeMode();
            }}
          >
            🧪 الوضع الحر
          </button>
          <button
            type="button"
            className={!residentialMode && isExerciseMode ? 'on' : ''}
            aria-pressed={!residentialMode && isExerciseMode}
            onClick={() => {
              setResidentialMode(false);
              if (!isExerciseMode) exerciseStore.enterExerciseMode();
            }}
          >
            🎓 التمارين
          </button>
          <button
            type="button"
            className={residentialMode ? 'on' : ''}
            aria-pressed={residentialMode}
            onClick={() => {
              setCtxMenu(null);
              setGuideReq(null);
              setResidentialMode(true);
            }}
            data-testid="mode-residential-btn"
          >
            🏠 التركيبات السكنية
          </button>
        </div>

        <span className="pname" title={residentialMode ? 'التركيبات السكنية' : isExerciseMode ? 'وضع التمارين' : 'المشروع الحالي'}>
          {residentialMode ? (
            '🏠 التركيبات الكهربائية السكنية'
          ) : isExerciseMode ? (
            exStore.activeGrade ? `🎓 ${GRADE_PLAN[exStore.activeGrade].label}` : '🎓 اختيار المستوى'
          ) : (
            <>
              {p.where === 'file' ? '💻' : p.where === 'db' ? '🗄' : '📄'}{' '}
              {p.folder ? `${p.folder} / ` : ''}
              {p.name}
              {st.isDirty() ? ' ●' : ''}
            </>
          )}
        </span>

        <div className="top-actions" role="group" aria-label="المشروع">
          <button type="button" disabled={lockProjectActions} onClick={newProject}>＋ جديد</button>
          <button type="button" disabled={lockProjectActions} onClick={() => setDlg('open')} title="Ctrl + O">📂 فتح</button>
          <button type="button" disabled={lockProjectActions} className="primary" onClick={quickSave} title="Ctrl + S">💾 حفظ</button>
          <button type="button" disabled={lockProjectActions} onClick={() => setDlg('save')} title="Ctrl + Shift + S">🗂 حفظ باسم</button>
        </div>
      </header>

      {residentialMode ? (
        <ResidentialWorkspace note={note} onToast={say} />
      ) : (
      <main className="ws">
        <Palette
          tool={st.tool}
          onAdd={add}
          allowedTypes={isExerciseMode && activeEx ? activeEx.palette : undefined}
          maxCounts={isExerciseMode && activeEx ? activeEx.max : undefined}
          counts={isExerciseMode ? compCounts : undefined}
        />

        <section className="cv">
          <div className="toolbar" role="toolbar" aria-label="أدوات التحرير والعرض">
            <div className="tgrp">
              <button
                type="button"
                className={st.tool === 'wire' ? 'on' : ''}
                aria-pressed={st.tool === 'wire'}
                onClick={() => add('wire')}
                title="وضع رسم السلك المستقيم (Esc للإلغاء)"
              >
                ✎ سلك مستقيم
              </button>
            </div>

            <span className="vdiv" aria-hidden="true" />

            <div className="tgrp">
              <button type="button" disabled={!canUndo} onClick={() => st.undo()} title="Ctrl + Z">
                ↶ تراجع
              </button>
              <button type="button" onClick={selectAll} title="Ctrl + A">
                ▣ تحديد الدارة كاملة
              </button>
              <button type="button" disabled={!hasSel} onClick={() => st.rotate()} title="R">
                ⟳ تدوير
              </button>
              <button type="button" disabled={!hasSel} onClick={() => st.removeSelected()} title="Delete">
                🗑 حذف
              </button>
            </div>

            <span className="vdiv" aria-hidden="true" />

            <div className="tgrp">
              <button
                type="button"
                className={realEnabled ? 'on' : ''}
                aria-pressed={realEnabled}
                onClick={() => setRealEnabled((v) => !v)}
                title="إظهار أو إخفاء العرض الواقعي للأجهزة عند اكتمال الدارة"
              >
                🔌 الأجهزة الحقيقية
              </button>
            </div>
          </div>

          <div className="stage-wrap">
            <div className={`stage-split${showReal ? ' split' : ''}`} data-testid="stage-split" data-split={showReal ? '1' : '0'}>
              <CanvasView
                key="schema-canvas"
                boardRef={board}
                showHeader={showReal}
                maximized={maxPane === 'schem'}
                hidden={maxPane === 'real'}
                onToggleMax={() => toggleMax('schem')}
                onEmptyFit={emptyFit}
                onHoverChange={handleHoverChange}
                onContextMenuReq={setCtxMenu}
              />
              {showReal && (
                <RealView
                  key="real-canvas"
                  controlsRef={realControls}
                  maximized={maxPane === 'real'}
                  hidden={maxPane === 'schem'}
                  onToggleMax={() => toggleMax('real')}
                  onEmptyFit={emptyFit}
                  onHoverChange={handleHoverChange}
                  onContextMenuReq={setCtxMenu}
                />
              )}
            </div>
            {note && <div className={`toast${maxPane ? ' above-max' : ''}`}>{note}</div>}
          </div>

          <div className={`meters-dock${metersOpen ? ' open' : ''}`}>
            <div className="meters-head">
              <button
                type="button"
                className="meters-toggle"
                aria-expanded={metersOpen}
                onClick={() => setMetersOpen((v) => !v)}
              >
                <span>{metersOpen ? '▾' : '▸'}</span>
                <span>المقاييس والنتائج</span>
                {st.comps.length > 0 && <span className="mut tnum">({st.comps.length})</span>}
              </button>
              <span className={`status-tag ${isClosed ? 'ok' : ''}`}>
                {isClosed ? '✓ الدارة سليمة ومغلقة' : '• قيد التركيب / الفحص'}
              </span>
            </div>
            {metersOpen && (
              <div className="meters-body">
                {st.comps.length === 0 ? (
                  <span className="mut">ستظهر قيم الشدة والتوتر والمقاومة (I / U / R) هنا عند تركيب الدارة.</span>
                ) : (
                  st.comps.map((c) => {
                    const r = st.sim.results[c.id];
                    return (
                      <div key={c.id} className="mitem">
                        <b>{NAMES[c.t]}</b>
                        <span className="ltr tnum">
                          {c.t === 'battery'
                            ? `U=${c.V}V`
                            : c.t === 'inductor'
                              ? `L=${c.L ?? 10}mH · R=${fR(c)}`
                              : c.t === 'voltmeter' || c.t === 'diode' || c.t === 'transistor'
                                ? ''
                                : `R=${fR(c)}`}
                          {c.t !== 'battery' && c.t !== 'ammeter'
                            ? `${c.t === 'voltmeter' || c.t === 'diode' || c.t === 'transistor' ? '' : ' · '}U=${c.t === 'voltmeter' ? fVs(r?.dv ?? 0) : fV(r?.dv ?? 0)}`
                            : ''}
                          {c.t !== 'voltmeter' ? ` · I=${fI(r?.i ?? 0)}` : ''}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </section>

        {isExerciseMode ? <ExercisePanel /> : <Panel onFit={fit} onOpenGuide={setGuideReq} />}
      </main>
      )}

      {!residentialMode && dlg === 'save' && <SaveDialog onClose={() => setDlg(null)} onSaved={say} />}
      {!residentialMode && dlg === 'open' && <OpenDialog onClose={() => setDlg(null)} />}
      {!residentialMode && exStore.pickerOpen && <LevelPicker />}

      {!residentialMode && ctxMenu && (
        <ComponentContextMenu
          req={ctxMenu}
          onClose={() => setCtxMenu(null)}
          onExplain={(r) =>
            setGuideReq({
              domain: r.domain,
              componentId: r.componentId,
              originCompId: r.compId ?? null,
              originWireIndex: r.wireIndex ?? null,
            })
          }
          onToggle={ctxMenu.compId ? () => store.toggleSwitch(ctxMenu.compId!) : undefined}
          onRotate={ctxMenu.kind === 'comp' ? () => store.rotate() : undefined}
          onToggleCorner={ctxMenu.kind === 'wire' ? () => store.toggleCorner() : undefined}
          onDelete={() => store.removeSelected()}
        />
      )}

      {!residentialMode && guideReq && (
        <ComponentGuideWindow
          req={guideReq}
          onClose={() => setGuideReq(null)}
          onSelectEntry={(next) => setGuideReq(next)}
          onReturnToComponent={(r) => {
            setGuideReq(null);
            if (r.originCompId && store.comps.some((c) => c.id === r.originCompId)) {
              store.select(r.originCompId, null);
            } else if (
              r.originWireIndex !== undefined &&
              r.originWireIndex !== null &&
              store.wires[r.originWireIndex]
            ) {
              store.select(null, r.originWireIndex);
            }
          }}
        />
      )}
    </div>
  );
}
