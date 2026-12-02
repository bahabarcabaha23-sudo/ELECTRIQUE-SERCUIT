import type {
  BuildingRiserAnalysis,
  BuildingRiserConfig,
} from '../../engine/residential/building';
import type { SafetyEvaluation } from '../../engine/residential/safetyRules';

export default function BuildingRiserSvg({
  config,
  riser,
  safety,
  onEditApartment,
}: {
  config: BuildingRiserConfig;
  riser: BuildingRiserAnalysis;
  safety: SafetyEvaluation;
  onEditApartment: () => void;
}) {
  const floors = riser.floorsList;
  const rowH = 74;
  const topPad = 48;
  const bottomPad = 128;
  const svgH = Math.max(460, topPad + floors.length * rowH + bottomPad);
  const riserX = 165;
  const loadPct = Math.min(100, Math.round((riser.designCurrentA / config.buildingMainBreakerA) * 100));
  const mainOverloaded = riser.designCurrentA > config.buildingMainBreakerA;

  return (
    <div className="res-riser-stage" data-testid="building-riser-view">
      <div className="res-riser-head">
        <div>
          <h3>مخطط العمود الصاعد للعمارة (Colonne Montante & Sélectivité)</h3>
          <p className="tip">
            مزامنة حية لحمل الشقة قيد التصميم مع شبكة العمارة ({riser.totalApartments} شقة · معامل التزامن{' '}
            <span className="ltr tnum">ks={riser.diversityFactorKs.toFixed(2)}</span>)
          </p>
        </div>
        <button type="button" className="pri" onClick={onEditApartment} data-testid="riser-edit-apt-btn">
          🗺️ فتح مخطط الشقة التفاعلي
        </button>
      </div>

      <div className="res-riser-canvas-wrap">
        <svg
          className="res-riser-svg"
          viewBox={`0 0 860 ${svgH}`}
          role="img"
          aria-label="مخطط العمود الصاعد الكهربائي للعمارة"
        >
          {/* العمود الصاعد الرئيسي */}
          <line
            x1={riserX}
            y1={topPad + 20}
            x2={riserX}
            y2={svgH - 96}
            stroke="#b91c1c"
            strokeWidth={7}
            strokeLinecap="round"
          />
          <line
            x1={riserX + 12}
            y1={topPad + 20}
            x2={riserX + 12}
            y2={svgH - 96}
            stroke="#2563eb"
            strokeWidth={5}
            strokeLinecap="round"
          />
          <line
            x1={riserX + 24}
            y1={topPad + 20}
            x2={riserX + 24}
            y2={svgH - 96}
            stroke="#16a34a"
            strokeWidth={4}
            strokeDasharray="8 5"
            strokeLinecap="round"
          />

          {/* بطاقة خصائص العمود الصاعد */}
          <g transform="translate(20, 44)">
            <rect x={0} y={0} width={120} height={116} rx={10} fill="#ffffff" stroke="#cbd5e1" strokeWidth={1.5} />
            <text x={60} y={22} textAnchor="middle" fontSize={12} fontWeight={800} fill="#0f172a">
              العمود الصاعد
            </text>
            <text x={60} y={44} textAnchor="middle" direction="ltr" fontSize={13} fontWeight={800} fill="#4f46e5">
              {riser.recommendedRiserGaugeMm2} mm² Cu
            </text>
            <text x={60} y={64} textAnchor="middle" direction="ltr" fontSize={11} fontWeight={700} fill="#334155">
              I_B = {riser.designCurrentA.toFixed(1)} A
            </text>
            <text
              x={60}
              y={84}
              textAnchor="middle"
              direction="ltr"
              fontSize={11}
              fontWeight={800}
              fill={riser.voltageDropPct > 2 ? '#dc2626' : '#16a34a'}
            >
              ΔU = {riser.voltageDropPct.toFixed(2)}%
            </text>
            <text x={60} y={102} textAnchor="middle" direction="ltr" fontSize={10} fontWeight={700} fill="#64748b">
              L = {config.riserLengthM}m · ks={riser.diversityFactorKs.toFixed(2)}
            </text>
          </g>

          {/* الطوابق والشقق */}
          {floors.map((fl, idx) => {
            const cy = topPad + idx * rowH + 34;
            return (
              <g key={fl.floor}>
                {/* صندوق التفرع الطابقي */}
                <line x1={riserX} y1={cy} x2={245} y2={cy} stroke="#475569" strokeWidth={2.5} />
                <rect x={riserX - 10} y={cy - 10} width={44} height={20} rx={5} fill="#0f172a" />
                <text x={riserX + 12} y={cy + 4} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#ffffff">
                  ط{fl.floor}
                </text>

                {/* حاوية الطابق */}
                <rect
                  x={245}
                  y={cy - 28}
                  width={595}
                  height={58}
                  rx={10}
                  fill="#ffffff"
                  stroke="#e2e8f0"
                  strokeWidth={1.4}
                />
                <text x={295} y={cy - 9} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#334155">
                  الطابق {fl.floor}
                </text>
                <text x={295} y={cy + 12} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#64748b">
                  فرع {riser.recommendedTapGaugeMm2}mm²
                </text>

                {/* بطاقات الشقق داخل الطابق */}
                {fl.apartments.map((apt, uIdx) => {
                  const boxW = Math.min(138, Math.floor(485 / fl.apartments.length) - 8);
                  const bx = 346 + uIdx * (boxW + 8);
                  const by = cy - 22;
                  const strokeCol = apt.isActiveDesign
                    ? safety.verdict === 'danger' || apt.overloaded
                      ? '#dc2626'
                      : '#4f46e5'
                    : apt.overloaded
                      ? '#dc2626'
                      : '#cbd5e1';
                  const fillCol = apt.isActiveDesign
                    ? safety.verdict === 'danger'
                      ? '#fef2f2'
                      : '#eef2ff'
                    : '#f8fafc';
                  return (
                    <g
                      key={apt.id}
                      style={apt.isActiveDesign ? { cursor: 'pointer' } : undefined}
                      onClick={apt.isActiveDesign ? onEditApartment : undefined}
                    >
                      <rect
                        x={bx}
                        y={by}
                        width={boxW}
                        height={46}
                        rx={8}
                        fill={fillCol}
                        stroke={strokeCol}
                        strokeWidth={apt.isActiveDesign ? 2 : 1.2}
                      />
                      <text
                        x={bx + boxW / 2}
                        y={by + 16}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontWeight={800}
                        fill={apt.isActiveDesign ? '#312e81' : '#0f172a'}
                      >
                        {apt.isActiveDesign ? `★ شقة ${fl.floor}.${uIdx + 1} (الحية)` : apt.label}
                      </text>
                      <text
                        x={bx + boxW / 2}
                        y={by + 34}
                        textAnchor="middle"
                        direction="ltr"
                        fontSize={10}
                        fontWeight={700}
                        fill={apt.overloaded ? '#dc2626' : '#475569'}
                      >
                        {(apt.powerW / 1000).toFixed(2)}kW · {apt.currentA.toFixed(1)}/{apt.contractA}A
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* لوحة القاطع الرئيسي للعمارة والخدمات المشتركة والتأريض الجماعي */}
          <g transform={`translate(24, ${svgH - 90})`}>
            <rect
              x={0}
              y={0}
              width={320}
              height={74}
              rx={10}
              fill={mainOverloaded ? '#fef2f2' : '#ffffff'}
              stroke={mainOverloaded ? '#dc2626' : '#0f172a'}
              strokeWidth={1.8}
            />
            <text x={160} y={20} textAnchor="middle" fontSize={12} fontWeight={800} fill="#0f172a">
              لوحة TGBT — القاطع الرئيسي للعمارة
            </text>
            <text x={160} y={39} textAnchor="middle" fontSize={11} fontWeight={800} fill={mainOverloaded ? '#dc2626' : '#4f46e5'}>
              <tspan direction="ltr">AGCP {config.buildingMainBreakerA}A · DDR {config.buildingRcdMa}mA (S)</tspan> · التحميل {loadPct}%
            </text>
            <rect x={24} y={50} width={272} height={10} rx={5} fill="#e2e8f0" />
            <rect
              x={24}
              y={50}
              width={Math.max(8, Math.round((272 * loadPct) / 100))}
              height={10}
              rx={5}
              fill={mainOverloaded ? '#dc2626' : loadPct > 85 ? '#d97706' : '#16a34a'}
            />
          </g>

          <g transform={`translate(370, ${svgH - 90})`}>
            <rect x={0} y={0} width={250} height={74} rx={10} fill="#ffffff" stroke="#cbd5e1" strokeWidth={1.5} />
            <text x={125} y={22} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#0f172a">
              الخدمات المشتركة (إنارة/مصعد)
            </text>
            <text x={125} y={42} textAnchor="middle" direction="ltr" fontSize={12} fontWeight={800} fill="#0284c7">
              {config.commonServicesW} W ({(config.commonServicesW / 230).toFixed(1)} A)
            </text>
            <text x={125} y={60} textAnchor="middle" fontSize={10} fontWeight={700} fill="#64748b">
              حماية مستقلة عن الشقق السكنية
            </text>
          </g>

          <g transform={`translate(640, ${svgH - 90})`}>
            <rect x={0} y={0} width={200} height={74} rx={10} fill="#f0fdf4" stroke="#16a34a" strokeWidth={1.5} />
            <text x={100} y={24} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#166534">
              المأخذ الأرضي للعمارة (TT)
            </text>
            <text x={100} y={44} textAnchor="middle" fontSize={11} fontWeight={700} fill="#15803d">
              قضيب PE الرئيسي + ربط متساوي الجهد
            </text>
            <text x={100} y={61} textAnchor="middle" direction="ltr" fontSize={10} fontWeight={700} fill="#166534">
              L-N-PE · 230V AC · 50Hz
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
