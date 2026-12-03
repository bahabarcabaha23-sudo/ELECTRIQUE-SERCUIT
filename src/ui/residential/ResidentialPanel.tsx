import { useEffect, useRef, useState } from 'react';
import {
  APARTMENT_PRESETS,
  getApartmentPresetById,
  RES_ROOM_META,
  RES_ROOM_ORDER,
} from '../../engine/residential/building';
import { CONDUCTOR_META, RES_CATALOG, WIRE_GAUGES, ZONE_LABELS } from '../../engine/residential/catalog';
import { getExamTaskById, RESIDENTIAL_EXAM_TASKS } from '../../engine/residential/exam';
import { getResidentialLessonById, RESIDENTIAL_LESSONS } from '../../engine/residential/lessons';
import type { ConductorRole, InstallZone, ResRoomId, WireGauge } from '../../engine/residential/types';
import { residentialStore } from '../../residentialStore';
import { useResidentialStore } from '../../useResidentialStore';
import {
  DEFAULT_TYPE_HEIGHTS_M,
  getComponentDefaultElevationM,
  getComponentElevationM,
} from '../../board/residential/projection3d';
import {
  getResCompEnglishName,
  getResCompImageUrl,
  getResWireEnglishName,
  getResWireImageUrl,
} from '../../board/residential/residentialAssets';
import { useSmartPanel } from '../useSmartPanel';
import ResidentialCommissioningPanel from './ResidentialCommissioningPanel';
import ResidentialDossierPanel from './ResidentialDossierPanel';
import type { GuideOpenRequest } from '../../education/types';

const CONDUCTOR_ROLES: readonly ConductorRole[] = ['L', 'N', 'PE', 'SW'];
const ZONES: readonly InstallZone[] = ['dry', 'wet', 'bathroom'];
const MCB_RATINGS = [10, 16, 20, 32] as const;
const MAIN_RATINGS = [25, 32, 40, 63] as const;
const RCD_RATINGS = [40, 63] as const;
const POWER_OPTIONS = [40, 60, 100, 500, 1500, 2000, 2500, 3500, 5500, 7200] as const;
const TIMER_DELAYS = [1, 2, 3, 5] as const;

const TRIP_LABELS = {
  none: 'مغلق (جاهز)',
  manual: 'مفصول يدوياً',
  short: 'فصل تلقائي: دارة قِصر',
  earth_fault: 'فصل تلقائي: تسرب/تأريض',
  overload: 'فصل تلقائي: زيادة حمل',
} as const;

export default function ResidentialPanel({
  onFit,
  onOpenGuide,
}: {
  onFit: () => void;
  onOpenGuide?: (req: GuideOpenRequest) => void;
}) {
  const smart = useSmartPanel();
  const st = useResidentialStore();
  const [stepsOpen, setStepsOpen] = useState(true);
  const [zSettingsOpen, setZSettingsOpen] = useState(false);
  const prevResModeRef = useRef(st.resMode);
  const comp = st.comps.find((c) => c.id === st.sel.comp);
  const wire = st.sel.wire !== null ? st.wires[st.sel.wire] : undefined;
  const spec = comp ? RES_CATALOG[comp.t] : undefined;
  const compZ = comp
    ? getComponentElevationM(comp, st.view3d.heights, st.view3d.walls.ceilingHeightM)
    : null;
  const compDefaultZ = comp
    ? getComponentDefaultElevationM(comp, st.view3d.walls.ceilingHeightM, st.view3d.heights.typeHeights)
    : null;
  const hasCompZOverride = comp ? st.view3d.heights.zOverrides[comp.id] !== undefined : false;
  const compSim = comp ? st.analysis.compResults[comp.id] : undefined;
  const wireSim = wire ? st.analysis.wireResults[wire.id] : undefined;
  const safety = st.safety;
  const activeLesson = st.resMode === 'lessons' ? getResidentialLessonById(st.activeLessonId) : null;
  const activeLessonIdx = activeLesson
    ? RESIDENTIAL_LESSONS.findIndex((l) => l.id === activeLesson.id)
    : -1;
  const nextLesson =
    activeLessonIdx >= 0 && activeLessonIdx + 1 < RESIDENTIAL_LESSONS.length
      ? RESIDENTIAL_LESSONS[activeLessonIdx + 1]
      : null;

  useEffect(() => {
    if (prevResModeRef.current === 'free' && st.resMode !== 'free' && !smart.manualOpen) {
      smart.toggleManual();
    }
    prevResModeRef.current = st.resMode;
  }, [smart, st.resMode]);

  const activePreset =
    st.resMode === 'building' ? getApartmentPresetById(st.activeApartmentPresetId) : null;
  const activeExamTask = st.resMode === 'exam' ? getExamTaskById(st.activeExamTaskId) : null;
  const activeExamSub = activeExamTask ? st.examSubmissions[activeExamTask.id] ?? null : null;
  const examTaskPending = Boolean(activeExamTask && !activeExamSub);

  const toggleLabel = smart.manualOpen
    ? 'تصغير نافذة الخصائص والمراقب والعودة للوضع التلقائي'
    : 'تكبير وتثبيت نافذة الخصائص والمراقب';

  const verdictLabel =
    safety.verdict === 'empty'
      ? 'لوحة فارغة'
      : safety.verdict === 'danger'
        ? 'خطر سلامة حرج'
        : safety.verdict === 'warning'
          ? 'يحتاج مراجعة'
          : 'سليم ومطابق تعليمياً';

  return (
    <aside
      id="pr"
      className={`panel smart-panel smart-end${smart.expanded ? ' expanded' : ''}${smart.manualOpen ? ' manual' : ''}`}
      aria-label="الخصائص والمراقب السكني"
      data-testid="residential-panel"
      {...smart.panelProps}
    >
      <button
        type="button"
        className={`smart-toggle-btn${smart.manualOpen ? ' on' : ''}`}
        aria-controls="res-pr-body"
        aria-label={toggleLabel}
        title={smart.manualOpen ? 'تصغير (وضع تلقائي)' : smart.expanded ? 'تكبير وتثبيت' : 'فتح وتكبير'}
        {...smart.toggleButtonProps}
      >
        {smart.manualOpen ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
            <path d="M5 5v14" />
          </svg>
        ) : smart.expanded ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 3 21 3 21 9" />
            <polyline points="9 21 3 21 3 15" />
            <line x1="21" y1="3" x2="14" y2="10" />
            <line x1="3" y1="21" x2="10" y2="14" />
          </svg>
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 18l6-6-6-6" />
            <path d="M19 5v14" />
          </svg>
        )}
      </button>

      <button
        type="button"
        className="smart-rail"
        tabIndex={-1}
        aria-hidden={smart.expanded}
        aria-label="فتح الخصائص والمراقب السكني"
        {...smart.railButtonProps}
      >
        <span className="smart-ico" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <line x1="4" y1="7" x2="20" y2="7" />
            <circle cx="9" cy="7" r="2.2" fill="currentColor" />
            <line x1="4" y1="14" x2="20" y2="14" />
            <circle cx="15" cy="14" r="2.2" fill="currentColor" />
            <line x1="4" y1="20" x2="20" y2="20" />
          </svg>
        </span>
        <span className="smart-rail-title">
          الخصائص والمراقب {safety.criticalCount > 0 ? `(${safety.criticalCount} ⚠)` : ''}
        </span>
      </button>

      <div className="smart-drawer">
        <div className="aside-head smart-head">
          <div className="smart-head-main">
            <span className="smart-ico" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="7" x2="20" y2="7" />
                <circle cx="9" cy="7" r="2.2" fill="currentColor" />
                <line x1="4" y1="14" x2="20" y2="14" />
                <circle cx="15" cy="14" r="2.2" fill="currentColor" />
                <line x1="4" y1="20" x2="20" y2="20" />
              </svg>
            </span>
            <span className="smart-title">الخصائص والمراقب الذكي</span>
          </div>
          {st.comps.length > 0 && (
            examTaskPending ? (
              <span className="res-score-tag warning" data-testid="safety-score-badge">
                🔒
              </span>
            ) : (
              <span className={`res-score-tag ${safety.verdict} tnum`} data-testid="safety-score-badge">
                {safety.scorePct}%
              </span>
            )
          )}
        </div>

        <div id="res-pr-body" className="smart-body" aria-hidden={!smart.expanded}>
          {/* قسم الدروس المتدرجة (المرحلة الثالثة + أوضاع التعلم) */}
          {activeLesson && st.lessonEval && (
            <div className="panel-sec res-lesson-sec" data-testid="res-lessons-section">
              <div className="res-learn-switch" role="group" aria-label="أسلوب التدريب">
                <button
                  type="button"
                  className={st.learningMode === 'guided' ? 'on' : ''}
                  data-testid="learning-mode-guided"
                  onClick={() => residentialStore.setLearningMode('guided')}
                >
                  🧭 وضع موجّه
                </button>
                <button
                  type="button"
                  className={st.learningMode === 'practice' ? 'on' : ''}
                  data-testid="learning-mode-practice"
                  onClick={() => residentialStore.setLearningMode('practice')}
                >
                  🛠️ ممارسة مستقلة
                </button>
              </div>

              <div className="res-lesson-map" role="tablist" aria-label="قائمة الدروس السكنية">
                {RESIDENTIAL_LESSONS.map((lesson) => {
                  const isActive = lesson.id === activeLesson.id;
                  const isDone = st.completedLessonIds.includes(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`ex-pill res-lesson-pill${isActive ? ' active' : ''}${isDone ? ' done' : ''}`}
                      data-testid={`res-lesson-pill-${lesson.order}`}
                      title={lesson.title}
                      onClick={() => {
                        residentialStore.selectLesson(lesson.id);
                        requestAnimationFrame(() => onFit());
                      }}
                    >
                      <span>{lesson.order}</span>
                      <span>{isDone ? '✓' : ''}</span>
                    </button>
                  );
                })}
              </div>

              <div className="ex-meta-row">
                <span className="ex-badge">{activeLesson.trackLabel}</span>
                <span className="res-diff-tag">{activeLesson.difficulty}</span>
              </div>

              <div className="ex-title">{activeLesson.title}</div>
              <p className="ex-goal">{activeLesson.goal}</p>

              <div className="res-std-chips">
                {activeLesson.standardRefs.map((ref) => (
                  <span key={ref} className="res-std-chip ltr">{ref}</span>
                ))}
              </div>

              {st.lessonEval.passed && (
                <div className="ex-solved-card" data-testid="res-lesson-passed">
                  <div className="ex-solved-head">
                    <b>✓ تم إتقان الدرس بنجاح</b>
                    <span className="tnum">{st.lessonEval.completedSteps}/{st.lessonEval.totalSteps}</span>
                  </div>
                  <p className="ex-lesson">{st.lessonEval.summary}</p>
                  {nextLesson && (
                    <button
                      type="button"
                      className="full-btn pri"
                      data-testid="res-next-lesson-btn"
                      onClick={() => {
                        residentialStore.selectLesson(nextLesson.id);
                        requestAnimationFrame(() => onFit());
                      }}
                    >
                      الدرس التالي: {nextLesson.trackLabel} ←
                    </button>
                  )}
                </div>
              )}

              {st.learningMode === 'guided' ? (
                <div className="ex-steps">
                  <button
                    type="button"
                    className="res-steps-toggle"
                    aria-expanded={stepsOpen}
                    onClick={() => setStepsOpen((v) => !v)}
                  >
                    <span>{stepsOpen ? '▾' : '▸'} خطوات التنفيذ ({activeLesson.steps.length})</span>
                  </button>
                  {stepsOpen && (
                    <ol>
                      {activeLesson.steps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  )}
                </div>
              ) : (
                <div className="st mi" data-testid="practice-mode-banner">
                  🛠️ <b>وضع الممارسة المستقلة:</b> الخطوات التفصيلية والتلميحات ونموذج الحل مخفية لاختبار اعتمادك الذاتي على المعايير.
                </div>
              )}

              <div className="sub-head">
                قائمة التحقق الآنية ({st.lessonEval.completedSteps}/{st.lessonEval.totalSteps})
              </div>
              <ul className="ex-rules" data-testid="res-lesson-checklist">
                {st.lessonEval.checklist.map((item) => (
                  <li key={item.id} className={item.ok ? 'ok' : ''}>
                    <span className="ex-rule-ico">{item.ok ? '✓' : '○'}</span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>

              <div className="ac ex-actions">
                {st.learningMode === 'guided' && (
                  <button
                    type="button"
                    disabled={st.lessonHintIndex >= activeLesson.hints.length}
                    data-testid="res-lesson-hint-btn"
                    onClick={() => residentialStore.revealNextHint()}
                  >
                    💡 تلميح ({st.lessonHintIndex}/{activeLesson.hints.length})
                  </button>
                )}
                <button
                  type="button"
                  data-testid="res-lesson-reset-btn"
                  onClick={() => {
                    residentialStore.resetActiveLesson();
                    requestAnimationFrame(() => onFit());
                  }}
                >
                  ↺ إعادة
                </button>
                {st.learningMode === 'guided' && (
                  <button
                    type="button"
                    data-testid="res-lesson-solution-btn"
                    onClick={() => {
                      residentialStore.loadLessonReferenceSolution();
                      requestAnimationFrame(() => onFit());
                    }}
                  >
                    👁 نموذج الحل
                  </button>
                )}
              </div>

              {st.learningMode === 'guided' && st.lessonHintIndex > 0 && (
                <div className="ex-hints-list" data-testid="res-lesson-hints">
                  {activeLesson.hints.slice(0, st.lessonHintIndex).map((h, i) => (
                    <div key={i} className="st mi">
                      💡 تلميح {i + 1}: {h}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* قسم تمديدات الشقة والعمود الصاعد للعمارة (المرحلة الرابعة) */}
          {st.resMode === 'building' && activePreset && (
            <div className="panel-sec res-building-sec" data-testid="res-building-section">
              <div className="res-monitor-head">
                <div className="sub-head">نماذج الشقة والعمارة</div>
                <span className={`res-verdict ${st.riserAnalysis.verdict}`}>
                  {st.riserAnalysis.verdict === 'compliant'
                    ? 'متناسق'
                    : st.riserAnalysis.verdict === 'warning'
                      ? 'تنبيه انتقائية'
                      : 'خطر تحميل'}
                </span>
              </div>

              <div className="res-preset-list">
                {APARTMENT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`res-preset-btn${preset.id === activePreset.id ? ' on' : ''}`}
                    data-testid={`apt-preset-${preset.id}`}
                    onClick={() => {
                      residentialStore.selectApartmentPreset(preset.id);
                      requestAnimationFrame(() => onFit());
                    }}
                  >
                    <b>{preset.title}</b>
                    <small>{preset.subtitle}</small>
                  </button>
                ))}
              </div>

              <div className="sub-head" style={{ marginTop: 10 }}>
                جدول الغرف والدارات (Bilan par pièce)
              </div>
              <div className="res-room-table-wrap" data-testid="room-schedule">
                <table className="m-table">
                  <thead>
                    <tr>
                      <th>الغرفة / الفضاء</th>
                      <th>الاستطاعة</th>
                      <th>التيار</th>
                      <th>PE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {st.roomSchedule.map((row) => (
                      <tr key={row.roomId}>
                        <td className="res-room-cell">
                          <span>{row.icon}</span> {RES_ROOM_META[row.roomId].shortLabel}
                        </td>
                        <td className="tnum ltr">{row.activePowerW}W</td>
                        <td className="tnum ltr">{row.activeCurrentA.toFixed(1)}A</td>
                        <td>
                          {row.hasCriticalAlert ? '⚠' : row.allEarthed ? '✓' : '○'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="sub-head" style={{ marginTop: 10 }}>
                إعدادات العمود الصاعد للعمارة
              </div>
              <div className="res-riser-grid">
                <label className="fld">
                  <span>عدد الطوابق</span>
                  <select
                    value={st.riserConfig.floors}
                    data-testid="riser-floors-select"
                    onChange={(e) => residentialStore.setRiserConfig({ floors: Number(e.target.value) })}
                  >
                    {[2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>{n} طوابق</option>
                    ))}
                  </select>
                </label>
                <label className="fld">
                  <span>شقق / طابق</span>
                  <select
                    value={st.riserConfig.aptsPerFloor}
                    onChange={(e) => residentialStore.setRiserConfig({ aptsPerFloor: Number(e.target.value) })}
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>{n} شقق</option>
                    ))}
                  </select>
                </label>
                <label className="fld">
                  <span>القاطع الرئيسي للعمارة</span>
                  <select
                    value={st.riserConfig.buildingMainBreakerA}
                    data-testid="riser-main-breaker-select"
                    onChange={(e) =>
                      residentialStore.setRiserConfig({
                        buildingMainBreakerA: Number(e.target.value) as 63 | 100 | 125 | 160 | 250,
                      })
                    }
                  >
                    {[63, 100, 125, 160, 250].map((a) => (
                      <option key={a} value={a}>{a} أمبير</option>
                    ))}
                  </select>
                </label>
                <label className="fld">
                  <span>تعرفة الشقق المجاورة</span>
                  <select
                    value={st.riserConfig.neighborTariffA}
                    onChange={(e) =>
                      residentialStore.setRiserConfig({
                        neighborTariffA: Number(e.target.value) as 15 | 30 | 45,
                      })
                    }
                  >
                    <option value={15}>15 أمبير (3.45 ك.ف.أ)</option>
                    <option value={30}>30 أمبير (6.9 ك.ف.أ)</option>
                    <option value={45}>45 أمبير (10.3 ك.ف.أ)</option>
                  </select>
                </label>
                <label className="fld">
                  <span>طول العمود الصاعد</span>
                  <select
                    value={st.riserConfig.riserLengthM}
                    onChange={(e) => residentialStore.setRiserConfig({ riserLengthM: Number(e.target.value) })}
                  >
                    {[14, 21, 28, 36, 48].map((mLen) => (
                      <option key={mLen} value={mLen}>{mLen} م</option>
                    ))}
                  </select>
                </label>
                <label className="fld">
                  <span>حساسية DDR العام (S)</span>
                  <select
                    value={st.riserConfig.buildingRcdMa}
                    onChange={(e) =>
                      residentialStore.setRiserConfig({
                        buildingRcdMa: Number(e.target.value) as 300 | 500,
                      })
                    }
                  >
                    <option value={300}>300 mA انتقائي</option>
                    <option value={500}>500 mA انتقائي</option>
                  </select>
                </label>
              </div>

              <div className="res-telemetry" style={{ marginTop: 8 }} data-testid="riser-metrics">
                <span><b>التيار التقديري:</b> <span className="ltr tnum">{st.riserAnalysis.designCurrentA.toFixed(1)} A</span></span>
                <span><b>معامل التزامن:</b> <span className="ltr tnum">ks={st.riserAnalysis.diversityFactorKs.toFixed(2)}</span></span>
                <span><b>مقطع العمود:</b> <span className="ltr tnum">{st.riserAnalysis.recommendedRiserGaugeMm2} mm²</span></span>
                <span><b>هبوط التوتر:</b> <span className="ltr tnum">{st.riserAnalysis.voltageDropPct.toFixed(2)}%</span></span>
              </div>

              <div className="res-audit-list" data-testid="riser-audit-notes">
                {st.riserAnalysis.auditNotes.map((note) => (
                  <div
                    key={note.id}
                    className={`st ${note.severity === 'critical' ? 'me' : note.severity === 'warning' ? 'ma' : 'mo'}`}
                  >
                    <b>{note.title}</b>
                    <div>{note.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* قسم الاختبار العملي والتقييم الختامي (المرحلة الخامسة) */}
          {st.resMode === 'exam' && activeExamTask && (
            <div className="panel-sec res-exam-sec" data-testid="res-exam-section">
              <div className="res-monitor-head">
                <div className="sub-head">الاختبار العملي التقييمي</div>
                <span className={`res-verdict ${st.examSummary.passed ? 'compliant' : 'warning'} tnum`}>
                  {st.examSummary.scoreOutOf20}/{st.examSummary.maxScore}
                </span>
              </div>

              <div className="res-exam-map" role="tablist" aria-label="مهام الاختبار العملي">
                {RESIDENTIAL_EXAM_TASKS.map((task) => {
                  const sub = st.examSubmissions[task.id];
                  const isActive = task.id === activeExamTask.id;
                  return (
                    <button
                      key={task.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`ex-pill res-lesson-pill${isActive ? ' active' : ''}${sub?.passed ? ' done' : ''}`}
                      data-testid={`res-exam-pill-${task.order}`}
                      onClick={() => {
                        residentialStore.selectExamTask(task.id);
                        requestAnimationFrame(() => onFit());
                      }}
                    >
                      <span>مهمة {task.order}</span>
                      <span>{sub ? (sub.passed ? '✓' : '•') : ''}</span>
                    </button>
                  );
                })}
              </div>

              <div className="ex-meta-row">
                <span className="ex-badge tnum">{activeExamTask.maxPoints} نقاط</span>
                <span className="res-std-chip ltr">{activeExamTask.standardRef}</span>
              </div>

              <div className="ex-title">{activeExamTask.title}</div>
              <p className="ex-goal">{activeExamTask.scenario}</p>

              {activeExamSub && (
                <div className={`st ${activeExamSub.passed ? 'mo' : 'ma'}`} data-testid="exam-task-result">
                  <div className="res-exam-res-head">
                    <b>{activeExamSub.passed ? '✓ مهمة ناجحة' : '⚠ تحتاج إتماماً'}</b>
                    <span className="tnum ltr">{activeExamSub.pointsEarned}/{activeExamSub.maxPoints}</span>
                  </div>
                  <p style={{ margin: '4px 0' }}>{activeExamSub.feedback}</p>
                  <ul className="res-exam-crit-list">
                    {activeExamSub.criteria.map((c) => (
                      <li key={c.id} className={c.ok ? 'ok' : ''}>
                        <span>{c.ok ? '✓' : '✗'} {c.label}</span>
                        <span className="tnum ltr">{c.points}/{c.maxPoints}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="ac ex-actions">
                <button
                  type="button"
                  className="pri"
                  data-testid="exam-submit-task-btn"
                  onClick={() => residentialStore.submitActiveExamTask()}
                >
                  ✓ تسليم وتصحيح المهمة
                </button>
                <button
                  type="button"
                  data-testid="exam-reset-task-btn"
                  onClick={() => {
                    residentialStore.resetActiveExamTask();
                    requestAnimationFrame(() => onFit());
                  }}
                >
                  ↺ إعادة
                </button>
              </div>

              <button
                type="button"
                className="full-btn"
                data-testid="exam-open-report-btn"
                onClick={() => residentialStore.setReportModalOpen(true)}
              >
                📄 عرض التقرير الختامي ({st.examSummary.scoreOutOf20}/{st.examSummary.maxScore})
              </button>

              {st.bestExamScore !== null && (
                <p className="tip" style={{ marginTop: 6 }}>
                  أفضل علامة مسجلة: <b className="tnum ltr">{st.bestExamScore}/20</b>
                </p>
              )}
            </div>
          )}

          {/* قسم الفحص الميداني ومكتبة المشاريع المستقلة (المرحلة السادسة) */}
          {st.resMode === 'commissioning' && <ResidentialCommissioningPanel onFit={onFit} />}

          {/* قسم المخطط أحادي الخط وجرد العتاد والموصلات (المرحلة الثامنة) */}
          {st.resMode === 'dossier' && <ResidentialDossierPanel />}

          {/* إعداد الموصل النشط للرسم */}
          <div className="panel-sec">
            <div className="sub-head">الموصل النشط للتوصيل</div>
            <div className="res-role-grid" role="group" aria-label="اختيار دور الموصل">
              {CONDUCTOR_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={st.activeRole === r ? 'on' : ''}
                  aria-pressed={st.activeRole === r}
                  onClick={() => residentialStore.setActiveRole(r)}
                >
                  <span
                    className="res-role-dot"
                    style={{ backgroundColor: CONDUCTOR_META[r].colorHex }}
                    aria-hidden="true"
                  />
                  <span className="ltr">{r}</span>
                </button>
              ))}
            </div>
            <label className="fld">
              <span>مقطع السلك الافتراضي</span>
              <select
                value={st.activeGauge}
                onChange={(e) => residentialStore.setActiveGauge(Number(e.target.value) as WireGauge)}
              >
                {WIRE_GAUGES.map((g) => (
                  <option key={g} value={g}>
                    {g} mm²
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* إعدادات الارتفاعات ثلاثية الأبعاد (Z-Axis) */}
          <div className="panel-sec" data-testid="z-axis-settings-section">
            <button
              type="button"
              className="res-steps-toggle"
              aria-expanded={zSettingsOpen}
              data-testid="toggle-z-settings-btn"
              onClick={() => setZSettingsOpen((v) => !v)}
            >
              <span>
                {zSettingsOpen ? '▾' : '▸'} إعدادات الارتفاعات (Z-Axis 3D)
              </span>
            </button>
            {zSettingsOpen && (
              <div className="res-z-settings-body">
                <label className="fld">
                  <span>
                    ارتفاع السقف: <b className="tnum ltr">{st.view3d.walls.ceilingHeightM.toFixed(2)} m</b>
                  </span>
                  <input
                    type="range"
                    min={2.4}
                    max={3.6}
                    step={0.05}
                    value={st.view3d.walls.ceilingHeightM}
                    data-testid="ceiling-height-slider"
                    onChange={(e) =>
                      residentialStore.setWallSettings({ ceilingHeightM: Number(e.target.value) })
                    }
                  />
                </label>
                <div className="res-z-grid">
                  <label className="fld">
                    <span>المفاتيح (m)</span>
                    <input
                      type="number"
                      min={0.6}
                      max={1.8}
                      step={0.05}
                      value={st.view3d.heights.typeHeights.switch_1way ?? DEFAULT_TYPE_HEIGHTS_M.switch_1way}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        residentialStore.setTypeDefaultHeight('switch_1way', v);
                        residentialStore.setTypeDefaultHeight('switch_2way', v);
                        residentialStore.setTypeDefaultHeight('switch_intermediate', v);
                        residentialStore.setTypeDefaultHeight('push_button', v);
                      }}
                    />
                  </label>
                  <label className="fld">
                    <span>المآخذ الجافة (m)</span>
                    <input
                      type="number"
                      min={0.15}
                      max={1.5}
                      step={0.05}
                      value={st.view3d.heights.typeHeights.socket ?? DEFAULT_TYPE_HEIGHTS_M.socket}
                      onChange={(e) => residentialStore.setTypeDefaultHeight('socket', Number(e.target.value))}
                    />
                  </label>
                  <label className="fld">
                    <span>علب التمديد (m)</span>
                    <input
                      type="number"
                      min={1.8}
                      max={3.2}
                      step={0.05}
                      value={st.view3d.heights.typeHeights.junction_box ?? DEFAULT_TYPE_HEIGHTS_M.junction_box}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        residentialStore.setTypeDefaultHeight('junction_box', v);
                        residentialStore.setTypeDefaultHeight('conduit', v);
                      }}
                    />
                  </label>
                  <label className="fld">
                    <span>لوحة التوزيع (m)</span>
                    <input
                      type="number"
                      min={1.0}
                      max={2.2}
                      step={0.05}
                      value={st.view3d.heights.typeHeights.mcb ?? DEFAULT_TYPE_HEIGHTS_M.mcb}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        residentialStore.setTypeDefaultHeight('mcb', v);
                        residentialStore.setTypeDefaultHeight('rcd', v);
                        residentialStore.setTypeDefaultHeight('main_breaker', v);
                      }}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* العنصر أو السلك المحدد */}
          <div className="panel-sec">
            {st.sel.all ? (
              <>
                <div className="prop-title">
                  <b>تحديد كامل التركيب</b>
                  <span className="mut tnum">{st.comps.length} عنصر · {st.wires.length} سلك</span>
                </div>
                <div className="ac">
                  <button type="button" onClick={() => residentialStore.rotate()}>⟳ تدوير الكل</button>
                  <button type="button" onClick={onFit}>⤢ احتواء</button>
                  <button type="button" className="danger" onClick={() => residentialStore.removeSelected()}>🗑 حذف الكل</button>
                </div>
              </>
            ) : comp && spec ? (
              <>
                <div className="res-prop-preview">
                  <img
                    className="res-prop-img"
                    src={getResCompImageUrl(comp.t)}
                    alt={spec.name}
                    draggable={false}
                  />
                  <div className="res-prop-meta">
                    <b>{spec.name}</b>
                    <small className="ltr">{getResCompEnglishName(comp.t)}</small>
                  </div>
                  <span className="mut tnum">• {comp.r}°</span>
                </div>
                {compSim && (
                  <div className="res-telemetry" data-testid="comp-telemetry">
                    <span><b>التوتر:</b> <span className="tnum ltr">{compSim.voltageV} V</span></span>
                    <span><b>التيار:</b> <span className="tnum ltr">{compSim.currentA.toFixed(2)} A</span></span>
                    <span><b>الاستطاعة:</b> <span className="tnum ltr">{compSim.powerW} W</span></span>
                    {(comp.t === 'mcb' || comp.t === 'rcd' || comp.t === 'main_breaker') && (
                      <span className="res-tele-wide">
                        <b>الحماية:</b> {TRIP_LABELS[compSim.trippedBy]}
                      </span>
                    )}
                  </div>
                )}
                <label className="fld">
                  <span>التسمية / الرمز</span>
                  <input
                    type="text"
                    value={comp.label ?? ''}
                    maxLength={24}
                    onChange={(e) => residentialStore.setCompProp(comp.id, { label: e.target.value })}
                  />
                </label>
                <label className="fld">
                  <span>منطقة التركيب</span>
                  <select
                    value={comp.zone ?? 'dry'}
                    onChange={(e) => residentialStore.setCompProp(comp.id, { zone: e.target.value as InstallZone })}
                  >
                    {ZONES.map((z) => (
                      <option key={z} value={z}>
                        {ZONE_LABELS[z]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="fld">
                  <span>الغرفة / الفضاء</span>
                  <select
                    value={comp.room ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      residentialStore.setCompProp(comp.id, {
                        room: val ? (val as ResRoomId) : undefined,
                      });
                    }}
                  >
                    <option value="">تلقائي (غير محدد)</option>
                    {RES_ROOM_ORDER.map((rid) => (
                      <option key={rid} value={rid}>
                        {RES_ROOM_META[rid].icon} {RES_ROOM_META[rid].label}
                      </option>
                    ))}
                  </select>
                </label>
                {compZ !== null && (
                  <div className="fld res-z-comp-box" data-testid="comp-z-control">
                    <div className="res-z-comp-head">
                      <span>الارتفاع الرأسي (Z)</span>
                      <span className="tnum ltr" data-testid="comp-z-value">
                        {compZ.toFixed(2)} m
                      </span>
                    </div>
                    <div className="res-z-comp-row">
                      <input
                        type="range"
                        min={0.05}
                        max={Math.max(0.5, st.view3d.walls.ceilingHeightM - 0.05)}
                        step={0.05}
                        value={compZ}
                        data-testid="comp-z-slider"
                        onChange={(e) => residentialStore.setCompZOverride(comp.id, Number(e.target.value))}
                      />
                      {hasCompZOverride && (
                        <button
                          type="button"
                          className="res-mini-link"
                          data-testid="comp-z-reset"
                          title={`إرجاع للافتراضي (${compDefaultZ?.toFixed(2)}m)`}
                          onClick={() => residentialStore.setCompZOverride(comp.id, undefined)}
                        >
                          افتراضي
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {(spec.propKind === 'mcb' || spec.propKind === 'main_breaker' || spec.propKind === 'rcd') && (
                  <label className="fld">
                    <span>المعيار (A)</span>
                    <select
                      value={comp.ratingA ?? 16}
                      onChange={(e) => residentialStore.setCompProp(comp.id, { ratingA: Number(e.target.value) })}
                    >
                      {(spec.propKind === 'mcb' ? MCB_RATINGS : spec.propKind === 'main_breaker' ? MAIN_RATINGS : RCD_RATINGS).map((a) => (
                        <option key={a} value={a}>
                          {a} A
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {spec.propKind === 'rcd' && (
                  <label className="fld">
                    <span>الحساسية التفاضلية (IΔn)</span>
                    <select
                      value={comp.sensitivityMa ?? 30}
                      onChange={(e) =>
                        residentialStore.setCompProp(comp.id, { sensitivityMa: Number(e.target.value) as 30 | 300 })
                      }
                    >
                      <option value={30}>30 mA (حماية الأشخاص)</option>
                      <option value={300}>300 mA (انتقائية/رئيسي)</option>
                    </select>
                  </label>
                )}
                {(spec.propKind === 'lamp' || spec.propKind === 'socket' || spec.propKind === 'appliance') && (
                  <label className="fld">
                    <span>الاستطاعة التقديرية (W)</span>
                    <select
                      value={comp.powerW ?? 60}
                      onChange={(e) => residentialStore.setCompProp(comp.id, { powerW: Number(e.target.value) })}
                    >
                      {POWER_OPTIONS.map((w) => (
                        <option key={w} value={w}>
                          {w} W
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {spec.propKind === 'timer_stair' && (
                  <label className="fld">
                    <span>زمن التأخير (دقائق)</span>
                    <select
                      value={comp.delayMin ?? 2}
                      onChange={(e) => residentialStore.setCompProp(comp.id, { delayMin: Number(e.target.value) })}
                    >
                      {TIMER_DELAYS.map((m) => (
                        <option key={m} value={m}>
                          {m} دقائق
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {spec.hasToggle && (
                  <button
                    type="button"
                    className="full-btn"
                    onClick={() => residentialStore.toggleComp(comp.id)}
                  >
                    {comp.t === 'switch_2way'
                      ? `تبديل الوضعية (الحالية: ${comp.way === 'B' ? 'L2' : 'L1'})`
                      : comp.t === 'switch_intermediate'
                        ? `تبديل الحالة (${comp.on ? 'متصالب ×' : 'متوازي ='})`
                        : comp.t === 'push_button'
                          ? comp.on
                            ? 'تحرير الزر الضاغط'
                            : 'ضغط الزر الضاغط (نبضة)'
                          : comp.t === 'teleruptor' || comp.t === 'timer_stair'
                            ? comp.on
                              ? 'إيقاف الاختبار اليدوي'
                              : 'اختبار تشغيل يدوي'
                            : comp.on
                              ? 'فصل / فتح'
                              : 'وصل / إغلاق'}
                  </button>
                )}
                <div className="ac">
                  <button type="button" onClick={() => residentialStore.rotate()}>⟳ تدوير 90°</button>
                  <button type="button" className="danger" onClick={() => residentialStore.removeSelected()}>حذف</button>
                </div>
                {onOpenGuide && (
                  <button
                    type="button"
                    className="full-btn"
                    onClick={() =>
                      onOpenGuide({
                        domain: 'residential',
                        componentId: comp.t,
                        originCompId: comp.id,
                        originWireIndex: null,
                      })
                    }
                  >
                    📘 شرح العنصر
                  </button>
                )}
              </>
            ) : wire && st.sel.wire !== null ? (
              <>
                <div className="res-prop-preview">
                  <img
                    className="res-prop-img"
                    src={getResWireImageUrl(wire.role)}
                    alt={CONDUCTOR_META[wire.role].label}
                    draggable={false}
                  />
                  <div className="res-prop-meta">
                    <b>
                      <span
                        className="res-role-dot"
                        style={{ backgroundColor: CONDUCTOR_META[wire.role].colorHex, marginInlineEnd: 5 }}
                        aria-hidden="true"
                      />
                      موصل {CONDUCTOR_META[wire.role].short}
                    </b>
                    <small className="ltr">{getResWireEnglishName(wire.role)}</small>
                  </div>
                  <span className="mut tnum ltr">{wire.gauge} mm²</span>
                </div>
                {wireSim && (
                  <div className="res-telemetry" data-testid="wire-telemetry">
                    <span><b>التغذية:</b> {wireSim.energized ? 'مغذي بالطور' : 'غير مغذي'}</span>
                    <span><b>التيار المار:</b> <span className="tnum ltr">{wireSim.currentA.toFixed(2)} A</span></span>
                  </div>
                )}
                <label className="fld">
                  <span>نوع الموصل</span>
                  <select
                    value={wire.role}
                    onChange={(e) =>
                      residentialStore.setWireProps(st.sel.wire!, { role: e.target.value as ConductorRole })
                    }
                  >
                    {CONDUCTOR_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {CONDUCTOR_META[r].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="fld">
                  <span>المقطع (mm²)</span>
                  <select
                    value={wire.gauge}
                    onChange={(e) =>
                      residentialStore.setWireProps(st.sel.wire!, { gauge: Number(e.target.value) as WireGauge })
                    }
                  >
                    {WIRE_GAUGES.map((g) => (
                      <option key={g} value={g}>
                        {g} mm²
                      </option>
                    ))}
                  </select>
                </label>
                <div className="ac">
                  <button type="button" onClick={() => residentialStore.toggleCorner()}>
                    {wire.corner ? 'سلك مستقيم' : 'زاوية قائمة'}
                  </button>
                  {wire.corner && (
                    <button type="button" onClick={() => residentialStore.flipCorner()}>عكس الزاوية</button>
                  )}
                  <button type="button" className="danger" onClick={() => residentialStore.removeSelected()}>حذف السلك</button>
                </div>
                {onOpenGuide && (
                  <button
                    type="button"
                    className="full-btn"
                    onClick={() =>
                      onOpenGuide({
                        domain: 'residential',
                        componentId: `wire:${wire.role}`,
                        originCompId: null,
                        originWireIndex: st.sel.wire,
                      })
                    }
                  >
                    📘 شرح العنصر
                  </button>
                )}
              </>
            ) : (
              <p className="tip">
                • حدّد عنصراً أو سلكاً لعرض توتره وتياره وتعديل خصائصه.
                <br />• انقر على أي قاطع أو قاطعة للتشغيل/الفصل ومراقبة الفحص الآني.
              </p>
            )}
          </div>

          {/* المراقب الذكي الآني للسلامة والمعايير */}
          <div className="panel-sec" data-testid="smart-monitor-section">
            <div className="res-monitor-head">
              <div className="sub-head">المراقب الذكي الآني</div>
              <span className={`res-verdict ${examTaskPending ? 'warning' : safety.verdict}`}>
                {examTaskPending ? 'مقفل أثناء الاختبار' : verdictLabel}
              </span>
            </div>

            {examTaskPending ? (
              <div className="st mi" data-testid="exam-monitor-locked">
                🔒 المراقب الذكي والتلميحات مقفلة مؤقتاً أثناء تنفيذ مهمة الاختبار. سلّم المهمة لعرض نتيجة التدقيق والأخطاء إن وُجدت.
              </div>
            ) : st.comps.length === 0 ? (
              <div className="st mi">
                ابدأ بإضافة «مصدر التغذية 230V» وعناصر الحماية والأحمال أو حمّل «نموذج بداية» من شريط الأدوات.
              </div>
            ) : safety.alerts.length === 0 ? (
              <div className="st mo" data-testid="monitor-compliant-msg">
                ✓ التوصيل سليم ومطابق لقواعد السلامة التعليمية (حرج: 0 · تحذير: 0).
              </div>
            ) : (
              <div className="res-alerts-list" data-testid="smart-monitor-alerts">
                {safety.alerts.map((alert) => {
                  const canFocus = alert.compIds.length > 0 || alert.wireIndices.length > 0;
                  const isFocused = st.focusedAlertId === alert.id;
                  const sevClass =
                    alert.severity === 'critical' ? 'me' : alert.severity === 'warning' ? 'ma' : 'mi';
                  return (
                    <div
                      key={alert.id}
                      className={`res-alert-card ${sevClass}${isFocused ? ' focused' : ''}`}
                      data-testid={`alert-${alert.code}`}
                    >
                      <div className="res-alert-top">
                        <span className={`res-enf ${alert.enforcement}`}>
                          {alert.enforcement === 'mandatory' ? 'إلزامي سلامة' : 'إرشاد تعليمي'}
                        </span>
                        <span className="res-std-ref ltr">{alert.standardRef}</span>
                      </div>
                      <div className="res-alert-title">{alert.title}</div>
                      <dl className="res-alert-dl">
                        <div>
                          <dt>الموقع:</dt>
                          <dd>{alert.locationLabel}</dd>
                        </div>
                        <div>
                          <dt>السبب:</dt>
                          <dd>{alert.reason}</dd>
                        </div>
                        <div>
                          <dt>الخطر:</dt>
                          <dd>{alert.hazard}</dd>
                        </div>
                        <div>
                          <dt>طريقة الإصلاح:</dt>
                          <dd>{alert.fix}</dd>
                        </div>
                      </dl>
                      {canFocus && (
                        <button
                          type="button"
                          className={`res-focus-btn${isFocused ? ' on' : ''}`}
                          onClick={() => residentialStore.focusAlert(alert)}
                        >
                          {isFocused ? '✓ محدد على اللوحة' : '◎ تحديد الخطأ على اللوحة'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <p className="res-disclaimer">{safety.disclaimer}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
