import { exportUnifilarSvgMarkup, type UnifilarBranch, type UnifilarReport } from '../../engine/residential/unifilar';

function branchStatusColor(status: UnifilarBranch['status']): string {
  if (status === 'fault') return '#dc2626';
  if (status === 'warning') return '#d97706';
  return '#16a34a';
}

function downloadSvgBlob(unifilar: UnifilarReport) {
  const markup = exportUnifilarSvgMarkup(unifilar);
  const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `schema-unifilaire-${Date.now()}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function UnifilarDiagramSvg({
  unifilar,
  selectedCompId,
  onSelectComp,
  onEditCircuit,
  onLoadSample,
}: {
  unifilar: UnifilarReport;
  selectedCompId: string | null;
  onSelectComp: (compId: string) => void;
  onEditCircuit: () => void;
  onLoadSample: () => void;
}) {
  if (unifilar.verdict === 'empty') {
    return (
      <div className="res-riser-stage" data-testid="unifilar-diagram-view">
        <div className="res-unifilar-empty" data-testid="unifilar-empty-state">
          <h3>المخطط أحادي الخط وقائمة العتاد (Schéma Unifilaire)</h3>
          <p className="tip">
            لا توجد عناصر على اللوحة حالياً لتوليد المخطط أحادي الخط. ركّب دارة سكنية أو حمّل نموذج شقة F3 قياسية.
          </p>
          <div className="res-unifilar-empty-actions">
            <button type="button" className="pri" onClick={onLoadSample} data-testid="unifilar-load-f3-btn">
              🏢 تحميل شقة F3 قياسية
            </button>
            <button type="button" onClick={onEditCircuit} data-testid="unifilar-back-canvas-btn">
              ✏️ العودة للوحة التركيب
            </button>
          </div>
        </div>
      </div>
    );
  }

  // حساب عرض وتخطيط المجموعات والفروع
  const branchW = 152;
  const groupGap = 28;
  const sidePad = 36;

  const groupLayouts = unifilar.rcdGroups.map((grp) => {
    const colCount = Math.max(1, grp.branches.length);
    const width = colCount * branchW;
    return { grp, width, colCount };
  });

  const totalGroupsWidth =
    groupLayouts.reduce((s, g) => s + g.width, 0) + Math.max(0, groupLayouts.length - 1) * groupGap;
  const svgW = Math.max(760, totalGroupsWidth + sidePad * 2);
  const centerX = svgW / 2;
  const hasUnprotected = unifilar.unprotectedLoads.length > 0;
  const svgH = hasUnprotected ? 556 : 474;

  let cursorX = (svgW - totalGroupsWidth) / 2;
  const positionedGroups = groupLayouts.map((g) => {
    const x0 = cursorX;
    const cx = x0 + g.width / 2;
    cursorX += g.width + groupGap;
    return { ...g, x0, cx };
  });

  const busY = 128;
  const firstGroupCx = positionedGroups[0]?.cx ?? centerX;
  const lastGroupCx = positionedGroups[positionedGroups.length - 1]?.cx ?? centerX;

  return (
    <div className="res-riser-stage" data-testid="unifilar-diagram-view">
      <div className="res-riser-head">
        <div>
          <h3>المخطط أحادي الخط التلقائي (Schéma Unifilaire — NA CEI 60364)</h3>
          <p className="tip">
            توزيع {unifilar.branchCount} دوائر فرعية · لوحة موصى بها{' '}
            <b className="ltr tnum">{unifilar.bom.recommendedEnclosureModules} DIN</b> · طول الأسلاك التقديري{' '}
            <b className="ltr tnum">{unifilar.bom.totalCableMeters.toFixed(1)} m</b>
          </p>
        </div>
        <div className="res-unifilar-head-actions">
          <button
            type="button"
            onClick={() => downloadSvgBlob(unifilar)}
            data-testid="unifilar-download-svg-btn"
          >
            🖼️ تنزيل SVG
          </button>
          <button type="button" className="pri" onClick={onEditCircuit} data-testid="unifilar-edit-canvas-btn">
            ✏️ تعديل على اللوحة
          </button>
        </div>
      </div>

      <div className="res-riser-canvas-wrap">
        <svg
          className="res-unifilar-svg"
          viewBox={`0 0 ${svgW} ${svgH}`}
          role="img"
          aria-label="المخطط الكهربائي أحادي الخط للتركيب السكني"
        >
          {/* تغذية المنبع والقاطع الرئيسي AGCP */}
          <g
            style={unifilar.mainBreaker ? { cursor: 'pointer' } : undefined}
            onClick={() => unifilar.mainBreaker && onSelectComp(unifilar.mainBreaker.id)}
          >
            <rect
              x={centerX - 88}
              y={14}
              width={176}
              height={34}
              rx={8}
              fill="#eff6ff"
              stroke={unifilar.hasSupply ? '#1d4ed8' : '#d97706'}
              strokeWidth={1.6}
            />
            <text x={centerX} y={35} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1e3a8a">
              {unifilar.hasSupply ? 'شبكة 230V~ 50Hz' : '⚠ تغذية غير موصولة'}
            </text>
          </g>

          <line x1={centerX} y1={48} x2={centerX} y2={68} stroke="#0f172a" strokeWidth={2.5} />

          {/* AGCP / قاطع رئيسي */}
          <g
            style={unifilar.mainBreaker ? { cursor: 'pointer' } : undefined}
            onClick={() => unifilar.mainBreaker && onSelectComp(unifilar.mainBreaker.id)}
          >
            <rect
              x={centerX - 66}
              y={68}
              width={132}
              height={40}
              rx={7}
              fill={
                unifilar.mainBreaker && selectedCompId === unifilar.mainBreaker.id ? '#eef2ff' : '#ffffff'
              }
              stroke={
                unifilar.mainBreaker?.trippedBy && unifilar.mainBreaker.trippedBy !== 'none'
                  ? '#dc2626'
                  : unifilar.mainBreaker && selectedCompId === unifilar.mainBreaker.id
                    ? '#4f46e5'
                    : '#0f172a'
              }
              strokeWidth={unifilar.mainBreaker && selectedCompId === unifilar.mainBreaker.id ? 2.4 : 1.6}
            />
            <text x={centerX} y={85} textAnchor="middle" fontSize={11} fontWeight={800} fill="#0f172a">
              {unifilar.mainBreaker ? unifilar.mainBreaker.label : 'توزيع مباشر'}
            </text>
            <text
              x={centerX}
              y={101}
              textAnchor="middle"
              direction="ltr"
              fontSize={10.5}
              fontWeight={700}
              fill="#4f46e5"
            >
              {unifilar.mainBreaker ? `AGCP ${unifilar.mainBreaker.ratingA}A` : 'بدون AGCP'}
            </text>
          </g>

          <line x1={centerX} y1={108} x2={centerX} y2={busY} stroke="#0f172a" strokeWidth={2.5} />

          {/* قضيب التوزيع العلوي نحو المجموعات التفاضلية */}
          {positionedGroups.length > 0 && (
            <line
              x1={Math.min(centerX, firstGroupCx)}
              y1={busY}
              x2={Math.max(centerX, lastGroupCx)}
              y2={busY}
              stroke="#0f172a"
              strokeWidth={3.2}
              strokeLinecap="round"
            />
          )}

          {/* مجموعات التفاضلي DDR وفروعها */}
          {positionedGroups.map(({ grp, x0, cx, width }) => {
            const rcdBoxY = 148;
            const subBusY = 212;
            const mcbY = 236;
            const brStartX = x0 + branchW / 2;
            const brEndX = grp.branches.length > 1 ? x0 + width - branchW / 2 : brStartX;
            const rcdSelected = grp.rcdId !== null && selectedCompId === grp.rcdId;
            const rcdTripped = grp.trippedBy !== 'none' && grp.trippedBy !== 'manual';

            return (
              <g key={grp.id}>
                <line x1={cx} y1={busY} x2={cx} y2={rcdBoxY} stroke="#0f172a" strokeWidth={2.2} />

                {/* كتلة DDR */}
                <g
                  style={grp.rcdId ? { cursor: 'pointer' } : undefined}
                  onClick={() => grp.rcdId && onSelectComp(grp.rcdId)}
                >
                  <rect
                    x={cx - 64}
                    y={rcdBoxY}
                    width={128}
                    height={44}
                    rx={7}
                    fill={rcdSelected ? '#eef2ff' : grp.rcdId ? '#f0fdf4' : '#fef3c7'}
                    stroke={rcdTripped ? '#dc2626' : rcdSelected ? '#4f46e5' : grp.rcdId ? '#16a34a' : '#d97706'}
                    strokeWidth={rcdSelected ? 2.4 : 1.6}
                  />
                  <text x={cx} y={rcdBoxY + 18} textAnchor="middle" fontSize={11} fontWeight={800} fill="#0f172a">
                    {grp.label}
                  </text>
                  <text
                    x={cx}
                    y={rcdBoxY + 34}
                    textAnchor="middle"
                    direction="ltr"
                    fontSize={10}
                    fontWeight={800}
                    fill={grp.sensitivityMa === 30 ? '#15803d' : '#b45309'}
                  >
                    {grp.sensitivityMa ? `${grp.ratingA}A · ΔIn ${grp.sensitivityMa}mA` : '⚠ بدون حماية تفاضلية'}
                  </text>
                </g>

                <line x1={cx} y1={rcdBoxY + 44} x2={cx} y2={subBusY} stroke="#334155" strokeWidth={2.2} />

                {/* قضيب المجموعة نحو القواطع الفرعية */}
                {grp.branches.length > 0 && (
                  <line
                    x1={Math.min(cx, brStartX)}
                    y1={subBusY}
                    x2={Math.max(cx, brEndX)}
                    y2={subBusY}
                    stroke="#334155"
                    strokeWidth={2.8}
                    strokeLinecap="round"
                  />
                )}

                {grp.branches.length === 0 && (
                  <text x={cx} y={subBusY + 26} textAnchor="middle" fontSize={10.5} fill="#64748b">
                    لا توجد دوائر فرعية تحت هذا القاطع
                  </text>
                )}

                {/* الفروع (MCB -> مقطع السلك -> التحكم -> الأحمال) */}
                {grp.branches.map((br, idx) => {
                  const bx = brStartX + idx * branchW;
                  const col = branchStatusColor(br.status);
                  const isSel = selectedCompId === br.mcbId;
                  const ctrlSummary =
                    br.controlChain.length > 0
                      ? br.controlChain.map((k) => k.label).slice(0, 2).join(' + ')
                      : null;

                  return (
                    <g
                      key={br.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSelectComp(br.mcbId)}
                      data-testid={`unifilar-branch-${br.mcbId}`}
                    >
                      <line x1={bx} y1={subBusY} x2={bx} y2={mcbY} stroke={col} strokeWidth={2} />

                      {/* رمز MCB أحادي الخط */}
                      <rect
                        x={bx - 48}
                        y={mcbY}
                        width={96}
                        height={44}
                        rx={7}
                        fill={isSel ? '#eef2ff' : '#ffffff'}
                        stroke={isSel ? '#4f46e5' : col}
                        strokeWidth={isSel ? 2.4 : 1.7}
                      />
                      <text x={bx} y={mcbY + 17} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#0f172a">
                        {br.label}
                      </text>
                      <text
                        x={bx}
                        y={mcbY + 34}
                        textAnchor="middle"
                        direction="ltr"
                        fontSize={10.5}
                        fontWeight={800}
                        fill="#4f46e5"
                      >
                        C{br.ratingA} · 1P+N
                      </text>

                      {/* خط التمديد وعلامة عدد الموصلات 3G... */}
                      <line x1={bx} y1={mcbY + 44} x2={bx} y2={334} stroke={col} strokeWidth={2} />
                      <line x1={bx - 7} y1={298} x2={bx + 7} y2={308} stroke="#475569" strokeWidth={1.6} />
                      <line x1={bx - 7} y1={304} x2={bx + 7} y2={314} stroke="#475569" strokeWidth={1.6} />
                      <text
                        x={bx + 11}
                        y={311}
                        textAnchor="start"
                        direction="ltr"
                        fontSize={9.8}
                        fontWeight={800}
                        fill="#334155"
                      >
                        {br.conductorSpec}
                      </text>

                      {/* بطاقة الدائرة والأحمال */}
                      <rect
                        x={bx - 64}
                        y={334}
                        width={128}
                        height={112}
                        rx={9}
                        fill={br.status === 'fault' ? '#fef2f2' : br.status === 'warning' ? '#fffbeb' : '#f8fafc'}
                        stroke={isSel ? '#4f46e5' : col}
                        strokeWidth={isSel ? 2.2 : 1.4}
                      />
                      <text x={bx} y={354} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#0f172a">
                        {br.roomLabel}
                      </text>
                      <text
                        x={bx}
                        y={372}
                        textAnchor="middle"
                        direction="ltr"
                        fontSize={10}
                        fontWeight={800}
                        fill="#4f46e5"
                      >
                        {br.installedPowerW} W · {br.activeCurrentA.toFixed(2)} A
                      </text>
                      {ctrlSummary && (
                        <text x={bx} y={390} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#0f766e">
                          تحكم: {ctrlSummary}
                        </text>
                      )}
                      {br.loads.length === 0 ? (
                        <text x={bx} y={ctrlSummary ? 412 : 398} textAnchor="middle" fontSize={9.5} fill="#64748b">
                          (فرع احتياطي فارغ)
                        </text>
                      ) : (
                        br.loads.slice(0, 2).map((l, lIdx) => (
                          <text
                            key={l.compId}
                            x={bx}
                            y={(ctrlSummary ? 409 : 394) + lIdx * 16}
                            textAnchor="middle"
                            fontSize={9.5}
                            fontWeight={700}
                            fill={l.active ? '#15803d' : '#334155'}
                          >
                            {l.label} ({l.powerW}W){l.hasEarth ? ' ⏚' : ''}
                          </text>
                        ))
                      )}
                      {br.loads.length > 2 && (
                        <text x={bx} y={438} textAnchor="middle" fontSize={9} fill="#64748b">
                          +{br.loads.length - 2} أحمال أخرى
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* شريط تنبيه للأحمال غير المرتبطة بقاطع فرعي */}
          {hasUnprotected && (
            <g transform={`translate(${sidePad}, 468)`}>
              <rect
                x={0}
                y={0}
                width={svgW - sidePad * 2}
                height={68}
                rx={9}
                fill="#fef2f2"
                stroke="#dc2626"
                strokeDasharray="6 4"
                strokeWidth={1.6}
              />
              <text x={(svgW - sidePad * 2) / 2} y={24} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#991b1b">
                ⚠ أحمال غير موصولة بقاطع فرعي MCB ({unifilar.unprotectedLoads.length}):
              </text>
              <text x={(svgW - sidePad * 2) / 2} y={46} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#7f1d1d">
                {unifilar.unprotectedLoads.map((u) => `${u.label} (${u.powerW}W)`).join(' · ')}
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
