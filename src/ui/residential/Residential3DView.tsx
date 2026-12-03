import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CAMERA_PRESET_LABELS,
  computeBuildingGeometry3D,
  getComponentElevationM,
  type Camera3D,
  type CameraPresetId,
} from '../../board/residential/projection3d';
import {
  ResidentialBoard3D,
  type HoverInfo3D,
  type Interaction3DTool,
} from '../../board/residential/ResidentialBoard3D';
import { CONDUCTOR_META, RES_CATALOG } from '../../engine/residential/catalog';
import type { ContextMenuRequest, GuideOpenRequest } from '../../education/types';
import { residentialStore } from '../../residentialStore';
import { useResidentialStore } from '../../useResidentialStore';

interface Props {
  hidden: boolean;
  maximized: boolean;
  onToggleMax: () => void;
  onContextMenuReq?: (req: ContextMenuRequest) => void;
  onOpenGuide?: (req: GuideOpenRequest) => void;
}

const PRESET_ORDER: readonly CameraPresetId[] = ['iso', 'top', 'front', 'side', 'free'];

export default function Residential3DView({
  hidden,
  maximized,
  onToggleMax,
  onContextMenuReq,
  onOpenGuide,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const board3dRef = useRef<ResidentialBoard3D | null>(null);

  const st = useResidentialStore();
  const [tool, setTool] = useState<Interaction3DTool>('orbit');
  const [activePreset, setActivePreset] = useState<CameraPresetId>(st.camera3dPreset);
  const [perspectiveVal, setPerspectiveVal] = useState(58);
  const [zoomPct, setZoomPct] = useState(105);
  const [wallsDrawerOpen, setWallsDrawerOpen] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo3D | null>(null);
  const ctxReqRef = useRef(onContextMenuReq);
  ctxReqRef.current = onContextMenuReq;

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const b = new ResidentialBoard3D(residentialStore);
    b.onHover = (info) => setHoverInfo(info);
    b.onContextMenuReq = (req) => ctxReqRef.current?.(req);
    b.onCameraChange = (cam: Camera3D) => {
      setActivePreset(cam.preset);
      setPerspectiveVal(Math.round(cam.perspective * 100));
      setZoomPct(Math.round(cam.zoom * 100));
    };
    b.init(host, canvas);
    board3dRef.current = b;
    return () => {
      board3dRef.current = null;
      b.destroy();
    };
  }, []);

  useEffect(() => {
    board3dRef.current?.setPaused(hidden);
  }, [hidden]);

  const geom = useMemo(
    () => computeBuildingGeometry3D(st.comps, st.view3d.walls),
    [st.comps, st.view3d.walls],
  );

  const selectedComp = useMemo(
    () => (st.sel.comp ? st.comps.find((c) => c.id === st.sel.comp) : undefined),
    [st.comps, st.sel.comp],
  );
  const selectedSpec = selectedComp ? RES_CATALOG[selectedComp.t] : undefined;
  const selectedZ = selectedComp
    ? getComponentElevationM(selectedComp, st.view3d.heights, st.view3d.walls.ceilingHeightM)
    : null;

  const selAttr = st.sel.all
    ? 'all'
    : st.sel.comp ?? (st.sel.wire !== null ? `wire:${st.sel.wire}` : 'none');

  const handlePreset = (p: CameraPresetId) => {
    setActivePreset(p);
    residentialStore.setCamera3DPreset(p);
    board3dRef.current?.applyPreset(p);
  };

  const handleTool = (next: Interaction3DTool) => {
    setTool(next);
    board3dRef.current?.setTool(next);
  };

  const wallsCfg = st.view3d.walls;

  return (
    <div
      className={`pane pane-res-3d${maximized ? ' maximized' : ''}${hidden ? ' pane-hidden' : ''}`}
      data-testid="res-3d-pane"
    >
      <div className="pane-head res-3d-head">
        <div className="pane-title-group">
          <span className="pane-title">العرض المعماري ثلاثي الأبعاد (3D)</span>
          <div className="res-3d-presets" role="group" aria-label="زوايا الكاميرا 3D">
            {PRESET_ORDER.map((preset) => (
              <button
                key={preset}
                type="button"
                className={activePreset === preset ? 'on' : ''}
                data-testid={`cam-preset-${preset}`}
                onClick={() => handlePreset(preset)}
              >
                {CAMERA_PRESET_LABELS[preset]}
              </button>
            ))}
          </div>
        </div>

        <div className="pane-actions res-3d-head-actions">
          <button
            type="button"
            className={tool === 'orbit' ? 'on' : ''}
            title="تدوير الكاميرا حول المبنى"
            onClick={() => handleTool('orbit')}
          >
            🔄 دوران
          </button>
          <button
            type="button"
            className={tool === 'pan' ? 'on' : ''}
            title="تحريك الإطار (أو زر الفأرة الأيمن / Shift)"
            onClick={() => handleTool('pan')}
          >
            ✋ تحريك
          </button>
          <button
            type="button"
            className={tool === 'move' ? 'on' : ''}
            title="سحب العنصر المختار على المخطط"
            onClick={() => handleTool('move')}
          >
            ✥ نقل عنصر
          </button>
          <button
            type="button"
            className={wallsCfg.mode === 'transparent' ? 'on' : ''}
            data-testid="quick-xray-btn"
            title="تبديل الجدران الشفافة لرؤية التمديدات الداخلية"
            onClick={() =>
              residentialStore.setWallSettings({
                mode: wallsCfg.mode === 'transparent' ? 'solid' : 'transparent',
              })
            }
          >
            👁️ X-Ray
          </button>
          <button
            type="button"
            className={wallsDrawerOpen ? 'on' : ''}
            data-testid="toggle-smart-walls-drawer"
            aria-expanded={wallsDrawerOpen}
            onClick={() => setWallsDrawerOpen((v) => !v)}
          >
            🧱 الجدران الذكية
          </button>
          <button
            type="button"
            title="تكبير"
            aria-label="تكبير العرض ثلاثي الأبعاد"
            onClick={() => board3dRef.current?.zoomBy(1.18)}
          >
            +
          </button>
          <span className="res-3d-zoom-lbl tnum ltr">{zoomPct}%</span>
          <button
            type="button"
            title="تصغير"
            aria-label="تصغير العرض ثلاثي الأبعاد"
            onClick={() => board3dRef.current?.zoomBy(1 / 1.18)}
          >
            −
          </button>
          <button
            type="button"
            title="إعادة ضبط الكاميرا"
            data-testid="cam-reset-btn"
            onClick={() => board3dRef.current?.resetCamera()}
          >
            ↺ إعادة
          </button>
          {maximized ? (
            <button
              type="button"
              className="restore-btn"
              onClick={onToggleMax}
              aria-label="استعادة الحجم الطبيعي"
            >
              ✕ استعادة
            </button>
          ) : (
            <button
              type="button"
              title="تكبير نافذة العرض 3D"
              aria-label="تكبير نافذة العرض ثلاثي الأبعاد"
              onClick={onToggleMax}
            >
              ⛶
            </button>
          )}
        </div>
      </div>

      <div className="pane-stage res-3d-stage" ref={hostRef}>
        <canvas
          ref={canvasRef}
          className="res-3d-canvas"
          data-testid="residential-board-3d"
          data-preset={activePreset}
          data-wall-mode={wallsCfg.mode}
          data-wall-ratio={wallsCfg.heightRatio.toFixed(2)}
          data-ceiling={wallsCfg.ceilingVisible ? '1' : '0'}
          data-hidden-walls={wallsCfg.hiddenWallIds.length}
          data-comps={st.comps.length}
          data-wires={st.wires.length}
          data-sel={selAttr}
        />

        {/* لوحة التحكم بالجدران الذكية والسقف والمنظور */}
        {wallsDrawerOpen && (
          <div className="res-3d-walls-card" data-testid="smart-walls-panel">
            <div className="res-3d-walls-row">
              <span className="res-3d-lbl">الجدران:</span>
              <div className="res-3d-seg" role="group" aria-label="نمط عرض الجدران">
                <button
                  type="button"
                  className={wallsCfg.mode === 'solid' ? 'on' : ''}
                  data-testid="wall-mode-solid"
                  onClick={() => residentialStore.setWallSettings({ mode: 'solid' })}
                >
                  مصمتة
                </button>
                <button
                  type="button"
                  className={wallsCfg.mode === 'transparent' ? 'on' : ''}
                  data-testid="wall-mode-transparent"
                  onClick={() => residentialStore.setWallSettings({ mode: 'transparent' })}
                >
                  شفافة X-Ray
                </button>
                <button
                  type="button"
                  className={wallsCfg.mode === 'hidden' ? 'on' : ''}
                  data-testid="wall-mode-hidden"
                  onClick={() => residentialStore.setWallSettings({ mode: 'hidden' })}
                >
                  مخفية
                </button>
              </div>
            </div>

            <div className="res-3d-walls-sliders">
              <label className="res-3d-slider">
                <span>ارتفاع الجدران: <b className="tnum ltr">{Math.round(wallsCfg.heightRatio * 100)}%</b></span>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={Math.round(wallsCfg.heightRatio * 100)}
                  data-testid="wall-height-slider"
                  onChange={(e) =>
                    residentialStore.setWallSettings({ heightRatio: Number(e.target.value) / 100 })
                  }
                />
              </label>

              <label className="res-3d-slider">
                <span>شدة المنظور: <b className="tnum ltr">{perspectiveVal}%</b></span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={2}
                  value={perspectiveVal}
                  data-testid="perspective-slider"
                  onChange={(e) => {
                    const p = Number(e.target.value);
                    setPerspectiveVal(p);
                    board3dRef.current?.setPerspective(p / 100);
                  }}
                />
              </label>
            </div>

            <div className="res-3d-walls-row">
              <button
                type="button"
                className={`res-3d-chip-btn${wallsCfg.ceilingVisible ? ' on' : ''}`}
                data-testid="ceiling-toggle-btn"
                onClick={() =>
                  residentialStore.setWallSettings({ ceilingVisible: !wallsCfg.ceilingVisible })
                }
              >
                {wallsCfg.ceilingVisible ? '✓ السقف ظاهر (شفاف)' : '○ السقف مخفي'}
              </button>

              <button
                type="button"
                className={`res-3d-chip-btn${st.view3d.heights.conduitDropMode === 'chase' ? ' on' : ''}`}
                onClick={() =>
                  residentialStore.setConduitDropMode(
                    st.view3d.heights.conduitDropMode === 'ceiling' ? 'chase' : 'ceiling',
                  )
                }
                title="تبديل التمديد بين السقف وأعلى الجدار"
              >
                {st.view3d.heights.conduitDropMode === 'ceiling' ? 'تمديد سقفي' : 'تمديد جداري'}
              </button>

              {wallsCfg.hiddenWallIds.length > 0 && (
                <button
                  type="button"
                  className="res-3d-chip-btn"
                  data-testid="reset-hidden-walls-btn"
                  onClick={() => residentialStore.resetHiddenWalls()}
                >
                  ↺ إظهار كل الجدران
                </button>
              )}
            </div>

            <div className="res-3d-wall-toggles" role="group" aria-label="إخفاء أو إظهار جدار محدد">
              {geom.wallRegistry.map((wi) => {
                const isHiddenWall = wallsCfg.hiddenWallIds.includes(wi.id);
                return (
                  <button
                    key={wi.id}
                    type="button"
                    className={`res-3d-wall-chip${isHiddenWall ? ' hidden-wall' : ''}`}
                    data-testid={`wall-toggle-${wi.id}`}
                    aria-pressed={!isHiddenWall}
                    onClick={() => residentialStore.toggleHiddenWall(wi.id)}
                    title={isHiddenWall ? `إظهار ${wi.label}` : `إخفاء ${wi.label}`}
                  >
                    {isHiddenWall ? '◌' : '🧱'} {wi.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* شريط العنصر المحدد في 3D مع تبديل سريع للقاطعات والمفاتيح */}
        {selectedComp && selectedSpec && (
          <div className="res-3d-sel-bar" data-testid="res-3d-selected-bar">
            <div className="res-3d-sel-meta">
              <b>{selectedComp.label || selectedSpec.name}</b>
              <span className="tnum ltr">Z = {selectedZ?.toFixed(2)} m</span>
            </div>
            {selectedSpec.hasToggle && (
              <button
                type="button"
                className="pri"
                data-testid="res-3d-quick-toggle"
                onClick={() => residentialStore.toggleComp(selectedComp.id)}
              >
                ⚡ تشغيل / فصل
              </button>
            )}
            {onOpenGuide && (
              <button
                type="button"
                data-testid="res-3d-explain-btn"
                title="شرح هذا العنصر"
                onClick={() =>
                  onOpenGuide({
                    domain: 'residential',
                    componentId: selectedComp.t,
                    originCompId: selectedComp.id,
                    originWireIndex: null,
                  })
                }
              >
                📘 شرح
              </button>
            )}
          </div>
        )}

        {/* وسيلة إيضاح الموصلات وأدوات التفاعل */}
        <div className="res-3d-legend">
          {(['L', 'N', 'PE', 'SW'] as const).map((r) => (
            <span key={r} className="res-3d-leg-item">
              <i style={{ backgroundColor: CONDUCTOR_META[r].colorHex }} />
              <span className="ltr">{r}</span>
            </span>
          ))}
          <span className="res-3d-leg-sep">|</span>
          <span>نقر يمين: شرح العنصر · سحب: دوران · عجلة: تقريب · نقر مزدوج: تشغيل/فصل</span>
        </div>

        {/* تلميح الحوم الفوري */}
        {hoverInfo && (
          <div
            className="res-3d-tooltip"
            style={{
              left: Math.min((hostRef.current?.clientWidth ?? 600) - 180, hoverInfo.screenX + 14),
              top: Math.max(12, hoverInfo.screenY - 34),
            }}
          >
            <b>{hoverInfo.label}</b>
            {hoverInfo.sublabel && <small>{hoverInfo.sublabel}</small>}
          </div>
        )}
      </div>
    </div>
  );
}
