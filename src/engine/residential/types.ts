export type Pt = [number, number];

/** نهاية موصل: "compId.termId" أو نقطة حرة على اللوحة [x, y] */
export type ResEnd = string | Pt;

/** دور الموصل في التركيبات السكنية */
export type ConductorRole = 'L' | 'N' | 'PE' | 'SW';

/** المقاطع المعيارية للموصلات (ملم²) */
export type WireGauge = 1.5 | 2.5 | 4 | 6 | 10;

/** المنطقة المكانية للتركيب (تُستخدم لاحقاً في قواعد السلامة NA CEI 60364) */
export type InstallZone = 'dry' | 'wet' | 'bathroom';

/** الغرفة أو الفضاء الوظيفي داخل الشقة (المرحلة الرابعة) */
export type ResRoomId =
  | 'board'
  | 'salon'
  | 'corridor'
  | 'kitchen'
  | 'bedroom'
  | 'bathroom'
  | 'sub_board';

/** الدور الكهربائي لقطب العنصر */
export type TerminalRole =
  | 'L_IN'
  | 'N_IN'
  | 'PE_IN'
  | 'L_OUT'
  | 'N_OUT'
  | 'PE_OUT'
  | 'L'
  | 'N'
  | 'PE'
  | 'COM'
  | 'L1'
  | 'L2'
  | 'R1'
  | 'R2'
  | 'A1'
  | 'A2'
  | 'C_IN'
  | 'C_OUT'
  | 'BP'
  | 'BUS'
  | 'PASS';

export interface TerminalDef {
  id: string;
  label: string;
  role: TerminalRole;
  pos: Pt;
  accepted?: readonly ConductorRole[];
}

export type ResCategory = 'conductors' | 'protection' | 'control' | 'loads';

export type ResCompType =
  | 'supply'
  | 'main_breaker'
  | 'rcd'
  | 'mcb'
  | 'n_bar'
  | 'pe_bar'
  | 'junction_box'
  | 'conduit'
  | 'switch_1way'
  | 'switch_2way'
  | 'switch_intermediate'
  | 'push_button'
  | 'teleruptor'
  | 'timer_stair'
  | 'lamp'
  | 'socket'
  | 'water_heater'
  | 'washer'
  | 'ac_unit'
  | 'oven';

export interface ResComp {
  id: string;
  t: ResCompType;
  x: number;
  y: number;
  r: number;
  zone?: InstallZone;
  room?: ResRoomId;
  label?: string;
  /** حالة القاطع أو القاطعة أو الزر الضاغط أو المرحل (مغلق/مفتوح أو مضغوط) */
  on?: boolean;
  /** وضعية قاطعة ذهاب وإياب (COM متصل مع L1 عند 'A' أو L2 عند 'B') */
  way?: 'A' | 'B';
  /** المعيار الأمبيري للقاطع (A) */
  ratingA?: number;
  /** حساسية القاطع التفاضلي (mA) */
  sensitivityMa?: 30 | 300;
  /** الاستطاعة الاسمية للحمل (W) */
  powerW?: number;
  /** زمن التأخير للمؤقت الزمني للسلالم (بالدقائق) */
  delayMin?: number;
}

export interface ResWire {
  id: string;
  a: ResEnd;
  b: ResEnd;
  role: ConductorRole;
  gauge: WireGauge;
  corner?: 'hv' | 'vh';
}

export interface ResCompSpec {
  type: ResCompType;
  name: string;
  category: ResCategory;
  width: number;
  height: number;
  defaults: Partial<ResComp>;
  terminals: readonly TerminalDef[];
  hasToggle?: boolean;
  propKind?: 'mcb' | 'rcd' | 'main_breaker' | 'lamp' | 'socket' | 'appliance' | 'timer_stair';
}

export interface ResTopologySummary {
  totalComps: number;
  totalWires: number;
  hasSupply: boolean;
  looseTerminals: string[];
  danglingWires: number;
  countsByRole: Record<ConductorRole, number>;
  roleWarnings: { wireIndex: number; wireId: string; message: string }[];
  readyForPhase2: boolean;
}
