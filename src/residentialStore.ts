import { analyzeResidential, type ResAnalysisResult } from './engine/residential/analyzer';
import { CONDUCTOR_META, RES_CATALOG } from './engine/residential/catalog';
import {
  resBbox,
  resKeyOf,
  resMapOf,
  resPolyDist,
  resRotatePtAround,
  resSnapTarget,
  resSnapX,
  resSnapY,
  resTermPos,
  resWirePts,
  RES_JT,
  validatePhase1Topology,
} from './engine/residential/geometry';
import {
  evaluateResidentialSafety,
  type LiveAlert,
  type SafetyEvaluation,
} from './engine/residential/safetyRules';
import {
  evaluateResidentialLesson,
  getResidentialLessonById,
  RESIDENTIAL_LESSONS,
  type ResLessonEvaluation,
} from './engine/residential/lessons';
import {
  analyzeBuildingRiser,
  APARTMENT_PRESETS,
  computeRoomSchedule,
  DEFAULT_RISER_CONFIG,
  getApartmentPresetById,
  type BuildingRiserAnalysis,
  type BuildingRiserConfig,
  type RoomScheduleRow,
} from './engine/residential/building';
import {
  buildExamSummary,
  buildResidentialReport,
  getExamTaskById,
  gradeExamTask,
  RESIDENTIAL_EXAM_TASKS,
  type ResCompetencyReport,
  type ResExamSummary,
  type ResExamTaskSubmission,
  type ResLearningMode,
} from './engine/residential/exam';
import {
  createSavedProjectRecord,
  parseImportedProjectJson,
  parseSavedProjectsList,
  RESIDENTIAL_PROJECTS_KEY,
  runCommissioningSuite,
  type CommissioningReport,
  type SavedResidentialProject,
} from './engine/residential/commissioning';
import { generateUnifilarReport, type UnifilarReport } from './engine/residential/unifilar';
import type {
  ConductorRole,
  InstallZone,
  Pt,
  ResComp,
  ResCompType,
  ResEnd,
  ResTopologySummary,
  ResWire,
  WireGauge,
} from './engine/residential/types';
import {
  clampCeilingHeightM,
  clampWallHeightRatio,
  DEFAULT_RES_3D_SETTINGS,
  DEFAULT_WALL_SETTINGS,
  DEFAULT_Z_HEIGHT_SETTINGS,
  type CameraPresetId,
  type Res3DSettings,
  type ResViewMode,
  type SmartWallSettings,
} from './board/residential/projection3d';

export const RESIDENTIAL_STORAGE_KEY = 'circuit-lab:residential:v1';
export const RESIDENTIAL_PROGRESS_KEY = 'circuit-lab:residential:progress:v1';
export const RESIDENTIAL_3D_STORAGE_KEY = 'circuit-lab:residential:3d:v1';

export type ResWorkspaceMode = 'free' | 'lessons' | 'building' | 'exam' | 'commissioning' | 'dossier';

function cloneComps(comps: readonly ResComp[]): ResComp[] {
  return comps.map((c) => ({ ...c }));
}

function cloneWires(wires: readonly ResWire[]): ResWire[] {
  return wires.map((w) => ({
    ...w,
    a: Array.isArray(w.a) ? [w.a[0], w.a[1]] : w.a,
    b: Array.isArray(w.b) ? [w.b[0], w.b[1]] : w.b,
  }));
}

const clampPt = (p: Pt): Pt => [
  Math.max(50, Math.min(1050, Math.round(p[0] * 2) / 2)),
  Math.max(50, Math.min(610, Math.round(p[1] * 2) / 2)),
];

export interface ResidentialSnapshot {
  version: 1;
  comps: ResComp[];
  wires: ResWire[];
}

export function parseResidentialSnapshot(raw: string | null): ResidentialSnapshot | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    if (obj.version !== 1 || !Array.isArray(obj.comps) || !Array.isArray(obj.wires)) return null;
    const comps = obj.comps.filter((c): c is ResComp => {
      if (!c || typeof c !== 'object') return false;
      const r = c as Record<string, unknown>;
      return (
        typeof r.id === 'string' &&
        typeof r.t === 'string' &&
        r.t in RES_CATALOG &&
        typeof r.x === 'number' &&
        Number.isFinite(r.x) &&
        typeof r.y === 'number' &&
        Number.isFinite(r.y) &&
        typeof r.r === 'number' &&
        Number.isFinite(r.r)
      );
    });
    const wires = obj.wires.filter((w): w is ResWire => {
      if (!w || typeof w !== 'object') return false;
      const r = w as Record<string, unknown>;
      return (
        typeof r.id === 'string' &&
        (typeof r.a === 'string' || Array.isArray(r.a)) &&
        (typeof r.b === 'string' || Array.isArray(r.b)) &&
        (r.role === 'L' || r.role === 'N' || r.role === 'PE' || r.role === 'SW') &&
        typeof r.gauge === 'number'
      );
    });
    return { version: 1, comps, wires };
  } catch {
    return null;
  }
}

/** مخزن حالة قسم التركيبات الكهربائية السكنية (مستقل تماماً عن الدارات التعليمية وSQLite) */
export class ResidentialStore {
  comps: ResComp[] = [];
  wires: ResWire[] = [];
  sel = { comp: null as string | null, wire: null as number | null, all: false };
  tool: 'select' | 'wire' = 'select';
  activeRole: ConductorRole = 'L';
  activeGauge: WireGauge = 1.5;
  topology: ResTopologySummary = validatePhase1Topology([], []);
  analysis: ResAnalysisResult = analyzeResidential([], []);
  safety: SafetyEvaluation = evaluateResidentialSafety([], [], this.analysis);
  focusedAlertId: string | null = null;
  errorIds: string[] = [];
  errorWireIndices: number[] = [];
  resMode: ResWorkspaceMode = 'free';
  learningMode: ResLearningMode = 'guided';
  activeLessonId: string = RESIDENTIAL_LESSONS[0].id;
  completedLessonIds: string[] = [];
  lessonHintIndex = 0;
  lessonEval: ResLessonEvaluation | null = null;
  activeApartmentPresetId: string = APARTMENT_PRESETS[0].id;
  buildingView: 'apartment' | 'riser' = 'apartment';
  riserConfig: BuildingRiserConfig = { ...DEFAULT_RISER_CONFIG };
  roomSchedule: RoomScheduleRow[] = [];
  riserAnalysis: BuildingRiserAnalysis = analyzeBuildingRiser(
    DEFAULT_RISER_CONFIG,
    [],
    this.analysis,
    this.safety,
  );
  activeExamTaskId: string = RESIDENTIAL_EXAM_TASKS[0].id;
  examSubmissions: Record<string, ResExamTaskSubmission> = {};
  examSummary: ResExamSummary = buildExamSummary({});
  bestExamScore: number | null = null;
  reportModalOpen = false;
  testedRcdIds: string[] = [];
  commissioning: CommissioningReport = runCommissioningSuite([], [], this.analysis, this.safety, []);
  unifilar: UnifilarReport = generateUnifilarReport([], [], this.analysis, this.safety);
  savedProjects: SavedResidentialProject[] = [];
  view3d: Res3DSettings = {
    viewMode: DEFAULT_RES_3D_SETTINGS.viewMode,
    walls: { ...DEFAULT_WALL_SETTINGS, hiddenWallIds: [] },
    heights: { typeHeights: {}, zOverrides: {}, conduitDropMode: DEFAULT_Z_HEIGHT_SETTINGS.conduitDropMode },
  };
  camera3dPreset: CameraPresetId = 'iso';
  camera3dSeq = 0;
  version = 0;

  private hist: string[] = [];
  private subs = new Set<() => void>();
  private compCounter = 0;
  private wireCounter = 0;
  private persistEnabled: boolean;
  private freeDraft: { comps: ResComp[]; wires: ResWire[] } | null = null;
  private examDrafts: Record<string, { comps: ResComp[]; wires: ResWire[] }> = {};
  private projectCounter = 0;
  private commissioningReturnToFree = false;
  private dossierReturnMode: ResWorkspaceMode = 'free';

  constructor(persistEnabled = true) {
    this.persistEnabled = persistEnabled;
    if (persistEnabled) {
      this.hydrate();
    }
  }

  canUndo = () => this.hist.length > 0;
  subscribe = (f: () => void) => {
    this.subs.add(f);
    return () => {
      this.subs.delete(f);
    };
  };
  getVersion = () => this.version;

  isExamLocked = () =>
    this.resMode === 'exam' && !this.examSubmissions[this.activeExamTaskId];

  private recompute() {
    this.analysis = analyzeResidential(this.comps, this.wires);
    this.topology = this.analysis.topology;
    this.safety = evaluateResidentialSafety(this.comps, this.wires, this.analysis);
    const examLocked = this.isExamLocked();
    this.errorIds = examLocked ? [] : this.safety.highlightCompIds;
    this.errorWireIndices = examLocked ? [] : this.safety.highlightWireIndices;
    if (this.focusedAlertId && !this.safety.alerts.some((a) => a.id === this.focusedAlertId)) {
      this.focusedAlertId = null;
    }
    if (this.resMode === 'lessons') {
      this.lessonEval = evaluateResidentialLesson(
        this.activeLessonId,
        this.comps,
        this.wires,
        this.analysis,
        this.safety,
      );
      if (this.lessonEval.passed && !this.completedLessonIds.includes(this.activeLessonId)) {
        this.completedLessonIds = [...this.completedLessonIds, this.activeLessonId];
        this.saveProgress();
      }
    } else {
      this.lessonEval = null;
    }
    this.roomSchedule = computeRoomSchedule(this.comps, this.analysis, this.safety);
    this.riserAnalysis = analyzeBuildingRiser(this.riserConfig, this.comps, this.analysis, this.safety);
    this.commissioning = runCommissioningSuite(
      this.comps,
      this.wires,
      this.analysis,
      this.safety,
      this.testedRcdIds,
    );
    this.unifilar = generateUnifilarReport(this.comps, this.wires, this.analysis, this.safety);
  }

  private hydrate() {
    try {
      if (typeof localStorage === 'undefined') return;
      const rawProjects = localStorage.getItem(RESIDENTIAL_PROJECTS_KEY);
      if (rawProjects) {
        this.savedProjects = parseSavedProjectsList(rawProjects);
        this.projectCounter = this.savedProjects.length;
      }
      const rawProg = localStorage.getItem(RESIDENTIAL_PROGRESS_KEY);
      if (rawProg) {
        const parsedProg = JSON.parse(rawProg) as {
          activeLessonId?: unknown;
          completedLessonIds?: unknown;
          learningMode?: unknown;
          bestExamScore?: unknown;
        };
        if (typeof parsedProg.activeLessonId === 'string') {
          this.activeLessonId = getResidentialLessonById(parsedProg.activeLessonId).id;
        }
        if (parsedProg.learningMode === 'guided' || parsedProg.learningMode === 'practice') {
          this.learningMode = parsedProg.learningMode;
        }
        if (typeof parsedProg.bestExamScore === 'number' && Number.isFinite(parsedProg.bestExamScore)) {
          this.bestExamScore = Math.max(0, Math.min(20, Math.round(parsedProg.bestExamScore)));
        }
        if (Array.isArray(parsedProg.completedLessonIds)) {
          const validIds = new Set(RESIDENTIAL_LESSONS.map((l) => l.id));
          this.completedLessonIds = parsedProg.completedLessonIds.filter(
            (id): id is string => typeof id === 'string' && validIds.has(id),
          );
        }
      }
      const raw3d = localStorage.getItem(RESIDENTIAL_3D_STORAGE_KEY);
      if (raw3d) {
        const parsed3d = JSON.parse(raw3d) as Partial<Res3DSettings>;
        if (parsed3d && typeof parsed3d === 'object') {
          const vm = parsed3d.viewMode;
          const walls = parsed3d.walls;
          const heights = parsed3d.heights;
          this.view3d = {
            viewMode: vm === '2d' || vm === '3d' || vm === 'dual' ? vm : '2d',
            walls: {
              mode:
                walls?.mode === 'solid' || walls?.mode === 'transparent' || walls?.mode === 'hidden'
                  ? walls.mode
                  : DEFAULT_WALL_SETTINGS.mode,
              heightRatio: clampWallHeightRatio(walls?.heightRatio ?? DEFAULT_WALL_SETTINGS.heightRatio),
              ceilingVisible: Boolean(walls?.ceilingVisible),
              ceilingHeightM: clampCeilingHeightM(walls?.ceilingHeightM ?? DEFAULT_WALL_SETTINGS.ceilingHeightM),
              hiddenWallIds: Array.isArray(walls?.hiddenWallIds)
                ? walls.hiddenWallIds.filter((id): id is string => typeof id === 'string')
                : [],
            },
            heights: {
              typeHeights:
                heights?.typeHeights && typeof heights.typeHeights === 'object'
                  ? { ...heights.typeHeights }
                  : {},
              zOverrides:
                heights?.zOverrides && typeof heights.zOverrides === 'object'
                  ? { ...heights.zOverrides }
                  : {},
              conduitDropMode: heights?.conduitDropMode === 'chase' ? 'chase' : 'ceiling',
            },
          };
        }
      }
      const snap = parseResidentialSnapshot(localStorage.getItem(RESIDENTIAL_STORAGE_KEY));
      if (!snap) return;
      this.comps = snap.comps;
      this.wires = snap.wires;
      this.syncCounters();
      this.recompute();
    } catch {
      // تجاهل أخطاء القراءة
    }
  }

  private saveLocal() {
    if (!this.persistEnabled || this.resMode !== 'free') return;
    try {
      if (typeof localStorage === 'undefined') return;
      const payload: ResidentialSnapshot = { version: 1, comps: this.comps, wires: this.wires };
      localStorage.setItem(RESIDENTIAL_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // تجاهل قيود التخزين
    }
  }

  private saveProgress() {
    if (!this.persistEnabled) return;
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        RESIDENTIAL_PROGRESS_KEY,
        JSON.stringify({
          activeLessonId: this.activeLessonId,
          completedLessonIds: this.completedLessonIds,
          learningMode: this.learningMode,
          bestExamScore: this.bestExamScore,
        }),
      );
    } catch {
      // تجاهل قيود التخزين
    }
  }

  private save3DSettings() {
    if (!this.persistEnabled) return;
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(RESIDENTIAL_3D_STORAGE_KEY, JSON.stringify(this.view3d));
    } catch {
      // تجاهل قيود التخزين
    }
  }

  private syncCounters() {
    this.compCounter = Math.max(
      0,
      ...this.comps.map((c) => Number(c.id.replace(/\D/g, '')) || 0),
    );
    this.wireCounter = Math.max(
      0,
      ...this.wires.map((w) => Number(w.id.replace(/\D/g, '')) || 0),
    );
  }

  emit() {
    if (this.sel.all && !this.comps.length && !this.wires.length) this.sel.all = false;
    this.recompute();
    this.saveLocal();
    this.version++;
    this.subs.forEach((f) => f());
  }

  focusAlert(alert: LiveAlert) {
    if (this.focusedAlertId === alert.id) {
      this.focusedAlertId = null;
    } else {
      this.focusedAlertId = alert.id;
      const comp = alert.compIds[0] ?? null;
      const wire = comp === null ? (alert.wireIndices[0] ?? null) : null;
      this.sel = { comp, wire, all: false };
    }
    this.version++;
    this.subs.forEach((f) => f());
  }

  setTool(tool: 'select' | 'wire') {
    if (this.tool === tool) return;
    this.tool = tool;
    this.version++;
    this.subs.forEach((f) => f());
  }

  setActiveRole(role: ConductorRole, syncDefaultGauge = false) {
    this.activeRole = role;
    if (syncDefaultGauge) {
      this.activeGauge = CONDUCTOR_META[role].defaultGauge;
    }
    this.version++;
    this.subs.forEach((f) => f());
  }

  setActiveGauge(gauge: WireGauge) {
    this.activeGauge = gauge;
    this.version++;
    this.subs.forEach((f) => f());
  }

  setViewMode(mode: ResViewMode) {
    if (this.view3d.viewMode === mode) return;
    this.view3d = { ...this.view3d, viewMode: mode };
    this.save3DSettings();
    this.version++;
    this.subs.forEach((f) => f());
  }

  setCamera3DPreset(preset: CameraPresetId) {
    this.camera3dPreset = preset;
    this.camera3dSeq++;
    this.version++;
    this.subs.forEach((f) => f());
  }

  triggerCamera3DFit() {
    this.camera3dSeq++;
    this.version++;
    this.subs.forEach((f) => f());
  }

  setWallSettings(patch: Partial<SmartWallSettings>) {
    this.view3d = {
      ...this.view3d,
      walls: {
        ...this.view3d.walls,
        ...patch,
        ...(patch.ceilingHeightM !== undefined
          ? { ceilingHeightM: clampCeilingHeightM(patch.ceilingHeightM) }
          : {}),
        ...(patch.heightRatio !== undefined
          ? { heightRatio: clampWallHeightRatio(patch.heightRatio) }
          : {}),
      },
    };
    this.save3DSettings();
    this.version++;
    this.subs.forEach((f) => f());
  }

  toggleHiddenWall(wallId: string) {
    const cur = this.view3d.walls.hiddenWallIds;
    const next = cur.includes(wallId) ? cur.filter((id) => id !== wallId) : [...cur, wallId];
    this.setWallSettings({ hiddenWallIds: next });
  }

  resetHiddenWalls() {
    if (this.view3d.walls.hiddenWallIds.length === 0) return;
    this.setWallSettings({ hiddenWallIds: [] });
  }

  setCompZOverride(compId: string, zMeters: number | undefined) {
    const next = { ...this.view3d.heights.zOverrides };
    if (zMeters === undefined || !Number.isFinite(zMeters)) {
      delete next[compId];
    } else {
      const maxH = Math.max(0.2, this.view3d.walls.ceilingHeightM - 0.03);
      next[compId] = Math.max(0.05, Math.min(maxH, Math.round(zMeters * 20) / 20));
    }
    this.view3d = {
      ...this.view3d,
      heights: { ...this.view3d.heights, zOverrides: next },
    };
    this.save3DSettings();
    this.version++;
    this.subs.forEach((f) => f());
  }

  setTypeDefaultHeight(compType: ResCompType, zMeters: number | undefined) {
    const next = { ...this.view3d.heights.typeHeights };
    if (zMeters === undefined || !Number.isFinite(zMeters)) {
      delete next[compType];
    } else {
      const maxH = Math.max(0.2, this.view3d.walls.ceilingHeightM - 0.04);
      next[compType] = Math.max(0.05, Math.min(maxH, Math.round(zMeters * 20) / 20));
    }
    this.view3d = {
      ...this.view3d,
      heights: { ...this.view3d.heights, typeHeights: next },
    };
    this.save3DSettings();
    this.version++;
    this.subs.forEach((f) => f());
  }

  setConduitDropMode(mode: 'ceiling' | 'chase') {
    if (this.view3d.heights.conduitDropMode === mode) return;
    this.view3d = {
      ...this.view3d,
      heights: { ...this.view3d.heights, conduitDropMode: mode },
    };
    this.save3DSettings();
    this.version++;
    this.subs.forEach((f) => f());
  }

  private saveProjectsLocal() {
    if (!this.persistEnabled) return;
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(RESIDENTIAL_PROJECTS_KEY, JSON.stringify(this.savedProjects));
    } catch {
      // تجاهل قيود التخزين
    }
  }

  setResMode(mode: ResWorkspaceMode) {
    if (this.resMode === mode) return;
    if ((this.resMode === 'free' && mode !== 'commissioning' && mode !== 'dossier')) {
      this.freeDraft = { comps: cloneComps(this.comps), wires: cloneWires(this.wires) };
    } else if (
      this.resMode === 'commissioning' &&
      mode !== 'free' &&
      mode !== 'dossier' &&
      this.commissioningReturnToFree
    ) {
      this.freeDraft = { comps: cloneComps(this.comps), wires: cloneWires(this.wires) };
      this.commissioningReturnToFree = false;
    } else if (this.resMode === 'dossier' && mode !== 'free' && mode !== 'commissioning' && this.dossierReturnMode === 'free') {
      this.freeDraft = { comps: cloneComps(this.comps), wires: cloneWires(this.wires) };
    } else if (this.resMode === 'exam') {
      this.examDrafts[this.activeExamTaskId] = {
        comps: cloneComps(this.comps),
        wires: cloneWires(this.wires),
      };
    }

    if (mode === 'commissioning') {
      // الاحتفاظ بالدارة المعروضة حالياً لفحصها ميدانياً أو حفظها كمشروع
      this.commissioningReturnToFree =
        this.resMode === 'free' || (this.resMode === 'dossier' && this.dossierReturnMode === 'free');
      this.resMode = 'commissioning';
      this.tool = 'select';
      this.emit();
      return;
    }
    this.commissioningReturnToFree = false;

    if (mode === 'dossier') {
      if (this.resMode !== 'dossier') {
        this.dossierReturnMode = this.resMode === 'commissioning' && this.commissioningReturnToFree ? 'free' : this.resMode;
      }
      this.resMode = 'dossier';
      this.tool = 'select';
      this.emit();
      return;
    }

    if (mode === 'lessons') {
      this.resMode = 'lessons';
      const lesson = getResidentialLessonById(this.activeLessonId);
      this.activeLessonId = lesson.id;
      this.lessonHintIndex = 0;
      this.comps = cloneComps(lesson.starter.comps);
      this.wires = cloneWires(lesson.starter.wires);
      this.hist = [];
      this.tool = 'select';
      this.sel = { comp: null, wire: null, all: false };
      this.syncCounters();
      this.emit();
    } else if (mode === 'building') {
      this.resMode = 'building';
      const preset = getApartmentPresetById(this.activeApartmentPresetId);
      this.activeApartmentPresetId = preset.id;
      this.comps = cloneComps(preset.comps);
      this.wires = cloneWires(preset.wires);
      this.hist = [];
      this.tool = 'select';
      this.sel = { comp: null, wire: null, all: false };
      this.syncCounters();
      this.emit();
    } else if (mode === 'exam') {
      this.resMode = 'exam';
      const task = getExamTaskById(this.activeExamTaskId);
      this.activeExamTaskId = task.id;
      const savedDraft = this.examDrafts[task.id];
      this.comps = cloneComps(savedDraft ? savedDraft.comps : task.starter.comps);
      this.wires = cloneWires(savedDraft ? savedDraft.wires : task.starter.wires);
      this.hist = [];
      this.tool = 'select';
      this.sel = { comp: null, wire: null, all: false };
      this.syncCounters();
      this.emit();
    } else {
      this.resMode = 'free';
      if (this.freeDraft) {
        this.comps = cloneComps(this.freeDraft.comps);
        this.wires = cloneWires(this.freeDraft.wires);
        this.freeDraft = null;
      }
      this.hist = [];
      this.tool = 'select';
      this.sel = { comp: null, wire: null, all: false };
      this.syncCounters();
      this.emit();
    }
  }

  exitDossierToEdit() {
    if (this.resMode !== 'dossier') return;
    if (this.dossierReturnMode === 'building') {
      this.resMode = 'building';
      this.buildingView = 'apartment';
    } else {
      this.resMode = 'free';
      this.freeDraft = null;
    }
    this.tool = 'select';
    this.emit();
  }

  testRcdTrip(rcdId?: string) {
    const targets = rcdId
      ? this.comps.filter((c) => c.id === rcdId && c.t === 'rcd')
      : this.comps.filter((c) => c.t === 'rcd');
    const nextTested = new Set(this.testedRcdIds);
    for (const rcd of targets) {
      const v = this.analysis.compResults[rcd.id]?.voltageV ?? 0;
      if (v === 230) nextTested.add(rcd.id);
    }
    this.testedRcdIds = Array.from(nextTested);
    this.recompute();
    this.version++;
    this.subs.forEach((f) => f());
  }

  resetCommissioningTests() {
    this.testedRcdIds = [];
    this.recompute();
    this.version++;
    this.subs.forEach((f) => f());
  }

  saveCurrentProject(name: string): SavedResidentialProject {
    const id = `rproj_${Date.now()}_${++this.projectCounter}`;
    const record = createSavedProjectRecord(id, name, this.comps, this.wires);
    this.savedProjects = [record, ...this.savedProjects.filter((p) => p.name !== record.name)].slice(0, 20);
    this.saveProjectsLocal();
    this.version++;
    this.subs.forEach((f) => f());
    return record;
  }

  loadSavedProject(projectId: string): boolean {
    const found = this.savedProjects.find((p) => p.id === projectId);
    if (!found) return false;
    this.snap();
    this.freeDraft = null;
    this.testedRcdIds = [];
    this.comps = cloneComps(found.comps);
    this.wires = cloneWires(found.wires);
    this.resMode = 'free';
    this.tool = 'select';
    this.sel = { comp: null, wire: null, all: false };
    this.syncCounters();
    this.emit();
    return true;
  }

  deleteSavedProject(projectId: string) {
    const next = this.savedProjects.filter((p) => p.id !== projectId);
    if (next.length === this.savedProjects.length) return;
    this.savedProjects = next;
    this.saveProjectsLocal();
    this.version++;
    this.subs.forEach((f) => f());
  }

  importProjectFromJson(raw: string): SavedResidentialProject | null {
    const parsed = parseImportedProjectJson(raw);
    if (!parsed) return null;
    const id = `rproj_${Date.now()}_${++this.projectCounter}`;
    const record = createSavedProjectRecord(id, parsed.name, parsed.comps, parsed.wires);
    this.savedProjects = [record, ...this.savedProjects].slice(0, 20);
    this.saveProjectsLocal();
    this.loadSavedProject(record.id);
    return record;
  }

  setLearningMode(mode: ResLearningMode) {
    if (this.learningMode === mode) return;
    this.learningMode = mode;
    if (mode === 'practice') {
      this.lessonHintIndex = 0;
    }
    this.saveProgress();
    this.version++;
    this.subs.forEach((f) => f());
  }

  selectExamTask(taskId: string) {
    if (this.resMode === 'free') {
      this.freeDraft = { comps: cloneComps(this.comps), wires: cloneWires(this.wires) };
    } else if (this.resMode === 'exam') {
      this.examDrafts[this.activeExamTaskId] = {
        comps: cloneComps(this.comps),
        wires: cloneWires(this.wires),
      };
    }
    this.resMode = 'exam';
    const task = getExamTaskById(taskId);
    this.activeExamTaskId = task.id;
    const savedDraft = this.examDrafts[task.id];
    this.comps = cloneComps(savedDraft ? savedDraft.comps : task.starter.comps);
    this.wires = cloneWires(savedDraft ? savedDraft.wires : task.starter.wires);
    this.hist = [];
    this.tool = 'select';
    this.sel = { comp: null, wire: null, all: false };
    this.syncCounters();
    this.emit();
  }

  submitActiveExamTask(): ResExamTaskSubmission {
    const task = getExamTaskById(this.activeExamTaskId);
    this.recompute();
    const sub = gradeExamTask(task.id, this.comps, this.wires, this.analysis, this.safety);
    this.examSubmissions = { ...this.examSubmissions, [task.id]: sub };
    this.examDrafts[task.id] = { comps: cloneComps(this.comps), wires: cloneWires(this.wires) };
    this.examSummary = buildExamSummary(this.examSubmissions);
    this.errorIds = this.safety.highlightCompIds;
    this.errorWireIndices = this.safety.highlightWireIndices;
    if (this.bestExamScore === null || this.examSummary.scoreOutOf20 > this.bestExamScore) {
      this.bestExamScore = this.examSummary.scoreOutOf20;
      this.saveProgress();
    }
    this.version++;
    this.subs.forEach((f) => f());
    return sub;
  }

  resetActiveExamTask() {
    const task = getExamTaskById(this.activeExamTaskId);
    this.snap();
    const nextSubs = { ...this.examSubmissions };
    delete nextSubs[task.id];
    this.examSubmissions = nextSubs;
    delete this.examDrafts[task.id];
    this.examSummary = buildExamSummary(this.examSubmissions);
    this.comps = cloneComps(task.starter.comps);
    this.wires = cloneWires(task.starter.wires);
    this.tool = 'select';
    this.sel = { comp: null, wire: null, all: false };
    this.syncCounters();
    this.emit();
  }

  startNewExam() {
    this.examSubmissions = {};
    this.examDrafts = {};
    this.examSummary = buildExamSummary({});
    this.reportModalOpen = false;
    this.selectExamTask(RESIDENTIAL_EXAM_TASKS[0].id);
  }

  setReportModalOpen(open: boolean) {
    if (this.reportModalOpen === open) return;
    this.reportModalOpen = open;
    this.version++;
    this.subs.forEach((f) => f());
  }

  getCompetencyReport(): ResCompetencyReport {
    return buildResidentialReport(this.completedLessonIds, this.examSubmissions, this.riserAnalysis);
  }

  selectApartmentPreset(id: string) {
    if (this.resMode === 'free') {
      this.freeDraft = { comps: cloneComps(this.comps), wires: cloneWires(this.wires) };
    }
    const wasBuilding = this.resMode === 'building';
    this.resMode = 'building';
    if (wasBuilding) this.snap();
    const preset = getApartmentPresetById(id);
    this.activeApartmentPresetId = preset.id;
    this.comps = cloneComps(preset.comps);
    this.wires = cloneWires(preset.wires);
    this.tool = 'select';
    this.sel = { comp: null, wire: null, all: false };
    this.syncCounters();
    this.emit();
  }

  setBuildingView(view: 'apartment' | 'riser') {
    if (this.buildingView === view) return;
    this.buildingView = view;
    this.version++;
    this.subs.forEach((f) => f());
  }

  setRiserConfig(patch: Partial<BuildingRiserConfig>) {
    this.riserConfig = { ...this.riserConfig, ...patch };
    this.riserAnalysis = analyzeBuildingRiser(this.riserConfig, this.comps, this.analysis, this.safety);
    this.version++;
    this.subs.forEach((f) => f());
  }

  selectLesson(id: string) {
    if (this.resMode === 'free') {
      this.freeDraft = { comps: cloneComps(this.comps), wires: cloneWires(this.wires) };
      this.resMode = 'lessons';
    }
    const lesson = getResidentialLessonById(id);
    this.activeLessonId = lesson.id;
    this.lessonHintIndex = 0;
    this.comps = cloneComps(lesson.starter.comps);
    this.wires = cloneWires(lesson.starter.wires);
    this.hist = [];
    this.tool = 'select';
    this.sel = { comp: null, wire: null, all: false };
    this.syncCounters();
    this.saveProgress();
    this.emit();
  }

  resetActiveLesson() {
    const lesson = getResidentialLessonById(this.activeLessonId);
    this.snap();
    this.lessonHintIndex = 0;
    this.comps = cloneComps(lesson.starter.comps);
    this.wires = cloneWires(lesson.starter.wires);
    this.tool = 'select';
    this.sel = { comp: null, wire: null, all: false };
    this.syncCounters();
    this.emit();
  }

  revealNextHint() {
    const lesson = getResidentialLessonById(this.activeLessonId);
    if (this.lessonHintIndex < lesson.hints.length) {
      this.lessonHintIndex++;
      this.version++;
      this.subs.forEach((f) => f());
    }
  }

  loadLessonReferenceSolution() {
    const lesson = getResidentialLessonById(this.activeLessonId);
    this.snap();
    this.comps = cloneComps(lesson.referenceSolution.comps);
    this.wires = cloneWires(lesson.referenceSolution.wires);
    this.tool = 'select';
    this.sel = { comp: null, wire: null, all: false };
    this.syncCounters();
    this.emit();
  }

  snap() {
    this.hist.push(JSON.stringify([this.comps, this.wires]));
    if (this.hist.length > 50) this.hist.shift();
  }

  undo(): boolean {
    const h = this.hist.pop();
    if (!h) return false;
    [this.comps, this.wires] = JSON.parse(h);
    this.syncCounters();
    this.select(null, null);
    return true;
  }

  select(comp: string | null, wire: number | null) {
    this.sel = { comp, wire, all: false };
    this.emit();
  }

  selectAll(): boolean {
    if (!this.comps.length && !this.wires.length) return false;
    this.sel = { comp: null, wire: null, all: true };
    this.emit();
    return true;
  }

  addComp(t: ResCompType, p: Pt): string {
    this.snap();
    const spec = RES_CATALOG[t];
    const id = `rc${++this.compCounter}`;
    const c: ResComp = {
      id,
      t,
      x: resSnapX(p[0]),
      y: resSnapY(p[1]),
      r: 0,
      ...spec.defaults,
    };
    this.comps.push(c);
    this.tool = 'select';
    this.select(c.id, null);
    return id;
  }

  addWire(p: Pt, kind: 'straight' | 'L' = 'straight'): boolean {
    this.snap();
    const m = resMapOf(this.comps);
    const x = resSnapX(p[0]);
    const y = resSnapY(p[1]);
    const pa: Pt = [Math.max(50, x - 50), y];
    const pb: Pt = kind === 'L' ? [x, Math.min(610, y + 50)] : [Math.min(1050, x + 50), y];
    const ta = resSnapTarget(this.comps, this.wires, m, pa, 35);
    const tb = resSnapTarget(this.comps, this.wires, m, pb, 35);
    const a = ta ?? pa;
    const b = tb && resKeyOf(a) !== resKeyOf(tb) ? tb : pb;
    this.ensureJunction(a);
    this.ensureJunction(b);
    const w: ResWire = {
      id: `rw${++this.wireCounter}`,
      a,
      b,
      role: this.activeRole,
      gauge: this.activeGauge,
      ...(kind === 'L' ? { corner: 'hv' as const } : {}),
    };
    this.wires.push(w);
    this.select(null, this.wires.length - 1);
    return true;
  }

  connectWire(a: ResEnd, b: ResEnd, role = this.activeRole, gauge = this.activeGauge): boolean {
    const ka = resKeyOf(a);
    const kb = resKeyOf(b);
    if (ka === kb) return false;
    const dup = this.wires.some(
      (w) =>
        w.role === role &&
        ((resKeyOf(w.a) === ka && resKeyOf(w.b) === kb) ||
          (resKeyOf(w.a) === kb && resKeyOf(w.b) === ka)),
    );
    if (dup) return false;
    this.snap();
    this.ensureJunction(a);
    this.ensureJunction(b);
    this.wires.push({
      id: `rw${++this.wireCounter}`,
      a: Array.isArray(a) ? [a[0], a[1]] : a,
      b: Array.isArray(b) ? [b[0], b[1]] : b,
      role,
      gauge,
    });
    this.select(null, this.wires.length - 1);
    return true;
  }

  private ensureJunction(e: ResEnd) {
    if (!Array.isArray(e)) return;
    const m = resMapOf(this.comps);
    const k = resKeyOf(e);
    const idx = this.wires.findIndex((w) => {
      if (resKeyOf(w.a) === k || resKeyOf(w.b) === k) return false;
      return resPolyDist(e, resWirePts(m, w)) <= RES_JT;
    });
    if (idx === -1) return;
    const w = this.wires[idx];
    const pt: Pt = [e[0], e[1]];
    this.wires.splice(
      idx,
      1,
      {
        id: w.id,
        a: w.a,
        b: [pt[0], pt[1]],
        role: w.role,
        gauge: w.gauge,
        ...(w.corner ? { corner: w.corner } : {}),
      },
      {
        id: `rw${++this.wireCounter}`,
        a: [pt[0], pt[1]],
        b: w.b,
        role: w.role,
        gauge: w.gauge,
        ...(w.corner ? { corner: w.corner } : {}),
      },
    );
  }

  setCompProp(
    id: string,
    patch: Partial<Pick<ResComp, 'zone' | 'room' | 'ratingA' | 'sensitivityMa' | 'powerW' | 'delayMin' | 'label'>>,
  ) {
    const c = this.comps.find((item) => item.id === id);
    if (!c) return;
    this.snap();
    Object.assign(c, patch);
    this.emit();
  }

  setWireProps(index: number, patch: Partial<Pick<ResWire, 'role' | 'gauge'>>) {
    const w = this.wires[index];
    if (!w) return;
    this.snap();
    Object.assign(w, patch);
    this.emit();
  }

  toggleComp(id: string) {
    const c = this.comps.find((item) => item.id === id);
    if (!c || !RES_CATALOG[c.t].hasToggle) return;
    this.snap();
    if (c.t === 'switch_2way') {
      c.way = c.way === 'B' ? 'A' : 'B';
    } else {
      c.on = !c.on;
    }
    this.emit();
  }

  rotate(deg = 90) {
    if (this.sel.all) {
      const m = resMapOf(this.comps);
      const b = resBbox(this.comps, this.wires, m);
      if (!b) return;
      const center: Pt = [resSnapX((b.x1 + b.x2) / 2), resSnapY((b.y1 + b.y2) / 2)];
      this.snap();
      this.comps.forEach((c) => {
        const [nx, ny] = resRotatePtAround([c.x, c.y], center, deg);
        c.x = resSnapX(nx);
        c.y = resSnapY(ny);
        c.r = (((c.r + deg) % 360) + 360) % 360;
      });
      this.wires.forEach((w) => {
        if (Array.isArray(w.a)) w.a = clampPt(resRotatePtAround(w.a, center, deg));
        if (Array.isArray(w.b)) w.b = clampPt(resRotatePtAround(w.b, center, deg));
        if (w.corner) w.corner = w.corner === 'hv' ? 'vh' : 'hv';
      });
      this.emit();
      return;
    }

    const c = this.comps.find((item) => item.id === this.sel.comp);
    if (c) {
      this.snap();
      c.r = (((c.r + deg) % 360) + 360) % 360;
      this.emit();
      return;
    }

    const w = this.sel.wire === null ? undefined : this.wires[this.sel.wire];
    if (!w) return;
    const m = resMapOf(this.comps);
    const pa = resTermPos(m, w.a);
    const pb = resTermPos(m, w.b);
    if (w.corner) {
      this.snap();
      if (w.corner === 'hv') w.corner = 'vh';
      else delete w.corner;
      this.emit();
      return;
    }
    if (typeof w.a === 'string' && typeof w.b === 'string') {
      this.snap();
      w.corner = 'hv';
      this.emit();
      return;
    }
    this.snap();
    if (typeof w.a === 'string' && Array.isArray(w.b)) {
      w.b = clampPt(resRotatePtAround(pb, pa, deg));
    } else if (Array.isArray(w.a) && typeof w.b === 'string') {
      w.a = clampPt(resRotatePtAround(pa, pb, deg));
    } else {
      const cx = resSnapX((pa[0] + pb[0]) / 2);
      const cy = resSnapY((pa[1] + pb[1]) / 2);
      w.a = clampPt(resRotatePtAround(pa, [cx, cy], deg));
      w.b = clampPt(resRotatePtAround(pb, [cx, cy], deg));
    }
    this.emit();
  }

  flipCorner() {
    const w = this.sel.wire === null ? undefined : this.wires[this.sel.wire];
    if (w?.corner) {
      this.snap();
      w.corner = w.corner === 'hv' ? 'vh' : 'hv';
      this.emit();
    }
  }

  toggleCorner() {
    const w = this.sel.wire === null ? undefined : this.wires[this.sel.wire];
    if (w) {
      this.snap();
      if (w.corner) delete w.corner;
      else w.corner = 'hv';
      this.emit();
    }
  }

  removeSelected() {
    if (this.sel.all) {
      if (!this.comps.length && !this.wires.length) return;
      this.snap();
      this.comps = [];
      this.wires = [];
      this.select(null, null);
      return;
    }
    if (this.sel.comp) {
      const id = this.sel.comp;
      if (!this.comps.some((c) => c.id === id)) return;
      this.snap();
      this.comps = this.comps.filter((c) => c.id !== id);
      this.wires = this.wires.filter(
        (w) => ![w.a, w.b].some((e) => typeof e === 'string' && e.split('.')[0] === id),
      );
      this.select(null, null);
      return;
    }
    if (this.sel.wire !== null && this.wires[this.sel.wire]) {
      this.snap();
      this.wires.splice(this.sel.wire, 1);
      this.select(null, null);
    }
  }

  clear() {
    if (this.comps.length || this.wires.length) this.snap();
    this.comps = [];
    this.wires = [];
    this.tool = 'select';
    this.select(null, null);
  }

  /** تحميل نموذج جاهز (إنارة بسيطة محمية بقاطع تفاضلي وفرعي) لتسهيل استكشاف البيئة */
  loadStarterSample() {
    this.snap();
    this.comps = [
      { id: 'rc1', t: 'supply', x: 150, y: 200, r: 0, label: 'تغذية 230V', zone: 'dry' },
      { id: 'rc2', t: 'rcd', x: 325, y: 200, r: 0, on: true, ratingA: 40, sensitivityMa: 30, label: 'DDR 30mA', zone: 'dry' },
      { id: 'rc3', t: 'mcb', x: 500, y: 200, r: 0, on: true, ratingA: 10, label: 'Q1 (إنارة)', zone: 'dry' },
      { id: 'rc4', t: 'switch_1way', x: 675, y: 150, r: 0, on: false, label: 'S1', zone: 'dry' },
      { id: 'rc5', t: 'lamp', x: 850, y: 200, r: 0, powerW: 60, label: 'H1', zone: 'dry' },
      { id: 'rc6', t: 'pe_bar', x: 500, y: 350, r: 0, label: 'قضيب PE', zone: 'dry' },
    ];
    this.wires = [
      { id: 'rw1', a: 'rc1.L', b: 'rc2.L_IN', role: 'L', gauge: 6 },
      { id: 'rw2', a: 'rc1.N', b: 'rc2.N_IN', role: 'N', gauge: 6 },
      { id: 'rw3', a: 'rc2.L_OUT', b: 'rc3.L_IN', role: 'L', gauge: 4 },
      { id: 'rw4', a: 'rc2.N_OUT', b: 'rc3.N_IN', role: 'N', gauge: 4 },
      { id: 'rw5', a: 'rc3.L_OUT', b: 'rc4.COM', role: 'L', gauge: 1.5, corner: 'hv' },
      { id: 'rw6', a: 'rc4.L1', b: 'rc5.L', role: 'SW', gauge: 1.5, corner: 'hv' },
      { id: 'rw7', a: 'rc3.N_OUT', b: 'rc5.N', role: 'N', gauge: 1.5, corner: 'hv' },
      { id: 'rw8', a: 'rc1.PE', b: 'rc6.PE1', role: 'PE', gauge: 6, corner: 'vh' },
      { id: 'rw9', a: 'rc6.PE4', b: 'rc5.PE', role: 'PE', gauge: 1.5, corner: 'hv' },
    ];
    this.syncCounters();
    this.tool = 'select';
    this.select(null, null);
  }

  setZone(id: string, zone: InstallZone) {
    this.setCompProp(id, { zone });
  }

  bounds() {
    return resBbox(this.comps, this.wires, resMapOf(this.comps));
  }
}

export const residentialStore = new ResidentialStore(true);
