export type GuideDomain = 'residential' | 'lab';

export interface GuidePurpose {
  mainRole: string;
  whyNeeded: string;
  problemSolved: string;
  residentialUse: string;
  differenceFromSimilar: string;
}

export interface GuideState {
  label: string;
  badge: string;
  tone: 'on' | 'off' | 'warn';
  detail: string;
}

export interface GuideWorkingPrinciple {
  summary: string;
  steps: string[];
  states: GuideState[];
}

export interface GuideTerminal {
  id: string;
  label: string;
  role: string;
  wireColor: string;
  wireHex: string;
  description: string;
}

export interface GuideConnectionInstructions {
  summary: string;
  phaseRule: string;
  neutralRule: string;
  earthRule: string;
  polarityOrDirection: string;
  wiringMistakes: string[];
}

export interface GuideSpecItem {
  label: string;
  value: string;
  ltr?: boolean;
}

export interface GuideMistakeItem {
  mistake: string;
  cause: string;
  prevention: string;
}

export type ExampleWireRole = 'L' | 'N' | 'PE' | 'SW' | 'POS' | 'NEG' | 'SIG';

export interface ExampleCircuitNode {
  id: string;
  symbolKey: string;
  labelAr: string;
  sublabel?: string;
  x: number;
  y: number;
  isTarget?: boolean;
}

export interface ExampleCircuitWire {
  from: string;
  to: string;
  role: ExampleWireRole;
  label?: string;
  arrow?: boolean;
  via?: [number, number][];
}

export interface GuideCircuitExample {
  title: string;
  subtitle: string;
  nodes: ExampleCircuitNode[];
  wires: ExampleCircuitWire[];
  steps: string[];
  currentNote: string;
}

export interface ElectricalGuideEntry {
  entryKey: string;
  domain: GuideDomain;
  componentId: string;
  componentNameAr: string;
  componentNameEn: string;
  category: string;
  image: string;
  electricalSymbol: string;
  symbolCaptionAr: string;
  description: string;
  purpose: GuidePurpose;
  workingPrinciple: GuideWorkingPrinciple;
  terminals: GuideTerminal[];
  connectionInstructions: GuideConnectionInstructions;
  specifications: GuideSpecItem[];
  commonMistakes: GuideMistakeItem[];
  safetyWarnings: string[];
  circuitExample: GuideCircuitExample;
  references: string[];
}

export interface GuideOpenRequest {
  domain: GuideDomain;
  componentId: string;
  originCompId?: string | null;
  originWireIndex?: number | null;
}

export interface ContextMenuRequest {
  kind: 'comp' | 'wire';
  domain: GuideDomain;
  componentId: string;
  label: string;
  compId?: string;
  wireIndex?: number;
  hasToggle?: boolean;
  isWireCorner?: boolean;
  clientX: number;
  clientY: number;
}
