import { useCallback, useEffect, useRef, useState } from 'react';
import BuildingRiserSvg from '../../board/residential/BuildingRiserSvg';
import type { ResidentialBoard } from '../../board/residential/ResidentialBoard';
import UnifilarDiagramSvg from '../../board/residential/UnifilarDiagramSvg';
import { CONDUCTOR_META } from '../../engine/residential/catalog';
import { getExamTaskById } from '../../engine/residential/exam';
import { getResidentialLessonById, RESIDENTIAL_LESSONS } from '../../engine/residential/lessons';
import type { ConductorRole, ResCompType, WireGauge } from '../../engine/residential/types';
import { residentialStore } from '../../residentialStore';
import { useResidentialStore } from '../../useResidentialStore';
import type { ResViewMode } from '../../board/residential/projection3d';
import Residential3DView from './Residential3DView';
import ResidentialCanvasView from './ResidentialCanvasView';
import ResidentialPalette from './ResidentialPalette';
import ResidentialPanel from './ResidentialPanel';
import ResidentialReportModal from './ResidentialReportModal';
import ComponentContextMenu from '../guide/ComponentContextMenu';
import ComponentGuideWindow from '../guide/ComponentGuideWindow';
import type { ContextMenuRequest, GuideOpenRequest } from '../../education/types';

export default function ResidentialWorkspace({
  note,
  onToast,
}: {
  note: string;
  onToast: (msg: string) => void;
}) {
  const st = useResidentialStore();
  const board = useRef<ResidentialBoard | null>(null);
  const [maximized, setMaximized] = useState(false);
  const [maximized3d, setMaximized3d] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [ctxMenu, setCtxMenu] = useState<ContextMenuRequest | null>(null);
  const [guideReq, setGuideReq] = useState<GuideOpenRequest | null>(null);

  const switchViewMode = useCallback(
    (mode: ResViewMode) => {
      if (st.resMode === 'building' && st.buildingView === 'riser') {
        residentialStore.setBuildingView('apartment');
      } else if (st.resMode === 'dossier') {
        residentialStore.exitDossierToEdit();
      }
      residentialStore.setViewMode(mode);
      if (mode !== '3d') {
        setTimeout(() => board.current?.fit(), 70);
      }
    },
    [st.buildingView, st.resMode],
  );

  const emptyFit = useCallback(() => {
    onToast('اللوحة فارغة: أضف عناصر التركيب السكني أولاً.');
  }, [onToast]);

  const fit = useCallback(() => {
    if (!board.current?.fit()) emptyFit();
  }, [emptyFit]);

  const selectAll = useCallback(() => {
    if (residentialStore.selectAll()) {
      onToast(`تم تحديد التركيب كاملاً (${residentialStore.comps.length} عنصر، ${residentialStore.wires.length} موصل).`);
    } else {
      onToast('لا توجد عناصر لتحديدها.');
    }
  }, [onToast]);

  const handleSelectWireRole = (role: ConductorRole) => {
    const already = st.tool === 'wire' && st.activeRole === role;
    residentialStore.setActiveRole(role);
    const nextTool = already ? 'select' : 'wire';
    residentialStore.setTool(nextTool);
    if (nextTool === 'wire') {
      onToast(`وضع توصيل ${CONDUCTOR_META[role].label} (${residentialStore.activeGauge}mm²) مفعّل.`);
    }
  };

  const handleSelectGauge = (gauge: WireGauge) => {
    residentialStore.setActiveGauge(gauge);
  };

  const handleAddComp = (t: ResCompType) => {
    const existing = residentialStore.comps;
    let chosen: [number, number] | null = null;
    for (let row = 0; row < 4 && !chosen; row++) {
      for (let col = 0; col < 5 && !chosen; col++) {
        const cx = 200 + col * 175;
        const cy = 175 + row * 125;
        if (!existing.some((c) => Math.hypot(c.x - cx, c.y - cy) < 115)) {
          chosen = [cx, cy];
        }
      }
    }
    const idx = existing.length;
    const fallback: [number, number] = [225 + (idx % 4) * 175, 175 + Math.floor(idx / 4) * 125];
    residentialStore.addComp(t, chosen ?? fallback);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
      const mod = e.ctrlKey || e.metaKey;
      const ch = e.key.length === 1;
      if (e.key === 'Escape') {
        if (board.current?.cancelPendingWire(true)) return;
        if (maximized || maximized3d) {
          setMaximized(false);
          setMaximized3d(false);
          return;
        }
        residentialStore.select(null, null);
        return;
      }
      if (!mod && !e.altKey) {
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          board.current?.zoomCenter(1.25);
          return;
        }
        if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          board.current?.zoomCenter(0.8);
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          if (board.current && !board.current.fit()) emptyFit();
          return;
        }
      }
      if (mod && ch && 'aAش'.includes(e.key)) {
        e.preventDefault();
        selectAll();
      } else if (mod && ch && 'zZئ'.includes(e.key)) {
        e.preventDefault();
        residentialStore.undo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        residentialStore.removeSelected();
      } else if (ch && 'rRقر'.includes(e.key)) {
        e.preventDefault();
        residentialStore.rotate();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [emptyFit, maximized, maximized3d, selectAll]);

  const isNonCanvasView =
    (st.resMode === 'building' && st.buildingView === 'riser') || st.resMode === 'dossier';
  const viewMode = st.view3d.viewMode;
  const show2D = !isNonCanvasView && (viewMode === '2d' || viewMode === 'dual');
  const show3D = !isNonCanvasView && (viewMode === '3d' || viewMode === 'dual');

  const hasSel = st.sel.all || st.sel.comp !== null || st.sel.wire !== null;
  const canUndo = st.canUndo();
  const topo = st.topology;
  const analysis = st.analysis;
  const safety = st.safety;

  const examTaskPending = st.resMode === 'exam' && !st.examSubmissions[st.activeExamTaskId];
  const activeExamTask = st.resMode === 'exam' ? getExamTaskById(st.activeExamTaskId) : null;

  const statusTagClass = examTaskPending
    ? 'warn'
    : safety.verdict === 'danger'
      ? 'err'
      : safety.verdict === 'warning'
        ? 'warn'
        : safety.verdict === 'compliant'
          ? 'ok'
          : '';

  const statusTagText = examTaskPending
    ? '🔒 قيد الاختبار العملي — بانتظار التسليم'
    : analysis.status === 'empty'
      ? '• في انتظار العناصر'
      : safety.verdict === 'danger'
        ? `⚠ خطر حرج (${safety.criticalCount}) · ${safety.scorePct}%`
        : safety.verdict === 'warning'
          ? `• تحذير (${safety.warningCount}) · ${safety.scorePct}%`
          : `✓ سليم ومطابق تعليمياً (${safety.scorePct}%)`;

  const activeLesson = st.resMode === 'lessons' ? getResidentialLessonById(st.activeLessonId) : null;

  return (
    <main className="ws" data-testid="residential-workspace">
      <ResidentialPalette
        tool={st.tool}
        activeRole={st.activeRole}
        activeGauge={st.activeGauge}
        onSelectWireRole={handleSelectWireRole}
        onSelectGauge={handleSelectGauge}
        onAddComp={handleAddComp}
      />

      <section className="cv">
        <div className="toolbar" role="toolbar" aria-label="أدوات التركيبات السكنية">
          <div className="mode-switch" role="group" aria-label="وضع القسم السكني">
            <button
              type="button"
              className={st.resMode === 'free' ? 'on' : ''}
              data-testid="res-mode-free"
              onClick={() => {
                residentialStore.setResMode('free');
                setTimeout(() => board.current?.fit(), 60);
              }}
            >
              📐 تركيب حر
            </button>
            <button
              type="button"
              className={st.resMode === 'lessons' ? 'on' : ''}
              data-testid="res-mode-lessons"
              onClick={() => {
                residentialStore.setResMode('lessons');
                setTimeout(() => board.current?.fit(), 260);
                onToast('تم تفعيل الدروس المتدرجة: أكمل التوصيلات وتابع قائمة التحقق والمراقب الآني.');
              }}
            >
              📖 الدروس ({st.completedLessonIds.length}/{RESIDENTIAL_LESSONS.length})
            </button>
            <button
              type="button"
              className={st.resMode === 'building' ? 'on' : ''}
              data-testid="res-mode-building"
              onClick={() => {
                residentialStore.setResMode('building');
                setTimeout(() => board.current?.fit(), 260);
                onToast('تم تحميل مخطط الشقة والعمود الصاعد للعمارة.');
              }}
            >
              🏢 الشقة والعمارة
            </button>
            <button
              type="button"
              className={st.resMode === 'exam' ? 'on' : ''}
              data-testid="res-mode-exam"
              onClick={() => {
                residentialStore.setResMode('exam');
                setTimeout(() => board.current?.fit(), 260);
                onToast('بدء الاختبار العملي للتركيبات السكنية: نفّذ المهام الثلاث وسلمها للتقييم.');
              }}
            >
              🎓 الاختبار والتقرير
            </button>
            <button
              type="button"
              className={st.resMode === 'commissioning' ? 'on' : ''}
              data-testid="res-mode-commissioning"
              onClick={() => {
                residentialStore.setResMode('commissioning');
                setTimeout(() => board.current?.fit(), 260);
                onToast('وضع الفحص الميداني وحفظ المشاريع السكنية.');
              }}
            >
              🔬 الفحص والمشاريع
            </button>
            <button
              type="button"
              className={st.resMode === 'dossier' ? 'on' : ''}
              data-testid="res-mode-dossier"
              onClick={() => {
                residentialStore.setResMode('dossier');
                onToast('المخطط أحادي الخط التلقائي وجرد العتاد والموصلات.');
              }}
            >
              📐 المخطط الأحادي
            </button>
          </div>

          <span className="vdiv" aria-hidden="true" />

          <div className="mode-switch" role="group" aria-label="وضع العرض الهندسي 2D و 3D">
            <button
              type="button"
              className={!isNonCanvasView && viewMode === '2d' ? 'on' : ''}
              data-testid="view-mode-2d"
              onClick={() => switchViewMode('2d')}
              title="عرض المخطط ثنائي الأبعاد"
            >
              2D مخطط
            </button>
            <button
              type="button"
              className={!isNonCanvasView && viewMode === '3d' ? 'on' : ''}
              data-testid="view-mode-3d"
              onClick={() => switchViewMode('3d')}
              title="العرض المعماري ثلاثي الأبعاد"
            >
              🧊 3D مجسم
            </button>
            <button
              type="button"
              className={!isNonCanvasView && viewMode === 'dual' ? 'on' : ''}
              data-testid="view-mode-dual"
              onClick={() => switchViewMode('dual')}
              title="عرض متزامن جنباً إلى جنب 2D + 3D"
            >
              ◫ مزدوج
            </button>
          </div>

          <span className="vdiv" aria-hidden="true" />

          {st.resMode === 'building' && (
            <>
              <div className="mode-switch" role="group" aria-label="عرض الشقة أو العمود الصاعد">
                <button
                  type="button"
                  className={st.buildingView === 'apartment' ? 'on' : ''}
                  data-testid="building-view-apt"
                  onClick={() => {
                    residentialStore.setBuildingView('apartment');
                    setTimeout(() => board.current?.fit(), 60);
                  }}
                >
                  🗺️ مخطط الشقة
                </button>
                <button
                  type="button"
                  className={st.buildingView === 'riser' ? 'on' : ''}
                  data-testid="building-view-riser"
                  onClick={() => residentialStore.setBuildingView('riser')}
                >
                  🏢 العمود الصاعد
                </button>
              </div>
              <span className="vdiv" aria-hidden="true" />
            </>
          )}

          <div className="tgrp">
            <button
              type="button"
              className={st.tool === 'wire' ? 'on' : ''}
              aria-pressed={st.tool === 'wire'}
              onClick={() => {
                const next = st.tool === 'wire' ? 'select' : 'wire';
                residentialStore.setTool(next);
              }}
              title="وضع رسم الموصلات (Esc للإلغاء)"
            >
              <span
                className="res-role-dot"
                style={{ backgroundColor: CONDUCTOR_META[st.activeRole].colorHex }}
                aria-hidden="true"
              />
              <span>موصل {st.activeRole} ({st.activeGauge}mm²)</span>
            </button>
          </div>

          <span className="vdiv" aria-hidden="true" />

          <div className="tgrp">
            <button type="button" disabled={!canUndo} onClick={() => residentialStore.undo()} title="Ctrl + Z">
              ↶ تراجع
            </button>
            <button type="button" onClick={selectAll} title="Ctrl + A">
              ▣ تحديد الكل
            </button>
            <button type="button" disabled={!hasSel} onClick={() => residentialStore.rotate()} title="R">
              ⟳ تدوير
            </button>
            <button type="button" disabled={!hasSel} onClick={() => residentialStore.removeSelected()} title="Delete">
              🗑 حذف
            </button>
          </div>

          <span className="vdiv" aria-hidden="true" />

          <div className="tgrp">
            {st.resMode === 'free' ? (
              <button
                type="button"
                onClick={() => {
                  residentialStore.loadStarterSample();
                  board.current?.fit();
                  onToast('تم تحميل نموذج التغذية والحماية والإنارة البسيطة.');
                }}
              >
                ⚡ نموذج بداية
              </button>
            ) : st.resMode === 'lessons' ? (
              <button
                type="button"
                onClick={() => {
                  residentialStore.resetActiveLesson();
                  requestAnimationFrame(() => board.current?.fit());
                  onToast('تمت إعادة ضبط الدرس إلى نقطة البداية.');
                }}
              >
                ↺ إعادة الدرس
              </button>
            ) : st.resMode === 'building' ? (
              <button
                type="button"
                onClick={() => {
                  residentialStore.selectApartmentPreset(st.activeApartmentPresetId);
                  requestAnimationFrame(() => board.current?.fit());
                  onToast('تمت إعادة تحميل نموذج الشقة الحالي.');
                }}
              >
                ↺ إعادة الشقة
              </button>
            ) : st.resMode === 'exam' ? (
              <button
                type="button"
                onClick={() => {
                  residentialStore.resetActiveExamTask();
                  requestAnimationFrame(() => board.current?.fit());
                  onToast('تمت إعادة ضبط مهمة الاختبار الحالية.');
                }}
              >
                ↺ إعادة المهمة
              </button>
            ) : st.resMode === 'dossier' ? (
              <button
                type="button"
                onClick={() => {
                  residentialStore.exitDossierToEdit();
                  setTimeout(() => board.current?.fit(), 60);
                }}
              >
                ✏️ تعديل على اللوحة
              </button>
            ) : (
              <button
                type="button"
                disabled={!st.comps.some((c) => c.t === 'rcd')}
                onClick={() => {
                  residentialStore.testRcdTrip();
                  onToast('تم تنفيذ نبضة اختبار زر DDR 30mA.');
                }}
              >
                ⚡ اختبار التفاضلي
              </button>
            )}
            <button
              type="button"
              disabled={!st.comps.length && !st.wires.length}
              onClick={() => residentialStore.clear()}
            >
              مسح اللوحة
            </button>
          </div>
        </div>

        <div className="stage-wrap">
          <div className={`stage-split${show2D && show3D ? ' split' : ''}`}>
            <div
              className="res-stage-pane"
              style={!show2D ? { display: 'none' } : undefined}
            >
              <ResidentialCanvasView
                boardRef={board}
                maximized={maximized}
                hidden={!show2D}
                showHeader={show2D && show3D}
                onToggleMax={() => setMaximized((v) => !v)}
                onEmptyFit={emptyFit}
                onContextMenuReq={setCtxMenu}
              />
            </div>
            <div
              className="res-stage-pane"
              style={!show3D ? { display: 'none' } : undefined}
            >
              <Residential3DView
                hidden={!show3D}
                maximized={maximized3d}
                onToggleMax={() => setMaximized3d((v) => !v)}
                onContextMenuReq={setCtxMenu}
                onOpenGuide={setGuideReq}
              />
            </div>
            {st.resMode === 'building' && st.buildingView === 'riser' && (
              <BuildingRiserSvg
                config={st.riserConfig}
                riser={st.riserAnalysis}
                safety={safety}
                onEditApartment={() => {
                  residentialStore.setBuildingView('apartment');
                  setTimeout(() => board.current?.fit(), 60);
                }}
              />
            )}
            {st.resMode === 'dossier' && (
              <UnifilarDiagramSvg
                unifilar={st.unifilar}
                selectedCompId={st.sel.comp}
                onSelectComp={(id) => residentialStore.select(id, null)}
                onEditCircuit={() => {
                  residentialStore.exitDossierToEdit();
                  setTimeout(() => board.current?.fit(), 60);
                }}
                onLoadSample={() => {
                  residentialStore.selectApartmentPreset('apt-f3-standard');
                  residentialStore.setResMode('dossier');
                  onToast('تم تحميل شقة F3 قياسية وتوليد مخططها أحادي الخط.');
                }}
              />
            )}
          </div>
          {note && <div className={`toast${maximized || maximized3d ? ' above-max' : ''}`}>{note}</div>}
        </div>

        <div className={`meters-dock${dockOpen ? ' open' : ''}`} data-testid="residential-dock">
          <div className="meters-head">
            <button
              type="button"
              className="meters-toggle"
              aria-expanded={dockOpen}
              onClick={() => setDockOpen((v) => !v)}
            >
              <span>{dockOpen ? '▾' : '▸'}</span>
              <span>التحليل الكهربائي والمراقب الآني</span>
              {topo.totalComps > 0 && <span className="mut tnum">({topo.totalComps})</span>}
            </button>
            <span className={`status-tag ${statusTagClass}`} data-testid="dock-safety-status">
              {statusTagText}
            </span>
          </div>
          {dockOpen && (
            <div className="meters-body">
              <div className="mitem">
                <b>الاستطاعة</b>
                <span className="ltr tnum" data-testid="dock-power">{analysis.totalPowerW} W</span>
              </div>
              <div className="mitem">
                <b>التيار الكلي</b>
                <span className="ltr tnum" data-testid="dock-current">{analysis.totalCurrentA.toFixed(2)} A</span>
              </div>
              <div className="mitem">
                <b>تنبيهات حرجة</b>
                <span className="tnum" data-testid="dock-critical">{examTaskPending ? '—' : safety.criticalCount}</span>
              </div>
              <div className="mitem">
                <b>تحذيرات</b>
                <span className="tnum" data-testid="dock-warning">{examTaskPending ? '—' : safety.warningCount}</span>
              </div>
              <div className="mitem">
                <b>الموصلات</b>
                <span className="ltr tnum">
                  L:{topo.countsByRole.L} · N:{topo.countsByRole.N} · PE:{topo.countsByRole.PE} · SW:{topo.countsByRole.SW}
                </span>
              </div>
              {activeLesson && st.lessonEval && (
                <div className="mitem" data-testid="dock-lesson-progress">
                  <b>{activeLesson.trackLabel}</b>
                  <span className="tnum">
                    {st.lessonEval.completedSteps}/{st.lessonEval.totalSteps} {st.lessonEval.passed ? '✓' : ''}
                  </span>
                </div>
              )}
              {st.resMode === 'building' && (
                <div className="mitem" data-testid="dock-riser-summary">
                  <b>العمود الصاعد</b>
                  <span className="tnum">{st.riserAnalysis.totalApartments} شقق</span>
                  <span className="ltr tnum">
                    {st.riserAnalysis.recommendedRiserGaugeMm2}mm² · ΔU {st.riserAnalysis.voltageDropPct.toFixed(2)}%
                  </span>
                </div>
              )}
              {st.resMode === 'exam' && activeExamTask && (
                <div className="mitem" data-testid="dock-exam-progress">
                  <b>مهمة {activeExamTask.order}/3</b>
                  <span className="ltr tnum">
                    {st.examSummary.scoreOutOf20}/{st.examSummary.maxScore}
                  </span>
                </div>
              )}
              {st.resMode === 'commissioning' && (
                <div className="mitem" data-testid="dock-commissioning-summary">
                  <b>الفحص الميداني</b>
                  <span className="tnum">
                    {st.commissioning.overallStatus === 'ready'
                      ? 'جاهز للتشغيل ✓'
                      : st.commissioning.overallStatus === 'failed'
                        ? 'فشل الفحص ⚠'
                        : 'قيد الاستكمال'}
                  </span>
                  <span className="ltr tnum">{st.commissioning.readyPct}%</span>
                </div>
              )}
              {st.resMode === 'dossier' && (
                <div className="mitem" data-testid="dock-dossier-summary">
                  <b>اللوحة والجرد</b>
                  <span className="ltr tnum">
                    {st.unifilar.bom.recommendedEnclosureModules} DIN · {st.unifilar.bom.totalCableMeters.toFixed(1)} m
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <ResidentialPanel onFit={fit} onOpenGuide={setGuideReq} />
      {st.reportModalOpen && (
        <ResidentialReportModal
          report={residentialStore.getCompetencyReport()}
          onClose={() => residentialStore.setReportModalOpen(false)}
          onNewExam={() => {
            residentialStore.startNewExam();
            setTimeout(() => board.current?.fit(), 80);
          }}
        />
      )}

      {ctxMenu && (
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
          onToggle={ctxMenu.compId ? () => residentialStore.toggleComp(ctxMenu.compId!) : undefined}
          onRotate={ctxMenu.kind === 'comp' ? () => residentialStore.rotate() : undefined}
          onToggleCorner={ctxMenu.kind === 'wire' ? () => residentialStore.toggleCorner() : undefined}
          onDelete={() => residentialStore.removeSelected()}
        />
      )}

      {guideReq && (
        <ComponentGuideWindow
          req={guideReq}
          onClose={() => setGuideReq(null)}
          onSelectEntry={(next) => setGuideReq(next)}
          onReturnToComponent={(r) => {
            setGuideReq(null);
            if (r.originCompId && residentialStore.comps.some((c) => c.id === r.originCompId)) {
              residentialStore.select(r.originCompId, null);
            } else if (
              r.originWireIndex !== undefined &&
              r.originWireIndex !== null &&
              residentialStore.wires[r.originWireIndex]
            ) {
              residentialStore.select(null, r.originWireIndex);
            }
          }}
        />
      )}
    </main>
  );
}
