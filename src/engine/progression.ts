import { EXERCISES, GRADE_PLAN, REMEDIAL_IDS, resolveExercise, seededRand } from './exercises';
import type { Exercise, Grade, ResolvedExercise } from './exercises';

export interface RecentResult {
  id: string;
  skill: string;
  stars: 1 | 2 | 3;
}

export interface ExamSkillBreakdown {
  skill: string;
  exerciseId: string;
  title: string;
  score: 0 | 1 | 2 | 4;
  passed: boolean;
}

export interface ExamRecord {
  date: string;
  seed: number;
  score: number;
  breakdown: ExamSkillBreakdown[];
}

export interface GradeProgress {
  completed: string[];
  skipped: string[];
  stars: Record<string, 1 | 2 | 3>;
  recent: RecentResult[];
  oneStarStreak: number;
  pendingRemedialId: string | null;
  seeds: Record<string, number>;
  currentExerciseId: string | null;
  bestExamScore: number | null;
  examHistory: ExamRecord[];
}

export function emptyGradeProgress(): GradeProgress {
  return {
    completed: [],
    skipped: [],
    stars: {},
    recent: [],
    oneStarStreak: 0,
    pendingRemedialId: null,
    seeds: {},
    currentExerciseId: null,
    bestExamScore: null,
    examHistory: [],
  };
}

/** حساب عدد النجوم: 3 (<=1 محاولة بلا تلميح)، 2 (<=3 محاولات وتلميح <=1)، 1 (غير ذلك) */
export function starsFor(attempts: number, hintsUsed: number): 1 | 2 | 3 {
  if (attempts <= 1 && hintsUsed === 0) return 3;
  if (attempts <= 3 && hintsUsed <= 1) return 2;
  return 1;
}

/** تعديل الصعوبة (-1..+1) بحسب آخر تمرينين في المستوى */
export function adaptDifficulty(progress: GradeProgress, ex: Exercise): -1 | 0 | 1 {
  if (ex.remedialFor) return -1;
  const lastTwo = progress.recent.slice(-2);
  if (lastTwo.length < 2) return 0;
  if (lastTwo.every((r) => r.stars === 3)) return 1;
  if (lastTwo.every((r) => r.stars === 1)) return -1;
  return 0;
}

/** اختيار تمرين علاجي أبسط في المهارة نفسها (أو المستوى نفسه) */
export function pickRemedialExercise(grade: Grade, skill: string): Exercise | null {
  const rems = REMEDIAL_IDS.map((id) => EXERCISES[id]).filter(Boolean);
  const exact = rems.find((e) => e.grade === grade && e.skill === skill);
  if (exact) return exact;
  const byGrade = rems.find((e) => e.grade === grade);
  if (byGrade) return byGrade;
  const ids = GRADE_PLAN[grade].exerciseIds;
  const simplerSameSkill = ids
    .map((id) => EXERCISES[id])
    .filter((e) => e && e.skill === skill)
    .sort((a, b) => a.level - b.level)[0];
  return simplerSameSkill ?? (ids[0] ? EXERCISES[ids[0]] ?? null : null);
}

/** اختيار التمرين التالي المناسب في سلّم المستوى */
export function pickNextExercise(grade: Grade, progress: GradeProgress): string {
  if (progress.pendingRemedialId && EXERCISES[progress.pendingRemedialId]) {
    return progress.pendingRemedialId;
  }
  const doneSet = new Set([...progress.completed, ...progress.skipped]);
  const ids = GRADE_PLAN[grade].exerciseIds;
  const firstPending = ids.find((id) => !doneSet.has(id));
  return firstPending ?? ids[0];
}

export function canSkipExercise(ex: ResolvedExercise, attempts: number, hintsUsed: number): boolean {
  return hintsUsed >= ex.effectiveMaxHint && attempts >= 3;
}

/** يتحقق من فتح الاختبار الختامي: إنهاء/تخطي كل تمارين المستوى مع نجاح 70% على الأقل */
export function isExamUnlocked(grade: Grade, progress: GradeProgress): boolean {
  const ids = GRADE_PLAN[grade].exerciseIds;
  if (!ids.length) return false;
  const doneSet = new Set([...progress.completed, ...progress.skipped]);
  const allTouched = ids.every((id) => doneSet.has(id));
  if (!allTouched) return false;
  const completedCount = ids.filter((id) => progress.completed.includes(id)).length;
  return completedCount / ids.length >= 0.7 - 1e-9;
}

/** تسجيل نجاح التمرين وتحديث النجوم وسلسلة النجمة الواحدة والتمرين العلاجي */
export function recordCompletion(
  progress: GradeProgress,
  ex: Exercise,
  stars: 1 | 2 | 3,
): { next: GradeProgress; triggeredRemedial: string | null } {
  const isRemedial = !!ex.remedialFor || REMEDIAL_IDS.includes(ex.id);
  const completed = isRemedial
    ? [...progress.completed]
    : Array.from(new Set([...progress.completed, ex.id]));
  const skipped = isRemedial
    ? [...progress.skipped]
    : progress.skipped.filter((id) => id !== ex.id);
  const nextStars = { ...progress.stars };
  if (!isRemedial) {
    nextStars[ex.id] = Math.max(nextStars[ex.id] ?? 0, stars) as 1 | 2 | 3;
  }

  const recent = isRemedial
    ? [...progress.recent]
    : [...progress.recent, { id: ex.id, skill: ex.skill, stars }].slice(-12);

  let oneStarStreak = isRemedial ? 0 : stars === 1 ? progress.oneStarStreak + 1 : 0;
  let pendingRemedialId: string | null = isRemedial ? null : progress.pendingRemedialId;
  let triggeredRemedial: string | null = null;

  if (!isRemedial && oneStarStreak >= 2) {
    const rem = pickRemedialExercise(ex.grade, ex.skill);
    if (rem) {
      pendingRemedialId = rem.id;
      triggeredRemedial = rem.id;
      oneStarStreak = 0;
    }
  }

  const next: GradeProgress = {
    ...progress,
    completed,
    skipped,
    stars: nextStars,
    recent,
    oneStarStreak,
    pendingRemedialId,
    currentExerciseId: null,
  };
  next.currentExerciseId = pickNextExercise(ex.grade, next);
  return { next, triggeredRemedial };
}

/** تسجيل تخطي التمرين (لا يُسجَّل منجزاً) */
export function recordSkip(progress: GradeProgress, grade: Grade, exId: string): GradeProgress {
  const isRemedial = REMEDIAL_IDS.includes(exId);
  const alreadyCompleted = progress.completed.includes(exId);
  const skipped = !isRemedial && !alreadyCompleted
    ? Array.from(new Set([...progress.skipped, exId]))
    : [...progress.skipped];
  const pendingRemedialId = isRemedial ? null : progress.pendingRemedialId;
  const next: GradeProgress = {
    ...progress,
    skipped,
    pendingRemedialId,
    oneStarStreak: isRemedial ? 0 : progress.oneStarStreak,
    currentExerciseId: null,
  };
  const ids = GRADE_PLAN[grade].exerciseIds;
  const curIdx = ids.indexOf(exId);
  const doneSet = new Set([...next.completed, ...next.skipped]);
  const after = curIdx >= 0 ? ids.slice(curIdx + 1).find((id) => !doneSet.has(id)) : undefined;
  next.currentExerciseId = after ?? pickNextExercise(grade, next);
  return next;
}

/** ضمان بذرة ثابتة محفوظة لكل تمرين */
export function ensureExerciseSeed(progress: GradeProgress, exId: string, createSeed = () => Math.floor(Math.random() * 1_000_000) + 1): { seed: number; progress: GradeProgress } {
  const existing = progress.seeds[exId];
  if (typeof existing === 'number' && Number.isFinite(existing) && existing > 0) {
    return { seed: existing, progress };
  }
  const seed = createSeed();
  return {
    seed,
    progress: {
      ...progress,
      seeds: { ...progress.seeds, [exId]: seed },
    },
  };
}

/** بناء اختبار ختامي من 5 بنود مختلفة تغطي مهارات المستوى وببذرة محددة */
export function buildExam(grade: Grade, seed: number): ResolvedExercise[] {
  const ids = [...GRADE_PLAN[grade].exerciseIds];
  const rnd = seededRand(seed);
  // خلط حتمي لاختيار 5 مهارات مختلفة
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const picked: Exercise[] = [];
  const usedSkills = new Set<string>();
  for (const id of ids) {
    const ex = EXERCISES[id];
    if (!ex || usedSkills.has(ex.skill)) continue;
    usedSkills.add(ex.skill);
    picked.push(ex);
    if (picked.length === 5) break;
  }
  // استكمال إلى 5 بنود إن تكررت مهارات
  for (const id of ids) {
    if (picked.length === 5) break;
    const ex = EXERCISES[id];
    if (ex && !picked.some((p) => p.id === ex.id)) picked.push(ex);
  }
  picked.sort((a, b) => a.level - b.level);
  return picked.map((ex, i) => resolveExercise(ex, seed + (i + 1) * 131, 0, true));
}

export function scoreExamItem(attemptSolved: 1 | 2 | 3 | null): 4 | 2 | 1 | 0 {
  if (attemptSolved === 1) return 4;
  if (attemptSolved === 2) return 2;
  if (attemptSolved === 3) return 1;
  return 0;
}

export function finalizeExam(
  seed: number,
  items: ResolvedExercise[],
  attemptsSolved: (1 | 2 | 3 | null)[],
  dateIso = new Date().toISOString(),
): { record: ExamRecord; suggestedIds: string[] } {
  const breakdown: ExamSkillBreakdown[] = items.map((item, i) => {
    const sc = scoreExamItem(attemptsSolved[i] ?? null);
    return {
      skill: item.skill,
      exerciseId: item.id,
      title: item.title,
      score: sc,
      passed: sc > 0,
    };
  });
  const score = breakdown.reduce((sum, b) => sum + b.score, 0);
  const suggestedIds = breakdown.filter((b) => b.score < 4).map((b) => b.exerciseId);
  return {
    record: { date: dateIso, seed, score, breakdown },
    suggestedIds,
  };
}
