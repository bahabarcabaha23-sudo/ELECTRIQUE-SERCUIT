import React from 'react';

const C_L = '#b91c1c';
const C_N = '#2563eb';
const C_PE = '#16a34a';
const C_SW = '#ea580c';
const C_SIG = '#0d9488';

interface SymbolPathsProps {
  symbolKey: string;
  compact?: boolean;
}

export function GuideSymbolGlyph({ symbolKey, compact = false }: SymbolPathsProps) {
  const sw = compact ? 1.8 : 2.2;
  const key = symbolKey === 'lamp' ? 'res_lamp' : symbolKey;

  switch (key) {
    case 'supply':
      return (
        <g>
          <circle cx="0" cy="-2" r="18" fill="none" stroke="currentColor" strokeWidth={sw} />
          <path d="M-8,-2 Q-4,-9 0,-2 T8,-2" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
          <line x1="18" y1="-10" x2="36" y2="-10" stroke={C_L} strokeWidth={sw} />
          <line x1="18" y1="-2" x2="36" y2="-2" stroke={C_N} strokeWidth={sw} />
          <line x1="18" y1="8" x2="36" y2="8" stroke={C_PE} strokeWidth={sw} strokeDasharray="4 2" />
          <line x1="-28" y1="18" x2="-10" y2="18" stroke={C_PE} strokeWidth={sw} />
          <line x1="-24" y1="22" x2="-14" y2="22" stroke={C_PE} strokeWidth={sw} />
          <line x1="-21" y1="26" x2="-17" y2="26" stroke={C_PE} strokeWidth={sw} />
          <line x1="-19" y1="8" x2="-19" y2="18" stroke={C_PE} strokeWidth={sw} />
          {!compact && (
            <>
              <text x="41" y="-7" fontSize="9" fontWeight="800" fill={C_L}>L</text>
              <text x="41" y="1" fontSize="9" fontWeight="800" fill={C_N}>N</text>
              <text x="41" y="11" fontSize="9" fontWeight="800" fill={C_PE}>PE</text>
              <text x="0" y="-24" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="currentColor">230V ~ 50Hz</text>
            </>
          )}
        </g>
      );

    case 'main_breaker':
      return (
        <g>
          <line x1="-30" y1="-10" x2="-12" y2="-10" stroke={C_L} strokeWidth={sw} />
          <line x1="-30" y1="10" x2="-12" y2="10" stroke={C_N} strokeWidth={sw} />
          <line x1="14" y1="-10" x2="32" y2="-10" stroke={C_L} strokeWidth={sw} />
          <line x1="14" y1="10" x2="32" y2="10" stroke={C_N} strokeWidth={sw} />
          <line x1="-12" y1="-10" x2="12" y2="-19" stroke={C_L} strokeWidth={sw} strokeLinecap="round" />
          <line x1="-12" y1="10" x2="12" y2="1" stroke={C_N} strokeWidth={sw} strokeLinecap="round" />
          <line x1="0" y1="-15" x2="0" y2="7" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 2" />
          <rect x="-7" y="-24" width="14" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M9,-12 L13,-12 L13,-8" fill="none" stroke={C_L} strokeWidth="1.6" />
          {!compact && (
            <>
              <text x="-38" y="-7" fontSize="8.5" fontWeight="800" fill={C_L}>L</text>
              <text x="-38" y="13" fontSize="8.5" fontWeight="800" fill={C_N}>N</text>
              <text x="0" y="27" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="currentColor">2P DB</text>
            </>
          )}
        </g>
      );

    case 'rcd':
      return (
        <g>
          <line x1="-30" y1="-11" x2="-10" y2="-11" stroke={C_L} strokeWidth={sw} />
          <line x1="-30" y1="11" x2="-10" y2="11" stroke={C_N} strokeWidth={sw} />
          <line x1="14" y1="-11" x2="32" y2="-11" stroke={C_L} strokeWidth={sw} />
          <line x1="14" y1="11" x2="32" y2="11" stroke={C_N} strokeWidth={sw} />
          <line x1="-10" y1="-11" x2="12" y2="-20" stroke={C_L} strokeWidth={sw} strokeLinecap="round" />
          <line x1="-10" y1="11" x2="12" y2="2" stroke={C_N} strokeWidth={sw} strokeLinecap="round" />
          <ellipse cx="22" cy="0" rx="5" ry="15" fill="none" stroke="#7c3aed" strokeWidth="1.6" />
          <line x1="0" y1="-16" x2="0" y2="7" stroke="currentColor" strokeWidth="1.3" strokeDasharray="3 2" />
          {!compact && (
            <>
              <text x="0" y="28" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#7c3aed">IΔn 30mA</text>
            </>
          )}
        </g>
      );

    case 'mcb':
      return (
        <g>
          <line x1="-32" y1="-8" x2="-10" y2="-8" stroke={C_L} strokeWidth={sw} />
          <line x1="12" y1="-8" x2="32" y2="-8" stroke={C_L} strokeWidth={sw} />
          <line x1="-10" y1="-8" x2="10" y2="-18" stroke={C_L} strokeWidth={sw} strokeLinecap="round" />
          <rect x="-14" y="4" width="12" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M2,4 L2,14 L12,14" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <line x1="0" y1="-13" x2="0" y2="4" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2.5 2" />
          <line x1="-32" y1="20" x2="32" y2="20" stroke={C_N} strokeWidth={sw} strokeOpacity="0.85" />
          {!compact && (
            <>
              <text x="-39" y="-5" fontSize="8.5" fontWeight="800" fill={C_L}>L</text>
              <text x="-39" y="23" fontSize="8.5" fontWeight="800" fill={C_N}>N</text>
            </>
          )}
        </g>
      );

    case 'n_bar':
      return (
        <g>
          <rect x="-24" y="-8" width="48" height="16" rx="3" fill="rgba(37,99,235,0.12)" stroke={C_N} strokeWidth={sw} />
          <circle cx="-14" cy="0" r="3" fill={C_N} />
          <circle cx="0" cy="0" r="3" fill={C_N} />
          <circle cx="14" cy="0" r="3" fill={C_N} />
          <line x1="-14" y1="8" x2="-14" y2="20" stroke={C_N} strokeWidth={sw} />
          <line x1="0" y1="8" x2="0" y2="20" stroke={C_N} strokeWidth={sw} />
          <line x1="14" y1="8" x2="14" y2="20" stroke={C_N} strokeWidth={sw} />
          <line x1="0" y1="-20" x2="0" y2="-8" stroke={C_N} strokeWidth={sw} />
          {!compact && <text x="0" y="-23" textAnchor="middle" fontSize="9" fontWeight="800" fill={C_N}>N Bar</text>}
        </g>
      );

    case 'pe_bar':
      return (
        <g>
          <rect x="-24" y="-8" width="48" height="16" rx="3" fill="rgba(22,163,74,0.14)" stroke={C_PE} strokeWidth={sw} />
          <circle cx="-14" cy="0" r="3" fill={C_PE} />
          <circle cx="0" cy="0" r="3" fill={C_PE} />
          <circle cx="14" cy="0" r="3" fill={C_PE} />
          <line x1="0" y1="-19" x2="0" y2="-8" stroke={C_PE} strokeWidth={sw} />
          <line x1="-11" y1="14" x2="11" y2="14" stroke={C_PE} strokeWidth={sw} />
          <line x1="-7" y1="19" x2="7" y2="19" stroke={C_PE} strokeWidth={sw} />
          <line x1="-3" y1="24" x2="3" y2="24" stroke={C_PE} strokeWidth={sw} />
          <line x1="0" y1="8" x2="0" y2="14" stroke={C_PE} strokeWidth={sw} />
        </g>
      );

    case 'junction_box':
      return (
        <g>
          <rect x="-18" y="-18" width="36" height="36" rx="6" fill="none" stroke="currentColor" strokeWidth={sw} />
          <circle cx="0" cy="0" r="4" fill="currentColor" />
          <line x1="-32" y1="0" x2="32" y2="0" stroke="currentColor" strokeWidth={sw} />
          <line x1="0" y1="-30" x2="0" y2="30" stroke="currentColor" strokeWidth={sw} />
        </g>
      );

    case 'conduit':
      return (
        <g>
          <rect x="-28" y="-9" width="56" height="18" rx="9" fill="none" stroke="currentColor" strokeWidth={sw} />
          <line x1="-22" y1="-3" x2="22" y2="-3" stroke={C_L} strokeWidth="1.6" />
          <line x1="-22" y1="1" x2="22" y2="1" stroke={C_N} strokeWidth="1.6" />
          <line x1="-22" y1="5" x2="22" y2="5" stroke={C_PE} strokeWidth="1.6" strokeDasharray="4 2" />
          {!compact && <text x="0" y="21" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="currentColor">ICTA ∅16/20</text>}
        </g>
      );

    case 'switch_1way':
      return (
        <g>
          <line x1="-32" y1="4" x2="-12" y2="4" stroke={C_L} strokeWidth={sw} />
          <line x1="12" y1="4" x2="32" y2="4" stroke={C_SW} strokeWidth={sw} />
          <circle cx="-12" cy="4" r="3.2" fill="none" stroke="currentColor" strokeWidth={sw} />
          <circle cx="12" cy="4" r="3.2" fill="none" stroke="currentColor" strokeWidth={sw} />
          <line x1="-10" y1="2" x2="10" y2="-13" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
          {!compact && (
            <>
              <text x="-16" y="17" fontSize="8" fontWeight="800" fill={C_L}>L</text>
              <text x="11" y="17" fontSize="8" fontWeight="800" fill={C_SW}>1</text>
            </>
          )}
        </g>
      );

    case 'switch_2way':
      return (
        <g>
          <line x1="-32" y1="0" x2="-12" y2="0" stroke={C_L} strokeWidth={sw} />
          <circle cx="-12" cy="0" r="3" fill="none" stroke="currentColor" strokeWidth={sw} />
          <circle cx="12" cy="-10" r="3" fill="none" stroke={C_SW} strokeWidth={sw} />
          <circle cx="12" cy="10" r="3" fill="none" stroke={C_SW} strokeWidth={sw} />
          <line x1="15" y1="-10" x2="32" y2="-10" stroke={C_SW} strokeWidth={sw} />
          <line x1="15" y1="10" x2="32" y2="10" stroke={C_SW} strokeWidth={sw} />
          <line x1="-9" y1="-1" x2="9" y2="-9" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
          {!compact && (
            <>
              <text x="-22" y="-7" fontSize="7.5" fontWeight="800" fill={C_L}>COM</text>
              <text x="20" y="-14" fontSize="7.5" fontWeight="800" fill={C_SW}>L1</text>
              <text x="20" y="21" fontSize="7.5" fontWeight="800" fill={C_SW}>L2</text>
            </>
          )}
        </g>
      );

    case 'switch_intermediate':
      return (
        <g>
          <rect x="-18" y="-16" width="36" height="32" rx="5" fill="none" stroke="currentColor" strokeWidth={sw} />
          <line x1="-32" y1="-9" x2="-18" y2="-9" stroke={C_SW} strokeWidth={sw} />
          <line x1="-32" y1="9" x2="-18" y2="9" stroke={C_SW} strokeWidth={sw} />
          <line x1="18" y1="-9" x2="32" y2="-9" stroke={C_SW} strokeWidth={sw} />
          <line x1="18" y1="9" x2="32" y2="9" stroke={C_SW} strokeWidth={sw} />
          <line x1="-13" y1="-8" x2="13" y2="8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="-13" y1="8" x2="13" y2="-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 2" />
          {!compact && <text x="0" y="27" textAnchor="middle" fontSize="8" fontWeight="700" fill="currentColor">4-Way / × =</text>}
        </g>
      );

    case 'push_button':
      return (
        <g>
          <line x1="-32" y1="6" x2="-12" y2="6" stroke={C_L} strokeWidth={sw} />
          <line x1="12" y1="6" x2="32" y2="6" stroke={C_SW} strokeWidth={sw} />
          <circle cx="-12" cy="6" r="3" fill="none" stroke="currentColor" strokeWidth={sw} />
          <circle cx="12" cy="6" r="3" fill="none" stroke="currentColor" strokeWidth={sw} />
          <line x1="-12" y1="-6" x2="12" y2="-6" stroke="currentColor" strokeWidth={sw} />
          <line x1="0" y1="-16" x2="0" y2="-6" stroke="currentColor" strokeWidth={sw} />
          <line x1="-5" y1="-16" x2="5" y2="-16" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
          {!compact && <text x="0" y="21" textAnchor="middle" fontSize="8" fontWeight="800" fill={C_SW}>BP (NO)</text>}
        </g>
      );

    case 'teleruptor':
      return (
        <g>
          <rect x="-20" y="-17" width="40" height="34" rx="4" fill="none" stroke="currentColor" strokeWidth={sw} />
          <rect x="-14" y="-8" width="12" height="16" fill="none" stroke={C_SIG} strokeWidth="1.8" />
          <line x1="8" y1="-10" x2="8" y2="-3" stroke={C_L} strokeWidth="1.8" />
          <line x1="8" y1="10" x2="14" y2="-2" stroke={C_SW} strokeWidth="1.8" />
          <line x1="-2" y1="0" x2="11" y2="0" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2" />
          {!compact && <text x="0" y="27" textAnchor="middle" fontSize="8" fontWeight="800" fill="currentColor">A1/A2 · 1/2</text>}
        </g>
      );

    case 'timer_stair':
      return (
        <g>
          <rect x="-20" y="-17" width="40" height="34" rx="4" fill="none" stroke="currentColor" strokeWidth={sw} />
          <circle cx="-7" cy="0" r="8" fill="none" stroke="#7c3aed" strokeWidth="1.8" />
          <polyline points="-7,-4 -7,0 -3,2" fill="none" stroke="#7c3aed" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="10" y1="-10" x2="10" y2="-3" stroke={C_L} strokeWidth="1.8" />
          <line x1="10" y1="10" x2="15" y2="-2" stroke={C_SW} strokeWidth="1.8" />
          {!compact && <text x="0" y="27" textAnchor="middle" fontSize="8" fontWeight="800" fill="#7c3aed">Minuterie Δt</text>}
        </g>
      );

    case 'res_lamp':
      return (
        <g>
          <line x1="-32" y1="0" x2="-15" y2="0" stroke={C_SW} strokeWidth={sw} />
          <line x1="15" y1="0" x2="32" y2="0" stroke={C_N} strokeWidth={sw} />
          <circle cx="0" cy="0" r="15" fill="none" stroke="currentColor" strokeWidth={sw} />
          <line x1="-10" y1="-10" x2="10" y2="10" stroke="currentColor" strokeWidth={sw} />
          <line x1="-10" y1="10" x2="10" y2="-10" stroke="currentColor" strokeWidth={sw} />
          {!compact && (
            <>
              <text x="-28" y="-7" fontSize="8" fontWeight="800" fill={C_SW}>L/SW</text>
              <text x="20" y="-7" fontSize="8" fontWeight="800" fill={C_N}>N</text>
            </>
          )}
        </g>
      );

    case 'socket':
      return (
        <g>
          <path d="M-15,6 A15,15 0 0,1 15,6" fill="none" stroke="currentColor" strokeWidth={sw} />
          <line x1="-7" y1="-14" x2="-7" y2="-3" stroke={C_L} strokeWidth={sw} />
          <line x1="7" y1="-14" x2="7" y2="-3" stroke={C_N} strokeWidth={sw} />
          <line x1="0" y1="-18" x2="0" y2="6" stroke={C_PE} strokeWidth={sw} />
          <line x1="-8" y1="11" x2="8" y2="11" stroke={C_PE} strokeWidth={sw} />
          <line x1="-4" y1="16" x2="4" y2="16" stroke={C_PE} strokeWidth={sw} />
          {!compact && <text x="0" y="27" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="currentColor">2P + T (16A)</text>}
        </g>
      );

    case 'water_heater':
      return (
        <g>
          <rect x="-22" y="-17" width="44" height="34" rx="5" fill="none" stroke="currentColor" strokeWidth={sw} />
          <path d="M-12,0 L-7,-5 L-2,5 L3,-5 L8,5 L13,0" fill="none" stroke="#ea580c" strokeWidth="1.9" strokeLinejoin="round" />
          {!compact && <text x="0" y="27" textAnchor="middle" fontSize="8" fontWeight="800" fill="currentColor">L · N · PE (20A)</text>}
        </g>
      );

    case 'washer':
      return (
        <g>
          <rect x="-18" y="-18" width="36" height="36" rx="4" fill="none" stroke="currentColor" strokeWidth={sw} />
          <circle cx="0" cy="2" r="9.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M-6,2 Q0,-3 6,2" fill="none" stroke={C_N} strokeWidth="1.7" />
          <line x1="-12" y1="-12" x2="-4" y2="-12" stroke="currentColor" strokeWidth="1.8" />
          {!compact && <text x="0" y="28" textAnchor="middle" fontSize="8" fontWeight="800" fill="currentColor">M ~ PE (30mA)</text>}
        </g>
      );

    case 'ac_unit':
      return (
        <g>
          <rect x="-24" y="-15" width="48" height="30" rx="4" fill="none" stroke="currentColor" strokeWidth={sw} />
          <line x1="-4" y1="-8" x2="-4" y2="8" stroke={C_N} strokeWidth="1.8" />
          <line x1="-11" y1="-4" x2="3" y2="4" stroke={C_N} strokeWidth="1.8" />
          <line x1="-11" y1="4" x2="3" y2="-4" stroke={C_N} strokeWidth="1.8" />
          <line x1="9" y1="-5" x2="18" y2="-5" stroke="currentColor" strokeWidth="1.5" />
          <line x1="9" y1="0" x2="18" y2="0" stroke="currentColor" strokeWidth="1.5" />
          <line x1="9" y1="5" x2="18" y2="5" stroke="currentColor" strokeWidth="1.5" />
          {!compact && <text x="0" y="25" textAnchor="middle" fontSize="8" fontWeight="800" fill="currentColor">AC 230V · PE</text>}
        </g>
      );

    case 'oven':
      return (
        <g>
          <rect x="-21" y="-17" width="42" height="34" rx="4" fill="none" stroke="currentColor" strokeWidth={sw} />
          <rect x="-13" y="-7" width="26" height="17" rx="2" fill="none" stroke={C_L} strokeWidth="1.7" />
          <circle cx="-10" cy="-12" r="1.6" fill="currentColor" />
          <circle cx="0" cy="-12" r="1.6" fill="currentColor" />
          <circle cx="10" cy="-12" r="1.6" fill="currentColor" />
          {!compact && <text x="0" y="27" textAnchor="middle" fontSize="8" fontWeight="800" fill={C_L}>32A · 6mm²</text>}
        </g>
      );

    case 'wire_L':
      return (
        <g>
          <line x1="-32" y1="0" x2="32" y2="0" stroke={C_L} strokeWidth="4" strokeLinecap="round" />
          <circle cx="-32" cy="0" r="3.2" fill={C_L} />
          <circle cx="32" cy="0" r="3.2" fill={C_L} />
          {!compact && <text x="0" y="-12" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={C_L}>L (Phase 230V)</text>}
        </g>
      );

    case 'wire_N':
      return (
        <g>
          <line x1="-32" y1="0" x2="32" y2="0" stroke={C_N} strokeWidth="4" strokeLinecap="round" />
          <circle cx="-32" cy="0" r="3.2" fill={C_N} />
          <circle cx="32" cy="0" r="3.2" fill={C_N} />
          {!compact && <text x="0" y="-12" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={C_N}>N (Neutral 0V)</text>}
        </g>
      );

    case 'wire_PE':
      return (
        <g>
          <line x1="-32" y1="0" x2="32" y2="0" stroke={C_PE} strokeWidth="4.4" strokeLinecap="round" />
          <line x1="-28" y1="0" x2="28" y2="0" stroke="#facc15" strokeWidth="2.4" strokeDasharray="6 6" strokeLinecap="round" />
          <circle cx="-32" cy="0" r="3.2" fill={C_PE} />
          <circle cx="32" cy="0" r="3.2" fill={C_PE} />
          {!compact && <text x="0" y="-12" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={C_PE}>PE (Protective Earth)</text>}
        </g>
      );

    case 'wire_SW':
      return (
        <g>
          <line x1="-32" y1="0" x2="32" y2="0" stroke={C_SW} strokeWidth="4" strokeLinecap="round" />
          <circle cx="-32" cy="0" r="3.2" fill={C_SW} />
          <circle cx="32" cy="0" r="3.2" fill={C_SW} />
          {!compact && <text x="0" y="-12" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={C_SW}>SW (Switched Live)</text>}
        </g>
      );

    // ===== General Circuit Lab Symbols =====
    case 'lab_battery':
      return (
        <g>
          <line x1="-32" y1="0" x2="-6" y2="0" stroke={C_N} strokeWidth={sw} />
          <line x1="6" y1="0" x2="32" y2="0" stroke="#dc2626" strokeWidth={sw} />
          <line x1="-6" y1="-9" x2="-6" y2="9" stroke={C_N} strokeWidth="3.2" strokeLinecap="round" />
          <line x1="6" y1="-17" x2="6" y2="17" stroke="#dc2626" strokeWidth="2.4" strokeLinecap="round" />
          {!compact && (
            <>
              <text x="15" y="-11" fontSize="11" fontWeight="800" fill="#dc2626">+</text>
              <text x="-18" y="-11" fontSize="11" fontWeight="800" fill={C_N}>−</text>
            </>
          )}
        </g>
      );

    case 'lab_switch':
      return (
        <g>
          <line x1="-32" y1="5" x2="-12" y2="5" stroke="currentColor" strokeWidth={sw} />
          <line x1="12" y1="5" x2="32" y2="5" stroke="currentColor" strokeWidth={sw} />
          <circle cx="-12" cy="5" r="3" fill="none" stroke="currentColor" strokeWidth={sw} />
          <circle cx="12" cy="5" r="3" fill="none" stroke="currentColor" strokeWidth={sw} />
          <line x1="-10" y1="3" x2="10" y2="-13" stroke="#4f46e5" strokeWidth={sw} strokeLinecap="round" />
        </g>
      );

    case 'lab_lamp':
      return (
        <g>
          <line x1="-32" y1="0" x2="-14" y2="0" stroke="currentColor" strokeWidth={sw} />
          <line x1="14" y1="0" x2="32" y2="0" stroke="currentColor" strokeWidth={sw} />
          <circle cx="0" cy="0" r="14" fill="none" stroke="currentColor" strokeWidth={sw} />
          <line x1="-9.5" y1="-9.5" x2="9.5" y2="9.5" stroke="currentColor" strokeWidth={sw} />
          <line x1="-9.5" y1="9.5" x2="9.5" y2="-9.5" stroke="currentColor" strokeWidth={sw} />
        </g>
      );

    case 'lab_resistor':
      return (
        <g>
          <line x1="-32" y1="0" x2="-18" y2="0" stroke="currentColor" strokeWidth={sw} />
          <line x1="18" y1="0" x2="32" y2="0" stroke="currentColor" strokeWidth={sw} />
          <rect x="-18" y="-8" width="36" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth={sw} />
          {!compact && <text x="0" y="21" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="currentColor">R (Ω)</text>}
        </g>
      );

    case 'lab_ammeter':
      return (
        <g>
          <line x1="-32" y1="0" x2="-15" y2="0" stroke="currentColor" strokeWidth={sw} />
          <line x1="15" y1="0" x2="32" y2="0" stroke="currentColor" strokeWidth={sw} />
          <circle cx="0" cy="0" r="15" fill="none" stroke={C_SIG} strokeWidth={sw} />
          <text x="0" y="4.5" textAnchor="middle" fontSize="13" fontWeight="900" fill={C_SIG}>A</text>
          {!compact && (
            <>
              <text x="-23" y="-7" fontSize="8" fontWeight="800" fill="#dc2626">+</text>
              <text x="19" y="-7" fontSize="7" fontWeight="800" fill="currentColor">COM</text>
            </>
          )}
        </g>
      );

    case 'lab_voltmeter':
      return (
        <g>
          <line x1="-32" y1="0" x2="-15" y2="0" stroke="currentColor" strokeWidth={sw} />
          <line x1="15" y1="0" x2="32" y2="0" stroke="currentColor" strokeWidth={sw} />
          <circle cx="0" cy="0" r="15" fill="none" stroke="#4f46e5" strokeWidth={sw} />
          <text x="0" y="4.5" textAnchor="middle" fontSize="13" fontWeight="900" fill="#4f46e5">V</text>
          {!compact && (
            <>
              <text x="-23" y="-7" fontSize="8" fontWeight="800" fill="#dc2626">+</text>
              <text x="19" y="-7" fontSize="7" fontWeight="800" fill="currentColor">COM</text>
            </>
          )}
        </g>
      );

    case 'lab_buzzer':
      return (
        <g>
          <line x1="-30" y1="-6" x2="-12" y2="-6" stroke="currentColor" strokeWidth={sw} />
          <line x1="-30" y1="6" x2="-12" y2="6" stroke="currentColor" strokeWidth={sw} />
          <path d="M-12,-14 L4,-14 A14,14 0 0,1 4,14 L-12,14 Z" fill="none" stroke="currentColor" strokeWidth={sw} />
          <path d="M18,-6 Q24,0 18,6" fill="none" stroke="#f59e0b" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case 'lab_motor':
      return (
        <g>
          <line x1="-32" y1="0" x2="-15" y2="0" stroke="currentColor" strokeWidth={sw} />
          <line x1="15" y1="0" x2="32" y2="0" stroke="currentColor" strokeWidth={sw} />
          <circle cx="0" cy="0" r="15" fill="none" stroke="currentColor" strokeWidth={sw} />
          <text x="0" y="4.5" textAnchor="middle" fontSize="13" fontWeight="900" fill={C_SIG}>M</text>
        </g>
      );

    case 'lab_transistor':
      return (
        <g>
          <circle cx="2" cy="0" r="16" fill="none" stroke="currentColor" strokeWidth={sw} />
          <line x1="-26" y1="0" x2="-5" y2="0" stroke={C_SIG} strokeWidth={sw} />
          <line x1="-5" y1="-10" x2="-5" y2="10" stroke="currentColor" strokeWidth="2.8" />
          <line x1="-5" y1="-5" x2="10" y2="-16" stroke="#dc2626" strokeWidth={sw} />
          <line x1="10" y1="-16" x2="10" y2="-24" stroke="#dc2626" strokeWidth={sw} />
          <line x1="-5" y1="5" x2="10" y2="16" stroke={C_N} strokeWidth={sw} />
          <line x1="10" y1="16" x2="10" y2="24" stroke={C_N} strokeWidth={sw} />
          <polygon points="8,14 2,13 5,8" fill={C_N} />
          {!compact && (
            <>
              <text x="-31" y="-4" fontSize="8.5" fontWeight="800" fill={C_SIG}>B</text>
              <text x="15" y="-17" fontSize="8.5" fontWeight="800" fill="#dc2626">C</text>
              <text x="15" y="21" fontSize="8.5" fontWeight="800" fill={C_N}>E</text>
            </>
          )}
        </g>
      );

    case 'lab_diode':
      return (
        <g>
          <line x1="-32" y1="0" x2="-10" y2="0" stroke="currentColor" strokeWidth={sw} />
          <line x1="10" y1="0" x2="32" y2="0" stroke="currentColor" strokeWidth={sw} />
          <polygon points="-10,-12 -10,12 10,0" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinejoin="round" />
          <line x1="10" y1="-12" x2="10" y2="12" stroke="#ea580c" strokeWidth="2.8" />
          {!compact && (
            <>
              <text x="-20" y="-8" fontSize="8.5" fontWeight="800" fill="#dc2626">A(+)</text>
              <text x="14" y="-8" fontSize="8.5" fontWeight="800" fill="#ea580c">K(−)</text>
            </>
          )}
        </g>
      );

    case 'lab_inductor':
      return (
        <g>
          <line x1="-32" y1="3" x2="-18" y2="3" stroke="currentColor" strokeWidth={sw} />
          <line x1="18" y1="3" x2="32" y2="3" stroke="currentColor" strokeWidth={sw} />
          <path
            d="M-18,3 A4.5,6 0 0,1 -9,3 A4.5,6 0 0,1 0,3 A4.5,6 0 0,1 9,3 A4.5,6 0 0,1 18,3"
            fill="none"
            stroke="currentColor"
            strokeWidth={sw}
          />
          <line x1="-18" y1="-10" x2="18" y2="-10" stroke="currentColor" strokeWidth="1.5" />
        </g>
      );

    case 'lab_relay':
      return (
        <g>
          <rect x="-24" y="-17" width="48" height="34" rx="4" fill="none" stroke="currentColor" strokeWidth={sw} />
          <rect x="-17" y="-10" width="12" height="20" fill="none" stroke={C_SIG} strokeWidth="1.8" />
          <line x1="-5" y1="0" x2="11" y2="0" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2.5 2" />
          <line x1="11" y1="12" x2="17" y2="-5" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
          <circle cx="11" cy="12" r="2.2" fill="#d97706" />
          <circle cx="17" cy="-9" r="2.2" fill="#d97706" />
        </g>
      );

    case 'lab_bell':
      return (
        <g>
          <line x1="-30" y1="6" x2="-14" y2="6" stroke="currentColor" strokeWidth={sw} />
          <line x1="14" y1="6" x2="30" y2="6" stroke="currentColor" strokeWidth={sw} />
          <path d="M-14,6 A14,14 0 0,1 14,6 Z" fill="none" stroke="currentColor" strokeWidth={sw} />
          <circle cx="0" cy="12" r="3" fill="#f59e0b" />
        </g>
      );

    case 'lab_wire':
    default:
      return (
        <g>
          <line x1="-32" y1="0" x2="32" y2="0" stroke="#18324b" strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="-32" cy="0" r="3.5" fill="#4f46e5" />
          <circle cx="32" cy="0" r="3.5" fill="#4f46e5" />
        </g>
      );
  }
}

export default function GuideSymbolSvg({
  symbolKey,
  className = '',
  size = 112,
}: {
  symbolKey: string;
  className?: string;
  size?: number;
}) {
  return (
    <svg
      className={`guide-symbol-svg ${className}`.trim()}
      width={size}
      height={Math.round(size * 0.72)}
      viewBox="-54 -36 108 72"
      role="img"
      aria-label={`الرمز الكهربائي القياسي: ${symbolKey}`}
    >
      <GuideSymbolGlyph symbolKey={symbolKey} />
    </svg>
  );
}
