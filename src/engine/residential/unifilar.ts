import type { ResAnalysisResult, TripReason } from './analyzer';
import { MAINS_VOLTAGE_V } from './analyzer';
import { inferComponentRoom, RES_ROOM_META } from './building';
import {
  CONDUCTOR_META,
  defaultLoadPowerW,
  isResLoadType,
  isResSwitchControlType,
  RES_CATALOG,
} from './catalog';
import { resGeomLinks, resKeyOf, resMapOf, resWirePts } from './geometry';
import type { SafetyEvaluation } from './safetyRules';
import type { ConductorRole, ResComp, ResCompType, ResWire, WireGauge } from './types';

export interface UnifilarLoadNode {
  compId: string;
  compType: ResCompType;
  label: string;
  powerW: number;
  currentA: number;
  active: boolean;
  hasEarth: boolean;
  roomLabel: string;
}

export interface UnifilarBranch {
  id: string;
  mcbId: string;
  label: string;
  ratingA: number;
  phaseGaugeMm2: WireGauge;
  conductorSpec: string;
  trippedBy: TripReason;
  controlChain: Array<{ id: string; label: string; type: ResCompType }>;
  loads: UnifilarLoadNode[];
  installedPowerW: number;
  activePowerW: number;
  activeCurrentA: number;
  roomLabel: string;
  status: 'ok' | 'warning' | 'fault';
}

export interface UnifilarRcdGroup {
  id: string;
  rcdId: string | null;
  label: string;
  ratingA: number;
  sensitivityMa: 30 | 300 | null;
  trippedBy: TripReason;
  branches: UnifilarBranch[];
}

export interface BomDeviceRow {
  type: ResCompType;
  name: string;
  specLabel: string;
  count: number;
  dinPerUnit: number;
  totalDin: number;
}

export interface BomCableRow {
  role: ConductorRole;
  roleLabel: string;
  colorHex: string;
  gauge: WireGauge;
  wireCount: number;
  estMeters: number;
}

export interface ResidentialBom {
  devices: BomDeviceRow[];
  cables: BomCableRow[];
  totalDinModules: number;
  recommendedEnclosureModules: number;
  reservePct: number;
  totalCableMeters: number;
  totalWires: number;
}

export interface UnifilarReport {
  hasSupply: boolean;
  supplyVoltageV: number;
  mainBreaker: {
    id: string;
    label: string;
    ratingA: number;
    trippedBy: TripReason;
  } | null;
  rcdGroups: UnifilarRcdGroup[];
  unprotectedLoads: UnifilarLoadNode[];
  totalInstalledPowerW: number;
  totalActivePowerW: number;
  totalActiveCurrentA: number;
  branchCount: number;
  verdict: 'empty' | 'ok' | 'warning' | 'fault';
  bom: ResidentialBom;
}

const DIN_MODULES_BY_TYPE: Partial<Record<ResCompType, number>> = {
  main_breaker: 4,
  rcd: 2,
  mcb: 1,
  teleruptor: 1,
  timer_stair: 1,
};

const ENCLOSURE_SIZES = [4, 8, 12, 18, 24, 36, 48] as const;

function dinModulesOf(t: ResCompType): number {
  return DIN_MODULES_BY_TYPE[t] ?? 0;
}

function deviceSpecSummary(c: ResComp): string {
  if (c.t === 'main_breaker') return `AGCP ${c.ratingA ?? 32}A`;
  if (c.t === 'rcd') return `${c.ratingA ?? 40}A / ${c.sensitivityMa ?? 30}mA`;
  if (c.t === 'mcb') return `C${c.ratingA ?? 16}`;
  if (c.t === 'timer_stair') return `${c.delayMin ?? 2} min`;
  if (isResLoadType(c.t)) return `${c.powerW ?? defaultLoadPowerW(c.t)} W`;
  return '230V AC';
}

export function computeResidentialBom(
  comps: readonly ResComp[],
  wires: readonly ResWire[],
): ResidentialBom {
  const m = resMapOf([...comps]);

  const devGroups = new Map<string, BomDeviceRow>();
  for (const c of comps) {
    if (c.t === 'supply') continue;
    const specLabel = deviceSpecSummary(c);
    const key = `${c.t}::${specLabel}`;
    const din = dinModulesOf(c.t);
    const existing = devGroups.get(key);
    if (existing) {
      existing.count += 1;
      existing.totalDin += din;
    } else {
      devGroups.set(key, {
        type: c.t,
        name: RES_CATALOG[c.t].name,
        specLabel,
        count: 1,
        dinPerUnit: din,
        totalDin: din,
      });
    }
  }

  const devices = Array.from(devGroups.values()).sort((a, b) => {
    if (b.totalDin !== a.totalDin) return b.totalDin - a.totalDin;
    return b.count - a.count;
  });

  const totalDinModules = devices.reduce((sum, d) => sum + d.totalDin, 0);
  const minTargetWithReserve = Math.ceil(totalDinModules * 1.2);
  const recommendedEnclosureModules =
    totalDinModules === 0
      ? 0
      : ENCLOSURE_SIZES.find((sz) => sz >= minTargetWithReserve) ?? 48;
  const reservePct =
    recommendedEnclosureModules > 0
      ? Math.max(
          0,
          Math.round(((recommendedEnclosureModules - totalDinModules) / recommendedEnclosureModules) * 100),
        )
      : 0;

  const cableGroups = new Map<string, BomCableRow>();
  let totalCableMeters = 0;

  for (const w of wires) {
    const pts = resWirePts(m, w);
    let pxLen = 0;
    for (let i = 1; i < pts.length; i++) {
      pxLen += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    const meters = Math.max(0.5, Math.round(pxLen * 0.025 * 10) / 10);
    totalCableMeters += meters;

    const key = `${w.role}::${w.gauge}`;
    const meta = CONDUCTOR_META[w.role];
    const existing = cableGroups.get(key);
    if (existing) {
      existing.wireCount += 1;
      existing.estMeters = Math.round((existing.estMeters + meters) * 10) / 10;
    } else {
      cableGroups.set(key, {
        role: w.role,
        roleLabel: meta.label,
        colorHex: meta.colorHex,
        gauge: w.gauge,
        wireCount: 1,
        estMeters: meters,
      });
    }
  }

  const cables = Array.from(cableGroups.values()).sort((a, b) => {
    if (b.gauge !== a.gauge) return b.gauge - a.gauge;
    return a.role.localeCompare(b.role);
  });

  return {
    devices,
    cables,
    totalDinModules,
    recommendedEnclosureModules,
    reservePct,
    totalCableMeters: Math.round(totalCableMeters * 10) / 10,
    totalWires: wires.length,
  };
}

/** بناء شبكة توصيل لاكتشاف القواطع والأحمال التابعة لكل قاطع فرعي */
function buildConnectivityMap(comps: readonly ResComp[], wires: readonly ResWire[]) {
  const m = resMapOf([...comps]);
  const adj = new Map<string, Set<string>>();

  const addEdge = (a: string, b: string) => {
    let sa = adj.get(a);
    if (!sa) {
      sa = new Set();
      adj.set(a, sa);
    }
    sa.add(b);
    let sb = adj.get(b);
    if (!sb) {
      sb = new Set();
      adj.set(b, sb);
    }
    sb.add(a);
  };

  const isConduitEnd = (k: string): string | null => {
    const dot = k.indexOf('.');
    if (dot === -1) return null;
    const comp = m.get(k.slice(0, dot));
    return comp?.t === 'conduit' ? k : null;
  };

  for (const w of wires) {
    const kaRaw = resKeyOf(w.a);
    const kbRaw = resKeyOf(w.b);
    const ca = isConduitEnd(kaRaw);
    const cb = isConduitEnd(kbRaw);
    const ka = ca ? `${ca}:${w.role}` : kaRaw;
    const kb = cb ? `${cb}:${w.role}` : kbRaw;
    addEdge(ka, kb);
  }

  const gl = resGeomLinks([...comps], [...wires], m);
  for (const [a, b] of gl.pairs) {
    addEdge(a, b);
  }

  return { m, adj };
}

function traverseFromStart(
  startKeys: readonly string[],
  adj: Map<string, Set<string>>,
  m: Map<string, ResComp>,
  direction: 'downstream' | 'upstream',
): Set<string> {
  const visited = new Set<string>(startKeys);
  const q: string[] = [...startKeys];

  while (q.length > 0) {
    const cur = q.shift()!;
    const neighbors = adj.get(cur);
    if (neighbors) {
      for (const nxt of neighbors) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          q.push(nxt);
        }
      }
    }

    const dot = cur.indexOf('.');
    if (dot === -1) continue;
    const compId = cur.slice(0, dot);
    const termId = cur.slice(dot + 1);
    const c = m.get(compId);
    if (!c) continue;

    // تمرير البحث عبر نقاط التوجيه والتحكم دون القفز عبر القواطع المغايرة للاتجاه
    const pushTerm = (nextTerm: string) => {
      const k = `${compId}.${nextTerm}`;
      if (!visited.has(k)) {
        visited.add(k);
        q.push(k);
      }
    };

    if (c.t === 'switch_1way' && direction === 'downstream') {
      if (termId === 'COM') pushTerm('L1');
    } else if (c.t === 'push_button' && direction === 'downstream') {
      if (termId === 'COM') pushTerm('BP');
    } else if (c.t === 'switch_2way' && direction === 'downstream') {
      if (termId === 'COM') {
        pushTerm('L1');
        pushTerm('L2');
      } else if (termId === 'L1' || termId === 'L2') {
        pushTerm('COM');
      }
    } else if (c.t === 'switch_intermediate' && direction === 'downstream') {
      if (termId === 'L1' || termId === 'L2') {
        pushTerm('R1');
        pushTerm('R2');
      }
    } else if (c.t === 'teleruptor' && direction === 'downstream') {
      if (termId === 'A1') pushTerm('C_OUT');
      if (termId === 'C_IN') pushTerm('C_OUT');
    } else if (c.t === 'timer_stair' && direction === 'downstream') {
      if (termId === 'BP' || termId === 'L_IN') pushTerm('L_OUT');
    } else if (c.t === 'junction_box') {
      for (const t of RES_CATALOG.junction_box.terminals) pushTerm(t.id);
    } else if (c.t === 'conduit') {
      const colonIdx = termId.indexOf(':');
      if (colonIdx !== -1) {
        const suffix = termId.slice(colonIdx);
        const port = termId.slice(0, colonIdx);
        const other = port === 'A' ? 'B' : 'A';
        pushTerm(`${other}${suffix}`);
      }
    } else if (direction === 'upstream' && (c.t === 'rcd' || c.t === 'main_breaker')) {
      if (termId === 'L_OUT') pushTerm('L_IN');
    }
  }

  return visited;
}

export function generateUnifilarReport(
  comps: readonly ResComp[],
  wires: readonly ResWire[],
  analysis: ResAnalysisResult,
  safety: SafetyEvaluation,
): UnifilarReport {
  const bom = computeResidentialBom(comps, wires);
  if (comps.length === 0) {
    return {
      hasSupply: false,
      supplyVoltageV: MAINS_VOLTAGE_V,
      mainBreaker: null,
      rcdGroups: [],
      unprotectedLoads: [],
      totalInstalledPowerW: 0,
      totalActivePowerW: 0,
      totalActiveCurrentA: 0,
      branchCount: 0,
      verdict: 'empty',
      bom,
    };
  }

  const { m, adj } = buildConnectivityMap(comps, wires);
  const supply = comps.find((c) => c.t === 'supply');
  const mainComp = comps.find((c) => c.t === 'main_breaker');
  const mainRes = mainComp ? analysis.compResults[mainComp.id] : undefined;

  const critCompIds = new Set(
    safety.alerts.filter((a) => a.severity === 'critical').flatMap((a) => a.compIds),
  );
  const warnCompIds = new Set(
    safety.alerts.filter((a) => a.severity === 'warning').flatMap((a) => a.compIds),
  );

  const rcds = comps.filter((c) => c.t === 'rcd').sort((a, b) => a.y - b.y || a.x - b.x);
  const mcbs = comps.filter((c) => c.t === 'mcb').sort((a, b) => a.y - b.y || a.x - b.x);

  const assignedLoadIds = new Set<string>();
  const rcdMap = new Map<string, UnifilarRcdGroup>();
  for (const rcd of rcds) {
    rcdMap.set(rcd.id, {
      id: `grp-${rcd.id}`,
      rcdId: rcd.id,
      label: rcd.label || 'DDR 30mA',
      ratingA: rcd.ratingA ?? 40,
      sensitivityMa: rcd.sensitivityMa ?? 30,
      trippedBy: analysis.compResults[rcd.id]?.trippedBy ?? 'none',
      branches: [],
    });
  }
  const directGroup: UnifilarRcdGroup = {
    id: 'grp-no-rcd',
    rcdId: null,
    label: 'بدون تفاضلي (مباشر)',
    ratingA: mainComp?.ratingA ?? 32,
    sensitivityMa: null,
    trippedBy: 'none',
    branches: [],
  };

  for (const mcb of mcbs) {
    // 1) البحث صعوداً لتحديد DDR المغذي لهذا القاطع الفرعي
    const upVisited = traverseFromStart([`${mcb.id}.L_IN`], adj, m, 'upstream');
    let parentRcdId: string | null = null;
    for (const rcd of rcds) {
      if (upVisited.has(`${rcd.id}.L_OUT`)) {
        parentRcdId = rcd.id;
        break;
      }
    }

    // 2) البحث نزولاً من L_OUT لتجميع أجهزة التحكم والأحمال التابعة
    const downVisited = traverseFromStart([`${mcb.id}.L_OUT`], adj, m, 'downstream');

    const controlChain: Array<{ id: string; label: string; type: ResCompType }> = [];
    const loads: UnifilarLoadNode[] = [];
    let hasEarthBranch = true;

    for (const c of comps) {
      if (c.id === mcb.id) continue;
      if (isResSwitchControlType(c.t)) {
        const hit = RES_CATALOG[c.t].terminals.some((t) => downVisited.has(`${c.id}.${t.id}`));
        if (hit) {
          controlChain.push({
            id: c.id,
            label: c.label || RES_CATALOG[c.t].name,
            type: c.t,
          });
        }
      } else if (isResLoadType(c.t)) {
        const hit = downVisited.has(`${c.id}.L`);
        if (hit) {
          assignedLoadIds.add(c.id);
          const sim = analysis.compResults[c.id];
          const pW = c.powerW ?? defaultLoadPowerW(c.t);
          const active = Boolean(sim?.active);
          const hasEarth = Boolean(sim?.hasEarth);
          if (!hasEarth) hasEarthBranch = false;
          const roomId = inferComponentRoom(c);
          loads.push({
            compId: c.id,
            compType: c.t,
            label: c.label || RES_CATALOG[c.t].name,
            powerW: pW,
            currentA: pW / MAINS_VOLTAGE_V,
            active,
            hasEarth,
            roomLabel: RES_ROOM_META[roomId].shortLabel,
          });
        }
      }
    }

    // تحديد مقطع الطور الخارج من القاطع الفرعي
    const outWires = wires.filter(
      (w) =>
        (typeof w.a === 'string' && w.a === `${mcb.id}.L_OUT`) ||
        (typeof w.b === 'string' && w.b === `${mcb.id}.L_OUT`),
    );
    const phaseGaugeMm2: WireGauge =
      outWires.length > 0
        ? outWires.reduce<WireGauge>(
            (minG, w) => (w.gauge < minG ? w.gauge : minG),
            outWires[0].gauge,
          )
        : mcb.ratingA && mcb.ratingA >= 32
          ? 6
          : mcb.ratingA && mcb.ratingA >= 20
            ? 2.5
            : 1.5;

    const installedPowerW = loads.reduce((s, l) => s + l.powerW, 0);
    const activePowerW = loads.reduce((s, l) => (l.active ? s + l.powerW : s), 0);
    const activeCurrentA = activePowerW / MAINS_VOLTAGE_V;
    const roomLabel =
      loads.length > 0
        ? Array.from(new Set(loads.map((l) => l.roomLabel))).join(' / ')
        : 'دائرة احتياطية';

    const conductorCountPrefix = hasEarthBranch || loads.length === 0 ? '3G' : '2×';
    const conductorSpec = `${conductorCountPrefix}${phaseGaugeMm2}mm²`;

    const mcbRes = analysis.compResults[mcb.id];
    const branchIds = [mcb.id, ...controlChain.map((k) => k.id), ...loads.map((l) => l.compId)];
    const hasCrit =
      (mcbRes && mcbRes.trippedBy !== 'none' && mcbRes.trippedBy !== 'manual') ||
      branchIds.some((id) => critCompIds.has(id));
    const hasWarn = !hasCrit && (loads.length === 0 || branchIds.some((id) => warnCompIds.has(id)));

    const branch: UnifilarBranch = {
      id: `br-${mcb.id}`,
      mcbId: mcb.id,
      label: mcb.label || 'MCB',
      ratingA: mcb.ratingA ?? 16,
      phaseGaugeMm2,
      conductorSpec,
      trippedBy: mcbRes?.trippedBy ?? 'none',
      controlChain,
      loads,
      installedPowerW,
      activePowerW,
      activeCurrentA,
      roomLabel,
      status: hasCrit ? 'fault' : hasWarn ? 'warning' : 'ok',
    };

    if (parentRcdId && rcdMap.has(parentRcdId)) {
      rcdMap.get(parentRcdId)!.branches.push(branch);
    } else {
      directGroup.branches.push(branch);
    }
  }

  const rcdGroups = Array.from(rcdMap.values());
  if (directGroup.branches.length > 0) {
    rcdGroups.push(directGroup);
  }

  const unprotectedLoads: UnifilarLoadNode[] = comps
    .filter((c) => isResLoadType(c.t) && !assignedLoadIds.has(c.id))
    .map((c) => {
      const sim = analysis.compResults[c.id];
      const pW = c.powerW ?? defaultLoadPowerW(c.t);
      return {
        compId: c.id,
        compType: c.t,
        label: c.label || RES_CATALOG[c.t].name,
        powerW: pW,
        currentA: pW / MAINS_VOLTAGE_V,
        active: Boolean(sim?.active),
        hasEarth: Boolean(sim?.hasEarth),
        roomLabel: RES_ROOM_META[inferComponentRoom(c)].shortLabel,
      };
    });

  const allLoads = comps.filter((c) => isResLoadType(c.t));
  const totalInstalledPowerW = allLoads.reduce(
    (sum, c) => sum + (c.powerW ?? defaultLoadPowerW(c.t)),
    0,
  );

  const verdict: UnifilarReport['verdict'] =
    safety.criticalCount > 0 || unprotectedLoads.length > 0
      ? 'fault'
      : safety.warningCount > 0
        ? 'warning'
        : 'ok';

  return {
    hasSupply: Boolean(supply),
    supplyVoltageV: MAINS_VOLTAGE_V,
    mainBreaker: mainComp
      ? {
          id: mainComp.id,
          label: mainComp.label || 'AGCP',
          ratingA: mainComp.ratingA ?? 32,
          trippedBy: mainRes?.trippedBy ?? 'none',
        }
      : null,
    rcdGroups,
    unprotectedLoads,
    totalInstalledPowerW,
    totalActivePowerW: analysis.totalPowerW,
    totalActiveCurrentA: analysis.totalCurrentA,
    branchCount: mcbs.length,
    verdict,
    bom,
  };
}

export function formatTechnicalDossierText(
  unifilar: UnifilarReport,
  safety: SafetyEvaluation,
): string {
  const lines: string[] = [
    '====================================================',
    'الملف الفني للتركيبات الكهربائية السكنية (NA CEI 60364 / NA 10118)',
    '====================================================',
    `الحالة العامة: ${
      unifilar.verdict === 'ok'
        ? 'مطابق وسليم'
        : unifilar.verdict === 'warning'
          ? 'يستدعي المراجعة'
          : 'أخطاء حرجة'
    } (${safety.scorePct}%)`,
    `الاستطاعة المركّبة: ${unifilar.totalInstalledPowerW} W | النشطة: ${unifilar.totalActivePowerW} W (${unifilar.totalActiveCurrentA.toFixed(2)} A)`,
    `حجم لوحة التوزيع الموصى به: ${unifilar.bom.recommendedEnclosureModules} وحدة DIN (المستخدم ${unifilar.bom.totalDinModules} · احتياط ${unifilar.bom.reservePct}%)`,
    '',
    '--- الدوائر الفرعية (Schéma Unifilaire) ---',
  ];

  for (const grp of unifilar.rcdGroups) {
    lines.push(
      `• مجموعة الحماية: ${grp.label}${grp.sensitivityMa ? ` (${grp.ratingA}A / ${grp.sensitivityMa}mA)` : ''}`,
    );
    for (const br of grp.branches) {
      const loadNames = br.loads.map((l) => `${l.label} [${l.powerW}W]`).join(' + ') || 'بدون أحمال';
      lines.push(
        `  - ${br.label} | ${br.ratingA}A | ${br.conductorSpec} | ${br.roomLabel} -> ${loadNames}`,
      );
    }
  }

  if (unifilar.unprotectedLoads.length > 0) {
    lines.push('');
    lines.push('--- أحمال غير محمية بقاطع فرعي ---');
    for (const u of unifilar.unprotectedLoads) {
      lines.push(`  ! ${u.label} (${u.powerW}W) — ${u.roomLabel}`);
    }
  }

  lines.push('');
  lines.push('--- جرد الموصلات (Métré Câbles) ---');
  for (const c of unifilar.bom.cables) {
    lines.push(`  - ${c.role} (${c.roleLabel}) · ${c.gauge} mm²: ${c.wireCount} أسلاك (~${c.estMeters.toFixed(1)} m)`);
  }
  lines.push(`إجمالي طول الموصلات التقديري: ${unifilar.bom.totalCableMeters.toFixed(1)} m`);

  lines.push('');
  lines.push('--- جرد العتاد (BOM) ---');
  for (const d of unifilar.bom.devices) {
    lines.push(`  - ${d.name} (${d.specLabel}) × ${d.count}${d.totalDin > 0 ? ` [${d.totalDin} DIN]` : ''}`);
  }

  return lines.join('\n');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportUnifilarSvgMarkup(unifilar: UnifilarReport): string {
  const allBranches = unifilar.rcdGroups.flatMap((g) => g.branches);
  const cols = Math.max(1, allBranches.length);
  const colW = 148;
  const svgW = Math.max(580, cols * colW + 80);
  const svgH = 440;
  const cx = svgW / 2;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" font-family="sans-serif">`,
    `<rect width="${svgW}" height="${svgH}" fill="#ffffff"/>`,
    `<text x="${cx}" y="26" text-anchor="middle" font-size="14" font-weight="bold" fill="#0f172a">Schéma Unifilaire — NA CEI 60364 (${unifilar.totalInstalledPowerW}W)</text>`,
    `<rect x="${cx - 56}" y="42" width="112" height="28" rx="6" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/>`,
    `<text x="${cx}" y="60" text-anchor="middle" font-size="11" font-weight="bold" fill="#1e3a8a">230V~ ${unifilar.mainBreaker ? `${unifilar.mainBreaker.label} ${unifilar.mainBreaker.ratingA}A` : 'Réseau'}</text>`,
    `<line x1="${cx}" y1="70" x2="${cx}" y2="112" stroke="#0f172a" stroke-width="2.5"/>`,
  ];

  const startX = 40 + colW / 2;
  const endX = startX + (cols - 1) * colW;
  if (cols > 1) {
    parts.push(`<line x1="${startX}" y1="112" x2="${endX}" y2="112" stroke="#0f172a" stroke-width="3"/>`);
  }

  allBranches.forEach((br, idx) => {
    const bx = startX + idx * colW;
    const stroke = br.status === 'fault' ? '#dc2626' : br.status === 'warning' ? '#d97706' : '#0f172a';
    parts.push(`<line x1="${bx}" y1="112" x2="${bx}" y2="148" stroke="${stroke}" stroke-width="2"/>`);
    parts.push(`<rect x="${bx - 36}" y="148" width="72" height="40" rx="6" fill="#f8fafc" stroke="${stroke}" stroke-width="1.6"/>`);
    parts.push(`<text x="${bx}" y="165" text-anchor="middle" font-size="11" font-weight="bold" fill="#0f172a">${escapeXml(br.label)}</text>`);
    parts.push(`<text x="${bx}" y="181" text-anchor="middle" font-size="10" fill="#4f46e5">C${br.ratingA}</text>`);
    parts.push(`<line x1="${bx}" y1="188" x2="${bx}" y2="270" stroke="${stroke}" stroke-width="2"/>`);
    parts.push(`<line x1="${bx - 7}" y1="224" x2="${bx + 7}" y2="232" stroke="#475569" stroke-width="1.5"/>`);
    parts.push(`<text x="${bx + 10}" y="232" font-size="10" fill="#334155">${escapeXml(br.conductorSpec)}</text>`);
    parts.push(`<rect x="${bx - 58}" y="270" width="116" height="92" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.3"/>`);
    parts.push(`<text x="${bx}" y="290" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#0f172a">${escapeXml(br.roomLabel)}</text>`);
    parts.push(`<text x="${bx}" y="308" text-anchor="middle" font-size="10" fill="#475569">${br.installedPowerW}W · ${br.activeCurrentA.toFixed(2)}A</text>`);
    const loadLine = br.loads.map((l) => l.label).slice(0, 2).join(', ') || '—';
    parts.push(`<text x="${bx}" y="328" text-anchor="middle" font-size="9.5" fill="#1e293b">${escapeXml(loadLine)}</text>`);
  });

  parts.push('</svg>');
  return parts.join('');
}
