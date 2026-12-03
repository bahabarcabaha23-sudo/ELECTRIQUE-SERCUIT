import { useEffect, useMemo, useRef, useState } from 'react';
import GuideCircuitDiagramSvg from '../../education/GuideCircuitDiagramSvg';
import { getGuideEntriesByDomain, getGuideEntry } from '../../education/guideRegistry';
import GuideSymbolSvg from '../../education/GuideSymbolSvg';
import type { GuideDomain, GuideOpenRequest } from '../../education/types';

interface Props {
  req: GuideOpenRequest;
  onClose: () => void;
  onReturnToComponent: (req: GuideOpenRequest) => void;
  onSelectEntry?: (next: GuideOpenRequest) => void;
}

interface WinRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const SECTIONS = [
  { id: 'sec-def', label: '1. التعريف' },
  { id: 'sec-purpose', label: '2. الغرض' },
  { id: 'sec-principle', label: '3. مبدأ العمل' },
  { id: 'sec-wiring', label: '4. التوصيل والأقطاب' },
  { id: 'sec-example', label: '5. مثال الدارة' },
  { id: 'sec-specs', label: '6. المواصفات' },
  { id: 'sec-safety', label: '7. الأخطاء والسلامة' },
] as const;

function computeInitialRect(): WinRect {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const w = Math.min(780, Math.max(360, vw - 48));
  const h = Math.min(640, Math.max(380, vh - 72));
  const x = Math.max(16, Math.round((vw - w) / 2));
  const y = Math.max(46, Math.round((vh - h) / 2));
  return { x, y, w, h };
}

export default function ComponentGuideWindow({
  req,
  onClose,
  onReturnToComponent,
  onSelectEntry,
}: Props) {
  const [activeDomain, setActiveDomain] = useState<GuideDomain>(req.domain);
  const [activeCompId, setActiveCompId] = useState<string>(req.componentId);

  useEffect(() => {
    setActiveDomain(req.domain);
    setActiveCompId(req.componentId);
  }, [req.domain, req.componentId]);

  const entry = useMemo(
    () => getGuideEntry(activeDomain, activeCompId),
    [activeDomain, activeCompId],
  );
  const resEntries = useMemo(() => getGuideEntriesByDomain('residential'), []);
  const labEntries = useMemo(() => getGuideEntriesByDomain('lab'), []);

  const [rect, setRect] = useState<WinRect>(computeInitialRect);
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [zoomPct, setZoomPct] = useState(100);
  const [darkTheme, setDarkTheme] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches,
  );
  const [showTechSpecs, setShowTechSpecs] = useState(true);
  const [symbolSpotlight, setSymbolSpotlight] = useState(false);
  const [lightbox, setLightbox] = useState<null | 'photo' | 'circuit' | 'symbol'>(null);

  const bodyRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<{
    kind: 'drag' | 'resize';
    dir?: ResizeDir;
    startX: number;
    startY: number;
    orig: WinRect;
  } | null>(null);

  // إبقاء النافذة داخل حدود الشاشة عند تغيير حجم المتصفح
  useEffect(() => {
    const onResize = () => {
      setRect((r) => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const w = Math.min(r.w, Math.max(320, vw - 20));
        const h = Math.min(r.h, Math.max(300, vh - 20));
        const x = Math.min(Math.max(8, r.x), Math.max(8, vw - w - 8));
        const y = Math.min(Math.max(8, r.y), Math.max(8, vh - h - 8));
        return { x, y, w, h };
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // إدارة السحب وتغيير الحجم من الحواف
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const it = interactionRef.current;
      if (!it) return;
      const dx = e.clientX - it.startX;
      const dy = e.clientY - it.startY;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const minW = Math.min(380, vw - 20);
      const minH = Math.min(360, vh - 20);

      if (it.kind === 'drag') {
        const nextX = Math.min(Math.max(8, it.orig.x + dx), Math.max(8, vw - it.orig.w - 8));
        const nextY = Math.min(Math.max(8, it.orig.y + dy), Math.max(8, vh - 46));
        setRect({ ...it.orig, x: nextX, y: nextY });
        return;
      }

      const dir = it.dir!;
      let { x, y, w, h } = it.orig;
      if (dir.includes('e')) {
        w = Math.min(vw - x - 8, Math.max(minW, it.orig.w + dx));
      }
      if (dir.includes('s')) {
        h = Math.min(vh - y - 8, Math.max(minH, it.orig.h + dy));
      }
      if (dir.includes('w')) {
        const maxLeft = it.orig.x + it.orig.w - minW;
        const nextX = Math.max(8, Math.min(maxLeft, it.orig.x + dx));
        w = it.orig.w + (it.orig.x - nextX);
        x = nextX;
      }
      if (dir.includes('n')) {
        const maxTop = it.orig.y + it.orig.h - minH;
        const nextY = Math.max(8, Math.min(maxTop, it.orig.y + dy));
        h = it.orig.h + (it.orig.y - nextY);
        y = nextY;
      }
      setRect({ x, y, w, h });
    };

    const onUp = () => {
      interactionRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  // التمرير للأعلى عند فتح عنصر جديد
  useEffect(() => {
    setMinimized(false);
    setLightbox(null);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [req.domain, req.componentId]);

  const startDrag = (e: React.PointerEvent) => {
    if (maximized) return;
    if ((e.target as HTMLElement).closest('button, select, input')) return;
    e.preventDefault();
    interactionRef.current = {
      kind: 'drag',
      startX: e.clientX,
      startY: e.clientY,
      orig: rect,
    };
  };

  const startResize = (dir: ResizeDir) => (e: React.PointerEvent) => {
    if (maximized) return;
    e.preventDefault();
    e.stopPropagation();
    interactionRef.current = {
      kind: 'resize',
      dir,
      startX: e.clientX,
      startY: e.clientY,
      orig: rect,
    };
  };

  const jumpToSection = (sectionId: string) => {
    const container = bodyRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`#${sectionId}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (!entry) return null;

  if (minimized) {
    return (
      <div
        className={`guide-win-min${darkTheme ? ' dark' : ''}`}
        data-testid="component-guide-minimized"
        role="region"
        aria-label="شريط نافذة شرح العنصر المصغر"
      >
        <img src={entry.image} alt={entry.componentNameAr} className="guide-min-thumb" draggable={false} />
        <div className="guide-min-meta">
          <b>📘 {entry.componentNameAr}</b>
          <small className="ltr">{entry.componentNameEn}</small>
        </div>
        <button
          type="button"
          className="guide-win-btn"
          data-testid="guide-restore-btn"
          title="استعادة نافذة الشرح"
          onClick={() => setMinimized(false)}
        >
          ▢ استعادة
        </button>
        <button
          type="button"
          className="guide-win-btn close"
          title="إغلاق"
          onClick={onClose}
        >
          ✕
        </button>
      </div>
    );
  }

  const windowStyle = maximized
    ? { left: 10, top: 10, width: 'calc(100vw - 20px)', height: 'calc(100vh - 20px)' }
    : { left: rect.x, top: rect.y, width: rect.w, height: rect.h };

  const currentSelectValue = `${entry.domain}::${entry.componentId}`;

  return (
    <section
      className={`guide-win${maximized ? ' max' : ''}${darkTheme ? ' dark' : ''}`}
      style={windowStyle}
      role="dialog"
      aria-modal="false"
      aria-label={`شرح العنصر الكهربائي - ${entry.componentNameAr}`}
      data-testid="component-guide-window"
      data-comp-id={entry.componentId}
      data-domain={entry.domain}
    >
      {/* مقابض تغيير الحجم من جميع الحواف والزوايا */}
      {!maximized && (
        <>
          <div className="guide-resize guide-resize-n" onPointerDown={startResize('n')} />
          <div className="guide-resize guide-resize-s" onPointerDown={startResize('s')} />
          <div className="guide-resize guide-resize-e" onPointerDown={startResize('e')} />
          <div className="guide-resize guide-resize-w" onPointerDown={startResize('w')} />
          <div className="guide-resize guide-resize-ne" onPointerDown={startResize('ne')} />
          <div className="guide-resize guide-resize-nw" onPointerDown={startResize('nw')} />
          <div className="guide-resize guide-resize-se" onPointerDown={startResize('se')} />
          <div className="guide-resize guide-resize-sw" onPointerDown={startResize('sw')} />
        </>
      )}

      {/* شريط العنوان القابل للسحب */}
      <header className="guide-head" onPointerDown={startDrag}>
        <div className="guide-title-wrap">
          <span className="guide-badge-ico" aria-hidden="true">📘</span>
          <div className="guide-title-texts">
            <h2 className="guide-win-title">
              شرح العنصر الكهربائي <span className="ltr">| Electrical Component Guide</span>
            </h2>
            <div className="guide-win-sub">
              <b>{entry.componentNameAr}</b>
              <span className="guide-dot">•</span>
              <span className="ltr">{entry.componentNameEn}</span>
            </div>
          </div>
        </div>

        <div className="guide-win-ctrls">
          <button
            type="button"
            className="guide-win-btn"
            title="تصغير المحتوى"
            aria-label="تصغير النص والمخططات"
            onClick={() => setZoomPct((z) => Math.max(85, z - 10))}
          >
            A−
          </button>
          <button
            type="button"
            className="guide-win-btn tnum ltr"
            title="إعادة الحجم الافتراضي 100%"
            onClick={() => setZoomPct(100)}
          >
            {zoomPct}%
          </button>
          <button
            type="button"
            className="guide-win-btn"
            title="تكبير المحتوى"
            aria-label="تكبير النص والمخططات"
            onClick={() => setZoomPct((z) => Math.min(135, z + 10))}
          >
            A+
          </button>

          <span className="guide-ctrl-sep" aria-hidden="true" />

          <button
            type="button"
            className="guide-win-btn"
            data-testid="guide-theme-toggle"
            title={darkTheme ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            onClick={() => setDarkTheme((d) => !d)}
          >
            {darkTheme ? '☀️ فاتح' : '🌙 داكن'}
          </button>

          <button
            type="button"
            className="guide-win-btn"
            data-testid="guide-minimize-btn"
            title="تصغير إلى الشريط السفلي"
            aria-label="تصغير نافذة الشرح"
            onClick={() => setMinimized(true)}
          >
            —
          </button>
          <button
            type="button"
            className="guide-win-btn"
            data-testid="guide-maximize-btn"
            title={maximized ? 'استعادة الحجم' : 'تكبير لملء الشاشة'}
            aria-label={maximized ? 'استعادة حجم النافذة' : 'تكبير نافذة الشرح'}
            onClick={() => setMaximized((m) => !m)}
          >
            {maximized ? '❐' : '⛶'}
          </button>
          <button
            type="button"
            className="guide-win-btn close"
            data-testid="guide-close-btn"
            title="إغلاق نافذة الشرح"
            aria-label="إغلاق نافذة الشرح"
            onClick={onClose}
          >
            ✕
          </button>
        </div>
      </header>

      {/* شريط الأدوات السريع والتبديل بين العناصر */}
      <div className="guide-toolbar">
        <div className="guide-switcher">
          <label htmlFor="guide-comp-select">عنصر آخر:</label>
          <select
            id="guide-comp-select"
            data-testid="guide-component-switcher"
            value={currentSelectValue}
            onChange={(e) => {
              const [dom, cid] = e.target.value.split('::') as [GuideDomain, string];
              setActiveDomain(dom);
              setActiveCompId(cid);
              onSelectEntry?.({ ...req, domain: dom, componentId: cid });
              if (bodyRef.current) bodyRef.current.scrollTop = 0;
            }}
          >
            <optgroup label="🏠 التركيبات الكهربائية السكنية (24)">
              {resEntries.map((item) => (
                <option key={item.entryKey} value={`residential::${item.componentId}`}>
                  {item.componentNameAr} — {item.componentNameEn}
                </option>
              ))}
            </optgroup>
            <optgroup label="🧪 مختبر الدارات الكهربائية (14)">
              {labEntries.map((item) => (
                <option key={item.entryKey} value={`lab::${item.componentId}`}>
                  {item.componentNameAr} — {item.componentNameEn}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div className="guide-quick-btns">
          <button
            type="button"
            className="guide-act-btn"
            data-testid="guide-show-symbol-btn"
            onClick={() => {
              setSymbolSpotlight(true);
              jumpToSection('sec-def');
            }}
          >
            🔣 إظهار الرمز الكهربائي
          </button>
          <button
            type="button"
            className="guide-act-btn"
            data-testid="guide-show-example-btn"
            onClick={() => jumpToSection('sec-example')}
          >
            🔌 عرض مثال التوصيل
          </button>
          <button
            type="button"
            className={`guide-act-btn${!showTechSpecs ? ' off' : ''}`}
            data-testid="guide-toggle-specs-btn"
            onClick={() => setShowTechSpecs((v) => !v)}
          >
            {showTechSpecs ? '👁 إخفاء المواصفات الفنية' : '👁 إظهار المواصفات الفنية'}
          </button>
          <button
            type="button"
            className="guide-act-btn pri"
            data-testid="guide-return-workspace-btn"
            onClick={() => onReturnToComponent(req)}
          >
            🎯 العودة إلى العنصر في مساحة العمل
          </button>
        </div>
      </div>

      {/* شريط التنقل بين الأقسام السبعة */}
      <nav className="guide-nav" aria-label="أقسام الشرح التعليمي">
        {SECTIONS.map((s) => {
          if (s.id === 'sec-specs' && !showTechSpecs) return null;
          return (
            <button key={s.id} type="button" onClick={() => jumpToSection(s.id)}>
              {s.label}
            </button>
          );
        })}
      </nav>

      {/* محتوى الشرح القابل للتمرير */}
      <div
        ref={bodyRef}
        className="guide-body"
        style={{ fontSize: `${Math.round((zoomPct / 100) * 14)}px` }}
      >
        {/* 1. التعريف بالعنصر */}
        <section id="sec-def" className="guide-sec">
          <div className="guide-sec-head">
            <span className="guide-sec-num">1</span>
            <h3>التعريف بالعنصر</h3>
            <span className="guide-cat-tag">{entry.category}</span>
          </div>

          <div className="guide-hero-grid">
            <div className="guide-photo-card">
              <div className="guide-card-label">الشكل الواقعي للجهاز</div>
              <button
                type="button"
                className="guide-photo-btn"
                title="انقر لتكبير الصورة"
                data-testid="guide-zoom-photo-btn"
                onClick={() => setLightbox('photo')}
              >
                <img src={entry.image} alt={entry.componentNameAr} draggable={false} />
                <span className="guide-zoom-hint">🔍 تكبير الصورة</span>
              </button>
            </div>

            <div className={`guide-symbol-card${symbolSpotlight ? ' spotlight' : ''}`}>
              <div className="guide-card-label">الرمز الكهربائي القياسي (IEC)</div>
              <button
                type="button"
                className="guide-symbol-btn"
                title="انقر لتكبير الرمز الكهربائي"
                onClick={() => setLightbox('symbol')}
              >
                <GuideSymbolSvg symbolKey={entry.electricalSymbol} size={136} />
                <span className="guide-zoom-hint">{entry.symbolCaptionAr}</span>
              </button>
            </div>

            <div className="guide-intro-card">
              <div className="guide-names">
                <h4>{entry.componentNameAr}</h4>
                <div className="guide-en-name ltr">{entry.componentNameEn}</div>
                <div className="guide-meta-tags">
                  <span className="guide-tag">{entry.domain === 'residential' ? '🏠 تركيب سكني' : '🧪 مختبر الدارات'}</span>
                  <span className="guide-tag ltr">ID: {entry.componentId}</span>
                </div>
              </div>
              <p className="guide-desc">{entry.description}</p>
            </div>
          </div>
        </section>

        {/* 2. الغرض من وجود العنصر في الدارة */}
        <section id="sec-purpose" className="guide-sec">
          <div className="guide-sec-head">
            <span className="guide-sec-num">2</span>
            <h3>الغرض من وجود العنصر في الدارة</h3>
          </div>
          <div className="guide-cards-2">
            <div className="guide-info-box">
              <b>الوظيفة الأساسية</b>
              <p>{entry.purpose.mainRole}</p>
            </div>
            <div className="guide-info-box">
              <b>لماذا نحتاجه في الدارة؟</b>
              <p>{entry.purpose.whyNeeded}</p>
            </div>
            <div className="guide-info-box">
              <b>المشكلة التي يعالجها</b>
              <p>{entry.purpose.problemSolved}</p>
            </div>
            <div className="guide-info-box">
              <b>الاستخدام العملي في المنازل / المختبر</b>
              <p>{entry.purpose.residentialUse}</p>
            </div>
          </div>
          <div className="guide-callout info">
            <b>🔍 الفرق بينه وبين العناصر المشابهة:</b>
            <p>{entry.purpose.differenceFromSimilar}</p>
          </div>
        </section>

        {/* 3. مبدأ العمل */}
        <section id="sec-principle" className="guide-sec">
          <div className="guide-sec-head">
            <span className="guide-sec-num">3</span>
            <h3>مبدأ العمل خطوة بخطوة</h3>
          </div>
          <p className="guide-lead">{entry.workingPrinciple.summary}</p>
          <ol className="guide-steps">
            {entry.workingPrinciple.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          <div className="guide-states-grid">
            {entry.workingPrinciple.states.map((st, idx) => (
              <div key={idx} className={`guide-state-card tone-${st.tone}`}>
                <div className="guide-state-top">
                  <b>{st.label}</b>
                  <span className="guide-state-badge ltr">{st.badge}</span>
                </div>
                <p>{st.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. كيفية التوصيل والأقطاب */}
        <section id="sec-wiring" className="guide-sec">
          <div className="guide-sec-head">
            <span className="guide-sec-num">4</span>
            <h3>كيفية التوصيل والأقطاب</h3>
          </div>
          <p className="guide-lead">{entry.connectionInstructions.summary}</p>

          <div className="guide-table-wrap">
            <table className="guide-table">
              <thead>
                <tr>
                  <th>القطب</th>
                  <th>الوظيفة</th>
                  <th>لون السلك القياسي</th>
                  <th>شرح التوصيل</th>
                </tr>
              </thead>
              <tbody>
                {entry.terminals.map((t) => (
                  <tr key={t.id}>
                    <td className="ltr tnum">
                      <span className="guide-term-pill">{t.label}</span>
                    </td>
                    <td><b>{t.role}</b></td>
                    <td>
                      <span className="guide-color-cell">
                        <i style={{ backgroundColor: t.wireHex }} aria-hidden="true" />
                        <span>{t.wireColor}</span>
                      </span>
                    </td>
                    <td>{t.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="guide-rules-grid">
            <div className="guide-rule-item phase">
              <b>موضع الطور / الموجب</b>
              <p>{entry.connectionInstructions.phaseRule}</p>
            </div>
            <div className="guide-rule-item neutral">
              <b>موضع الحيادي / السالب</b>
              <p>{entry.connectionInstructions.neutralRule}</p>
            </div>
            <div className="guide-rule-item earth">
              <b>موضع التأريض الوقائي</b>
              <p>{entry.connectionInstructions.earthRule}</p>
            </div>
            <div className="guide-rule-item polarity">
              <b>القطبية واتجاه التغذية</b>
              <p>{entry.connectionInstructions.polarityOrDirection}</p>
            </div>
          </div>

          <div className="guide-callout warn">
            <b>⚠ أخطاء شائعة أثناء التوصيل:</b>
            <ul>
              {entry.connectionInstructions.wiringMistakes.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* 5. مثال مبسط لدارة كهربائية حقيقية */}
        <section id="sec-example" className="guide-sec">
          <div className="guide-sec-head">
            <span className="guide-sec-num">5</span>
            <h3>مثال مبسط لدارة كهربائية حقيقية</h3>
            <button
              type="button"
              className="guide-mini-btn"
              data-testid="guide-zoom-circuit-btn"
              onClick={() => setLightbox('circuit')}
            >
              🔍 تكبير المخطط
            </button>
          </div>

          <div className="guide-example-box">
            <div className="guide-example-title">
              <b>{entry.circuitExample.title}</b>
              <small>{entry.circuitExample.subtitle}</small>
            </div>
            <div className="guide-diagram-frame">
              <GuideCircuitDiagramSvg example={entry.circuitExample} />
            </div>
            <ol className="guide-steps">
              {entry.circuitExample.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <div className="guide-callout ok">
              <b>⚡ مسار التيار في هذه الدارة:</b>
              <p>{entry.circuitExample.currentNote}</p>
            </div>
          </div>
        </section>

        {/* 6. المواصفات الفنية القياسية */}
        {showTechSpecs && (
          <section id="sec-specs" className="guide-sec" data-testid="guide-specs-section">
            <div className="guide-sec-head">
              <span className="guide-sec-num">6</span>
              <h3>المواصفات الفنية القياسية</h3>
            </div>
            <div className="guide-specs-grid">
              {entry.specifications.map((sp, i) => (
                <div key={i} className="guide-spec-item">
                  <span>{sp.label}</span>
                  <b className={sp.ltr ? 'ltr tnum' : ''}>{sp.value}</b>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 7. الأخطاء الشائعة ونصائح السلامة */}
        <section id="sec-safety" className="guide-sec">
          <div className="guide-sec-head">
            <span className="guide-sec-num">7</span>
            <h3>الأخطاء الشائعة ونصائح السلامة</h3>
          </div>

          <div className="guide-mistakes-list">
            {entry.commonMistakes.map((cm, i) => (
              <div key={i} className="guide-mistake-card">
                <div className="guide-mistake-head">❌ {cm.mistake}</div>
                <p><b>السبب:</b> {cm.cause}</p>
                <p><b>الحل والوقاية:</b> {cm.prevention}</p>
              </div>
            ))}
          </div>

          <div className="guide-callout danger">
            <b>🛡 تنبيهات السلامة الكهربائية</b>
            <ul>
              {entry.safetyWarnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>

          {entry.references.length > 0 && (
            <div className="guide-refs">
              <span>المرجع التعليمي:</span>
              {entry.references.map((r) => (
                <span key={r} className="guide-ref-chip ltr">{r}</span>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* عارض تكبير الصورة الواقعية أو الرمز أو مخطط التوصيل */}
      {lightbox && (
        <div
          className="guide-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="تكبير الشكل التعليمي"
          onClick={() => setLightbox(null)}
        >
          <div className="guide-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="guide-lightbox-head">
              <b>
                {lightbox === 'photo'
                  ? `الصورة الواقعية: ${entry.componentNameAr}`
                  : lightbox === 'symbol'
                    ? `الرمز الكهربائي: ${entry.componentNameAr}`
                    : entry.circuitExample.title}
              </b>
              <button type="button" onClick={() => setLightbox(null)}>✕ إغلاق</button>
            </div>
            <div className="guide-lightbox-body">
              {lightbox === 'photo' && (
                <img src={entry.image} alt={entry.componentNameAr} className="guide-lightbox-img" />
              )}
              {lightbox === 'symbol' && (
                <div className="guide-lightbox-symbol">
                  <GuideSymbolSvg symbolKey={entry.electricalSymbol} size={280} />
                  <p>{entry.symbolCaptionAr}</p>
                </div>
              )}
              {lightbox === 'circuit' && (
                <div className="guide-lightbox-circuit">
                  <GuideCircuitDiagramSvg example={entry.circuitExample} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
