import { useSyncExternalStore } from 'react';
import {
  createEmptyGrades,
  defaultProgressData,
  loadProgress,
  saveProgress,
} from './db/progress';
import type { ProgressStoreData, StudentProfile } from './db/progress';
import {
  EXERCISES,
  GRADE_PLAN,
  evaluateExercise,
  hintFor,
  resolveExercise,
} from './engine/exercises';
import type {
  ExerciseEvaluation,
  Grade,
  ResolvedExercise,
} from './engine/exercises';
import {
  adaptDifficulty,
  buildExam,
  canSkipExercise,
  emptyGradeProgress,
  ensureExerciseSeed,
  finalizeExam,
  isExamUnlocked,
  pickNextExercise,
  recordCompletion,
  recordSkip,
  starsFor,
} from './engine/progression';
import type { ExamRecord, GradeProgress } from './engine/progression';
import type { Comp, Status, Wire } from './engine/types';
import { store } from './store';
import type { ProjectInfo } from './store';

export type AppMode = 'free' | 'exercise' | 'exam';
export type ExerciseTab = 'practice' | 'exam';

export interface SolvedBanner {
  stars: 1 | 2 | 3;
  lesson: string;
  triggeredRemedial: string | null;
  levelFinished: boolean;
  examJustUnlocked: boolean;
}

const cloneComps = (cs: Comp[]): Comp[] => cs.map((c) => ({ ...c }));
const cloneWires = (ws: Wire[]): Wire[] =>
  ws.map((w) => ({
    a: Array.isArray(w.a) ? [w.a[0], w.a[1]] : w.a,
    b: Array.isArray(w.b) ? [w.b[0], w.b[1]] : w.b,
    ...(w.corner ? { corner: w.corner } : {}),
  }));

/** مخزن حالة التمارين والاختبارات (مستقل عن React وPixi) */
export class ExerciseStore {
  mode: AppMode = 'free';
  tab: ExerciseTab = 'practice';
  pickerOpen = false;
  data: ProgressStoreData = loadProgress();

  currentEx: ResolvedExercise | null = null;
  evaluation: ExerciseEvaluation | null = null;
  answers: Record<string, string> = {};
  attempts = 0;
  hintsUsed = 0;
  revealedHints: string[] = [];
  elapsedSec = 0;
  solvedBanner: SolvedBanner | null = null;
  statusNote = '';

  examItems: ResolvedExercise[] = [];
  examSeed = 0;
  examIndex = 0;
  examAttemptsUsed: number[] = [];
  examSolvedAttempt: (1 | 2 | 3 | null)[] = [];
  examLockedCurrent = false;
  examResult: { record: ExamRecord; suggestedIds: string[] } | null = null;

  onToast?: (msg: string) => void;
  onFitBoard?: () => void;

  private freeSnapshot: { comps: Comp[]; wires: Wire[]; project: ProjectInfo } | null = null;
  private stableTimer: ReturnType<typeof setTimeout> | null = null;
  private elapsedTimer: ReturnType<typeof setInterval> | null = null;
  private prevSimStatus: Status = 'empty';
  private lastCircuitSig = '';
  private completedCurrent = false;
  private version = 0;
  private subs = new Set<() => void>();

  constructor() {
    store.subscribe(() => this.onBoardChanged());
  }

  subscribe = (f: () => void) => {
    this.subs.add(f);
    return () => {
      this.subs.delete(f);
    };
  };

  getVersion = () => this.version;

  private emit() {
    this.version++;
    this.subs.forEach((f) => f());
  }

  get activeProfile(): StudentProfile | null {
    if (!this.data.activeProfileId) return null;
    return this.data.profiles.find((p) => p.id === this.data.activeProfileId) ?? null;
  }

  get activeGrade(): Grade | null {
    return this.activeProfile?.activeGrade ?? null;
  }

  get gradeProgress(): GradeProgress {
    const p = this.activeProfile;
    const g = p?.activeGrade;
    if (!p || !g) return emptyGradeProgress();
    return p.grades[g] ?? emptyGradeProgress();
  }

  get activeExercise(): ResolvedExercise | null {
    if (this.mode === 'exam') return this.examItems[this.examIndex] ?? null;
    if (this.mode === 'exercise') return this.currentEx;
    return null;
  }

  canSkip(): boolean {
    if (this.mode !== 'exercise' || !this.currentEx || this.solvedBanner) return false;
    return canSkipExercise(this.currentEx, this.attempts, this.hintsUsed);
  }

  hasInProgressExercise(): boolean {
    if (this.mode === 'exam') return !this.examResult;
    if (this.mode !== 'exercise' || !this.currentEx || this.solvedBanner) return false;
    return this.attempts > 0 || this.hintsUsed > 0 || store.isDirty() || Object.keys(this.answers).length > 0;
  }

  examUnlocked(grade = this.activeGrade): boolean {
    if (!grade || !this.activeProfile) return false;
    return isExamUnlocked(grade, this.activeProfile.grades[grade] ?? emptyGradeProgress());
  }

  /** الدخول إلى وضع التمارين: يحفظ لوحة الوضع الحر مؤقتاً، ويطلب اختيار المستوى إن لم يكن محفوظاً */
  enterExerciseMode() {
    this.data = loadProgress();
    if (this.mode === 'free') {
      this.freeSnapshot = {
        comps: cloneComps(store.comps),
        wires: cloneWires(store.wires),
        project: { ...store.project },
      };
    }

    const prof = this.activeProfile;
    if (!prof || !prof.activeGrade) {
      this.mode = 'exercise';
      this.pickerOpen = true;
      store.setPolicy(null);
      this.emit();
      return;
    }

    this.pickerOpen = false;
    this.mode = 'exercise';
    this.tab = 'practice';
    const nextId = this.gradeProgress.currentExerciseId && EXERCISES[this.gradeProgress.currentExerciseId]
      ? this.gradeProgress.currentExerciseId
      : pickNextExercise(prof.activeGrade, this.gradeProgress);
    this.loadExercise(nextId);
  }

  /** العودة للوضع الحر مع استعادة الدارة السابقة وإزالة القيود */
  exitToFreeMode() {
    this.clearTimers();
    store.setPolicy(null);
    store.setHintHighlight([], 0);
    if (this.freeSnapshot) {
      const snap = this.freeSnapshot;
      store.load(cloneComps(snap.comps), cloneWires(snap.wires), snap.project);
      store.resetHistory();
      this.freeSnapshot = null;
    }
    this.mode = 'free';
    this.pickerOpen = false;
    this.currentEx = null;
    this.evaluation = null;
    this.solvedBanner = null;
    this.examResult = null;
    this.statusNote = '';
    this.emit();
    this.onFitBoard?.();
  }

  openLevelPicker() {
    this.pickerOpen = true;
    this.emit();
  }

  closeLevelPickerIfReady() {
    if (!this.activeGrade) return;
    this.pickerOpen = false;
    this.emit();
  }

  selectProfileAndGrade(params: {
    grade: Grade;
    studentName?: string;
    profileId?: string;
    createNew?: boolean;
  }) {
    const cleanName = (params.studentName ?? '').trim().slice(0, 40);
    let profiles = [...this.data.profiles];
    let target: StudentProfile | undefined;

    if (params.createNew || !profiles.length || (!params.profileId && !this.data.activeProfileId)) {
      const existingByName = !params.createNew && cleanName
        ? profiles.find((p) => p.name === cleanName)
        : undefined;
      if (existingByName) {
        target = { ...existingByName, activeGrade: params.grade };
        profiles = profiles.map((p) => (p.id === target!.id ? target! : p));
      } else {
        target = {
          id: `st_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          name: cleanName || `تلميذ ${profiles.length + 1}`,
          officialGrade: params.grade,
          activeGrade: params.grade,
          grades: createEmptyGrades(),
        };
        profiles.push(target);
      }
    } else {
      const pid = params.profileId ?? this.data.activeProfileId;
      target = profiles.find((p) => p.id === pid) ?? profiles[0];
      target = {
        ...target,
        name: cleanName || target.name,
        officialGrade: target.officialGrade ?? params.grade,
        activeGrade: params.grade,
      };
      profiles = profiles.map((p) => (p.id === target!.id ? target! : p));
    }

    this.data = {
      version: 1,
      activeProfileId: target.id,
      profiles,
    };
    saveProgress(this.data);
    this.pickerOpen = false;
    this.mode = 'exercise';
    this.tab = 'practice';
    const gp = target.grades[params.grade] ?? emptyGradeProgress();
    const nextId = gp.currentExerciseId && EXERCISES[gp.currentExerciseId]
      ? gp.currentExerciseId
      : pickNextExercise(params.grade, gp);
    this.loadExercise(nextId);
  }

  switchProfile(profileId: string) {
    const found = this.data.profiles.find((p) => p.id === profileId);
    if (!found || !found.activeGrade) return;
    this.data = { ...this.data, activeProfileId: found.id };
    saveProgress(this.data);
    this.pickerOpen = false;
    this.mode = 'exercise';
    this.tab = 'practice';
    const gp = found.grades[found.activeGrade] ?? emptyGradeProgress();
    this.loadExercise(pickNextExercise(found.activeGrade, gp));
  }

  loadExercise(exerciseId: string) {
    const baseEx = EXERCISES[exerciseId];
    const prof = this.activeProfile;
    const grade = this.activeGrade;
    if (!baseEx || !prof || !grade) return;

    this.clearTimers();
    this.mode = 'exercise';
    this.tab = 'practice';
    this.examResult = null;
    this.solvedBanner = null;
    this.completedCurrent = false;
    this.statusNote = '';
    this.answers = {};
    this.attempts = 0;
    this.hintsUsed = 0;
    this.revealedHints = [];
    this.elapsedSec = 0;

    const gp = prof.grades[grade] ?? emptyGradeProgress();
    const { seed, progress: gpWithSeed } = ensureExerciseSeed(gp, baseEx.id);
    const updatedGp: GradeProgress = { ...gpWithSeed, currentExerciseId: baseEx.id };
    this.updateGradeProgress(grade, updatedGp);

    const diff = adaptDifficulty(updatedGp, baseEx);
    const resolved = resolveExercise(baseEx, seed, diff, false);
    this.currentEx = resolved;

    const startComps = cloneComps(resolved.start?.comps ?? []);
    const startWires = cloneWires(resolved.start?.wires ?? []);
    store.setHintHighlight([], 0);
    store.setPolicy({
      allowedTypes: resolved.palette,
      maxCounts: resolved.max,
      onReject: (m) => {
        this.statusNote = m;
        this.onToast?.(m);
        this.emit();
      },
    });
    store.load(startComps, startWires);
    store.resetHistory();

    this.prevSimStatus = store.sim.status;
    this.lastCircuitSig = JSON.stringify([store.comps, store.wires, this.answers]);
    this.evaluation = evaluateExercise(resolved, { comps: store.comps, wires: store.wires }, store.sim, this.answers);
    this.startElapsedTimer();
    this.emit();
    this.onFitBoard?.();
  }

  restartCurrent() {
    if (this.mode === 'exercise' && this.currentEx) {
      this.loadExercise(this.currentEx.id);
    } else if (this.mode === 'exam' && !this.examLockedCurrent && this.activeExercise) {
      const ex = this.activeExercise;
      store.load(cloneComps(ex.start?.comps ?? []), cloneWires(ex.start?.wires ?? []));
      store.resetHistory();
      this.answers = {};
      this.evaluateNow(false);
      this.onFitBoard?.();
    }
  }

  setAnswer(questionId: string, value: string) {
    this.answers = { ...this.answers, [questionId]: value };
    this.evaluateNow(true);
  }

  requestHint() {
    if (this.mode !== 'exercise' || !this.currentEx || !this.evaluation || this.solvedBanner) return;
    if (this.hintsUsed >= this.currentEx.effectiveMaxHint) return;
    this.hintsUsed += 1;
    const text = hintFor(this.currentEx, this.evaluation, this.hintsUsed);
    this.revealedHints = [...this.revealedHints, text];
    if (this.evaluation.highlightIds.length > 0) {
      store.setHintHighlight(this.evaluation.highlightIds, 2000);
    }
    this.emit();
  }

  verifyNow() {
    const ex = this.activeExercise;
    if (!ex) return;
    if (this.stableTimer) {
      clearTimeout(this.stableTimer);
      this.stableTimer = null;
    }

    const ev = evaluateExercise(ex, { comps: store.comps, wires: store.wires }, store.sim, this.answers);
    this.evaluation = ev;

    if (this.mode === 'exercise') {
      if (this.solvedBanner) return;
      if (ev.solved) {
        this.completeCurrentExercise();
      } else {
        this.attempts += 1;
        this.statusNote = ev.diagnostics[0]?.message ?? 'الشروط غير مكتملة بعد؛ راجع قائمة الشروط.';
        this.emit();
      }
      return;
    }

    if (this.mode === 'exam') {
      if (this.examLockedCurrent) return;
      const usedBefore = this.examAttemptsUsed[this.examIndex] ?? 0;
      if (ev.solved) {
        const attemptNumber = Math.min(3, usedBefore + 1) as 1 | 2 | 3;
        this.examSolvedAttempt[this.examIndex] = attemptNumber;
        this.examLockedCurrent = true;
        const pts = attemptNumber === 1 ? 4 : attemptNumber === 2 ? 2 : 1;
        this.statusNote = `إجابة صحيحة! حصلت على ${pts}/4 نقاط لهذا البند.`;
        this.emit();
      } else {
        const nextUsed = usedBefore + 1;
        this.examAttemptsUsed[this.examIndex] = nextUsed;
        if (nextUsed >= 3) {
          this.examSolvedAttempt[this.examIndex] = null;
          this.examLockedCurrent = true;
          this.statusNote = 'انتهت المحاولات الثلاث لهذا البند (0/4 نقاط). انتقل للبند التالي.';
        } else {
          const left = 3 - nextUsed;
          const diag = ev.diagnostics[0]?.message ?? 'التركيب غير صحيح بعد.';
          this.statusNote = `${diag} (متبقي ${left} ${left === 1 ? 'محاولة' : 'محاولات'})`;
        }
        this.emit();
      }
    }
  }

  skipCurrent() {
    const g = this.activeGrade;
    if (this.mode !== 'exercise' || !this.currentEx || !g || !this.canSkip()) return;
    const nextGp = recordSkip(this.gradeProgress, g, this.currentEx.id);
    this.updateGradeProgress(g, nextGp);
    const nextId = nextGp.currentExerciseId ?? pickNextExercise(g, nextGp);
    this.loadExercise(nextId);
  }

  goToNextExercise() {
    const g = this.activeGrade;
    if (!g) return;
    const nextId = pickNextExercise(g, this.gradeProgress);
    this.loadExercise(nextId);
  }

  // ---------- وضع الاختبار الختامي للمستوى ----------
  startExam() {
    const g = this.activeGrade;
    if (!g || !this.examUnlocked(g)) return;
    this.clearTimers();
    const seed = Date.now() % 1_000_000 + 17;
    this.examSeed = seed;
    this.examItems = buildExam(g, seed);
    this.examIndex = 0;
    this.examAttemptsUsed = this.examItems.map(() => 0);
    this.examSolvedAttempt = this.examItems.map(() => null);
    this.examLockedCurrent = false;
    this.examResult = null;
    this.solvedBanner = null;
    this.mode = 'exam';
    this.tab = 'exam';
    this.loadExamItem(0);
  }

  private loadExamItem(index: number) {
    const item = this.examItems[index];
    if (!item) return;
    this.examIndex = index;
    this.examLockedCurrent = false;
    this.answers = {};
    this.statusNote = '';
    store.setHintHighlight([], 0);
    store.setPolicy({
      allowedTypes: item.palette,
      maxCounts: item.max,
      onReject: (m) => {
        this.statusNote = m;
        this.onToast?.(m);
        this.emit();
      },
    });
    store.load(cloneComps(item.start?.comps ?? []), cloneWires(item.start?.wires ?? []));
    store.resetHistory();
    this.prevSimStatus = store.sim.status;
    this.evaluation = evaluateExercise(item, { comps: store.comps, wires: store.wires }, store.sim, this.answers);
    this.emit();
    this.onFitBoard?.();
  }

  nextExamItemOrFinish() {
    if (this.mode !== 'exam') return;
    if (this.examIndex < this.examItems.length - 1) {
      this.loadExamItem(this.examIndex + 1);
      return;
    }
    const g = this.activeGrade;
    if (!g) return;
    const result = finalizeExam(this.examSeed, this.examItems, this.examSolvedAttempt);
    this.examResult = result;
    store.setPolicy(null);

    // الاختبار لا يلمس سجل تقدم التمارين، فقط يحفظ أفضل علامة وآخر 5 نتائج
    const prev = this.gradeProgress;
    const bestExamScore = prev.bestExamScore === null ? result.record.score : Math.max(prev.bestExamScore, result.record.score);
    const examHistory = [result.record, ...prev.examHistory].slice(0, 5);
    this.updateGradeProgress(g, {
      ...prev,
      bestExamScore,
      examHistory,
    });
    this.emit();
  }

  exitExamToPractice(targetExerciseId?: string) {
    const g = this.activeGrade;
    if (!g) return;
    this.tab = 'practice';
    this.mode = 'exercise';
    this.examResult = null;
    const id = targetExerciseId && EXERCISES[targetExerciseId]
      ? targetExerciseId
      : pickNextExercise(g, this.gradeProgress);
    this.loadExercise(id);
  }

  resetProgress(scope: 'grade' | 'all') {
    const prof = this.activeProfile;
    const g = this.activeGrade;
    if (scope === 'all' || !prof || !g) {
      this.data = defaultProgressData();
      saveProgress(this.data);
      this.clearTimers();
      store.setPolicy(null);
      this.currentEx = null;
      this.solvedBanner = null;
      this.examResult = null;
      this.pickerOpen = true;
      this.mode = 'exercise';
      this.emit();
      return;
    }
    const updatedGrades = { ...prof.grades, [g]: emptyGradeProgress() };
    const updatedProf: StudentProfile = { ...prof, grades: updatedGrades };
    this.data = {
      ...this.data,
      profiles: this.data.profiles.map((p) => (p.id === updatedProf.id ? updatedProf : p)),
    };
    saveProgress(this.data);
    this.loadExercise(GRADE_PLAN[g].exerciseIds[0]);
  }

  // ---------- تقييم داخلي ومؤقت الثبات 800ms ----------
  private onBoardChanged() {
    if (this.mode === 'free' || this.pickerOpen) return;
    const ex = this.activeExercise;
    if (!ex) return;

    // احتساب الدخول في حالة القِصر مرة واحدة لكل دخول
    if (this.mode === 'exercise' && !this.solvedBanner) {
      if (this.prevSimStatus !== 'short' && store.sim.status === 'short') {
        this.attempts += 1;
      }
    }
    this.prevSimStatus = store.sim.status;
    this.evaluateNow(true);
  }

  private evaluateNow(allowAutoStable: boolean) {
    const ex = this.activeExercise;
    if (!ex) return;
    const ev = evaluateExercise(ex, { comps: store.comps, wires: store.wires }, store.sim, this.answers);
    this.evaluation = ev;

    if (this.mode === 'exercise' && !this.solvedBanner && !this.completedCurrent) {
      const sig = JSON.stringify([store.comps, store.wires, this.answers]);
      const changed = sig !== this.lastCircuitSig;
      if (changed) {
        this.lastCircuitSig = sig;
        if (this.stableTimer) {
          clearTimeout(this.stableTimer);
          this.stableTimer = null;
        }
      }

      if (ev.solved && allowAutoStable && !this.stableTimer) {
        const expectedSig = sig;
        this.stableTimer = setTimeout(() => {
          this.stableTimer = null;
          if (this.mode !== 'exercise' || this.solvedBanner || this.completedCurrent) return;
          const nowSig = JSON.stringify([store.comps, store.wires, this.answers]);
          if (nowSig !== expectedSig) return;
          const freshEv = evaluateExercise(ex, { comps: store.comps, wires: store.wires }, store.sim, this.answers);
          this.evaluation = freshEv;
          if (freshEv.solved) this.completeCurrentExercise();
        }, 800);
      }
    }

    this.emit();
  }

  private completeCurrentExercise() {
    const ex = this.currentEx;
    const g = this.activeGrade;
    if (!ex || !g || this.completedCurrent) return;
    this.completedCurrent = true;
    if (this.stableTimer) {
      clearTimeout(this.stableTimer);
      this.stableTimer = null;
    }
    if (this.elapsedTimer) {
      clearInterval(this.elapsedTimer);
      this.elapsedTimer = null;
    }

    const wasUnlocked = this.examUnlocked(g);
    const stars = starsFor(this.attempts, this.hintsUsed);
    const { next, triggeredRemedial } = recordCompletion(this.gradeProgress, ex, stars);
    this.updateGradeProgress(g, next);

    const nowUnlocked = isExamUnlocked(g, next);
    const ids = GRADE_PLAN[g].exerciseIds;
    const doneSet = new Set([...next.completed, ...next.skipped]);
    const levelFinished = ids.every((id) => doneSet.has(id));

    this.solvedBanner = {
      stars,
      lesson: ex.lesson,
      triggeredRemedial,
      levelFinished,
      examJustUnlocked: !wasUnlocked && nowUnlocked,
    };
    this.statusNote = '';
    this.emit();
  }

  private updateGradeProgress(grade: Grade, gp: GradeProgress) {
    const prof = this.activeProfile;
    if (!prof) return;
    const updated: StudentProfile = {
      ...prof,
      grades: {
        ...prof.grades,
        [grade]: gp,
      },
    };
    this.data = {
      ...this.data,
      profiles: this.data.profiles.map((p) => (p.id === updated.id ? updated : p)),
    };
    saveProgress(this.data);
  }

  private startElapsedTimer() {
    if (this.elapsedTimer) clearInterval(this.elapsedTimer);
    this.elapsedTimer = setInterval(() => {
      if (this.mode === 'exercise' && !this.solvedBanner && !this.pickerOpen) {
        this.elapsedSec += 1;
        this.emit();
      }
    }, 1000);
  }

  private clearTimers() {
    if (this.stableTimer) {
      clearTimeout(this.stableTimer);
      this.stableTimer = null;
    }
    if (this.elapsedTimer) {
      clearInterval(this.elapsedTimer);
      this.elapsedTimer = null;
    }
  }
}

export const exerciseStore = new ExerciseStore();

export function useExercises() {
  useSyncExternalStore(exerciseStore.subscribe, exerciseStore.getVersion);
  return exerciseStore;
}
