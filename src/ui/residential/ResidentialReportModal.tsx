import { useState } from 'react';
import {
  formatReportAsText,
  type ResCompetencyReport,
} from '../../engine/residential/exam';

export default function ResidentialReportModal({
  report,
  onClose,
  onNewExam,
}: {
  report: ResCompetencyReport;
  onClose: () => void;
  onNewExam: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      const txt = formatReportAsText(report);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(txt);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // تجاهل قيود الحافظة في البيئة المعزولة
    }
  };

  const handleDownloadTxt = () => {
    const txt = formatReportAsText(report);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `residential-report-${report.generatedAtIso.slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const { examSummary } = report;

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="التقرير الختامي للكفاءة السكنية" data-testid="res-report-modal">
      <div className="dlg res-report-dlg">
        <div className="res-report-header">
          <div>
            <h3>🎓 التقرير الختامي — التركيبات الكهربائية السكنية</h3>
            <p className="tip">ملخص الإنجاز العملي والتدقيق المعياري (<span className="ltr">NA CEI 60364 / NA 10118</span>)</p>
          </div>
          <span className={`res-score-tag ${examSummary.passed ? 'compliant' : 'warning'} tnum`}>
            {examSummary.scoreOutOf20}/{examSummary.maxScore}
          </span>
        </div>

        <div className="res-report-kpis">
          <div className="res-kpi-card">
            <span>نتيجة الاختبار العملي</span>
            <b className="tnum ltr">{examSummary.scoreOutOf20} / {examSummary.maxScore}</b>
            <small>{examSummary.gradeLabel}</small>
          </div>
          <div className="res-kpi-card">
            <span>إتقان الدروس المتدرجة</span>
            <b className="tnum ltr">{report.completedLessonsCount} / {report.totalLessonsCount}</b>
            <small>{report.completedLessonsCount === report.totalLessonsCount ? 'مكتمل بالكامل ✓' : 'قيد التقدم'}</small>
          </div>
          <div className="res-kpi-card">
            <span>جاهزية العمود الصاعد</span>
            <b className="tnum ltr">{report.riserSummary.recommendedGaugeMm2}mm² · ΔU {report.riserSummary.voltageDropPct.toFixed(2)}%</b>
            <small>{report.riserSummary.totalApartments} شقق ({report.riserSummary.verdict === 'compliant' ? 'متناسق' : 'يحتاج مراجعة'})</small>
          </div>
        </div>

        <h4>تفاصيل مهام الاختبار العملي</h4>
        <div className="res-report-tasks">
          {examSummary.submissions.map((sub) => (
            <div key={sub.taskId} className={`res-report-task ${sub.passed ? 'ok' : 'pending'}`}>
              <div className="res-report-task-head">
                <b>{sub.title}</b>
                <span className="tnum ltr">{sub.pointsEarned}/{sub.maxPoints}</span>
              </div>
              <p className="tip">{sub.feedback}</p>
              {sub.criteria.length > 0 && (
                <ul className="res-report-criteria">
                  {sub.criteria.map((c) => (
                    <li key={c.id} className={c.ok ? 'ok' : ''}>
                      <span>{c.ok ? '✓' : '✗'} {c.label}</span>
                      <span className="tnum ltr">{c.points}/{c.maxPoints}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>

        {report.masteredStandards.length > 0 && (
          <>
            <h4>المعايير والكفاءات المكتسبة</h4>
            <ul className="res-report-list">
              {report.masteredStandards.map((std) => (
                <li key={std}>✓ {std}</li>
              ))}
            </ul>
          </>
        )}

        <h4>التوصيات التعليمية</h4>
        <ul className="res-report-list">
          {report.recommendations.map((rec, i) => (
            <li key={i}>• {rec}</li>
          ))}
        </ul>

        <div className="ac" style={{ marginTop: 12 }}>
          <button type="button" onClick={handleCopy} data-testid="report-copy-btn">
            {copied ? '✓ تم نسخ التقرير' : '📋 نسخ التقرير'}
          </button>
          <button type="button" onClick={handleDownloadTxt} data-testid="report-download-btn">
            💾 تصدير نصي (.txt)
          </button>
          <button type="button" onClick={onNewExam} data-testid="report-new-exam-btn">
            ↺ محاولة اختبار جديدة
          </button>
          <button type="button" className="pri" onClick={onClose} data-testid="report-close-btn">
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
