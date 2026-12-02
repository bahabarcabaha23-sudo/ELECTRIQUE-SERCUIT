import type { Comp, SimResult } from '../engine/types';
import { NAMES } from '../engine/types';
import { fI } from '../engine/format';
export type Level = 'o' | 'a' | 'e' | 'i';
/** تحويل نتيجة المحاكاة إلى رسائل تربوية للتلميذ */
export function messages(sim: SimResult, comps: Comp[]): [Level, string][] {
  const out: [Level, string][] = [], lamp = comps.some((c) => c.t === 'lamp');
  switch (sim.status) {
    case 'empty': out.push(['i', 'اللوحة فارغة: اسحب مولداً وعناصر كهربائية ثم أوصلها بأسلاك التوصيل.']); break;
    case 'no-source': out.push(['i', 'أضف مولداً (بطارية) لتغذية الدارة الكهربائية.']); break;
    case 'short': out.push(['e', 'تركيب غير صحيح (قِصر في الدارة)! التيار مرتفع جداً' + (sim.shortAmmeter ? ': الأمبيرمتر مركّب على التفرع.' : '.')]); break;
    case 'open': out.push(['a', sim.openSwitch ? 'الدارة مفتوحة: انقر على القاطعة لإغلاقها وتشغيل الدارة.'
      : sim.hasVoltmeter ? 'لا يمرّ تيار: تأكد من إغلاق الحلقة وأن الفولطمتر على التفرع.' : 'الدارة مفتوحة: أكمل توصيل الأسلاك بين جميع العناصر.']); break;
    case 'closed': out.push(['o', `الربط صحيح والدارة مغلقة، الشدة I = ${fI(sim.mainI)}${lamp ? ' — المصباح مشتعل ✓' : ''}`]); break;
  }
  if (sim.overvolt.length) out.push(['a', 'تنبيه: التوتر أكبر من دلالة المصباح (معرّض للتلف).']);
  sim.reversed.forEach((id) => { const c = comps.find((c) => c.id === id); if (c) out.push(['i', `المؤشر سالب: اقلب أقطاب ${NAMES[c.t]} بتدويره 180°.`]); });
  if (sim.status !== 'closed' && sim.loose.length) out.push(['a', 'أقطاب غير موصولة في: ' + [...new Set(sim.loose.map((id) => NAMES[comps.find((c) => c.id === id)!.t]))].join('، ') + '.']);
  if (sim.dangling) out.push([sim.status === 'closed' ? 'i' : 'a', `يوجد ${sim.dangling} طرف سلك حرّ (دائرة برتقالية): اسحبه إلى قطب عنصر أو إلى سلك آخر ليلتصق به ويصبح أخضر.`]);
  return out;
}
