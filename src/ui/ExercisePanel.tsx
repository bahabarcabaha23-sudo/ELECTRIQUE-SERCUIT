import { useState } from 'react';
import { EXERCISES, GRADE_PLAN } from '../engine/exercises';
import { COMP_PROP_OPTIONS } from '../engine/options';
import { NAMES } from '../engine/types';
import { useExercises } from '../exerciseStore';
import { store } from '../store';
import { useStore } from '../useStore';

const formatTime = (sec: number): string => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const renderStars = (n: 1 | 2 | 3) => '★'.repeat(n) + '☆'.repeat(3 - n);

export default function ExercisePanel() {
  const exStore = useExercises();
  const st = useStore();

  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmChangeGrade, setConfirmChangeGrade] = useState(false);
  const [examLockMsg, setExamLockMsg] = useState('');

  const grade = exStore.activeGrade;
  const prof = exStore.activeProfile;
  const gp = exStore.gradeProgress;

  if (!grade || !prof) {
    return (
      <aside id="pr" className="panel ex-panel">
        <div className="aside-head">التمارين التعليمية</div>
        <div className="panel-sec">
          <p className="tip">اختر مستواك الدراسي للبدء في التمارين.</p>
          <button type="button" className="primary full-btn" onClick={() => exStore.openLevelPicker()}>
            اختر مستواك الدراسي
          </button>
        </div>
      </aside>
    );
  }

  const plan = GRADE_PLAN[grade];
  const unlocked = exStore.examUnlocked(grade);
  const completedCount = plan.exerciseIds.filter((id) => gp.completed.includes(id)).length;
  const totalCount = plan.exerciseIds.length;

  const selComp = st.comps.find((k) => k.id === st.sel.comp);
  const selOpt = selComp && COMP_PROP_OPTIONS[selComp.t];

  const handleOpenPicker = () => {
    if (exStore.hasInProgressExercise() && !confirmChangeGrade) {
      setConfirmChangeGrade(true);
      return;
    }
    setConfirmChangeGrade(false);
    exStore.openLevelPicker();
  };

  const renderSelectedControls = () => {
    if (!selComp && st.sel.wire === null && !st.sel.all) return null;
    return (
      <div className="panel-sec ex-sel-box">
        <div className="sub-head">العنصر المحدد</div>
        {st.sel.all ? (
          <div className="ac">
            <button type="button" onClick={() => store.rotate()}>⟳ تدوير الكل</button>
            <button type="button" className="danger" onClick={() => store.removeSelected()}>حذف الكل</button>
          </div>
        ) : selComp ? (
          <>
            <div className="prop-title">
              <b>{NAMES[selComp.t]}</b>
              <span className="mut tnum">• {selComp.r}°</span>
            </div>
            {selOpt && (
              <label className="fld">
                <span>{selOpt[0]}</span>
                <select
                  value={selComp[selOpt[2]]}
                  onChange={(e) => store.setProp(selComp.id, selOpt[2], +e.target.value)}
                >
                  {selOpt[1].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selComp.t === 'switch' && (
              <button type="button" className="full-btn" onClick={() => store.toggleSwitch(selComp.id)}>
                {selComp.on ? 'فتح القاطعة' : 'إغلاق القاطعة'}
              </button>
            )}
            <div className="ac">
              <button type="button" onClick={() => store.rotate()}>⟳ تدوير 90°</button>
              <button type="button" className="danger" onClick={() => store.removeSelected()}>حذف</button>
            </div>
          </>
        ) : (
          <div className="ac">
            <button type="button" onClick={() => store.rotate()}>⟳ تدوير السلك</button>
            <button type="button" className="danger" onClick={() => store.removeSelected()}>حذف السلك</button>
          </div>
        )}
      </div>
    );
  };

  const currentEx = exStore.currentEx;
  const activeItem = exStore.activeExercise;
  const ev = exStore.evaluation;

  return (
    <aside id="pr" className="panel ex-panel" data-testid="exercise-panel">
      {/* شريط المستوى والملف */}
      <div className="ex-grade-bar">
        <div className="ex-grade-info">
          <strong className="ex-grade-title">{plan.label}</strong>
          <span className="mut">
            {prof.name} · <span className="tnum">{completedCount}/{totalCount}</span> منجز
          </span>
        </div>
        <button type="button" className="ex-change-btn" onClick={handleOpenPicker}>
          تغيير
        </button>
      </div>

      {confirmChangeGrade && (
        <div className="panel-sec">
          <div className="st ma confirm-inline" role="alert">
            <span>يوجد تمرين قيد الحل — متابعة تغيير المستوى؟</span>
            <div className="confirm-inline-actions">
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setConfirmChangeGrade(false);
                  exStore.openLevelPicker();
                }}
              >
                متابعة
              </button>
              <button type="button" onClick={() => setConfirmChangeGrade(false)}>
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* تبويبا التمارين والاختبار الختامي */}
      <div className="ex-tabs" role="tablist" aria-label="أقسام التعلم">
        <button
          type="button"
          role="tab"
          aria-selected={exStore.tab === 'practice'}
          className={exStore.tab === 'practice' ? 'on' : ''}
          onClick={() => {
            setExamLockMsg('');
            if (exStore.mode === 'exam' && exStore.examResult) {
              exStore.exitExamToPractice();
            } else if (exStore.mode === 'exercise') {
              exStore.loadExercise(currentEx?.id ?? plan.exerciseIds[0]);
            }
          }}
        >
          التمارين
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={exStore.tab === 'exam'}
          className={exStore.tab === 'exam' ? 'on' : ''}
          title={unlocked ? 'بدء أو استعراض اختبار المستوى' : 'أكمل 70% من تمارين المستوى بعد المرور بكل التمارين لفتح الاختبار'}
          onClick={() => {
            if (!unlocked) {
              setExamLockMsg('يُفتح اختبار المستوى بعد المرور بكل التمارين وإنجاز 70% منها على الأقل.');
              return;
            }
            setExamLockMsg('');
            exStore.startExam();
          }}
        >
          {unlocked ? 'اختبار المستوى' : '🔒 اختبار المستوى'}
        </button>
      </div>

      {examLockMsg && (
        <div className="panel-sec">
          <div className="st mi">{examLockMsg}</div>
        </div>
      )}

      {/* ==================== وضع التمارين ==================== */}
      {exStore.tab === 'practice' && currentEx && ev && (
        <>
          <div className="panel-sec ex-body-sec">
            <div className="ex-meta-row">
              <span className="ex-badge">
                {currentEx.remedialFor
                  ? 'تمرين علاجي'
                  : `تمرين ${Math.max(1, plan.exerciseIds.indexOf(currentEx.id) + 1)} / ${totalCount}`}
              </span>
              {gp.stars[currentEx.id] && (
                <span className="ex-stars" aria-label={`${gp.stars[currentEx.id]} نجوم`}>
                  {renderStars(gp.stars[currentEx.id])}
                </span>
              )}
              <span className="mut tnum" title="الوقت المستغرق">
                ⏱ {formatTime(exStore.elapsedSec)}
              </span>
            </div>

            <h3 className="ex-title">{currentEx.title}</h3>
            <p className="ex-goal">{currentEx.goal}</p>

            {currentEx.guidance === 'steps' && currentEx.steps && currentEx.steps.length > 0 && (
              <div className="ex-steps">
                <div className="sub-head">خطوات التنفيذ</div>
                <ol>
                  {currentEx.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
              </div>
            )}

            {currentEx.guidance === 'goal+limits' && (
              <div className="ex-limits">
                <span className="mut">
                  الحد الأقصى المتاح:{' '}
                  {currentEx.palette
                    .map((t) => `${NAMES[t]}${currentEx.max[t] ? ` ×${currentEx.max[t]}` : ''}`)
                    .join(' · ')}
                </span>
              </div>
            )}

            {/* بطاقة التهنئة غير الحاجزة عند النجاح */}
            {exStore.solvedBanner && (
              <div className="ex-solved-card" role="status" data-testid="exercise-solved-card">
                <div className="ex-solved-head">
                  <strong>أحسنت! اكتمل التمرين</strong>
                  <span className="ex-stars">{renderStars(exStore.solvedBanner.stars)}</span>
                </div>
                <p className="ex-lesson">{exStore.solvedBanner.lesson}</p>
                {exStore.solvedBanner.triggeredRemedial && (
                  <p className="ex-rem-note">
                    تم تفعيل تمرين علاجي مبسّط لمساعدتك على تثبيت المهارة في الخطوة التالية.
                  </p>
                )}
                {exStore.solvedBanner.examJustUnlocked && (
                  <p className="ex-unlock-note">
                    🎉 فُتح الآن «اختبار المستوى»! يمكنك خوضه من التبويب أعلاه.
                  </p>
                )}
                {exStore.solvedBanner.levelFinished && (
                  <p className="ex-unlock-note">
                    أنهيت تمارين {plan.label}! يمكنك خوض الاختبار الختامي أو تجربة المستوى التالي من «تغيير».
                  </p>
                )}
                <div className="ac">
                  <button type="button" className="primary" onClick={() => exStore.goToNextExercise()}>
                    التمرين التالي ←
                  </button>
                  {unlocked && (
                    <button type="button" onClick={() => exStore.startExam()}>
                      بدء اختبار المستوى
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* حقول الأسئلة الرقمية إن وُجدت */}
            {currentEx.questions && currentEx.questions.length > 0 && (
              <div className="ex-inputs">
                <div className="sub-head">أدخل القيم المقاسة / المحسوبة</div>
                {currentEx.questions.map((q) => {
                  const ansState = ev.answers.find((a) => a.id === q.id);
                  const val = exStore.answers[q.id] ?? '';
                  return (
                    <label key={q.id} className="ex-num-fld">
                      <span>{q.label}</span>
                      <div className="ex-num-row">
                        <input
                          type="number"
                          step="any"
                          className="ltr tnum"
                          placeholder="0"
                          value={val}
                          onChange={(e) => exStore.setAnswer(q.id, e.target.value)}
                        />
                        <span className="ex-unit ltr">{q.unit}</span>
                        <span className={`ex-ans-mark ${ansState?.ok ? 'ok' : ''}`}>
                          {ansState?.ok ? '✓' : '○'}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            {exStore.statusNote && (
              <div className="st me" role="alert" data-testid="exercise-status-note">
                {exStore.statusNote}
              </div>
            )}

            {/* أزرار التفاعل */}
            <div className="ac ex-actions">
              <button
                type="button"
                className="primary"
                disabled={!!exStore.solvedBanner}
                onClick={() => exStore.verifyNow()}
              >
                ✓ تحقق
              </button>
              <button
                type="button"
                disabled={!!exStore.solvedBanner || exStore.hintsUsed >= currentEx.effectiveMaxHint}
                onClick={() => exStore.requestHint()}
              >
                💡 تلميح ({exStore.hintsUsed}/{currentEx.effectiveMaxHint})
              </button>
              <button type="button" onClick={() => exStore.restartCurrent()}>
                ↺ إعادة التمرين
              </button>
              <button
                type="button"
                disabled={!exStore.canSkip()}
                title={
                  exStore.canSkip()
                    ? 'تخطي هذا التمرين دون احتسابه منجزاً'
                    : 'يتاح التخطي بعد استنفاد التلميحات و3 محاولات على الأقل'
                }
                onClick={() => exStore.skipCurrent()}
              >
                ⏭ تخطي
              </button>
            </div>

            {exStore.revealedHints.length > 0 && (
              <div className="ex-hints-list" data-testid="exercise-hints">
                {exStore.revealedHints.map((h, i) => (
                  <div key={i} className="st mi">
                    <b>تلميح {i + 1}:</b> {h}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* الشروط اللحظية */}
          <div className="panel-sec">
            <div className="sub-head">الشروط المطلوبة</div>
            <ul className="ex-rules" data-testid="exercise-rules">
              {ev.rules.map((r) => (
                <li key={r.id} className={r.ok ? 'ok' : ''} data-rule-ok={r.ok ? '1' : '0'}>
                  <span className="ex-rule-ico" aria-hidden="true">{r.ok ? '✓' : '○'}</span>
                  <span>{r.label}</span>
                </li>
              ))}
            </ul>
          </div>

          {renderSelectedControls()}

          {/* خريطة التمارين */}
          <div className="panel-sec">
            <div className="sub-head">خريطة تمارين المستوى</div>
            <div className="ex-map">
              {plan.exerciseIds.map((id, i) => {
                const isDone = gp.completed.includes(id);
                const isSkip = gp.skipped.includes(id);
                const isCur = currentEx.id === id;
                const exObj = EXERCISES[id];
                return (
                  <button
                    key={id}
                    type="button"
                    className={`ex-pill${isCur ? ' active' : ''}${isDone ? ' done' : ''}${isSkip ? ' skipped' : ''}`}
                    title={exObj?.title ?? id}
                    onClick={() => exStore.loadExercise(id)}
                  >
                    <span className="tnum">{i + 1}</span>
                    <span>{isDone ? '✓' : isSkip ? '⏭' : ''}</span>
                  </button>
                );
              })}
            </div>
            {gp.bestExamScore !== null && (
              <div className="mut ex-best-score tnum">
                أفضل علامة في الاختبار: {gp.bestExamScore} / 20
              </div>
            )}
          </div>
        </>
      )}

      {/* ==================== وضع اختبار المستوى ==================== */}
      {exStore.tab === 'exam' && (
        <>
          {exStore.mode === 'exam' && exStore.examResult ? (
            <div className="panel-sec ex-body-sec" data-testid="exam-result">
              <div className="ex-exam-score-box">
                <span className="mut">النتيجة النهائية — {plan.label}</span>
                <strong className="ex-big-score tnum ltr">{exStore.examResult.record.score} / 20</strong>
              </div>

              <div className="sub-head">تفصيل المهارات</div>
              <table className="m-table exam-breakdown">
                <thead>
                  <tr>
                    <th>البند</th>
                    <th>المهارة</th>
                    <th>العلامة</th>
                  </tr>
                </thead>
                <tbody>
                  {exStore.examResult.record.breakdown.map((b, i) => (
                    <tr key={i}>
                      <td className="tnum">{i + 1}</td>
                      <td>{b.title}</td>
                      <td className="tnum ltr">{b.score} / 4</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {exStore.examResult.suggestedIds.length > 0 && (
                <div className="ex-suggested">
                  <div className="sub-head">تمارين مقترحة للمراجعة</div>
                  <div className="ac">
                    {exStore.examResult.suggestedIds.map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => exStore.exitExamToPractice(id)}
                      >
                        مراجعة: {EXERCISES[id]?.title ?? id}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {gp.examHistory.length > 0 && (
                <div className="ex-history">
                  <div className="sub-head">آخر النتائج المسجلة</div>
                  <ul>
                    {gp.examHistory.map((h, i) => (
                      <li key={i} className="tnum">
                        <span>{new Date(h.date).toLocaleDateString('ar-DZ')}</span>
                        <b className="ltr">{h.score} / 20</b>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="ac">
                <button type="button" className="primary" onClick={() => exStore.startExam()}>
                  إعادة الاختبار
                </button>
                <button type="button" onClick={() => exStore.exitExamToPractice()}>
                  العودة للتمارين
                </button>
              </div>
            </div>
          ) : exStore.mode === 'exam' && activeItem && ev ? (
            <div className="panel-sec ex-body-sec" data-testid="exam-active">
              <div className="ex-meta-row">
                <span className="ex-badge">
                  بند {exStore.examIndex + 1} / {exStore.examItems.length}
                </span>
                <span className="mut tnum">
                  المحاولات المتبقية: {Math.max(0, 3 - (exStore.examAttemptsUsed[exStore.examIndex] ?? 0))} / 3
                </span>
              </div>

              <h3 className="ex-title">{activeItem.title}</h3>
              <p className="ex-goal">{activeItem.goal}</p>

              {activeItem.questions && activeItem.questions.length > 0 && (
                <div className="ex-inputs">
                  <div className="sub-head">أدخل القيم المطلوبة</div>
                  {activeItem.questions.map((q) => (
                    <label key={q.id} className="ex-num-fld">
                      <span>{q.label}</span>
                      <div className="ex-num-row">
                        <input
                          type="number"
                          step="any"
                          className="ltr tnum"
                          disabled={exStore.examLockedCurrent}
                          placeholder="0"
                          value={exStore.answers[q.id] ?? ''}
                          onChange={(e) => exStore.setAnswer(q.id, e.target.value)}
                        />
                        <span className="ex-unit ltr">{q.unit}</span>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {exStore.statusNote && (
                <div
                  className={`st ${exStore.examSolvedAttempt[exStore.examIndex] ? 'mo' : 'me'}`}
                  role="alert"
                  data-testid="exam-status-note"
                >
                  {exStore.statusNote}
                </div>
              )}

              <div className="ac ex-actions">
                <button
                  type="button"
                  className="primary"
                  disabled={exStore.examLockedCurrent}
                  onClick={() => exStore.verifyNow()}
                >
                  ✓ تحقق
                </button>
                <button
                  type="button"
                  disabled={exStore.examLockedCurrent}
                  onClick={() => exStore.restartCurrent()}
                >
                  ↺ إعادة التركيب
                </button>
                {exStore.examLockedCurrent && (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => exStore.nextExamItemOrFinish()}
                  >
                    {exStore.examIndex < exStore.examItems.length - 1
                      ? 'البند التالي ←'
                      : 'إنهاء وعرض النتيجة /20'}
                  </button>
                )}
              </div>

              {renderSelectedControls()}
            </div>
          ) : null}
        </>
      )}

      {/* إعادة تعيين التقدم في ذيل اللوحة */}
      <div className="panel-sec ex-footer-sec">
        {!confirmReset ? (
          <button type="button" className="ex-reset-btn" onClick={() => setConfirmReset(true)}>
            إعادة تعيين التقدم
          </button>
        ) : (
          <div className="st ma confirm-inline" role="alert">
            <span>تأكيد إعادة تعيين تقدم التمارين؟</span>
            <div className="confirm-inline-actions">
              <button
                type="button"
                className="danger"
                onClick={() => {
                  setConfirmReset(false);
                  exStore.resetProgress('grade');
                }}
              >
                هذا المستوى
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  setConfirmReset(false);
                  exStore.resetProgress('all');
                }}
              >
                الكل
              </button>
              <button type="button" onClick={() => setConfirmReset(false)}>
                إلغاء
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
