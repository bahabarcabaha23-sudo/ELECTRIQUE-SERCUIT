import { useRef, useState } from 'react';
import { exportProjectJson } from '../../engine/residential/commissioning';
import { residentialStore } from '../../residentialStore';
import { useResidentialStore } from '../../useResidentialStore';

export default function ResidentialCommissioningPanel({
  onFit,
}: {
  onFit: () => void;
}) {
  const st = useResidentialStore();
  const [projName, setProjName] = useState('مشروع تركيب سكني جديد');
  const [wireAuditOpen, setWireAuditOpen] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const comm = st.commissioning;
  const verdictClass =
    comm.overallStatus === 'ready'
      ? 'compliant'
      : comm.overallStatus === 'failed'
        ? 'danger'
        : 'warning';
  const verdictLabel =
    comm.overallStatus === 'ready'
      ? 'جاهز للتشغيل'
      : comm.overallStatus === 'failed'
        ? 'فشل الفحص الميداني'
        : 'قيد الاستكمال';

  const handleSave = () => {
    residentialStore.saveCurrentProject(projName);
    setImportMsg('✓ تم حفظ المشروع السكني في المكتبة المحلية.');
    setTimeout(() => setImportMsg(null), 2500);
  };

  const handleDownloadJson = (projectId: string) => {
    const p = st.savedProjects.find((item) => item.id === projectId);
    if (!p) return;
    const json = exportProjectJson(p);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.name.replace(/[^\w\u0600-\u06FF-]+/g, '_')}.res.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const loaded = residentialStore.importProjectFromJson(text);
      if (loaded) {
        setImportMsg(`✓ تم استيراد «${loaded.name}» بنجاح.`);
        requestAnimationFrame(() => onFit());
      } else {
        setImportMsg('⚠ صيغة الملف غير صالحة لمشروع تركيب سكني.');
      }
    } catch {
      setImportMsg('⚠ تعذر قراءة الملف المختار.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="panel-sec res-comm-sec" data-testid="res-commissioning-section">
      <div className="res-monitor-head">
        <div className="sub-head">الفحص الميداني (NA CEI 60364-6)</div>
        <span className={`res-verdict ${verdictClass}`} data-testid="comm-verdict-badge">
          {verdictLabel} · <span className="tnum ltr">{comm.readyPct}%</span>
        </span>
      </div>

      <p className="tip">{comm.summaryText}</p>

      {st.comps.length === 0 ? (
        <div className="ac" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="pri full-btn"
            onClick={() => {
              residentialStore.loadStarterSample();
              requestAnimationFrame(() => onFit());
            }}
          >
            ⚡ تحميل دارة نموذجية للفحص
          </button>
        </div>
      ) : (
        <>
          {/* 1) اختبار مقاومة العزل 500V DC */}
          <div className="res-comm-card" data-testid="comm-insulation-card">
            <div className="res-comm-card-head">
              <b>1. مقاومة العزل (Megger 500V DC)</b>
              <span className={`res-comm-pill ${comm.insulation.status}`}>
                {comm.insulation.status === 'pass' ? (
                  <>نجح (<span className="tnum ltr">≥ 0.5 MΩ</span>)</>
                ) : (
                  <>فشل (<span className="tnum ltr">&lt; 0.5 MΩ</span>)</>
                )}
              </span>
            </div>
            <div className="res-comm-metrics ltr tnum">
              <span>L-N: {comm.insulation.rLN_MOhm} MΩ</span>
              <span>L-PE: {comm.insulation.rLPE_MOhm} MΩ</span>
              <span>N-PE: {comm.insulation.rNPE_MOhm} MΩ</span>
            </div>
            <small>{comm.insulation.detail}</small>
          </div>

          {/* 2) اختبار زر التفاضلي DDR 30mA */}
          <div className="res-comm-card" data-testid="comm-ddr-card">
            <div className="res-comm-card-head">
              <b>2. اختبار زر التفاضلي (DDR Test)</b>
              {st.testedRcdIds.length > 0 && (
                <button
                  type="button"
                  className="res-mini-link"
                  onClick={() => residentialStore.resetCommissioningTests()}
                >
                  تصفير
                </button>
              )}
            </div>
            {comm.ddrTests.length === 0 ? (
              <small className="res-err-txt">⚠ لا يوجد قاطع تفاضلي (DDR) في التركيب.</small>
            ) : (
              <div className="res-ddr-list">
                {comm.ddrTests.map((d) => (
                  <div key={d.rcdId} className="res-ddr-row">
                    <div className="res-ddr-meta">
                      <b>{d.label} ({d.sensitivityMa}mA)</b>
                      <small>{d.detail}</small>
                    </div>
                    <button
                      type="button"
                      className={d.status === 'pass' ? 'on' : 'pri'}
                      data-testid={`test-ddr-btn-${d.rcdId}`}
                      onClick={() => residentialStore.testRcdTrip(d.rcdId)}
                    >
                      {d.tripTimeMs !== null ? `✓ ${d.tripTimeMs}ms` : '⚡ اختبار Test'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3) استمرارية التأريض R_PE + فحص التوتر VAT */}
          <div className="sub-head" style={{ marginTop: 10 }}>
            3. استمرارية PE وفحص التوتر (VAT)
          </div>
          {comm.vatReadings.length === 0 ? (
            <p className="tip">أضف مصباحاً أو مأخذاً لقياس استمرارية التأريض وتوتر L-N / L-PE.</p>
          ) : (
            <div className="res-room-table-wrap" data-testid="comm-vat-table">
              <table className="m-table">
                <thead>
                  <tr>
                    <th>النقطة</th>
                    <th>R_PE</th>
                    <th>L-N</th>
                    <th>L-PE</th>
                  </tr>
                </thead>
                <tbody>
                  {comm.vatReadings.map((v) => {
                    const pe = comm.earthContinuity.find((e) => e.compId === v.compId);
                    return (
                      <tr key={v.compId}>
                        <td className="res-room-cell">{v.label}</td>
                        <td className={`tnum ltr ${pe?.status === 'fail' ? 'res-cell-fail' : 'res-cell-ok'}`}>
                          {pe?.resistanceOhm !== null && pe?.resistanceOhm !== undefined
                            ? `${pe.resistanceOhm.toFixed(2)}Ω`
                            : 'OL ⚠'}
                        </td>
                        <td className="tnum ltr">{v.vLN}V</td>
                        <td className={`tnum ltr ${v.status === 'fail' ? 'res-cell-fail' : ''}`}>
                          {v.vLPE}V
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* 4) تدقيق التحميل الحراري للموصلات */}
          <div className="ex-steps" style={{ marginTop: 10 }}>
            <button
              type="button"
              className="res-steps-toggle"
              aria-expanded={wireAuditOpen}
              data-testid="comm-wire-audit-toggle"
              onClick={() => setWireAuditOpen((v) => !v)}
            >
              <span>{wireAuditOpen ? '▾' : '▸'} 4. التحميل الحراري للموصلات ({comm.wireAudits.length})</span>
            </button>
            {wireAuditOpen && comm.wireAudits.length > 0 && (
              <div className="res-room-table-wrap res-comm-audit-scroll" data-testid="comm-wire-audit-table">
                <table className="m-table">
                  <thead>
                    <tr>
                      <th>الدور</th>
                      <th>المقطع</th>
                      <th>التحميل</th>
                      <th>ΔU%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comm.wireAudits.map((wa) => (
                      <tr key={wa.wireId}>
                        <td className="ltr">{wa.roleLabel}</td>
                        <td className="tnum ltr">{wa.gauge}mm²</td>
                        <td className={`tnum ltr ${wa.status === 'fail' ? 'res-cell-fail' : ''}`}>
                          {wa.currentA.toFixed(1)}/{wa.maxAmpacityA}A ({wa.utilizationPct}%)
                        </td>
                        <td className="tnum ltr">{wa.voltageDropPct.toFixed(2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* مكتبة المشاريع السكنية المستقلة */}
      <div className="sub-head" style={{ marginTop: 12 }}>
        مكتبة المشاريع السكنية المستقلة
      </div>
      <div className="res-proj-save-row">
        <input
          type="text"
          value={projName}
          maxLength={32}
          aria-label="اسم المشروع السكني"
          data-testid="res-project-name-input"
          onChange={(e) => setProjName(e.target.value)}
        />
        <button
          type="button"
          className="pri"
          disabled={st.comps.length === 0}
          data-testid="res-project-save-btn"
          onClick={handleSave}
        >
          💾 حفظ
        </button>
      </div>
      <div className="ac" style={{ marginTop: 6 }}>
        <button
          type="button"
          className="full-btn"
          onClick={() => fileRef.current?.click()}
        >
          📂 استيراد مشروع (.res.json)
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.res.json"
          style={{ display: 'none' }}
          onChange={handleImportFile}
        />
      </div>

      {importMsg && (
        <div className="st mi" style={{ marginTop: 6 }}>
          {importMsg}
        </div>
      )}

      {st.savedProjects.length > 0 ? (
        <ul className="res-proj-list" data-testid="res-saved-projects-list">
          {st.savedProjects.map((proj) => (
            <li key={proj.id} className="res-proj-item">
              <div className="res-proj-meta">
                <b>{proj.name}</b>
                <small className="tnum">{proj.compCount} عنصر · {proj.wireCount} موصل</small>
              </div>
              <div className="res-proj-btns">
                <button
                  type="button"
                  data-testid={`load-proj-${proj.id}`}
                  onClick={() => {
                    residentialStore.loadSavedProject(proj.id);
                    requestAnimationFrame(() => onFit());
                  }}
                >
                  فتح
                </button>
                <button
                  type="button"
                  title="تصدير JSON"
                  onClick={() => handleDownloadJson(proj.id)}
                >
                  ⬇
                </button>
                <button
                  type="button"
                  className="danger"
                  title="حذف المشروع"
                  data-testid={`del-proj-${proj.id}`}
                  onClick={() => residentialStore.deleteSavedProject(proj.id)}
                >
                  🗑
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tip" style={{ marginTop: 6 }}>
          احفظ مخططات الشقق أو التمديدات المخصصة هنا لإعادة فتحها أو تصديرها دون التأثير على مشاريع المختبر الرئيسية.
        </p>
      )}
    </div>
  );
}
