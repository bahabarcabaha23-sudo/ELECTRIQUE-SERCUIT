import type { Comp, End, Wire } from '../engine/types';
/** حفظ/فتح المشروع كملف على جهاز المستخدم (اختيار الموقع والمجلد عبر نافذة النظام) */
export interface ProjectFile { format: 'circuit-lab'; version: 1; name: string; comps: Comp[]; wires: Wire[] }
interface FH { name: string; getFile(): Promise<File>; createWritable(): Promise<{ write(d: string): Promise<void>; close(): Promise<void> }> }
const w = (typeof window !== 'undefined' ? window : {}) as unknown as { showSaveFilePicker?: (o?: object) => Promise<FH>; showOpenFilePicker?: (o?: object) => Promise<FH[]> };
const TYPES = [
  'battery', 'lamp', 'switch', 'resistor', 'ammeter', 'voltmeter',
  'buzzer', 'motor', 'transistor', 'diode', 'inductor', 'relay', 'bell',
];
const isPt = (e: unknown): e is [number, number] => Array.isArray(e) && e.length === 2 && e.every((n) => typeof n === 'number' && Number.isFinite(n));
const isEnd = (e: unknown): e is End => typeof e === 'string' || isPt(e);
export const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';
const base = (n: string) => n.replace(/\.(circuit|json)$/i, '');

export function parseProject(text: string): ProjectFile {
  const d = JSON.parse(text);
  if (d?.format !== 'circuit-lab' || !Array.isArray(d.comps) || !Array.isArray(d.wires)) throw new Error('الملف ليس مشروعاً صالحاً لمختبر الدارات.');
  d.comps.forEach((c: Comp) => { if (!c || typeof c.id !== 'string' || !TYPES.includes(c.t) || ![c.x, c.y, c.r].every(Number.isFinite)) throw new Error('بيانات عنصر غير صالحة داخل الملف.'); });
  d.wires.forEach((x: Wire) => { if (!x || !isEnd(x.a) || !isEnd(x.b)) throw new Error('بيانات سلك غير صالحة داخل الملف.'); });
  return { format: 'circuit-lab', version: 1, name: typeof d.name === 'string' ? d.name : 'مشروع', comps: d.comps, wires: d.wires.map((x: Wire) => ({ a: x.a, b: x.b, ...(x.corner === 'hv' || x.corner === 'vh' ? { corner: x.corner } : {}) })) };
}
let handle: FH | null = null;
export const canPick = () => typeof w.showSaveFilePicker === 'function';
/** هل يمكن الحفظ المباشر دون سؤال (ملف محدد سابقاً أو متصفح بلا نافذة اختيار) */
export const canSaveSilently = () => !!handle || !canPick();
const OPTS = { id: 'circuit-lab', types: [{ description: 'مشروع مختبر الدارات', accept: { 'application/json': ['.circuit'] } }] };

/** ask=true: تظهر نافذة النظام لاختيار الموقع والمجلد والاسم. يعيد اسم الملف المحفوظ */
export async function saveToFile(name: string, comps: Comp[], wires: Wire[], ask: boolean): Promise<string> {
  const data = JSON.stringify({ format: 'circuit-lab', version: 1, name, comps, wires }, null, 1);
  if (canPick()) {
    if (ask || !handle) handle = await w.showSaveFilePicker!({ ...OPTS, suggestedName: `${name}.circuit` });
    const wr = await handle.createWritable(); await wr.write(data); await wr.close();
    return base(handle.name);
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = `${name}.circuit`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000); return name;
}
export async function openFromFile(): Promise<ProjectFile> {
  if (w.showOpenFilePicker) {
    const [h] = await w.showOpenFilePicker({ ...OPTS, multiple: false });
    const p = parseProject(await (await h.getFile()).text()); handle = h; return { ...p, name: base(h.name) };
  }
  return new Promise((ok, no) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.circuit,.json';
    i.oncancel = () => no(new DOMException('cancel', 'AbortError'));
    i.onchange = async () => { const f = i.files?.[0]; if (!f) return; try { const p = parseProject(await f.text()); handle = null; ok({ ...p, name: base(f.name) }); } catch (e) { no(e); } };
    i.click();
  });
}
