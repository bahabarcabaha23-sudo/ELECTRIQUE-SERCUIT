import React from 'react';
import { GuideSymbolGlyph } from './GuideSymbolSvg';
import type { ExampleCircuitWire, ExampleWireRole, GuideCircuitExample } from './types';

const WIRE_STYLE: Record<ExampleWireRole, { color: string; label: string; dashedYellow?: boolean }> = {
  L: { color: '#b91c1c', label: 'طور (L 230V)' },
  N: { color: '#2563eb', label: 'حيادي (N 0V)' },
  PE: { color: '#16a34a', label: 'تأريض (PE)', dashedYellow: true },
  SW: { color: '#ea580c', label: 'سلك راجع / تحكم (SW)' },
  POS: { color: '#dc2626', label: 'قطب موجب (+)' },
  NEG: { color: '#2563eb', label: 'قطب سالب (−)' },
  SIG: { color: '#0d9488', label: 'سلك إشارة / قياس' },
};

function buildWirePoints(
  fromPt: [number, number],
  toPt: [number, number],
  via: [number, number][] | undefined,
  parallelOffset: number,
): [number, number][] {
  if (via && via.length > 0) {
    return [fromPt, ...via, toPt];
  }
  const dx = toPt[0] - fromPt[0];
  const dy = toPt[1] - fromPt[1];
  if (Math.abs(parallelOffset) > 0.1) {
    // مسار متدرج نظيف لمنع تطابق الأسلاك الموازية بين نفس العنصرين
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * parallelOffset;
    const ny = (dx / len) * parallelOffset;
    const p1: [number, number] = [fromPt[0] + dx * 0.2 + nx, fromPt[1] + dy * 0.2 + ny];
    const p2: [number, number] = [fromPt[0] + dx * 0.8 + nx, fromPt[1] + dy * 0.8 + ny];
    return [fromPt, p1, p2, toPt];
  }
  return [fromPt, toPt];
}

function getMidSegment(pts: [number, number][]): { x: number; y: number; angleDeg: number } {
  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segLens.push(l);
    totalLen += l;
  }
  const half = totalLen / 2;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const l = segLens[i];
    if (acc + l >= half && l > 1) {
      const t = (half - acc) / l;
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      return {
        x: x1 + (x2 - x1) * t,
        y: y1 + (y2 - y1) * t,
        angleDeg: (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI,
      };
    }
    acc += l;
  }
  return { x: pts[0][0], y: pts[0][1], angleDeg: 0 };
}

export default function GuideCircuitDiagramSvg({
  example,
  className = '',
}: {
  example: GuideCircuitExample;
  className?: string;
}) {
  const nodeMap = new Map(example.nodes.map((n) => [n.id, n]));

  // تجميع الأسلاك المتشابهة في المسار المباشر لإزاحتها بشكل مرتب
  const pairGroups = new Map<string, number[]>();
  example.wires.forEach((w, idx) => {
    if (w.via && w.via.length > 0) return;
    const key = [w.from, w.to].sort().join('::');
    const arr = pairGroups.get(key) ?? [];
    arr.push(idx);
    pairGroups.set(key, arr);
  });

  const usedRoles = Array.from(new Set(example.wires.map((w) => w.role)));

  return (
    <svg
      className={`guide-circuit-svg ${className}`.trim()}
      viewBox="0 0 560 240"
      role="img"
      aria-label={example.title}
    >
      <defs>
        <pattern id="guideGridDots" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="10" cy="10" r="0.9" fill="currentColor" opacity="0.16" />
        </pattern>
      </defs>

      <rect x="2" y="2" width="556" height="236" rx="10" fill="url(#guideGridDots)" stroke="currentColor" strokeOpacity="0.14" />

      {/* شريط دلالات الألوان المستخدمة في هذا المثال */}
      <g transform="translate(12, 14)">
        {usedRoles.map((role, i) => {
          const meta = WIRE_STYLE[role];
          const xOff = i * 130;
          return (
            <g key={role} transform={`translate(${xOff}, 0)`}>
              <line x1="0" y1="6" x2="18" y2="6" stroke={meta.color} strokeWidth="3.2" strokeLinecap="round" />
              {meta.dashedYellow && (
                <line x1="0" y1="6" x2="18" y2="6" stroke="#facc15" strokeWidth="1.8" strokeDasharray="4 4" />
              )}
              <text x="23" y="9.5" fontSize="9.5" fontWeight="700" fill="currentColor" opacity="0.85">
                {meta.label}
              </text>
            </g>
          );
        })}
      </g>

      {/* رسم الأسلاك والعقد */}
      {example.wires.map((w: ExampleCircuitWire, idx: number) => {
        const a = nodeMap.get(w.from);
        const b = nodeMap.get(w.to);
        if (!a || !b) return null;

        let parallelOffset = 0;
        if (!w.via || w.via.length === 0) {
          const key = [w.from, w.to].sort().join('::');
          const grp = pairGroups.get(key);
          if (grp && grp.length > 1) {
            const posInGroup = grp.indexOf(idx);
            parallelOffset = (posInGroup - (grp.length - 1) / 2) * 14;
          }
        }

        const pts = buildWirePoints([a.x, a.y], [b.x, b.y], w.via, parallelOffset);
        const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ');
        const meta = WIRE_STYLE[w.role];
        const mid = getMidSegment(pts);

        return (
          <g key={`${w.from}-${w.to}-${idx}`}>
            <path d={d} fill="none" stroke={meta.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            {meta.dashedYellow && (
              <path
                d={d}
                fill="none"
                stroke="#facc15"
                strokeWidth="1.8"
                strokeDasharray="6 6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {w.arrow && (
              <g transform={`translate(${mid.x}, ${mid.y}) rotate(${mid.angleDeg})`}>
                <polygon points="7,0 -4,-4.2 -2.2,0 -4,4.2" fill="#facc15" stroke="#0f172a" strokeWidth="0.9" />
              </g>
            )}
            {w.label && (
              <g transform={`translate(${mid.x}, ${mid.y - 10})`}>
                <rect
                  x={-Math.max(14, w.label.length * 3.1)}
                  y="-7.5"
                  width={Math.max(28, w.label.length * 6.2)}
                  height="13.5"
                  rx="4"
                  fill="var(--guide-chip-bg, #ffffff)"
                  stroke={meta.color}
                  strokeOpacity="0.45"
                  strokeWidth="0.9"
                />
                <text
                  x="0"
                  y="2"
                  textAnchor="middle"
                  fontSize="8.2"
                  fontWeight="800"
                  fill={meta.color}
                >
                  {w.label}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* رسم العناصر كبطاقات رمزية واضحة */}
      {example.nodes.map((node) => {
        const isTarget = Boolean(node.isTarget);
        const cardW = 90;
        const cardH = 54;
        return (
          <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
            {isTarget && (
              <rect
                x={-cardW / 2 - 4}
                y={-cardH / 2 - 4}
                width={cardW + 8}
                height={cardH + 8}
                rx="11"
                fill="none"
                stroke="#4f46e5"
                strokeWidth="2.2"
                strokeDasharray="5 3"
              />
            )}
            <rect
              x={-cardW / 2}
              y={-cardH / 2}
              width={cardW}
              height={cardH}
              rx="8"
              fill={isTarget ? 'var(--guide-node-target-bg, #eef2ff)' : 'var(--guide-node-bg, #ffffff)'}
              stroke={isTarget ? '#4f46e5' : 'currentColor'}
              strokeOpacity={isTarget ? 1 : 0.28}
              strokeWidth={isTarget ? 1.8 : 1.2}
            />
            <g transform="translate(0, -6) scale(0.56)">
              <GuideSymbolGlyph symbolKey={node.symbolKey} compact />
            </g>
            <text
              x="0"
              y="19"
              textAnchor="middle"
              fontSize="9.2"
              fontWeight="800"
              fill={isTarget ? '#4338ca' : 'currentColor'}
            >
              {node.labelAr}
            </text>
            {isTarget && (
              <g transform="translate(0, -33)">
                <rect x="-34" y="-8" width="68" height="14" rx="4" fill="#4f46e5" />
                <text x="0" y="1.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#ffffff">
                  العنصر المشروح
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
