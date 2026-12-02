import { useEffect, useState } from 'react';
import { GRADE_ORDER, GRADE_PLAN } from '../engine/exercises';
import type { Grade } from '../engine/exercises';
import { NAMES } from '../engine/types';
import { useExercises } from '../exerciseStore';

export default function LevelPicker() {
  const ex = useExercises();
  const prof = ex.activeProfile;
  const profiles = ex.data.profiles;

  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(prof?.id ?? null);
  const [creatingNew, setCreatingNew] = useState<boolean>(profiles.length === 0);
  const [name, setName] = useState<string>(prof?.name ?? '');
  const [selectedGrade, setSelectedGrade] = useState<Grade | null>(ex.activeGrade ?? null);
  const [confirmSwitch, setConfirmSwitch] = useState<boolean>(false);

  useEffect(() => {
    if (!ex.pickerOpen) return;
    setSelectedProfileId(ex.activeProfile?.id ?? null);
    setCreatingNew(ex.data.profiles.length === 0);
    setName(ex.activeProfile?.name ?? '');
    setSelectedGrade(ex.activeGrade ?? null);
    setConfirmSwitch(false);
  }, [ex.pickerOpen, ex.activeProfile?.id, ex.activeProfile?.name, ex.activeGrade, ex.data.profiles.length]);

  if (!ex.pickerOpen) return null;

  const inspectedProfile = creatingNew
    ? null
    : profiles.find((p) => p.id === selectedProfileId) ?? prof ?? null;

  const commitStart = () => {
    if (!selectedGrade) return;
    ex.selectProfileAndGrade({
      grade: selectedGrade,
      studentName: name,
      profileId: creatingNew ? undefined : inspectedProfile?.id,
      createNew: creatingNew,
    });
  };

  const handleStart = () => {
    if (!selectedGrade) return;
    const isChangingActiveGrade =
      ex.activeGrade !== null &&
      selectedGrade !== ex.activeGrade &&
      ex.hasInProgressExercise() &&
      !confirmSwitch;
    if (isChangingActiveGrade) {
      setConfirmSwitch(true);
      return;
    }
    commitStart();
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="lvl-picker-title" data-testid="level-picker">
      <div className="dlg level-modal">
        <div className="lvl-head">
          <h3 id="lvl-picker-title">اختر مستواك الدراسي</h3>
          <p className="tip">
            حدد مستواك للانطلاق في سلسلة تمارين الربط الكهربائي المتدرجة، مع حفظ تقدمك في كل مستوى على حدة.
          </p>
        </div>

        {profiles.length > 0 && (
          <div className="lvl-profiles">
            <div className="sub-head">ملف التلميذ</div>
            <div className="lvl-profile-chips">
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={!creatingNew && inspectedProfile?.id === p.id ? 'on' : ''}
                  onClick={() => {
                    setCreatingNew(false);
                    setSelectedProfileId(p.id);
                    setName(p.name);
                    if (p.activeGrade) setSelectedGrade(p.activeGrade);
                    setConfirmSwitch(false);
                  }}
                >
                  {p.name}
                </button>
              ))}
              <button
                type="button"
                className={creatingNew ? 'on' : ''}
                onClick={() => {
                  setCreatingNew(true);
                  setName('');
                  setConfirmSwitch(false);
                }}
              >
                ＋ ملف جديد
              </button>
            </div>
          </div>
        )}

        <label className="fld">
          <span>الاسم (اختياري)</span>
          <input
            type="text"
            placeholder="مثال: أمين / سارة"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <div className="grade-grid" role="radiogroup" aria-label="المستويات الدراسية">
          {GRADE_ORDER.map((g) => {
            const plan = GRADE_PLAN[g];
            const gp = inspectedProfile?.grades[g];
            const doneCount = gp ? gp.completed.length : 0;
            const totalCount = plan.exerciseIds.length;
            const isSelected = selectedGrade === g;
            const isOfficial = inspectedProfile?.officialGrade === g;
            return (
              <button
                key={g}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-grade={g}
                className={`grade-card${isSelected ? ' on' : ''}`}
                onClick={() => {
                  setSelectedGrade(g);
                  setConfirmSwitch(false);
                }}
              >
                <div className="grade-card-top">
                  <strong>{plan.label}</strong>
                  <div className="grade-badges">
                    {isOfficial && <span className="g-badge pri">مستواك</span>}
                    {doneCount > 0 && (
                      <span className="g-badge ok tnum">
                        {doneCount}/{totalCount}
                      </span>
                    )}
                  </div>
                </div>
                <p className="grade-summary">{plan.summary}</p>
                <div className="grade-allowed">
                  العناصر: {plan.allowed.map((t) => NAMES[t]).join(' · ')}
                </div>
              </button>
            );
          })}
        </div>

        {confirmSwitch && (
          <div className="st ma confirm-inline" role="alert">
            <span>يوجد تمرين قيد الحل حالياً — هل تريد تبديل المستوى؟</span>
            <div className="confirm-inline-actions">
              <button type="button" className="primary" onClick={commitStart}>
                تأكيد التبديل
              </button>
              <button type="button" onClick={() => setConfirmSwitch(false)}>
                إلغاء
              </button>
            </div>
          </div>
        )}

        <div className="ac lvl-actions">
          <button
            type="button"
            className="primary"
            disabled={!selectedGrade}
            onClick={handleStart}
          >
            ابدأ
          </button>
          <button
            type="button"
            onClick={() => ex.exitToFreeMode()}
          >
            رجوع للوضع الحر
          </button>
        </div>
      </div>
    </div>
  );
}
