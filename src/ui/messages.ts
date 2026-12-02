import type { Comp, SimResult } from '../engine/types';
import { NAMES } from '../engine/types';
import { fI } from '../engine/format';
export type Level = 'o' | 'a' | 'e' | 'i';
/** تحويل نتيجة المحاكاة إلى رسائل تربوية للتلميذ */
export function messages(sim: SimResult, comps: Comp[], exerciseMode = false): [Level, string][] {
  const out: [Level, string][] = [];
  const lamp = comps.some((c) => c.t === 'lamp');
  const motor = comps.some((c) => c.t === 'motor' && sim.results[c.id]?.active);
  const bell = comps.some((c) => c.t === 'bell' && sim.results[c.id]?.active);
  const buzzer = comps.some((c) => c.t === 'buzzer' && sim.results[c.id]?.active);
  const reverseDiode = comps.some((c) => c.t === 'diode' && !sim.results[c.id]?.active && (sim.results[c.id]?.dv ?? 0) < -0.1);

  switch (sim.status) {
    case 'empty': out.push(['i', 'اللوحة فارغة: اسحب مولداً وعناصر كهربائية ثم أوصلها بأسلاك التوصيل.']); break;
    case 'no-source': out.push(['i', 'أضف مولداً (بطارية) لتغذية الدارة الكهربائية.']); break;
    case 'short': out.push(['e', 'تركيب غير صحيح (قِصر في الدارة)! التيار مرتفع جداً' + (sim.shortAmmeter ? ': الأمبيرمتر مركّب على التفرع.' : '.')]); break;
    case 'open':
      if (sim.openSwitch) {
        out.push(['a', 'الدارة مفتوحة: انقر على القاطعة لإغلاقها وتشغيل الدارة.']);
      } else if (reverseDiode && !sim.loose.length && !sim.dangling) {
        out.push(['a', 'الصمام الثنائي موصول عكسياً (يمنع مرور التيار): اقلب اتجاهه بتدويره 180° للسماح بالمرور.']);
      } else {
        out.push(['a', sim.hasVoltmeter ? 'لا يمرّ تيار: تأكد من إغلاق الحلقة وأن الفولطمتر على التفرع.' : 'الدارة مفتوحة: أكمل توصيل الأسلاك بين جميع العناصر.']);
      }
      break;
    case 'closed': {
      const activeNotes = [
        lamp ? 'المصباح مشتعل ✓' : '',
        motor ? 'المحرك يدور ✓' : '',
        bell ? 'الجرس يرن ✓' : '',
        buzzer ? 'الصمام الصوتي نشط ✓' : '',
      ].filter(Boolean);
      if (!exerciseMode) out.push(['o', `الربط صحيح والدارة مغلقة، الشدة I = ${fI(sim.mainI)}${activeNotes.length ? ' — ' + activeNotes.join(' · ') : ''}`]);
      break;
    }
  }
  if (sim.overvolt.length) out.push(['a', 'تنبيه: التوتر أكبر من الدلالة الاسمية لأحد الأحمال (معرّض للتلف).']);
  sim.reversed.forEach((id) => { const c = comps.find((c) => c.id === id); if (c) out.push(['i', `المؤشر سالب: اقلب أقطاب ${NAMES[c.t]} بتدويره 180°.`]); });
  if (sim.status !== 'closed' && sim.loose.length) out.push(['a', 'أقطاب غير موصولة في: ' + [...new Set(sim.loose.map((id) => NAMES[comps.find((c) => c.id === id)!.t]))].join('، ') + '.']);
  if (sim.dangling) out.push([sim.status === 'closed' ? 'i' : 'a', `يوجد ${sim.dangling} طرف سلك حرّ (دائرة برتقالية): اسحبه إلى قطب عنصر أو إلى سلك آخر ليلتصق به ويصبح أخضر.`]);
  return out;
}
