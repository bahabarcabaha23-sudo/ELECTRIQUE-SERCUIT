import { EXERCISES, GRADE_ORDER, GRADE_PLAN } from '../engine/exercises';
import type { Grade } from '../engine/exercises';
import { emptyGradeProgress } from '../engine/progression';
import type { ExamRecord, GradeProgress, RecentResult } from '../engine/progression';

export const PROGRESS_STORAGE_KEY = 'circuit-lab:exercises:v1';

export interface StudentProfile {
  id: string;
  name: string;
  officialGrade: Grade | null;
  activeGrade: Grade | null;
  grades: Record<Grade, GradeProgress>;
}

export interface ProgressStoreData {
  version: 1;
  activeProfileId: string | null;
  profiles: StudentProfile[];
}

const isGrade = (v: unknown): v is Grade => typeof v === 'string' && GRADE_ORDER.includes(v as Grade);

const validExerciseId = (id: unknown): id is string => typeof id === 'string' && !!EXERCISES[id];

function sanitizeGradeProgress(raw: unknown): GradeProgress {
  const def = emptyGradeProgress();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Record<string, unknown>;

  const completed = Array.isArray(r.completed) ? Array.from(new Set(r.completed.filter(validExerciseId))) : [];
  const skipped = Array.isArray(r.skipped)
    ? Array.from(new Set(r.skipped.filter((id): id is string => validExerciseId(id) && !completed.includes(id))))
    : [];

  const stars: Record<string, 1 | 2 | 3> = {};
  if (r.stars && typeof r.stars === 'object') {
    for (const [k, v] of Object.entries(r.stars as Record<string, unknown>)) {
      if (validExerciseId(k) && (v === 1 || v === 2 || v === 3)) stars[k] = v;
    }
  }

  const recent: RecentResult[] = Array.isArray(r.recent)
    ? r.recent
        .filter((x): x is RecentResult => {
          if (!x || typeof x !== 'object') return false;
          const o = x as Record<string, unknown>;
          return validExerciseId(o.id) && typeof o.skill === 'string' && (o.stars === 1 || o.stars === 2 || o.stars === 3);
        })
        .slice(-12)
    : [];

  const seeds: Record<string, number> = {};
  if (r.seeds && typeof r.seeds === 'object') {
    for (const [k, v] of Object.entries(r.seeds as Record<string, unknown>)) {
      if (typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v > 0) seeds[k] = Math.floor(v);
    }
  }

  const examHistory: ExamRecord[] = Array.isArray(r.examHistory)
    ? r.examHistory
        .filter((e): e is ExamRecord => {
          if (!e || typeof e !== 'object') return false;
          const o = e as Record<string, unknown>;
          return (
            typeof o.date === 'string' &&
            typeof o.seed === 'number' &&
            Number.isFinite(o.seed) &&
            typeof o.score === 'number' &&
            Number.isFinite(o.score) &&
            o.score >= 0 &&
            o.score <= 20 &&
            Array.isArray(o.breakdown)
          );
        })
        .slice(0, 5)
    : [];

  const bestExamScore =
    typeof r.bestExamScore === 'number' && Number.isFinite(r.bestExamScore) && r.bestExamScore >= 0 && r.bestExamScore <= 20
      ? r.bestExamScore
      : null;

  const oneStarStreak =
    typeof r.oneStarStreak === 'number' && Number.isFinite(r.oneStarStreak) && r.oneStarStreak >= 0
      ? Math.min(10, Math.floor(r.oneStarStreak))
      : 0;

  const pendingRemedialId = validExerciseId(r.pendingRemedialId) ? r.pendingRemedialId : null;
  const currentExerciseId = validExerciseId(r.currentExerciseId) ? r.currentExerciseId : null;

  return {
    completed,
    skipped,
    stars,
    recent,
    oneStarStreak,
    pendingRemedialId,
    seeds,
    currentExerciseId,
    bestExamScore,
    examHistory,
  };
}

export function createEmptyGrades(): Record<Grade, GradeProgress> {
  return {
    '1AM': emptyGradeProgress(),
    '2AM': emptyGradeProgress(),
    '3AM': emptyGradeProgress(),
    '4AM': emptyGradeProgress(),
  };
}

export function defaultProgressData(): ProgressStoreData {
  return {
    version: 1,
    activeProfileId: null,
    profiles: [],
  };
}

/** تحليل بيانات التقدم والتحقق من سلامتها، مع الرجوع للافتراضي عند التلف أو غياب المستوى */
export function parseProgressData(raw: string | null): ProgressStoreData {
  if (!raw || typeof raw !== 'string') return defaultProgressData();
  try {
    const d = JSON.parse(raw) as unknown;
    if (!d || typeof d !== 'object') return defaultProgressData();
    const obj = d as Record<string, unknown>;
    if (obj.version !== 1 || !Array.isArray(obj.profiles)) return defaultProgressData();

    const profiles: StudentProfile[] = [];
    for (const item of obj.profiles) {
      if (!item || typeof item !== 'object') continue;
      const p = item as Record<string, unknown>;
      if (typeof p.id !== 'string' || !p.id.trim()) continue;
      const officialGrade = isGrade(p.officialGrade) ? p.officialGrade : null;
      const activeGrade = isGrade(p.activeGrade) ? p.activeGrade : officialGrade;
      // إذا لم يوجد مستوى محفوظ صالح نُرجع للمستخدم شاشة اختيار المستوى
      if (!activeGrade || !GRADE_PLAN[activeGrade]) continue;

      const grades = createEmptyGrades();
      if (p.grades && typeof p.grades === 'object') {
        const gm = p.grades as Record<string, unknown>;
        for (const g of GRADE_ORDER) {
          grades[g] = sanitizeGradeProgress(gm[g]);
        }
      }

      profiles.push({
        id: p.id,
        name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 40) : 'تلميذ',
        officialGrade,
        activeGrade,
        grades,
      });
    }

    const activeProfileId =
      typeof obj.activeProfileId === 'string' && profiles.some((p) => p.id === obj.activeProfileId)
        ? obj.activeProfileId
        : profiles[0]?.id ?? null;

    return {
      version: 1,
      activeProfileId,
      profiles,
    };
  } catch {
    return defaultProgressData();
  }
}

export function loadProgress(): ProgressStoreData {
  try {
    if (typeof localStorage === 'undefined') return defaultProgressData();
    return parseProgressData(localStorage.getItem(PROGRESS_STORAGE_KEY));
  } catch {
    return defaultProgressData();
  }
}

export function saveProgress(data: ProgressStoreData): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // تجاهل أخطاء الحفظ عند امتلاء السعة أو تقييد التخزين
  }
}
