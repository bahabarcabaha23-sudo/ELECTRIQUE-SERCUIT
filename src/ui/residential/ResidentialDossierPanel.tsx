import { useState } from 'react';
import { RES_COMP_ASSETS } from '../../board/residential/residentialAssets';
import {
  exportUnifilarSvgMarkup,
  formatTechnicalDossierText,
} from '../../engine/residential/unifilar';
import { residentialStore } from '../../residentialStore';
import { useResidentialStore } from '../../useResidentialStore';

function downloadTextBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ResidentialDossierPanel() {
  const st = useResidentialStore();
  const [copyNote, setCopyNote] = useState<string | null>(null);
  const uni = st.unifilar;
  const bom = uni.bom;

  const verdictLabel =
    uni.verdict === 'empty'
      ? 'بانتظار التركيب'
      : uni.verdict === 'ok'
        ? 'سليم ومطابق'
        : uni.verdict === 'warning'
          ? 'يستدعي المراجعة'
          : 'أخطاء حرجة';

  const verdictClass =
    uni.verdict === 'ok'
      ? 'compliant'
      : uni.verdict === 'warning'
        ? 'warning'
        : uni.verdict === 'fault'
          ? 'danger'
          : 'warning';

  const allBranches = uni.rcdGroups.flatMap((g) => g.branches);

  const [copyOk, setCopyOk] = useState(true);

  const handleCopyDossier = async () => {
    const txt = formatTechnicalDossierText(uni, st.safety);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(txt);
      } else {
        throw new Error('no-clipboard-api');
      }
      setCopyOk(true);
      setCopyNote('تم نسخ الملف الفني إلى الحافظة بنجاح ✓');
      setTimeout(() => setCopyNote(null), 2600);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = txt;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) {
          setCopyOk(true);
          setCopyNote('تم نسخ الملف الفني إلى الحافظة بنجاح ✓');
          setTimeout(() => setCopyNote(null), 2600);
          return;
        }
      } catch {
        // fallback failed
      }
      setCopyOk(false);
      setCopyNote('تعذّر النسخ التلقائي — استعمل زر تنزيل الملف الفني.');
    }
  };

  const shortRoleLabel: Record<'L' | 'N' | 'PE' | 'SW', string> = {
    L: 'طور',
    N: 'حيادي',
    PE: 'تأريض',
    SW: 'تحكم',
  };

  return (
    <div className="panel-sec res-dossier-sec" data-testid="res-dossier-section">
      <div className="res-monitor-head">
        <div className="sub-head">المخطط الأحادي والجرد</div>
        <span className={`res-verdict ${verdictClass}`} data-testid="dossier-verdict-badge">
          {verdictLabel}
        </span>
      </div>

      {/* مقاسات لوحة التوزيع DIN والقدرة الكلية */}
      <div className="res-telemetry" data-testid="dossier-din-summary">
        <div className="tel-card">
          <span>حجم العلبة الموصى به</span>
          <b className="ltr tnum">{bom.recommendedEnclosureModules || 0} DIN</b>
        </div>
        <div className="tel-card">
          <span>الوحدات المستخدمة</span>
          <b className="tnum">
            <span className="ltr">{bom.totalDinModules} DIN</span> · احتياط{' '}
            <span className="ltr">{bom.reservePct}%</span>
          </b>
        </div>
        <div className="tel-card">
          <span>الاستطاعة المركّبة</span>
          <b className="ltr tnum">{uni.totalInstalledPowerW} W</b>
        </div>
        <div className="tel-card">
          <span>إجمالي الموصلات</span>
          <b className="tnum">
            {bom.totalWires} أسلاك · <span className="ltr">{bom.totalCableMeters.toFixed(1)} m</span>
          </b>
        </div>
      </div>

      {/* الدوائر الفرعية */}
      <div className="res-comm-card" data-testid="dossier-branches-card">
        <div className="res-comm-card-head">
          <b>الدوائر الفرعية ({allBranches.length})</b>
        </div>
        {allBranches.length === 0 ? (
          <small>أضف قاطعاً فرعياً MCB ووصّل الأحمال لعرض الدوائر أحادية الخط.</small>
        ) : (
          <ul className="res-branch-list">
            {allBranches.map((br) => (
              <li key={br.id}>
                <button
                  type="button"
                  className={`res-branch-btn${st.sel.comp === br.mcbId ? ' on' : ''}`}
                  data-testid={`dossier-branch-btn-${br.mcbId}`}
                  onClick={() => residentialStore.select(br.mcbId, null)}
                >
                  <div className="res-branch-top">
                    <b>{br.label}</b>
                    <span className={`res-comm-pill ${br.status === 'ok' ? 'pass' : br.status === 'warning' ? 'warn' : 'fail'}`}>
                      <span className="ltr tnum">
                        C{br.ratingA} · {br.conductorSpec}
                      </span>
                    </span>
                  </div>
                  <div className="res-branch-sub">
                    <span>{br.roomLabel}</span>
                    <span className="ltr tnum">
                      {br.installedPowerW}W ({br.activeCurrentA.toFixed(2)}A)
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* جرد الموصلات (Métré Câbles) */}
      <div className="res-comm-card" data-testid="dossier-cables-card">
        <div className="res-comm-card-head">
          <b>جرد الأسلاك (Métré)</b>
          <span className="ltr tnum">{bom.totalCableMeters.toFixed(1)} m</span>
        </div>
        {bom.cables.length === 0 ? (
          <small>لا توجد موصلات مرسومة بعد.</small>
        ) : (
          <div className="res-room-table-wrap res-comm-audit-scroll">
            <table className="m-table res-dossier-table">
              <thead>
                <tr>
                  <th>الموصل</th>
                  <th>المقطع</th>
                  <th>العدد</th>
                  <th>الطول</th>
                </tr>
              </thead>
              <tbody>
                {bom.cables.map((c) => (
                  <tr key={`${c.role}-${c.gauge}`}>
                    <td className="res-dossier-name-cell">
                      <span
                        className="res-role-dot"
                        style={{ backgroundColor: c.colorHex, display: 'inline-block', marginInlineEnd: 4 }}
                        aria-hidden="true"
                      />
                      <span className="ltr">{c.role}</span> · {shortRoleLabel[c.role]}
                    </td>
                    <td className="ltr tnum">{c.gauge} mm²</td>
                    <td className="ltr tnum">{c.wireCount}</td>
                    <td className="ltr tnum">{c.estMeters.toFixed(1)}m</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* جرد العتاد (BOM) */}
      <div className="res-comm-card" data-testid="dossier-bom-card">
        <div className="res-comm-card-head">
          <b>قائمة العتاد (BOM)</b>
          <span className="ltr tnum">{bom.devices.reduce((s, d) => s + d.count, 0)} قطعة</span>
        </div>
        {bom.devices.length === 0 ? (
          <small>لا توجد تجهيزات على اللوحة بعد.</small>
        ) : (
          <div className="res-room-table-wrap res-comm-audit-scroll">
            <table className="m-table res-dossier-table">
              <thead>
                <tr>
                  <th>التجهيز</th>
                  <th>المعيار</th>
                  <th>×</th>
                  <th>DIN</th>
                </tr>
              </thead>
              <tbody>
                {bom.devices.map((d) => (
                  <tr key={`${d.type}-${d.specLabel}`}>
                    <td className="res-dossier-name-cell">
                      <span className="res-bom-name-wrap">
                        {RES_COMP_ASSETS[d.type] && (
                          <img
                            className="res-bom-thumb"
                            src={RES_COMP_ASSETS[d.type].imageUrl}
                            alt=""
                            draggable={false}
                          />
                        )}
                        <span>{d.name}</span>
                      </span>
                    </td>
                    <td className="ltr tnum">{d.specLabel}</td>
                    <td className="ltr tnum">×{d.count}</td>
                    <td className="ltr tnum">{d.totalDin > 0 ? d.totalDin : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* أزرار التصدير والنسخ */}
      <div className="ex-actions" style={{ marginTop: 8 }}>
        <button type="button" onClick={handleCopyDossier} data-testid="dossier-copy-btn">
          📋 نسخ الملف الفني
        </button>
        <button
          type="button"
          disabled={uni.verdict === 'empty'}
          onClick={() =>
            downloadTextBlob(
              formatTechnicalDossierText(uni, st.safety),
              `dossier-technique-${Date.now()}.txt`,
              'text/plain;charset=utf-8',
            )
          }
          data-testid="dossier-download-txt-btn"
        >
          📄 تنزيل (.txt)
        </button>
        <button
          type="button"
          disabled={uni.verdict === 'empty'}
          onClick={() =>
            downloadTextBlob(
              exportUnifilarSvgMarkup(uni),
              `schema-unifilaire-${Date.now()}.svg`,
              'image/svg+xml;charset=utf-8',
            )
          }
          data-testid="dossier-download-svg-btn"
        >
          🖼️ مخطط (.svg)
        </button>
      </div>
      {copyNote && (
        <p className={`tip ${copyOk ? 'res-cell-ok' : 'res-err-txt'}`} style={{ marginTop: 6 }} data-testid="dossier-copy-note">
          {copyNote}
        </p>
      )}
    </div>
  );
}
