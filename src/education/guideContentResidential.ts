import { CONDUCTOR_META, RES_CATALOG } from '../engine/residential/catalog';
import { getResCompEnglishName, getResCompImageUrl, getResWireEnglishName, getResWireImageUrl } from '../board/residential/residentialAssets';
import type { ElectricalGuideEntry } from './types';

const PH = CONDUCTOR_META.L.colorHex;
const NU = CONDUCTOR_META.N.colorHex;
const PE = CONDUCTOR_META.PE.colorHex;
const SW = CONDUCTOR_META.SW.colorHex;

export const RESIDENTIAL_GUIDE_ENTRIES: Record<string, ElectricalGuideEntry> = {
  supply: {
    entryKey: 'res:supply',
    domain: 'residential',
    componentId: 'supply',
    componentNameAr: RES_CATALOG.supply.name,
    componentNameEn: getResCompEnglishName('supply'),
    category: 'التغذية والحماية ولوحة التوزيع',
    image: getResCompImageUrl('supply'),
    electricalSymbol: 'supply',
    symbolCaptionAr: 'مصدر تغذية أحادي الطور 230V~ / 50Hz مع موصل التأريض',
    description:
      'يمثل نقطة دخول الطاقة الكهربائية إلى المنزل (الطور L والحيادي N) مع موصل التأريض الوقائي PE القادم من منظومة التأريض الأرضي، ويبدأ منه مسار التيار نحو القاطع الرئيسي ولوحة التوزيع.',
    purpose: {
      mainRole: 'تزويد التركيب المنزلي بفرق جهد متناوب 230V لتشغيل الإنارة والمآخذ والأجهزة.',
      whyNeeded: 'لا تعمل أي دارة منزلية دون مصدر جهد يولّد فرق الكمون اللازم لسريان التيار الكهربائي.',
      problemSolved: 'يوفر نقطة مرجعية موحدة للطور والحيادي والأرضي مع فصل واضح لأدوار الموصلات من البداية.',
      residentialUse: 'عند مدخل لوحة التوزيع الرئيسية بعد العداد الكهربائي مباشرة.',
      differenceFromSimilar: 'بعكس بطارية المخبر التي تعطي تياراً مستمراً (DC)، يعطي مصدر السكن تياراً متناوباً 230V (AC).',
    },
    workingPrinciple: {
      summary: 'يقدم المصدر فرق توتر متناوب قيمته الفعالة 230V بين الطور L والحيادي N بتردد 50Hz.',
      steps: [
        'يحمل سلك الطور (L) الكمون الكهربائي الفعال نسبةً إلى الأرض.',
        'يُغلق سلك الحيادي (N) دارة العودة نحو المحول العمومي ليكتمل مسار التيار.',
        'يبقى موصل التأريض (PE) متصلاً بالأرض لنقل أي تيار تسرب بعيداً عن جسم الإنسان.',
      ],
      states: [
        { label: 'تغذية فعالة', badge: '230V~', tone: 'on', detail: 'الطور L حي والحيادي N والأرضي PE جاهزان لتغذية القاطع الرئيسي.' },
      ],
    },
    terminals: [
      { id: 'L', label: 'L (الطور)', role: 'L_OUT', wireColor: 'بني / أحمر', wireHex: PH, description: 'مخرج الطور 230V نحو مدخل القاطع الرئيسي.' },
      { id: 'N', label: 'N (الحيادي)', role: 'N_OUT', wireColor: 'أزرق', wireHex: NU, description: 'مخرج الحيادي نحو مدخل القاطع الرئيسي.' },
      { id: 'PE', label: 'PE (التأريض)', role: 'PE_OUT', wireColor: 'أخضر / أصفر', wireHex: PE, description: 'مخرج التأريض نحو قضيب التأريض PE في اللوحة.' },
    ],
    connectionInstructions: {
      summary: 'يوصل L وN أولاً بمدخل القاطع الرئيسي (Main Breaker)، ويوصل PE مباشرة إلى قضيب التأريض.',
      phaseRule: 'يخرج الطور L من القطب العلوي إلى مدخل L↓ في القاطع الرئيسي بمقطع كافٍ (6mm² أو 10mm²).',
      neutralRule: 'يخرج الحيادي N إلى مدخل N↓ في القاطع الرئيسي ولا يُمرر عبر قاطعة إنارة.',
      earthRule: 'يوصل PE مباشرة بقضيب التأريض ولا يُفصل بأي قاطع أو مصهر أبداً.',
      polarityOrDirection: 'اتجاه الطاقة من المصدر نحو القاطع الرئيسي ثم التفاضلي ثم القواطع الفرعية.',
      wiringMistakes: [
        'توصيل الأحمال مباشرة بالمصدر دون المرور بالقاطع الرئيسي والتفاضلي.',
        'ربط سلك PE بسلك N بعد القاطع التفاضلي مما يسبب فصلاً فورياً.',
      ],
    },
    specifications: [
      { label: 'التوتر الاسمي', value: '230 V AC', ltr: true },
      { label: 'التردد القياسي', value: '50 Hz', ltr: true },
      { label: 'النظام', value: 'أحادي الطور (L + N + PE)' },
      { label: 'الأطراف', value: '3 أقطاب (L, N, PE)', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'تجاوز القاطع الرئيسي نحو القواطع الفرعية مباشرة', cause: 'الاستعجال في التوصيل', prevention: 'اجعل أول جهاز بعد المصدر هو القاطع الرئيسي دائماً.' },
      { mistake: 'نسيان ربط طرف PE بقضيب التأريض', cause: 'اعتقاد أنه غير ضروري لتشغيل المصباح', prevention: 'أوصل PE بقضيب التأريض لحماية جميع المآخذ والأجهزة.' },
    ],
    safetyWarnings: [
      'توتر الشبكة المنزلية 230V AC قاتل عند اللمس المباشر؛ لا تنفذ أي توصيل حيّاً في الواقع دون فصل القاطع العام وإشراف مختص.',
    ],
    circuitExample: {
      title: 'مسار التغذية الأساسي عند مدخل لوحة المنزل',
      subtitle: 'مصدر 230V يغذي القاطع الرئيسي (L وN) وقضيب التأريض (PE)',
      nodes: [
        { id: 'sup', symbolKey: 'supply', labelAr: 'مصدر التغذية 230V', x: 95, y: 120, isTarget: true },
        { id: 'main', symbolKey: 'main_breaker', labelAr: 'قاطع رئيسي', x: 255, y: 95 },
        { id: 'pebar', symbolKey: 'pe_bar', labelAr: 'قضيب PE', x: 255, y: 185 },
        { id: 'load', symbolKey: 'socket', labelAr: 'مأخذ محمي', x: 445, y: 120 },
      ],
      wires: [
        { from: 'sup', to: 'main', role: 'L', label: 'L (طور)', arrow: true },
        { from: 'sup', to: 'main', role: 'N', label: 'N (حيادي)', via: [[175, 130]] },
        { from: 'sup', to: 'pebar', role: 'PE', label: 'PE (أرضي)' },
        { from: 'main', to: 'load', role: 'L', arrow: true },
        { from: 'main', to: 'load', role: 'N', via: [[350, 140]] },
        { from: 'pebar', to: 'load', role: 'PE', via: [[360, 185]] },
      ],
      steps: [
        'ينطلق سلكا الطور L والحيادي N من المصدر إلى مدخل القاطع الرئيسي.',
        'يمر موصل التأريض PE مباشرة من المصدر إلى قضيب PE دون أي قطع.',
        'تتوزع التغذية المحمية بعد القاطع الرئيسي إلى أجهزة اللوحة والمآخذ.',
      ],
      currentNote: 'يسري التيار المتناوب عبر الطور L ويعود عبر الحيادي N، بينما يبقى PE مسار أمان دون تيار في الحالة السليمة.',
    },
    references: ['NF C 15-100 — التغذية العامة ولوحة التوزيع', 'IEC 60364 — التركيبات الكهربائية ذات الجهد المنخفض'],
  },

  main_breaker: {
    entryKey: 'res:main_breaker',
    domain: 'residential',
    componentId: 'main_breaker',
    componentNameAr: RES_CATALOG.main_breaker.name,
    componentNameEn: getResCompEnglishName('main_breaker'),
    category: 'التغذية والحماية ولوحة التوزيع',
    image: getResCompImageUrl('main_breaker'),
    electricalSymbol: 'main_breaker',
    symbolCaptionAr: 'قاطع رئيسي ثنائي القطب (L+N) بقدرة فصل عامة',
    description:
      'الجهاز الرئيسي المسؤول عن وصل وفصل الكهرباء عن كامل المنزل يدوياً، كما يوفر حماية أولية شاملة ضد القصر الكهربائي وتجاوز القدرة المتعاقد عليها.',
    purpose: {
      mainRole: 'عزل الشقة أو المنزل بالكامل عن مصدر التغذية وحماية التمديدات الرئيسية.',
      whyNeeded: 'يتيح فصلاً سريعاً وآمناً لكافة الدارات عند الصيانة أو الطوارئ أو زيادة الحمل الإجمالي.',
      problemSolved: 'يمنع تلف الكابل الرئيسي وارتفاع حرارته عند تشغيل أحمال تفوق قدرة الشبكة أو حدوث قصر.',
      residentialUse: 'على رأس لوحة التوزيع الكهربائية مباشرة بعد العداد/المصدر.',
      differenceFromSimilar: 'يختلف عن MCB الفرعي بأنه يحمي اللوحة كلها بتيار أكبر (25A–63A)، وعن RCD بأنه لا يكتشف التسرب الأرضي 30mA.',
    },
    workingPrinciple: {
      summary: 'يحتوي على آلية قطع مزدوجة للطور والحيادي تعمل يدوياً أو آلياً عند زيادة التيار.',
      steps: [
        'عند رفع الذراع إلى وضع التشغيل (ON)، تنغلق نقطتا التلامس للطور L والحيادي N معاً.',
        'يتابع القاطع إجمالي التيار المار عبر الدارات المنزلية.',
        'عند تجاوز العيار الاسمي أو حدوث تماس مباشر (قصر)، يفصل القاطع تلقائياً خلال أجزاء من الثانية.',
      ],
      states: [
        { label: 'مغلق (ON)', badge: 'ON', tone: 'on', detail: 'تمر الطاقة إلى القاطع التفاضلي والقواطع الفرعية.' },
        { label: 'مفصول يدوياً', badge: 'OFF', tone: 'off', detail: 'انقطاع كامل عن الطور والحيادي في كل التركيب.' },
        { label: 'فصل تلقائي', badge: 'TRIP', tone: 'warn', detail: 'فصل وقائي بسبب زيادة الحمل الكلي أو دارة قِصر.' },
      ],
    },
    terminals: [
      { id: 'L_IN', label: 'L↓', role: 'L_IN', wireColor: 'بني / أحمر', wireHex: PH, description: 'مدخل الطور القادم من مصدر التغذية.' },
      { id: 'N_IN', label: 'N↓', role: 'N_IN', wireColor: 'أزرق', wireHex: NU, description: 'مدخل الحيادي القادم من مصدر التغذية.' },
      { id: 'L_OUT', label: 'L↑', role: 'L_OUT', wireColor: 'بني / أحمر', wireHex: PH, description: 'مخرج الطور المحمي نحو القاطع التفاضلي RCD.' },
      { id: 'N_OUT', label: 'N↑', role: 'N_OUT', wireColor: 'أزرق', wireHex: NU, description: 'مخرج الحيادي المحمي نحو القاطع التفاضلي RCD.' },
    ],
    connectionInstructions: {
      summary: 'يدخل الطور والحيادي من طرفي الدخول ويخرجان نحو مدخل القاطع التفاضلي بنفس الترتيب.',
      phaseRule: 'يوصل سلك الطور بالقطب L↓ ويُؤخذ المخرج من L↑.',
      neutralRule: 'يوصل سلك الحيادي بالقطب N↓ ويُؤخذ المخرج من N↑ دون تبديل مع الطور.',
      earthRule: 'لا يمر سلك التأريض PE عبر القاطع الرئيسي إطلاقاً.',
      polarityOrDirection: 'يجب احترام أقطاب الدخول والمخرج وعدم خلط L مع N.',
      wiringMistakes: [
        'عكس الطور والحيادي بين الدخول والخروج.',
        'اختيار عيار أصغر من مجموع الأحمال المتزامنة.',
      ],
    },
    specifications: [
      { label: 'التيار الاسمي المتاح', value: '25 / 32 / 40 / 63 A', ltr: true },
      { label: 'التوتر الاسمي', value: '230 V AC', ltr: true },
      { label: 'عدد الأقطاب', value: '2P (L + N)', ltr: true },
      { label: 'التبديل التفاعلي', value: 'نعم (وصل / فصل يدوي وآلي)' },
    ],
    commonMistakes: [
      { mistake: 'توصيل مأخذ أو مصباح قبل القاطع الرئيسي', cause: 'خطأ في التسلسل الهرمي للوحة', prevention: 'تأكد من أن كل الأحمال تأتي بعد القاطع الرئيسي ثم التفاضلي.' },
      { mistake: 'إعادة رفع القاطع مباشرة بعد فصل قِصر دون فحص', cause: 'عدم البحث عن سبب العطل', prevention: 'افحص الدارة وأزل التماس أولاً قبل إعادة التشغيل.' },
    ],
    safetyWarnings: [
      'فصل القاطع الرئيسي لا يلغي وجود الجهد على أطراف دخوله العلوية/القادمة من العداد؛ في التركيبات الحقيقية يلزم التأكد بجهاز القياس.',
    ],
    circuitExample: {
      title: 'حماية المدخل العام قبل القاطع التفاضلي',
      subtitle: 'مصدر 230V ← قاطع رئيسي 32A ← قاطع تفاضلي ← حمل',
      nodes: [
        { id: 'sup', symbolKey: 'supply', labelAr: 'مصدر 230V', x: 75, y: 120 },
        { id: 'main', symbolKey: 'main_breaker', labelAr: 'قاطع رئيسي 32A', x: 205, y: 120, isTarget: true },
        { id: 'rcd', symbolKey: 'rcd', labelAr: 'قاطع تفاضلي', x: 345, y: 120 },
        { id: 'load', symbolKey: 'lamp', labelAr: 'حمل محمي', x: 470, y: 120 },
      ],
      wires: [
        { from: 'sup', to: 'main', role: 'L', arrow: true },
        { from: 'sup', to: 'main', role: 'N', via: [[140, 145]] },
        { from: 'main', to: 'rcd', role: 'L', arrow: true },
        { from: 'main', to: 'rcd', role: 'N', via: [[275, 145]] },
        { from: 'rcd', to: 'load', role: 'L', arrow: true },
        { from: 'rcd', to: 'load', role: 'N', via: [[405, 145]] },
      ],
      steps: [
        'يتلقى القاطع الرئيسي التغذية من المصدر مباشرة.',
        'عند إغلاق القاطع الرئيسي تمر التغذية إلى القاطع التفاضلي ثم إلى الحمل.',
        'يسمح القاطع الرئيسي بعزل الدارة كلها عند فتحه.',
      ],
      currentNote: 'يمر كل تيار المنزل عبر القاطع الرئيسي في سلك الطور ويعود عبره في سلك الحيادي.',
    },
    references: ['NF C 15-100 — قاطع التغذية العام (AGCP)', 'IEC 60898-1'],
  },

  rcd: {
    entryKey: 'res:rcd',
    domain: 'residential',
    componentId: 'rcd',
    componentNameAr: RES_CATALOG.rcd.name,
    componentNameEn: getResCompEnglishName('rcd'),
    category: 'التغذية والحماية ولوحة التوزيع',
    image: getResCompImageUrl('rcd'),
    electricalSymbol: 'rcd',
    symbolCaptionAr: 'قاطع تفاضلي حساس 30mA لحماية الأشخاص من الصعق الكهربائي',
    description:
      'جهاز أمان حيوي يقارن لحظياً بين التيار الذاهب عبر سلك الطور (L) والتيار العائد عبر سلك الحيادي (N)، ويفصل الدارة فوراً إذا تسرّب أي تيار يتجاوز 30mA نحو الأرض أو جسم الإنسان.',
    purpose: {
      mainRole: 'حماية الأرواح من الصعق الكهربائي ومنع الحرائق الناتجة عن تسرب التيار إلى الأرض.',
      whyNeeded: 'القاطع الآلي العادي MCB لا يفصل عند تسرب 50mA عبر جسم إنسان لأن هذا التيار صغير جداً مقارنة بعيار 16A، بينما يكفي ليكون قاتلاً.',
      problemSolved: 'يكشف التسرب الأرضي (L-PE أو N-PE أو تلامس جسم معدني غير مؤرض) ويفصل خلال أجزاء من الثانية.',
      residentialUse: 'في لوحة التوزيع مباشرة بعد القاطع الرئيسي لتغذية مجموعات القواطع الفرعية (خاصة الحمام والمطبخ والمآخذ).',
      differenceFromSimilar: 'يحمي الأشخاص من التسرب الأرضي (30mA)، بينما يحمي MCB الأسلاك من زيادة الحمل والقِصر.',
    },
    workingPrinciple: {
      summary: 'يعتمد على محول تيار تفاضلي يوازن بين فيض سلك الطور وسلك الحيادي.',
      steps: [
        'في الحالة السليمة: التيار الذاهب في L يساوي تماماً التيار العائد في N (المحصلة = 0).',
        'عند حدوث تسرب عبر جسم الإنسان أو هيكل غسالة إلى الأرض، يقل التيار العائد في N.',
        'يتجاوز الفرق عتبة الحساسية (30mA)، فيُطلق الملف التفاضلي آلية الفصل فوراً.',
      ],
      states: [
        { label: 'جاهز ومغلق', badge: 'ON 30mA', tone: 'on', detail: 'التوازن بين L وN سليم والدارة محمية.' },
        { label: 'فصل تسرب أرضي', badge: 'TRIP IΔn', tone: 'warn', detail: 'تم رصد تسرب تيار إلى الأرض أو تلامس N-PE.' },
        { label: 'مفصول يدوياً', badge: 'OFF', tone: 'off', detail: 'الدارة المفصلية بعد التفاضلي معزولة.' },
      ],
    },
    terminals: [
      { id: 'L_IN', label: 'L↓', role: 'L_IN', wireColor: 'بني / أحمر', wireHex: PH, description: 'مدخل الطور القادم من القاطع الرئيسي.' },
      { id: 'N_IN', label: 'N↓', role: 'N_IN', wireColor: 'أزرق', wireHex: NU, description: 'مدخل الحيادي القادم من القاطع الرئيسي.' },
      { id: 'L_OUT', label: 'L↑', role: 'L_OUT', wireColor: 'بني / أحمر', wireHex: PH, description: 'مخرج الطور نحو مداخل القواطع الفرعية MCB.' },
      { id: 'N_OUT', label: 'N↑', role: 'N_OUT', wireColor: 'أزرق', wireHex: NU, description: 'مخرج الحيادي نحو القواطع الفرعية وقضيب N التابع لها.' },
    ],
    connectionInstructions: {
      summary: 'يجب أن يمر كل من الطور والحيادي الخاصين بالدارة المحمية عبر نفس القاطع التفاضلي.',
      phaseRule: 'يربط L↓ بمخرج القاطع الرئيسي وL↑ بمداخل القواطع الفرعية MCB.',
      neutralRule: 'يربط N↓ بحيادي الرئيسي وN↑ بمداخل حيادي MCBs التابعة له حصراً.',
      earthRule: 'لا يمر سلك التأريض PE داخل القاطع التفاضلي، بل يذهب مباشرة للأجهزة عبر قضيب PE.',
      polarityOrDirection: 'عدم تقاسم الحيادي بين قاطعين تفاضليين مختلفين.',
      wiringMistakes: [
        'إرجاع الحيادي إلى ما قبل القاطع التفاضلي (يؤدي لفصل فوري عند أي تشغيل).',
        'ملامسة N بسلك PE بعد القاطع التفاضلي.',
      ],
    },
    specifications: [
      { label: 'التيار الاسمي المتاح', value: '40 A / 63 A', ltr: true },
      { label: 'الحساسية التفاضلية (IΔn)', value: '30 mA (أو 300 mA للانتقائية)', ltr: true },
      { label: 'التوتر الاسمي', value: '230 V AC', ltr: true },
      { label: 'عدد الأقطاب', value: '2P (L + N)', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'استخدام حساسية 300mA لدوائر الحمامات والمآخذ', cause: 'الخلط بين حماية المعدات وحماية الأشخاص', prevention: 'استعمل دائماً 30mA لحماية الأشخاص في المنزل.' },
      { mistake: 'إهمال زر الاختبار الدوري (T)', cause: 'ظن أنه يعمل للأبد دون فحص', prevention: 'اضغط زر الاختبار شهرياً للتأكد من سلامة آلية الفصل الميكانيكية.' },
    ],
    safetyWarnings: [
      'القاطع التفاضلي 30mA يقلل خطر الصعق القاتل لكنه لا يغني عن التأريض السليم وعزل الأسلاك أو قطع التغذية قبل الصيانة.',
    ],
    circuitExample: {
      title: 'حماية الأشخاص في دارة مأخذ مؤرض عبر DDR 30mA',
      subtitle: 'كشف فرق التيار بين الطور L والحيادي N عند أي تسرب نحو الأرض PE',
      nodes: [
        { id: 'sup', symbolKey: 'supply', labelAr: 'مصدر 230V', x: 75, y: 115 },
        { id: 'rcd', symbolKey: 'rcd', labelAr: 'تفاضلي 30mA', x: 215, y: 115, isTarget: true },
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع MCB 20A', x: 345, y: 115 },
        { id: 'sock', symbolKey: 'socket', labelAr: 'مأخذ 2P+T', x: 470, y: 115 },
      ],
      wires: [
        { from: 'sup', to: 'rcd', role: 'L', arrow: true },
        { from: 'sup', to: 'rcd', role: 'N', via: [[145, 140]] },
        { from: 'rcd', to: 'mcb', role: 'L', arrow: true },
        { from: 'rcd', to: 'mcb', role: 'N', via: [[280, 140]] },
        { from: 'mcb', to: 'sock', role: 'L', arrow: true },
        { from: 'mcb', to: 'sock', role: 'N', via: [[408, 140]] },
        { from: 'sup', to: 'sock', role: 'PE', label: 'PE حماية أرضية', via: [[270, 195]] },
      ],
      steps: [
        'يمر الطور والحيادي معاً عبر ملف المقارنة داخل القاطع التفاضلي.',
        'في التشغيل السليم يتساوى تيار L وتيار N فتبقى الدارة مغلقة.',
        'عند أي تسرب تيار إلى الهيكل المؤرض PE يفصل التفاضلي فوراً.',
      ],
      currentNote: 'يقارن القاطع التفاضلي تيار L الخارج بتيار N العائد؛ أي فرق ≥30mA يؤدي لفصل الدارة.',
    },
    references: ['NF C 15-100 — الحماية التفاضلية 30mA', 'IEC 61008-1'],
  },

  mcb: {
    entryKey: 'res:mcb',
    domain: 'residential',
    componentId: 'mcb',
    componentNameAr: RES_CATALOG.mcb.name,
    componentNameEn: getResCompEnglishName('mcb'),
    category: 'التغذية والحماية ولوحة التوزيع',
    image: getResCompImageUrl('mcb'),
    electricalSymbol: 'mcb',
    symbolCaptionAr: 'قاطع آلي فرعي حراري-مغناطيسي لحماية دارة واحدة',
    description:
      'قاطع حماية فردي يُخصص لكل دارة فرعية داخل المنزل (دارة إنارة 10A/16A، دارة مآخذ 16A/20A، دارة فرن 32A) لحماية الأسلاك من السخونة الزائدة والقِصر الكهربائي.',
    purpose: {
      mainRole: 'حماية موصلات كل دارة فرعية حسب مقطع السلك (1.5mm²، 2.5mm²، 6mm²).',
      whyNeeded: 'إذا حدث عطل في دارة الإنارة أو المآخذ، يفصل القاطع الفرعي الخاص بها فقط دون إطفاء بقية المنزل.',
      problemSolved: 'يمنع انصهار عازل الأسلاك ونشوب حريق كهربائي بسبب زيادة الحمل أو دارة القِصر.',
      residentialUse: 'داخل لوحة التوزيع على سكة DIN، بعد القاطع التفاضلي.',
      differenceFromSimilar: 'يحمي من زيادة الحمل والقِصر فقط (حراري + مغناطيسي)، بعكس RCD الذي يحمي من التسرب الأرضي.',
    },
    workingPrinciple: {
      summary: 'يضم عنصرين للحماية: شريطاً ثنائي المعدن لزيادة الحمل، ووشيعة مغناطيسية للقِصر المفاجئ.',
      steps: [
        'في التيار الطبيعي ≤ العيار (مثلاً 16A) يظل القاطع مغلقاً ويمرر الكهرباء.',
        'عند زيادة الحمل المستمرة، يسخن الشريط الحراري وينحني ليفصل الدارة.',
        'عند حدوث قِصر (تلامس L وN)، تجذب الوشيعة المغناطيسية الذراع فوراً وتفصل في ميلي ثوانٍ.',
      ],
      states: [
        { label: 'مغلق (ON)', badge: 'ON', tone: 'on', detail: 'الدارة الفرعية مغذاة ومحمية وفق العيار المختار.' },
        { label: 'فصل زيادة حمل', badge: 'OVERLOAD', tone: 'warn', detail: 'مجموع الأجهزة تجاوز العيار الاسمي للقاطع.' },
        { label: 'فصل قِصر', badge: 'SHORT', tone: 'warn', detail: 'تماس مباشر بين الطور والحيادي في الدارة.' },
      ],
    },
    terminals: [
      { id: 'L_IN', label: 'L↓', role: 'L_IN', wireColor: 'بني / أحمر', wireHex: PH, description: 'مدخل الطور القادم من القاطع التفاضلي.' },
      { id: 'N_IN', label: 'N↓', role: 'N_IN', wireColor: 'أزرق', wireHex: NU, description: 'مدخل الحيادي القادم من القاطع التفاضلي.' },
      { id: 'L_OUT', label: 'L↑', role: 'L_OUT', wireColor: 'بني / أحمر', wireHex: PH, description: 'مخرج الطور نحو القاطعة أو المأخذ أو الجهاز.' },
      { id: 'N_OUT', label: 'N↑', role: 'N_OUT', wireColor: 'أزرق', wireHex: NU, description: 'مخرج الحيادي نحو الحمل أو قضيب الحيادي.' },
    ],
    connectionInstructions: {
      summary: 'اختر عيار القاطع بما يتناسب مع مقطع السلك، ثم وصل الدخول بالتفاضلي والخروج بالحمل.',
      phaseRule: '10A/16A لأسلاك الإنارة 1.5mm²، و20A للمآخذ 2.5mm²، و32A للفرن 6mm².',
      neutralRule: 'يوصل الحيادي بالقطب N ويخرج نحو الحيادي الخاص بالدارة نفسها.',
      earthRule: 'لا يدخل سلك PE إلى القاطع MCB.',
      polarityOrDirection: 'يدخل التيار من طرفي الإمداد ويخرج إلى دارة الحمل.',
      wiringMistakes: [
        'وضع قاطع 32A على سلك رفيع 1.5mm² (لا يفصل قبل احتراق السلك).',
        'تحميل قاطع إنارة بعدد كبير من المآخذ عالية الاستطاعة.',
      ],
    },
    specifications: [
      { label: 'العيارات المتوفرة', value: '10 / 16 / 20 / 32 A', ltr: true },
      { label: 'التوتر الاسمي', value: '230 V AC', ltr: true },
      { label: 'عدد الأقطاب المحمية', value: '1P+N / 2P', ltr: true },
      { label: 'آلية الحماية', value: 'حراري (زيادة حمل) + مغناطيسي (قِصر)' },
    ],
    commonMistakes: [
      { mistake: 'تركيب قاطع بعيار أكبر من تحمل السلك', cause: 'محاولة منع الفصل المتكرر بطريقة خاطئة', prevention: 'طابق العيار مع مقطع السلك حسب المعيار (1.5mm²→16A كحد أقصى، 2.5mm²→20A).' },
    ],
    safetyWarnings: [
      'لا ترفع عيار القاطع كحل لزيادة الأحمال دون استبدال الأسلاك بمقطع مناسب.',
    ],
    circuitExample: {
      title: 'حماية دارة إنارة بقاطع فرعي 16A',
      subtitle: 'تغذية عبر التفاضلي ← قاطع MCB 16A ← قاطعة بسيطة ← مصباح',
      nodes: [
        { id: 'rcd', symbolKey: 'rcd', labelAr: 'تفاضلي 30mA', x: 80, y: 120 },
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع MCB 16A', x: 205, y: 120, isTarget: true },
        { id: 'sw', symbolKey: 'switch_1way', labelAr: 'قاطعة S1', x: 335, y: 95 },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح 230V', x: 465, y: 120 },
      ],
      wires: [
        { from: 'rcd', to: 'mcb', role: 'L', arrow: true },
        { from: 'rcd', to: 'mcb', role: 'N', via: [[145, 145]] },
        { from: 'mcb', to: 'sw', role: 'L', arrow: true },
        { from: 'sw', to: 'lamp', role: 'SW', label: 'SW رجوع', arrow: true },
        { from: 'mcb', to: 'lamp', role: 'N', label: 'N', via: [[335, 165]] },
      ],
      steps: [
        'يتغذى القاطع الفرعي MCB من مخرج القاطع التفاضلي.',
        'يذهب الطور المحمي من مخرج MCB إلى القاطعة، بينما يذهب الحيادي إلى المصباح.',
        'عند زيادة التيار عن عيار MCB يفصل القاطع هذه الدارة وحدها.',
      ],
      currentNote: 'يحمي MCB سلك 1.5mm² من التيار الزائد أو القِصر بين الطور والحيادي.',
    },
    references: ['NF C 15-100 — جدول عيارات القواطع ومقاطع الأسلاك', 'IEC 60898-1'],
  },

  n_bar: {
    entryKey: 'res:n_bar',
    domain: 'residential',
    componentId: 'n_bar',
    componentNameAr: RES_CATALOG.n_bar.name,
    componentNameEn: getResCompEnglishName('n_bar'),
    category: 'التغذية والحماية ولوحة التوزيع',
    image: getResCompImageUrl('n_bar'),
    electricalSymbol: 'n_bar',
    symbolCaptionAr: 'قضيب نحاسي أزرق لتجميع وتوزيع موصلات الحيادي (N)',
    description:
      'بارة نحاسية معزولة باللون الأزرق داخل لوحة التوزيع تُستخدم لتجميع أسلاك الحيادي (N) الخاصة بالدارات وتوزيعها بشكل منظم وآمن دون تكديس الأسلاك في مسمار واحد.',
    purpose: {
      mainRole: 'توفير نقطة توزيع موثوقة ومشدودة ميكانيكياً لعدة أسلاك حيادي (N).',
      whyNeeded: 'مسمار القاطع الواحد لا يتسع لأكثر من سلكين عادة؛ وضع عدة أسلاك فيه يسبب ارتخاءً وشرارة وحرارة.',
      problemSolved: 'يمنع ضعف التوصيل وارتفاع حرارة نهايات الحيادي داخل اللوحة.',
      residentialUse: 'في القسم العلوي أو السفلي للوحة التوزيع الكهربائية.',
      differenceFromSimilar: 'مشابه في الشكل لقضيب التأريض PE لكنه معزول باللون الأزرق ومخصص للحيادي (N) فقط.',
    },
    workingPrinciple: {
      summary: 'معدن نحاسي عالي التوصيل يربط كل براغيه معاً كهربائياً ويمرر تيار العودة نحو القاطع التفاضلي.',
      steps: [
        'يدخل سلك الحيادي القادم من مخرج التفاضلي/القاطع إلى أحد أقطاب القضيب.',
        'تتفرع أسلاك الحيادي الزرقاء من بقية البراغي إلى المصابيح والمآخذ والأجهزة.',
        'يتجمع تيار العودة من الأحمال ويعود عبر السلك الرئيسي للقضيب.',
      ],
      states: [
        { label: 'توصيل مشترك', badge: 'BUS N', tone: 'on', detail: 'جميع الأقطاب الأربعة N1..N4 متصلة كهربائياً ببعضها.' },
      ],
    },
    terminals: [
      { id: 'N1', label: 'N1', role: 'BUS', wireColor: 'أزرق', wireHex: NU, description: 'قطب حيادي (مدخل أو تفرع).' },
      { id: 'N2', label: 'N2', role: 'BUS', wireColor: 'أزرق', wireHex: NU, description: 'قطب حيادي لتفرع دارة فرعية.' },
      { id: 'N3', label: 'N3', role: 'BUS', wireColor: 'أزرق', wireHex: NU, description: 'قطب حيادي لتفرع دارة فرعية.' },
      { id: 'N4', label: 'N4', role: 'BUS', wireColor: 'أزرق', wireHex: NU, description: 'قطب حيادي إضافي.' },
    ],
    connectionInstructions: {
      summary: 'يوصل بالحيادي N حصراً (بعد القاطع التفاضلي إذا كان يغذي دارات محمية بذلك التفاضلي).',
      phaseRule: 'يُمنع منعاً باتاً توصيل أي سلك طور (L) أو رجوع (SW) بقضيب N.',
      neutralRule: 'يدخل سلك الحيادي من مخرج التفاضلي/MCB وتتوزع منه خطوط N للأحمال.',
      earthRule: 'لا يوصل سلك PE بقضيب الحيادي مطلقاً.',
      polarityOrDirection: 'غير مستقطب؛ كل الأقطاب متكافئة كعقدة حيادي واحدة.',
      wiringMistakes: [
        'الخلط بين الحيادي قبل التفاضلي وبعده على نفس القضيب.',
        'ربط سلك أرضي PE في قضيب الحيادي N.',
      ],
    },
    specifications: [
      { label: 'الوظيفة', value: 'تجميع وتوزيع الحيادي (Neutral Busbar)' },
      { label: 'عدد الأقطاب', value: '4 أقطاب (N1 - N4)', ltr: true },
      { label: 'نوع الموصل المقبول', value: 'N (أزرق) فقط', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'ترك سلك غير مشدود جيداً في البرغي', cause: 'عدم إحكام الربط', prevention: 'شد كل برغي جيداً وتأكد بسحب خفيف أن السلك ثابت.' },
    ],
    safetyWarnings: [
      'سلك الحيادي يحمل نفس تيار الطور أثناء تشغيل الأجهزة، وقد يصبح عليه جهد خطير إذا انقطع المسار العائد؛ تعامل معه بحذر.',
    ],
    circuitExample: {
      title: 'توزيع الحيادي من اللوحة إلى مصباحين مستقلين',
      subtitle: 'تجميع عودة الحيادي من عدة أحمال عبر قضيب N الأزرق',
      nodes: [
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع MCB', x: 85, y: 120 },
        { id: 'nbar', symbolKey: 'n_bar', labelAr: 'قضيب الحيادي N', x: 245, y: 160, isTarget: true },
        { id: 'l1', symbolKey: 'lamp', labelAr: 'مصباح 1', x: 435, y: 75 },
        { id: 'l2', symbolKey: 'lamp', labelAr: 'مصباح 2', x: 435, y: 175 },
      ],
      wires: [
        { from: 'mcb', to: 'nbar', role: 'N', label: 'N رئيسي' },
        { from: 'nbar', to: 'l1', role: 'N', arrow: true },
        { from: 'nbar', to: 'l2', role: 'N', arrow: true },
        { from: 'mcb', to: 'l1', role: 'L', via: [[245, 70]] },
        { from: 'mcb', to: 'l2', role: 'L', via: [[245, 70], [340, 115]] },
      ],
      steps: [
        'يخرج سلك الحيادي من القاطع إلى قضيب N.',
        'يتفرع من القضيب سلكا حيادي أزرقان نحو كل مصباح.',
      ],
      currentNote: 'تتجمع تيارات العودة من المصباحين داخل قضيب N لتعود في مسار واحد نحو القاطع.',
    },
    references: ['NF C 15-100 — تنظيم أسلاك الحيادي داخل لوحة التوزيع'],
  },

  pe_bar: {
    entryKey: 'res:pe_bar',
    domain: 'residential',
    componentId: 'pe_bar',
    componentNameAr: RES_CATALOG.pe_bar.name,
    componentNameEn: getResCompEnglishName('pe_bar'),
    category: 'التغذية والحماية ولوحة التوزيع',
    image: getResCompImageUrl('pe_bar'),
    electricalSymbol: 'pe_bar',
    symbolCaptionAr: 'قضيب نحاسي أخضر/أصفر لتوزيع سلك التأريض الوقائي (PE)',
    description:
      'قضيب معدني مخصص لتجميع وتوزيع موصلات الحماية الأرضية (PE) ذات اللون الأخضر والأصفر من وتد التأريض الرئيسي إلى كل المآخذ والأجهزة ذات الهياكل المعدنية.',
    purpose: {
      mainRole: 'توحيد جميع خطوط التأريض في المنزل عند نقطة أرضية واحدة منخفضة المقاومة.',
      whyNeeded: 'ضمان مسار متصل وآمن لأي تيار تسرب من الغسالة أو السخان أو المآخذ إلى الأرض.',
      problemSolved: 'يمنع بقاء الهياكل المعدنية مكهربة ويعاون القاطع التفاضلي على الفصل الفوري عند العطل.',
      residentialUse: 'داخل لوحة التوزيع الكهربائية، متصل مباشرة بخط التأريض الرئيسي.',
      differenceFromSimilar: 'لا يُعزل عن الهيكل الأرضي ولا يمر عبر القاطع، بعكس قضيب الحيادي N المعزول.',
    },
    workingPrinciple: {
      summary: 'يوفر اتصالاً ميكانيكياً وكهربائياً مباشراً بين سلك الأرضي الرئيسي وجميع أسلاك PE الفرعية.',
      steps: [
        'يربط سلك التأريض الرئيسي (القادم من الأرض/المصدر) بالقطب الأول.',
        'يتصل كل مأخذ أو جهاز معدني (غسالة، سخان، فرن، مكيف) بقضيب PE عبر سلك أخضر/أصفر.',
        'عند تسرب الطور إلى هيكل الجهاز، ينساب تيار العطل عبر PE إلى الأرض مما يفعّل التفاضلي 30mA.',
      ],
      states: [
        { label: 'شبكة تأريض متصلة', badge: 'BUS PE', tone: 'on', detail: 'استمرارية أرضية كاملة لجميع أقطاب القضيب.' },
      ],
    },
    terminals: [
      { id: 'PE1', label: 'PE1', role: 'BUS', wireColor: 'أخضر / أصفر', wireHex: PE, description: 'قطب التأريض الرئيسي القادم من المصدر.' },
      { id: 'PE2', label: 'PE2', role: 'BUS', wireColor: 'أخضر / أصفر', wireHex: PE, description: 'تفرع التأريض للمآخذ أو الإنارة.' },
      { id: 'PE3', label: 'PE3', role: 'BUS', wireColor: 'أخضر / أصفر', wireHex: PE, description: 'تفرع التأريض للأجهزة الكهرومنزلية.' },
      { id: 'PE4', label: 'PE4', role: 'BUS', wireColor: 'أخضر / أصفر', wireHex: PE, description: 'تفرع إضافي للاستمرارية الأرضية.' },
    ],
    connectionInstructions: {
      summary: 'يربط بسلك PE الأخضر/الأصفر فقط دون مرور بأي قاطع أو مصهر.',
      phaseRule: 'ممنوع توصيل الطور L بقضيب التأريض (يسبب قِصراً أرضياً وخطراً فورياً).',
      neutralRule: 'ممنوع دمج سلك الحيادي N مع قضيب PE داخل لوحة الشقة.',
      earthRule: 'يربط مباشرة بالطرف الأرضي للمصدر وبجميع أطراف PE للمآخذ والأجهزة.',
      polarityOrDirection: 'غير مستقطب؛ المهم هو استمرارية الربط وشد البراغي.',
      wiringMistakes: [
        'نسيان توصيل PE من قضيب التأريض إلى المآخذ والأجهزة.',
        'استعمال لون غير الأخضر/الأصفر للتأريض.',
      ],
    },
    specifications: [
      { label: 'الوظيفة', value: 'تجميع وتوزيع التأريض الوقائي (PE Busbar)' },
      { label: 'عدد الأقطاب', value: '4 أقطاب (PE1 - PE4)', ltr: true },
      { label: 'نوع الموصل المقبول', value: 'PE (أخضر/أصفر) فقط', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'ترك جهاز غسالة أو سخان بدون ربطه بقضيب PE', cause: 'الاكتفاء بسلكي L وN', prevention: 'أوصل طرف PE لكل مأخذ وجهاز منزلي بقضيب التأريض.' },
    ],
    safetyWarnings: [
      'يُحظر تماماً قطع موصل PE بقاطع أو مفتاح؛ انقطاع التأريض يجعل هيكل الغسالة أو السخان مميتاً عند تسرب الكهرباء.',
    ],
    circuitExample: {
      title: 'حماية مأخذ وغسالة عبر قضيب التأريض PE',
      subtitle: 'توصيل متصل ومباشر من نقطة التأريض الرئيسية إلى الأجهزة',
      nodes: [
        { id: 'sup', symbolKey: 'supply', labelAr: 'تأريض المصدر', x: 80, y: 120 },
        { id: 'pebar', symbolKey: 'pe_bar', labelAr: 'قضيب التأريض PE', x: 245, y: 120, isTarget: true },
        { id: 'sock', symbolKey: 'socket', labelAr: 'مأخذ 2P+T', x: 445, y: 75 },
        { id: 'wash', symbolKey: 'washer', labelAr: 'غسالة مؤرضة', x: 445, y: 175 },
      ],
      wires: [
        { from: 'sup', to: 'pebar', role: 'PE', label: 'PE رئيسي', arrow: true },
        { from: 'pebar', to: 'sock', role: 'PE', arrow: true },
        { from: 'pebar', to: 'wash', role: 'PE', arrow: true },
      ],
      steps: [
        'يصل خط التأريض الرئيسي من المصدر إلى قضيب PE.',
        'تتوزع أسلاك PE الخضراء/الصفراء إلى المآخذ وهياكل الأجهزة الرطبة.',
      ],
      currentNote: 'في الحالة السليمة لا يمر تيار في PE؛ وعند تسرب الكهرباء يفرغ تيار العطل للأرض بأمان.',
    },
    references: ['NF C 15-100 — الموصل الوقائي وتساوي الكمون', 'IEC 60364-5-54'],
  },

  junction_box: {
    entryKey: 'res:junction_box',
    domain: 'residential',
    componentId: 'junction_box',
    componentNameAr: RES_CATALOG.junction_box.name,
    componentNameEn: getResCompEnglishName('junction_box'),
    category: 'الموصلات والمسارات والعلب',
    image: getResCompImageUrl('junction_box'),
    electricalSymbol: 'junction_box',
    symbolCaptionAr: 'علبة توصيل وتفرع لتجميع التوصيلات وحمايتها',
    description:
      'علبة بلاستيكية متينة توضع في الجدار أو السقف لحماية نقاط تفرع الأسلاك وتوصيلاتها (بواسطة مرابط Wago أو Domino)، مع إبقاء الوصلات سهلة الفحص والصيانة.',
    purpose: {
      mainRole: 'حماية نقاط وصل وتفريع الأسلاك ميكانيكياً وعزلها عن الجدار والغبار والرطوبة.',
      whyNeeded: 'يُمنع وصل الأسلاك أو تفريعها داخل الجدار أو داخل الأنبوب مباشرة بدون علبة يسهل الوصول إليها.',
      problemSolved: 'يمنع التلامس العشوائي أو الشرارة داخل الجدران ويجعل تتبع الأعطال واضحاً.',
      residentialUse: 'فوق القواطع وفي الممرات وعند تفرع خطوط الإنارة أو المآخذ بين الغرف.',
      differenceFromSimilar: 'تُربط داخلها الأسلاك المتصلة كهربائياً (على عكس الأنبوب conduit الذي يمرر الأسلاك معزولة دون خلطها).',
    },
    workingPrinciple: {
      summary: 'في نموذج التركيب التعليمي تمثل علبة التفرع عقدة ربط؛ لذا يجب أن تجمع أسلاكاً من نفس الدور الكهربائي فقط.',
      steps: [
        'تدخل الأنابيب والأسلاك إلى العلبة من الفتحات الجانبية الأربعة.',
        'في الحقيقة تُربط أسلاك كل لون معاً بمرابط معزولة (L مع L، وN مع N، وPE مع PE).',
        'ملاحظة مهمة في المحاكي: أقطاب العلبة الأربعة تمثل وصلة مشتركة واحدة، لذا لا تدمج طور L وحيادي N داخل علبة واحدة في المحاكاة!',
      ],
      states: [
        { label: 'عقدة موحدة الدور', badge: 'OK', tone: 'on', detail: 'تفرع أسلاك من نفس الدور (مثلاً L→L أو N→N).' },
        { label: 'خلط أدوار داخل العلبة', badge: 'FAULT', tone: 'warn', detail: 'توصيل L مع N أو أدوار مختلفة في نفس العقدة يسبب قصراً/خلطاً.' },
      ],
    },
    terminals: [
      { id: 'T1', label: '1', role: 'BUS', wireColor: 'حسب الخط الموصول', wireHex: '#64748b', description: 'مدخل/مخرج تفرع أيسر.' },
      { id: 'T2', label: '2', role: 'BUS', wireColor: 'حسب الخط الموصول', wireHex: '#64748b', description: 'مدخل/مخرج تفرع أيمن.' },
      { id: 'T3', label: '3', role: 'BUS', wireColor: 'حسب الخط الموصول', wireHex: '#64748b', description: 'مدخل/مخرج تفرع علوي.' },
      { id: 'T4', label: '4', role: 'BUS', wireColor: 'حسب الخط الموصول', wireHex: '#64748b', description: 'مدخل/مخرج تفرع سفلي.' },
    ],
    connectionInstructions: {
      summary: 'استخدم العلبة لتفريع دور واحد (مثلاً تفريع خط الطور L أو الحيادي N إلى غرفتين) أو مع مرابط منفصلة.',
      phaseRule: 'تفريع الطور L إلى فرعين متوازيين.',
      neutralRule: 'تفريع الحيادي N بعلبة أو طرف مستقل.',
      earthRule: 'تفريع التأريض PE بعلبة أو طرف مستقل.',
      polarityOrDirection: 'الأقطاب 1، 2، 3، 4 متصلة ببعضها؛ تجنب خلط أدوار مختلفة على نفس العلبة.',
      wiringMistakes: [
        'إدخال L وN معاً على أقطاب نفس العلبة في المخطط يؤدي لقِصر مباشر.',
        'إغلاق علبة تفرع داخل الإسمنت دون غطاء قابل للفتح.',
      ],
    },
    specifications: [
      { label: 'نوع العلبة', value: 'علبة تفرع جدارية (Junction Box)' },
      { label: 'الأقطاب المنطقية', value: '4 مداخل متصلة (1 - 4)', ltr: true },
      { label: 'الاستخدام', value: 'تفرع وتوزيع خط موحد الدور' },
    ],
    commonMistakes: [
      { mistake: 'خلط سلك الطور مع الحيادي أو التأريض في عقدة واحدة', cause: 'عدم الانتباه إلى أن الأقطاب الأربعة مشتركة', prevention: 'اجعل كل علبة لتفريع لون/دور واحد، أو استعمل أنبوب conduit لمرور أدوار مختلفة.' },
    ],
    safetyWarnings: [
      'يجب أن تبقى علب التفرع مزودة بغطاء محكم وقابلة للوصول للصيانة دون تكسير الجدار.',
    ],
    circuitExample: {
      title: 'تفريع خط الطور L لتغذية قاطعتي إنارة متجاورتين',
      subtitle: 'توزيع الطور القادم من القاطع MCB إلى S1 وS2 عبر علبة التفرع',
      nodes: [
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع MCB 16A', x: 80, y: 120 },
        { id: 'jb', symbolKey: 'junction_box', labelAr: 'علبة تفرع (L)', x: 245, y: 120, isTarget: true },
        { id: 's1', symbolKey: 'switch_1way', labelAr: 'قاطعة غرفة 1', x: 430, y: 75 },
        { id: 's2', symbolKey: 'switch_1way', labelAr: 'قاطعة غرفة 2', x: 430, y: 165 },
      ],
      wires: [
        { from: 'mcb', to: 'jb', role: 'L', label: 'L رئيسي', arrow: true },
        { from: 'jb', to: 's1', role: 'L', label: 'فرع 1', arrow: true },
        { from: 'jb', to: 's2', role: 'L', label: 'فرع 2', arrow: true },
      ],
      steps: [
        'يصل خط الطور L من القاطع الآلي إلى المدخل 1 للعلبة.',
        'يتفرع خطان مستقلان من المخرجين 2 و3 نحو قاطعتي الإنارة.',
      ],
      currentNote: 'يمر تيار الطور عبر العلبة ويتفرع بين الغرفتين بأمان مع الحفاظ على دور موحد.',
    },
    references: ['NF C 15-100 — علب التوصيل والوصول للصيانة'],
  },

  conduit: {
    entryKey: 'res:conduit',
    domain: 'residential',
    componentId: 'conduit',
    componentNameAr: RES_CATALOG.conduit.name,
    componentNameEn: getResCompEnglishName('conduit'),
    category: 'الموصلات والمسارات والعلب',
    image: getResCompImageUrl('conduit'),
    electricalSymbol: 'conduit',
    symbolCaptionAr: 'أنبوب تمديد كهربائي (ICTA / IRL) لحماية الأسلاك داخل المسار',
    description:
      'قناة أو أنبوب بلاستيكي مموّج أو صلب تمر بداخله الأسلاك الكهربائية المعزولة لحمايتها من الصدمات والرطوبة وتسهيل سحبها واستبدالها مستقبلاً.',
    purpose: {
      mainRole: 'تأمين مسار ميكانيكي محمي وممرر للأسلاك داخل الجدران والأسقف.',
      whyNeeded: 'تمديد الأسلاك المكشوفة داخل الإسمنت يسبب تآكل العازل ويمنع صيانتها لاحقاً.',
      problemSolved: 'يحمي الموصلات ويحافظ على استمرارية السلك من المدخل إلى المخرج دون قص أو خلط.',
      residentialUse: 'بين لوحة التوزيع وعلب المفاتيح والمآخذ والمصابيح داخل الجدران أو السقف.',
      differenceFromSimilar: 'يمرر السلك من نقطة لأخرى كقناة عبور (PASS) دون دمج أسلاك مختلفة داخله، بخلاف علبة التفرع.',
    },
    workingPrinciple: {
      summary: 'يعمل كممر عبور معزول ينقل الموصل الموصول من طرف المدخل (A) إلى طرف المخرج (B).',
      steps: [
        'يدخل السلك في طرف المدخل (A) مع المحافظة على نوعه ولونه.',
        'يخرج من طرف المخرج (B) مكملاً طريقه إلى الجهاز المستهدف.',
        'ملاحظة في المحاكي: يعامل الأنبوب كمسار تمرير متواصل لخط واحد بين نقطتين دون تغيير دوره.',
      ],
      states: [
        { label: 'مسار تمرير نشط', badge: 'PASS', tone: 'on', detail: 'يمرر الموصل بأمان من المدخل إلى المخرج.' },
      ],
    },
    terminals: [
      { id: 'A', label: 'مدخل', role: 'PASS', wireColor: 'حسب السلك المار', wireHex: '#64748b', description: 'نقطة دخول الموصل إلى القناة.' },
      { id: 'B', label: 'مخرج', role: 'PASS', wireColor: 'حسب السلك المار', wireHex: '#64748b', description: 'نقطة خروج الموصل نحو الوجهة.' },
    ],
    connectionInstructions: {
      summary: 'صل طرف المدخل بالطرف القادم من اللوحة وطرف المخرج بالطرف المتجه للجهاز بنفس نوع السلك.',
      phaseRule: 'إذا مررت فيه سلك L، اجعل السلكين على طرفيه من نوع L.',
      neutralRule: 'إذا مررت فيه سلك N، اجعل السلكين على طرفيه من نوع N.',
      earthRule: 'في التمديدات الحقيقية تُسحب L وN وPE داخل الأنبوب (لا تتجاوز نسبة الامتلاء ثلث قطر الأنبوب لتسهيل السحب).',
      polarityOrDirection: 'لا يوجد استقطاب؛ يعمل في الاتجاهين.',
      wiringMistakes: [
        'حشر عدد كبير من الأسلاك داخل أنبوب ضيق (∅16mm) مما يمنع التهوية والسحب.',
      ],
    },
    specifications: [
      { label: 'النوع الشائع', value: 'أنبوب مرن مموّج ICTA ∅16 / ∅20 mm', ltr: true },
      { label: 'الوظيفة المنطقية', value: 'مسار عبور PASS (مدخل ↔ مخرج)' },
      { label: 'الأطراف', value: '2 (مدخل A، مخرج B)' },
    ],
    commonMistakes: [
      { mistake: 'ترك ثنيات حادة في الأنبوب داخل الجدار', cause: 'الالتفاف الحاد دون قوس واسع', prevention: 'اترك انحناءً ناعماً لتسهيل تمرير الأسلاك مستقبلاً.' },
    ],
    safetyWarnings: [
      'امنع تمرير أسلاك الجهد العالي (230V) مع كابلات الشبكة والهاتف داخل نفس الأنبوب.',
    ],
    circuitExample: {
      title: 'حماية مسار سلك الرجوع SW من القاطعة إلى المصباح داخل الجدار',
      subtitle: 'تمديد سلك الإنارة داخل أنبوب ∅16 وصولاً إلى نقطة السقف',
      nodes: [
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع MCB 16A', x: 75, y: 120 },
        { id: 'sw', symbolKey: 'switch_1way', labelAr: 'قاطعة S1', x: 195, y: 95 },
        { id: 'cond', symbolKey: 'conduit', labelAr: 'أنبوب تمديد ∅16', x: 330, y: 95, isTarget: true },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح سقف', x: 465, y: 120 },
      ],
      wires: [
        { from: 'mcb', to: 'sw', role: 'L', arrow: true },
        { from: 'sw', to: 'cond', role: 'SW', arrow: true },
        { from: 'cond', to: 'lamp', role: 'SW', arrow: true },
        { from: 'mcb', to: 'lamp', role: 'N', label: 'N', via: [[275, 165]] },
      ],
      steps: [
        'يخرج سلك الرجوع SW من القاطعة ويدخل الأنبوب المحمي.',
        'يكمل السلك مساره عبر الأنبوب وصولاً إلى مصباح السقف.',
      ],
      currentNote: 'يمر تيار المصباح داخل السلك المحمي بالأنبوب دون تماس مباشر مع مواد البناء.',
    },
    references: ['NF C 15-100 — مسارات الأنابيب وقواعد الإشغال'],
  },

  switch_1way: {
    entryKey: 'res:switch_1way',
    domain: 'residential',
    componentId: 'switch_1way',
    componentNameAr: RES_CATALOG.switch_1way.name,
    componentNameEn: getResCompEnglishName('switch_1way'),
    category: 'مفاتيح وأجهزة التحكم السكنية',
    image: getResCompImageUrl('switch_1way'),
    electricalSymbol: 'switch_1way',
    symbolCaptionAr: 'قاطعة أحادية الاتجاه (Simple Allumage) للتحكم من نقطة واحدة',
    description:
      'مفتاح إنارة جداري بسيط يقطع أو يصل سلك الطور المتجه نحو مصباح أو مجموعة مصابيح من نقطة تحكم واحدة داخل الغرفة.',
    purpose: {
      mainRole: 'تشغيل وإطفاء الإنارة يدوياً من مكان واحد (مثل مدخل الغرفة).',
      whyNeeded: 'لا يمكن ترك المصابيح مضاءة دائماً أو التحكم بها من لوحة التوزيع.',
      problemSolved: 'يوفر تحكماً مريحاً وآمناً مع قطع الطور مباشرة عن المصباح عند الإطفاء.',
      residentialUse: 'غرف النوم، المكاتب، دورات المياه، المطابخ الصغيرة.',
      differenceFromSimilar: 'لها قطبان فقط (COM وL1) للتحكم من مكان واحد، بعكس قاطعة ذهاب وإياب (3 أقطاب) أو الزر الضاغط (يرتد فورياً).',
    },
    workingPrinciple: {
      summary: 'تماس ميكانيكي ثنائي الوضع (مفتوح أو مغلق) يُوصل على التسلسل في سلك الطور فقط.',
      steps: [
        'في الوضع المغلق (ON): يصل الطور L من القطب COM إلى القطب L1 (سلك الرجوع SW) فيضيء المصباح.',
        'في الوضع المفتوح (OFF): ينقطع الطور تماماً عن سلك الرجوع فينطفئ المصباح بأمان.',
      ],
      states: [
        { label: 'مفتوحة (OFF)', badge: 'OFF', tone: 'off', detail: 'المصباح مطفأ ومعزول عن الطور.' },
        { label: 'مغلقة (ON)', badge: 'ON', tone: 'on', detail: 'يمر الطور عبر سلك الرجوع SW لتشغيل المصباح.' },
      ],
    },
    terminals: [
      { id: 'COM', label: 'COM', role: 'COM', wireColor: 'بني / أحمر (L)', wireHex: PH, description: 'القطب المشترك: يستقبل سلك الطور L القادم من قاطع MCB.' },
      { id: 'L1', label: 'L1', role: 'L1', wireColor: 'برتقالي (SW)', wireHex: SW, description: 'مخرج الرجوع SW المتجه إلى المصباح.' },
    ],
    connectionInstructions: {
      summary: 'تُركب القاطعة على التسلسل في سلك الطور (L) فقط؛ ولا يُوصل بها سلك الحيادي (N) أبداً!',
      phaseRule: 'يأتي سلك الطور L من قاطع الإنارة (10A/16A) إلى قطب COM.',
      neutralRule: 'يذهب الحيادي N مباشرة من القاطع إلى المصباح دون المرور بالقاطعة.',
      earthRule: 'القاطعات البلاستيكية لا تحتاج عادة سلك PE، لكن المصباح يتصل بـ PE.',
      polarityOrDirection: 'يدخل الطور إلى COM ويخرج الرجوع SW من L1 نحو المصباح.',
      wiringMistakes: [
        'قطع سلك الحيادي N بدل الطور L (خطر قاتل: يبقى المصباح حياً بـ 230V حتى وهو مطفأ!).',
        'توصيل L وN على طرفي القاطعة (يؤدي لقِصر مباشر بمجرد الضغط عليها!).',
      ],
    },
    specifications: [
      { label: 'التيار الاسمي النموذجي', value: '10 AX / 250 V~', ltr: true },
      { label: 'الأقطاب', value: '2 (COM, L1)', ltr: true },
      { label: 'مقطع السلك القياسي', value: '1.5 mm²', ltr: true },
      { label: 'التبديل التفاعلي', value: 'نعم (نقر لفتح/إغلاق الإنارة)' },
    ],
    commonMistakes: [
      { mistake: 'توصيل القاطعة على سلك الحيادي N', cause: 'عدم التمييز بين ألوان الأسلاك', prevention: 'تحقق دائماً من أن COM يستقبل سلك الطور (L) القادم من القاطع.' },
    ],
    safetyWarnings: [
      'أخطر خطأ شائع في الإنارة هو قطع الحيادي بدل الطور؛ يبدو المصباح مطفأً لكن غلافه وأسلاكه تبقى تحت جهد 230V.',
    ],
    circuitExample: {
      title: 'دارة إنارة بسيطة (Simple Allumage)',
      subtitle: 'مصدر 230V + قاطع MCB 16A + قاطعة بسيطة (على الطور) + مصباح',
      nodes: [
        { id: 'sup', symbolKey: 'supply', labelAr: 'مصدر 230V', x: 75, y: 120 },
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع MCB 16A', x: 195, y: 120 },
        { id: 'sw', symbolKey: 'switch_1way', labelAr: 'قاطعة بسيطة S1', x: 330, y: 80, isTarget: true },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح 230V', x: 465, y: 120 },
      ],
      wires: [
        { from: 'sup', to: 'mcb', role: 'L', arrow: true },
        { from: 'sup', to: 'mcb', role: 'N', via: [[135, 145]] },
        { from: 'mcb', to: 'sw', role: 'L', label: 'L → COM', arrow: true },
        { from: 'sw', to: 'lamp', role: 'SW', label: 'SW (رجوع)', arrow: true },
        { from: 'mcb', to: 'lamp', role: 'N', label: 'N مباشر', via: [[330, 165]] },
      ],
      steps: [
        'ينتقل الطور L من القاطع MCB إلى القطب المشترك COM في القاطعة.',
        'عند غلق القاطعة يكمل التيار عبر سلك الرجوع SW إلى المصباح.',
        'يعود التيار عبر السلك الأزرق N مباشرة إلى القاطع دون المرور بالقاطعة.',
      ],
      currentNote: 'القاطعة تتحكم في سلك الطور L فقط، لضمان انعدام التوتر عند المصباح أثناء الإطفاء.',
    },
    references: ['NF C 15-100 — قواعد إنارة Simple Allumage (قطع الطور وجوباً)'],
  },

  switch_2way: {
    entryKey: 'res:switch_2way',
    domain: 'residential',
    componentId: 'switch_2way',
    componentNameAr: RES_CATALOG.switch_2way.name,
    componentNameEn: getResCompEnglishName('switch_2way'),
    category: 'مفاتيح وأجهزة التحكم السكنية',
    image: getResCompImageUrl('switch_2way'),
    electricalSymbol: 'switch_2way',
    symbolCaptionAr: 'قاطعة ذهاب وإياب (Va-et-vient) بثلاثة أقطاب (COM / L1 / L2)',
    description:
      'مفتاح تبديل ذو ثلاث نقاط توصيل يُستعمل في أزواج (قاطعتان) للتحكم في مصباح واحد أو مجموعة مصابيح من نقطتين مختلفتين، مثل طرفي رواق أو غرفتين بمدخلين.',
    purpose: {
      mainRole: 'تشغيل وإطفاء نفس الإنارة بشكل مستقل من مكانين مختلفين.',
      whyNeeded: 'في الرواق الطويل أو الدرج أو غرفة النوم الكبيرة يحتاج الساكن لتشغيل النور من المدخل وإطفائه من الطرف الآخر.',
      problemSolved: 'يغني عن المشي في الظلام لإطفاء الإنارة من نقطة وحيدة.',
      residentialUse: 'الممرات، غرف النوم ذات بابين أو عند السرير، الصالات، والسلالم من طابقين.',
      differenceFromSimilar: 'لها 3 أقطاب (COM + مخرجا تحويل L1 وL2)، أما القاطعة البسيطة فلها قطبان، والتبادلية لها 4 أقطاب.',
    },
    workingPrinciple: {
      summary: 'يصل القطب المشترك COM إما بالمسار L1 أو بالمسار L2؛ وتُربط القاطعتان عبر سلكي مراسلة (Navettes).',
      steps: [
        'تستقبل القاطعة الأولى سلك الطور L عند COM وتبدل بين سلكي المراسلة L1 وL2.',
        'تستقبل القاطعة الثانية سلكي المراسلة عند L1 وL2 ويخرج من COM الخاص بها سلك الرجوع SW نحو المصباح.',
        'يضيء المصباح فقط إذا كانت القاطعتان في نفس المسار (كلاهما على L1 أو كلاهما على L2).',
      ],
      states: [
        { label: 'وضعية L1', badge: 'L1', tone: 'on', detail: 'القطب المشترك COM متصل بالمسار العلوي L1.' },
        { label: 'وضعية L2', badge: 'L2', tone: 'off', detail: 'القطب المشترك COM متصل بالمسار السفلي L2.' },
      ],
    },
    terminals: [
      { id: 'COM', label: 'COM', role: 'COM', wireColor: 'بني L (في الأولى) / برتقالي SW (في الثانية)', wireHex: PH, description: 'القطب المشترك للتبديل.' },
      { id: 'L1', label: 'L1', role: 'L1', wireColor: 'برتقالي / بنفسجي (SW)', wireHex: SW, description: 'سلك المراسلة الأول (Navette 1) نحو القاطعة المقابلة.' },
      { id: 'L2', label: 'L2', role: 'L2', wireColor: 'برتقالي / بنفسجي (SW)', wireHex: SW, description: 'سلك المراسلة الثاني (Navette 2) نحو القاطعة المقابلة.' },
    ],
    connectionInstructions: {
      summary: 'اربط L1 بالاولى مع L1 بالثانية، وL2 مع L2، وضع الطور على COM الأولى والمصباح على COM الثانية.',
      phaseRule: 'يصل الطور L إلى COM القاطعة الأولى فقط.',
      neutralRule: 'يذهب الحيادي N مباشرة إلى المصباح.',
      earthRule: 'يتصل التأريض PE بتركيب المصباح عند الحاجة.',
      polarityOrDirection: 'مهم جداً: لا توصل الطور بـ L1 أو L2؛ مكانه الصحيح هو COM.',
      wiringMistakes: [
        'توصيل الطور أو المصباح في L1 بدلاً من COM (يسبب خللاً في التبديل أو قِصراً).',
        'عدم توصيل سلكي المراسلة بين القاطعتين.',
      ],
    },
    specifications: [
      { label: 'التيار الاسمي النموذجي', value: '10 AX / 250 V~', ltr: true },
      { label: 'الأقطاب', value: '3 (COM, L1, L2)', ltr: true },
      { label: 'سلكا الربط بينهما', value: '2 × 1.5 mm² (Navettes)', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'وضع الطور على L1 بدل COM', cause: 'عدم قراءة الرمز خلف المفتاح', prevention: 'اقرأ وسم P / COM / L جيداً قبل شد الأسلاك.' },
    ],
    safetyWarnings: [
      'إذا كنت تريد 3 نقاط تحكم أو أكثر، استعمل قاطعة تبادلية بينهما أو نظام المرحل النبضي (Télérupteur) لتبسيط الأسلاك.',
    ],
    circuitExample: {
      title: 'دارة ذهاب وإياب كاملة (Va-et-vient)',
      subtitle: 'التحكم في مصباح واحد من قاطعتين عبر سلكي مراسلة L1 وL2',
      nodes: [
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع MCB 16A', x: 75, y: 120 },
        { id: 'vv1', symbolKey: 'switch_2way', labelAr: 'قاطعة ذهاب 1', x: 195, y: 95, isTarget: true },
        { id: 'vv2', symbolKey: 'switch_2way', labelAr: 'قاطعة إياب 2', x: 340, y: 95 },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح 230V', x: 470, y: 120 },
      ],
      wires: [
        { from: 'mcb', to: 'vv1', role: 'L', label: 'L → COM', arrow: true },
        { from: 'vv1', to: 'vv2', role: 'SW', label: 'Navettes L1/L2', arrow: true },
        { from: 'vv1', to: 'vv2', role: 'SW', via: [[268, 122]] },
        { from: 'vv2', to: 'lamp', role: 'SW', label: 'SW ← COM', arrow: true },
        { from: 'mcb', to: 'lamp', role: 'N', label: 'N مباشر', via: [[268, 175]] },
      ],
      steps: [
        'يدخل الطور L إلى COM في القاطعة الأولى.',
        'يمر سلكا مراسلة (Navettes) بين L1↔L1 وL2↔L2.',
        'يخرج سلك الرجوع SW من COM القاطعة الثانية نحو المصباح.',
      ],
      currentNote: 'تغيير أي قاطعة يبدّل المسار الفعال؛ إما يغلق الدارة على نفس الخط فيضيء المصباح، أو يفتحها فينطفئ.',
    },
    references: ['NF C 15-100 — تركيب ذهاب وإياب (Va-et-vient)'],
  },

  switch_intermediate: {
    entryKey: 'res:switch_intermediate',
    domain: 'residential',
    componentId: 'switch_intermediate',
    componentNameAr: RES_CATALOG.switch_intermediate.name,
    componentNameEn: getResCompEnglishName('switch_intermediate'),
    category: 'مفاتيح وأجهزة التحكم السكنية',
    image: getResCompImageUrl('switch_intermediate'),
    electricalSymbol: 'switch_intermediate',
    symbolCaptionAr: 'قاطعة تبادلية (Permutateur) بأربعة أقطاب لثلاث نقاط تحكم فأكثر',
    description:
      'مفتاح بأربعة أقطاب يُوضع وسط سلكي المراسلة بين قاطعتي ذهاب وإياب، ليُمكّن من التحكم في الإنارة من 3 نقاط أو أكثر عن طريق عكس توصيل السلكين (متوازٍ = أو متصالب ×).',
    purpose: {
      mainRole: 'إضافة نقطة تحكم ثالثة (أو أكثر) إلى دارة ذهاب وإياب قائمة.',
      whyNeeded: 'قاعتان كبيرتان أو غرفة بثلاثة أبواب تحتاج أكثر من مفتاحين دون الحاجة للوحة تيليريبتور.',
      problemSolved: 'يعكس مسار المراسلتين لتغيير حالة المصباح من موضع وسطي.',
      residentialUse: 'الغرف متعددة المداخل أو الممرات ثلاثية الأبواب.',
      differenceFromSimilar: 'لها 4 أقطاب بدون قطب COM؛ تُوصل دائماً بين قاطعتي ذهاب وإياب، بخلاف الزر الضاغط مع المرحل النبضي.',
    },
    workingPrinciple: {
      summary: 'في إحدى الوضعيتين يمرر الخطين بشكل مستقيم (L1→R1, L2→R2)، وفي الأخرى يبدّل بينهما بشكل متصالب (L1→R2, L2→R1).',
      steps: [
        'الوضع المتوازي (=): يتصل L1 بـ R1 وL2 بـ R2 دون تقاطع.',
        'الوضع المتصالب (×): ينعكس المسار فيتصل L1 بـ R2 وL2 بـ R1، مما يقلب حالة المصباح مهما كانت وضعية المفتاحين الطرفيين.',
      ],
      states: [
        { label: 'متوازي (=)', badge: 'PERM =', tone: 'off', detail: 'يمرر سلكي المراسلة مباشرة دون عكس.' },
        { label: 'متصالب (×)', badge: 'PERM ×', tone: 'on', detail: 'يعكس سلكي المراسلة لتبديل حالة الإنارة.' },
      ],
    },
    terminals: [
      { id: 'L1', label: 'L1', role: 'L1', wireColor: 'SW (مراسلة 1 يسار)', wireHex: SW, description: 'مدخل سلك المراسلة الأول من القاطعة 1.' },
      { id: 'L2', label: 'L2', role: 'L2', wireColor: 'SW (مراسلة 2 يسار)', wireHex: SW, description: 'مدخل سلك المراسلة الثاني من القاطعة 1.' },
      { id: 'R1', label: 'R1', role: 'R1', wireColor: 'SW (مراسلة 1 يمين)', wireHex: SW, description: 'مخرج سلك المراسلة الأول إلى القاطعة 2.' },
      { id: 'R2', label: 'R2', role: 'R2', wireColor: 'SW (مراسلة 2 يمين)', wireHex: SW, description: 'مخرج سلك المراسلة الثاني إلى القاطعة 2.' },
    ],
    connectionInstructions: {
      summary: 'يدخل سلكا المراسلة القادمان من القاطعة الأولى إلى L1/L2، ويخرج سلكا المراسلة إلى القاطعة الثانية من R1/R2.',
      phaseRule: 'يمر الطور متحولاً عبر سلكي المراسلة SW ولا يأتي مباشرة إلى التبادلية.',
      neutralRule: 'الحيادي N يذهب مباشرة إلى المصباح.',
      earthRule: 'الأرضي PE يتصل بالمصباح عند الحاجة.',
      polarityOrDirection: 'افصل أقطاب الدخول (L1, L2) في جهة وأقطاب الخروج (R1, R2) في الجهة الأخرى.',
      wiringMistakes: [
        'جمع سلكي نفس القاطعة في جهة الدخول والخروج خطأً (يفشل العكس أو يحدث تلامساً دائماً).',
      ],
    },
    specifications: [
      { label: 'التيار الاسمي النموذجي', value: '10 AX / 250 V~', ltr: true },
      { label: 'الأقطاب', value: '4 (L1, L2, R1, R2)', ltr: true },
      { label: 'الوظيفة', value: 'عكس مساري المراسلة (= / ×)' },
    ],
    commonMistakes: [
      { mistake: 'وضع التبادلية في بداية أو نهاية الدارة بدل الوسط', cause: 'التشابه الظاهري لوجوه المفاتيح', prevention: 'القاطعة التبادلية توضع دائماً في الوسط بين قاطعتي Va-et-vient.' },
    ],
    safetyWarnings: [
      'تأكد من عزل سلكي المراسلة وعدم ملامستهما للحيادي N.',
    ],
    circuitExample: {
      title: 'تحكم في مصباح من 3 نقاط (ذهاب وإياب + تبادلية)',
      subtitle: 'قاطعة ذهاب 1 ← قاطعة تبادلية (وسط) ← قاطعة إياب 2 ← مصباح',
      nodes: [
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع 16A', x: 65, y: 120 },
        { id: 'vv1', symbolKey: 'switch_2way', labelAr: 'ذهاب وإياب 1', x: 165, y: 95 },
        { id: 'perm', symbolKey: 'switch_intermediate', labelAr: 'تبادلية (وسط)', x: 280, y: 95, isTarget: true },
        { id: 'vv2', symbolKey: 'switch_2way', labelAr: 'ذهاب وإياب 2', x: 390, y: 95 },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح', x: 495, y: 120 },
      ],
      wires: [
        { from: 'mcb', to: 'vv1', role: 'L', arrow: true },
        { from: 'vv1', to: 'perm', role: 'SW', arrow: true },
        { from: 'perm', to: 'vv2', role: 'SW', arrow: true },
        { from: 'vv2', to: 'lamp', role: 'SW', arrow: true },
        { from: 'mcb', to: 'lamp', role: 'N', via: [[280, 175]] },
      ],
      steps: [
        'ينتقل سلكا المراسلة من القاطعة الأولى إلى مدخلي التبادلية.',
        'تعكس التبادلية أو تمرر السلكين نحو القاطعة الطرفية الثانية.',
        'التبديل في أي من المفاتيح الثلاثة يغيّر حالة المصباح فوراً.',
      ],
      currentNote: 'كل تغيير في التبادلية يقلب تقاطع السلكين (= ↔ ×) مما يبدّل استمرارية المسار للمصباح.',
    },
    references: ['NF C 15-100 — التركيب التبادلي (Permutateur)'],
  },

  push_button: {
    entryKey: 'res:push_button',
    domain: 'residential',
    componentId: 'push_button',
    componentNameAr: RES_CATALOG.push_button.name,
    componentNameEn: getResCompEnglishName('push_button'),
    category: 'مفاتيح وأجهزة التحكم السكنية',
    image: getResCompImageUrl('push_button'),
    electricalSymbol: 'push_button',
    symbolCaptionAr: 'زر ضاغط لحظي (Bouton Poussoir) يرتد تلقائياً بعد الضغط',
    description:
      'مفتاح تحكم لحظي يغلق التماس فقط أثناء الضغط عليه ثم يعود للفتح بنابض داخلي. يُستخدم لإرسال نبضة كهربائية قصيرة لتشغيل مرحل نبضي (Télérupteur) أو مؤقت سلالم (Minuterie) أو جرس.',
    purpose: {
      mainRole: 'إصدار نبضة تحكم كهربائية مؤقتة من أي عدد من النقاط.',
      whyNeeded: 'في الممرات والسلالم ذات 4 أو 6 أبواب، ربط أزرار ضاغطة على التفرع أسهل بكثير من أسلاك التبادلية.',
      problemSolved: 'يسمح بالتحكم في الإنارة من نقاط كثيرة جداً بسلكين فقط موصولين بالتوازي.',
      residentialUse: 'مداخل العمارات، السلالم، الصالات الكبيرة، وأجراس الأبواب.',
      differenceFromSimilar: 'لا يثبت في وضع التشغيل مثل القاطعة البسيطة، بل يعطي نبضة لحظية ويحتاج مرحلاً أو مؤقتاً ليبقي المصباح مضاءً.',
    },
    workingPrinciple: {
      summary: 'تماس مفتوح عادةً (NO) ينغلق عند الضغط اليدوي ليمرر نبضة تيار نحو ملف التحكم.',
      steps: [
        'الضغط على الزر يغلق الطرفين COM وBP فيصل سلك الطور بالملف (A1 في المرحل أو BP في المؤقت).',
        'عند رفع الإصبع يعيد النابض التماس مفتوحاً، بينما يحتفظ المرحل أو المؤقت بحالة المصباح.',
      ],
      states: [
        { label: 'محرر (مفتوح)', badge: 'OFF', tone: 'off', detail: 'التماس مفتوح ولا يمر تيار نبضة.' },
        { label: 'مضغوط (نبضة)', badge: 'PULSE', tone: 'on', detail: 'يمرر نبضة التحكم نحو المرحل النبضي أو المؤقت.' },
      ],
    },
    terminals: [
      { id: 'COM', label: 'COM', role: 'COM', wireColor: 'بني / أحمر (L)', wireHex: PH, description: 'يستقبل سلك الطور L من القاطع.' },
      { id: 'BP', label: 'BP', role: 'BP', wireColor: 'برتقالي (SW)', wireHex: SW, description: 'مخرج النبضة المتجه إلى مدخل التحكم في المرحل أو المؤقت.' },
    ],
    connectionInstructions: {
      summary: 'تُربط الأزرار الضاغطة كلها على التوازي، وتتصل بطور القاطع عند COM وبملف المرحل/المؤقت عند BP.',
      phaseRule: 'يغذي الطور L القطب COM للزر الضاغط.',
      neutralRule: 'لا يمر الحيادي عبر الزر الضاغط نفسه (إلا في أزرار بها لمبة دلالة خاصة).',
      earthRule: 'لا يتطلب الزر المعزول سلك PE.',
      polarityOrDirection: 'يدخل الطور عند COM ويخرج خط النبضة SW من BP.',
      wiringMistakes: [
        'توصيل الزر الضاغط مباشرة بالمصباح بدون مرحل أو مؤقت (لا يضيء المصباح إلا طالما الإصبع ضاغط!).',
        'توصيل الأزرار على التسلسل بدل التوازي (يتطلب ضغطها معاً!).',
      ],
    },
    specifications: [
      { label: 'التيار الاسمي النموذجي', value: '10 A / 250 V~', ltr: true },
      { label: 'نوع التماس', value: 'NO لحظي (ارتداد بنابض)' },
      { label: 'الأقطاب', value: '2 (COM, BP)', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'الخلط بين زر ضاغط وقاطعة بسيطة عند الشراء أو التركيب', cause: 'تشابه الشكل الخارجي', prevention: 'تأكد من وجود الرمز النابضي للزر الضاغط وأنه يرتد عند تركه.' },
    ],
    safetyWarnings: [
      'تغذية دائرة الأزرار تكون من نفس قاطع الإنارة 10A/16A لضمان عزل كامل عند الصيانة.',
    ],
    circuitExample: {
      title: 'إرسال نبضة تحكم من زر ضاغط إلى مرحل نبضي',
      subtitle: 'زر ضاغط يرسل نبضة SW إلى ملف A1 في التيليريبتور لتشغيل المصباح',
      nodes: [
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع 16A', x: 75, y: 120 },
        { id: 'bp', symbolKey: 'push_button', labelAr: 'زر ضاغط BP', x: 195, y: 80, isTarget: true },
        { id: 'tl', symbolKey: 'teleruptor', labelAr: 'مرحل نبضي', x: 330, y: 115 },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح', x: 465, y: 120 },
      ],
      wires: [
        { from: 'mcb', to: 'bp', role: 'L', label: 'L → COM', arrow: true },
        { from: 'bp', to: 'tl', role: 'SW', label: 'نبضة → A1', arrow: true },
        { from: 'mcb', to: 'tl', role: 'L', via: [[205, 130]] },
        { from: 'mcb', to: 'tl', role: 'N', via: [[205, 165]] },
        { from: 'tl', to: 'lamp', role: 'SW', arrow: true },
        { from: 'tl', to: 'lamp', role: 'N', via: [[395, 165]] },
      ],
      steps: [
        'يدخل الطور إلى الزر الضاغط وعند الضغط تخرج نبضة إلى الطرف A1 في المرحل.',
        'يقلب المرحل حالة تماسه الداخلي ليضيء المصباح أو ينطفئ مع كل ضغطة.',
      ],
      currentNote: 'النبضة اللحظية تنشط وشيعة المرحل ثم ينقطع تيار الزر فور رفع اليد.',
    },
    references: ['NF C 15-100 — التحكم بالأزرار الضاغطة والمرحل النبضي'],
  },

  teleruptor: {
    entryKey: 'res:teleruptor',
    domain: 'residential',
    componentId: 'teleruptor',
    componentNameAr: RES_CATALOG.teleruptor.name,
    componentNameEn: getResCompEnglishName('teleruptor'),
    category: 'مفاتيح وأجهزة التحكم السكنية',
    image: getResCompImageUrl('teleruptor'),
    electricalSymbol: 'teleruptor',
    symbolCaptionAr: 'مرحل نبضي (Télérupteur) بملف تحكم A1-A2 وتماس قدرة 1-2',
    description:
      'جهاز كهرومغناطيسي يوضع في لوحة التوزيع، يغيّر حالة تماسه مع كل نبضة كهربائية تصله من أي زر ضاغط (ضغطة للتشغيل وضغطة للإطفاء)، مما يسمح بالتحكم في الإنارة من عدد غير محدود من الأماكن.',
    purpose: {
      mainRole: 'التحكم في الإنارة من 3 إلى 10 نقاط وأكثر باستخدام أزرار ضاغطة متوازية.',
      whyNeeded: 'توصيل أكثر من قاطعتي ذهاب وإياب بالطريقة التقليدية معقد ومكلف في الأسلاك.',
      problemSolved: 'يفصل دائرة التحكم (الأزرار) عن دائرة القدرة (المصابيح) ويبسّط التمديدات.',
      residentialUse: 'في لوحة التوزيع على سكة DIN، للصالات الكبيرة والممرات الطويلة والسلالم.',
      differenceFromSimilar: 'يحتفظ بالحالة (ON أو OFF) حتى تصل النبضة التالية، بعكس مؤقت السلالم الذي يفصل تلقائياً بعد زمن محدد.',
    },
    workingPrinciple: {
      summary: 'نبضة على الوشيعة (A1–A2) تدير مسنناً ميكانيكياً يغلق أو يفتح التماس (1–2) بالتناوب.',
      steps: [
        'الوشيعة متصلة بالحيادي N عند A2، وتنتظر نبضة الطور عند A1 من الأزرار الضاغطة.',
        'عند الضغط الأول تُغلق دائرة القدرة بين الطرفين 1 و2 فيضيء المصباح ويبقى مضاءً.',
        'عند الضغط الثاني تُفتح دائرة القدرة فينطفئ المصباح.',
      ],
      states: [
        { label: 'ملف منشّط (مغلق)', badge: 'ON', tone: 'on', detail: 'التماس 1–2 مغلق والمصباح مضاء حتى النبضة القادمة.' },
        { label: 'مفتوح', badge: 'OFF', tone: 'off', detail: 'التماس 1–2 مفتوح والمصباح مطفأ.' },
      ],
    },
    terminals: [
      { id: 'A1', label: 'A1', role: 'A1', wireColor: 'برتقالي (SW)', wireHex: SW, description: 'مدخل نبضة التحكم القادم من الأزرار الضاغطة.' },
      { id: 'A2', label: 'A2', role: 'A2', wireColor: 'أزرق (N)', wireHex: NU, description: 'الحيادي المغذي لوشيعة التشغيل.' },
      { id: 'C_IN', label: '1 (L)', role: 'C_IN', wireColor: 'بني / أحمر (L)', wireHex: PH, description: 'مدخل الطور نحو التماس المتحكم به.' },
      { id: 'C_OUT', label: '2 (SW)', role: 'C_OUT', wireColor: 'برتقالي (SW)', wireHex: SW, description: 'مخرج التماس المتجه نحو المصابيح.' },
    ],
    connectionInstructions: {
      summary: 'غذِّ الوشيعة بـ N عند A2 ونبضة الأزرار عند A1، ثم أدخل L عند 1 وأخرج خط المصباح من 2.',
      phaseRule: 'يأتي L إلى الطرف 1 وإلى الأقطاب COM للأزرار الضاغطة.',
      neutralRule: 'يصل N إلى الطرف A2 في المرحل وكذلك إلى المصابيح.',
      earthRule: 'يوصل PE بالمصابيح ذات الهيكل المعدني.',
      polarityOrDirection: 'لا تخلط أقطاب الوشيعة (A1/A2) مع أقطاب التماس (1/2) إلا في التغذية المسموحة لـ L.',
      wiringMistakes: [
        'نسيان توصيل الحيادي A2 للوشيعة (فلا يستجيب المرحل للضغط مطلقاً!).',
        'وصل A1 وA2 بنفس الطور أو بدون زر ضاغط فيحترق الملف أو يظل جاذباً.',
      ],
    },
    specifications: [
      { label: 'جهد الوشيعة والتماس', value: '230 V AC / 16 A', ltr: true },
      { label: 'أقطاب الوشيعة', value: 'A1 (نبضة), A2 (حيادي N)', ltr: true },
      { label: 'أقطاب التماس', value: '1 (L), 2 (SW للمصابيح)', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'إغفال توصيل سلك الحيادي N بالقطب A2', cause: 'التركيز فقط على توصيل سلك المصباح', prevention: 'تحقق دائماً من تغذية قطب A2 بالحيادي N.' },
    ],
    safetyWarnings: [
      'استعمل دائماً قاطع إنارة واحداً مشتركاً لتغذية كل من وشيعة المرحل ودائرة المصابيح التابعة له.',
    ],
    circuitExample: {
      title: 'إنارة ممر بزرين ضاغطين ومرحل نبضي (Télérupteur)',
      subtitle: 'نبضة من BP1 أو BP2 إلى A1 + حيادي A2 + تماس قدرة 1-2 للمصباح',
      nodes: [
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع 16A', x: 75, y: 120 },
        { id: 'bp', symbolKey: 'push_button', labelAr: 'أزرار ضاغطة', x: 195, y: 70 },
        { id: 'tl', symbolKey: 'teleruptor', labelAr: 'مرحل نبضي TL1', x: 335, y: 120, isTarget: true },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح إنارة', x: 470, y: 120 },
      ],
      wires: [
        { from: 'mcb', to: 'bp', role: 'L', arrow: true },
        { from: 'bp', to: 'tl', role: 'SW', label: 'A1', arrow: true },
        { from: 'mcb', to: 'tl', role: 'L', label: '1 (L)', arrow: true },
        { from: 'mcb', to: 'tl', role: 'N', label: 'A2 (N)', via: [[205, 170]] },
        { from: 'tl', to: 'lamp', role: 'SW', label: '2 (SW)', arrow: true },
        { from: 'mcb', to: 'lamp', role: 'N', via: [[335, 195]] },
      ],
      steps: [
        'يتصل الطرف A2 في المرحل بسلك الحيادي N، والطرف 1 بسلك الطور L.',
        'ترسل الأزرار الضاغطة نبضة طور إلى A1 عند الضغط.',
        'يغلق المرحل تماسه 1-2 ليغذي المصباح حتى الضغطة التالية.',
      ],
      currentNote: 'تيار النبضة يمر عبر الوشيعة (A1-A2) لحظياً فقط، بينما يمر تيار المصباح عبر التماس (1-2).',
    },
    references: ['NF C 15-100 — توصيل Télérupteur مع الأزرار الضاغطة'],
  },

  timer_stair: {
    entryKey: 'res:timer_stair',
    domain: 'residential',
    componentId: 'timer_stair',
    componentNameAr: RES_CATALOG.timer_stair.name,
    componentNameEn: getResCompEnglishName('timer_stair'),
    category: 'مفاتيح وأجهزة التحكم السكنية',
    image: getResCompImageUrl('timer_stair'),
    electricalSymbol: 'timer_stair',
    symbolCaptionAr: 'مؤقت زمني للسلالم (Minuterie) يفصل الإنارة تلقائياً بعد زمن مضبوط',
    description:
      'جهاز تحكم زمني يُركب في لوحة التوزيع لتشغيل إنارة السلالم أو المداخل بمجرد ضغط زر ضاغط، ثم يطفئ المصابيح تلقائياً بعد انقضاء المدة المضبوطة (1 إلى 5 دقائق مثلاً) لتوفير الطاقة.',
    purpose: {
      mainRole: 'تشغيل الإنارة لفترة مؤقتة وإطفاؤها آلياً دون تدخل المستخدم.',
      whyNeeded: 'في سلالم العمارات غالباً ما ينسى السكان إطفاء النور، مما يسبب هدراً كبيراً للطاقة.',
      problemSolved: 'يضمن إنارة آمنة أثناء الصعود والهبوط وإطفاءً تلقائياً مضموناً.',
      residentialUse: 'السلالم المشتركة، المرائب، الأقبية، ومداخل العمارات.',
      differenceFromSimilar: 'بعكس المرحل النبضي (يبقى مضاءً حتى تضغط مجدداً)، يفصل المؤقت الزمني تلقائياً بعد انتهاء التوقيت.',
    },
    workingPrinciple: {
      summary: 'تُشغّل نبضة الزر الضاغط مؤقتاً إلكترونياً أو ميكانيكياً يبقي التماس مغلقاً لمدة محددة ثم يفتحه.',
      steps: [
        'عند الضغط على أي زر ضاغط تصل نبضة إلى قطب BP في المؤقت.',
        'يُغلق التماس الداخلي بين L↓ والمخرج 4 (SW) فتضيء جميع مصابيح السلم.',
        'يبدأ العد التنازلي حسب الزمن المضبوط (1، 2، 3 أو 5 دقائق)، وعند انتهائه تنطفئ المصابيح آلياً.',
      ],
      states: [
        { label: 'مؤقت نشط', badge: 'TIMER ON', tone: 'on', detail: 'الإنارة تعمل خلال العد التنازلي للزمن المضبوط.' },
        { label: 'بانتظار النبضة', badge: 'IDLE', tone: 'off', detail: 'المصابيح مطفأة حتى يضغط أحد على الزر.' },
      ],
    },
    terminals: [
      { id: 'BP', label: 'BP', role: 'BP', wireColor: 'برتقالي (SW)', wireHex: SW, description: 'مدخل نبضة الأزرار الضاغطة.' },
      { id: 'N', label: 'N', role: 'N', wireColor: 'أزرق (N)', wireHex: NU, description: 'تغذية الحيادي لدارة المؤقت.' },
      { id: 'L_IN', label: 'L↓', role: 'L_IN', wireColor: 'بني / أحمر (L)', wireHex: PH, description: 'مدخل الطور L المغذي للمؤقت والتماس.' },
      { id: 'L_OUT', label: '4 (SW)', role: 'L_OUT', wireColor: 'برتقالي (SW)', wireHex: SW, description: 'مخرج الإنارة المؤقتة نحو المصابيح.' },
    ],
    connectionInstructions: {
      summary: 'وصّل الطور L↓ والحيادي N لتغذية المؤقت، ونبضة الأزرار إلى BP، والمصابيح بالمخرج 4 (SW).',
      phaseRule: 'يغذي الطور L قطب L↓ وأقطاب COM في الأزرار الضاغطة.',
      neutralRule: 'يغذي الحيادي N قطب N في المؤقت ومصابيح السلم.',
      earthRule: 'توصل المصابيح المعدنية بالسلك الأرضي PE.',
      polarityOrDirection: 'تأكّد من ضبط القرص الزمني (مثلاً 2m) وعدم توصيل المصباح بمخرج BP.',
      wiringMistakes: [
        'نسيان سلك الحيادي N للمؤقت فلا يعمل العد الزمني.',
        'التبديل بين طرفي BP و4 (SW).',
      ],
    },
    specifications: [
      { label: 'الزمن القابل للضبط', value: '1 / 2 / 3 / 5 دقائق', ltr: true },
      { label: 'التوتر الاسمي', value: '230 V AC', ltr: true },
      { label: 'الأقطاب', value: 'BP, N, L↓, 4 (SW)', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'عدم توصيل الحيادي N للمؤقت', cause: 'الخلط بينه وبين القاطعة العادية', prevention: 'أوصل القطب N دائماً بقضيب/مخرج الحيادي.' },
    ],
    safetyWarnings: [
      'اضبط زمن التأخير بما يكفي لصعود شخص مسن بأمان دون انقطاع مفاجئ في منتصف السلم.',
    ],
    circuitExample: {
      title: 'دارة إنارة سلالم بمؤقت زمني (Minuterie)',
      subtitle: 'زر ضاغط يفعّل المؤقت لإنارة المصباح لمدة زمنية مضبوطة',
      nodes: [
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع 16A', x: 75, y: 120 },
        { id: 'bp', symbolKey: 'push_button', labelAr: 'زر سلم', x: 195, y: 70 },
        { id: 'tm', symbolKey: 'timer_stair', labelAr: 'مؤقت سلالم (2m)', x: 335, y: 120, isTarget: true },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح السلم', x: 470, y: 120 },
      ],
      wires: [
        { from: 'mcb', to: 'bp', role: 'L', arrow: true },
        { from: 'bp', to: 'tm', role: 'SW', label: 'BP', arrow: true },
        { from: 'mcb', to: 'tm', role: 'L', label: 'L↓', arrow: true },
        { from: 'mcb', to: 'tm', role: 'N', label: 'N', via: [[205, 170]] },
        { from: 'tm', to: 'lamp', role: 'SW', label: '4 (SW)', arrow: true },
        { from: 'mcb', to: 'lamp', role: 'N', via: [[335, 195]] },
      ],
      steps: [
        'يضغط الساكن الزر فيصل نبض إلى مدخل BP.',
        'يمرر المؤقت الطور عبر المخرج 4 إلى المصباح طوال مدة التوقيت ثم يفصل.',
      ],
      currentNote: 'المؤقت يحتاج كلاً من الطور L والحيادي N لتشغيل داره الزمنية الداخلية.',
    },
    references: ['NF C 15-100 — إنارة السلالم والأجزاء المشتركة'],
  },

  lamp: {
    entryKey: 'res:lamp',
    domain: 'residential',
    componentId: 'lamp',
    componentNameAr: RES_CATALOG.lamp.name,
    componentNameEn: getResCompEnglishName('lamp'),
    category: 'الأحمال والمآخذ والأجهزة المنزلية',
    image: getResCompImageUrl('lamp'),
    electricalSymbol: 'res_lamp',
    symbolCaptionAr: 'مصباح إنارة منزلي 230V مع طرف حماية أرضي للتركيب',
    description:
      'حمل كهربائي منزلي يحوّل الطاقة الكهربائية (230V) إلى طاقة ضوئية لإنارة الغرف والممرات. يتصل بالطور المُتحكَّم به (SW) والحيادي (N) ومعه خط التأريض (PE) عند وجود غلاف معدني.',
    purpose: {
      mainRole: 'توفير الإضاءة الضرورية للفضاءات السكنية.',
      whyNeeded: 'هو المستهلك الفعلي في دارات الإنارة المنزلية.',
      problemSolved: 'يحول الطاقة إلى إضاءة آمنة ومضبوطة عبر قواطع حماية 10A/16A.',
      residentialUse: 'في أسقف وجدران الغرف والممرات والمطابخ والحمامات (مع مراعاة درجة الحماية IP في الحمام).',
      differenceFromSimilar: 'في التركيبات السكنية يعمل على 230V AC مع 3 أطراف (L/SW, N, PE)، بخلاف مصباح مخبر DC ذي القطبين.',
    },
    workingPrinciple: {
      summary: 'عند غلق القاطعة يطبق فرق توتر 230V بين طرفي المصباح فيسري تيار يتناسب مع استطاعته (I = P / 230V).',
      steps: [
        'ينتظر المصباح وصول الطور عبر سلك الرجوع SW من القاطعة، بينما يكون الحيادي N متصلاً باستمرار.',
        'عند غلق القاطعة تكتمل الدارة ويضيء المصباح بتوهج واضح.',
        'في الحمامات أو الأماكن الرطبة أو المصابيح المعدنية يحمي سلك PE من التكهرب.',
      ],
      states: [
        { label: 'مضيء', badge: 'ACTIVE', tone: 'on', detail: 'يتغذى بـ 230V بين L/SW وN ويستهلك استطاعته الاسمية.' },
        { label: 'مطفأ', badge: 'OFF', tone: 'off', detail: 'القاطعة مفتوحة أو القاطع مفصول، لا يمر تيار.' },
      ],
    },
    terminals: [
      { id: 'L', label: 'L/SW', role: 'L', wireColor: 'برتقالي (SW) أو بني (L)', wireHex: SW, description: 'مدخل سلك الرجوع الآتي من القاطعة.' },
      { id: 'N', label: 'N', role: 'N', wireColor: 'أزرق (N)', wireHex: NU, description: 'العودة المباشرة عبر الحيادي.' },
      { id: 'PE', label: 'PE', role: 'PE', wireColor: 'أخضر / أصفر (PE)', wireHex: PE, description: 'تأريض جسم/دواة المصباح في نقطة الإضاءة (DCL).' },
    ],
    connectionInstructions: {
      summary: 'يستقبل المصباح سلك الرجوع SW من القاطعة، والحيادي N مباشرة من اللوحة، والأرضي PE لنقطة الإنارة.',
      phaseRule: 'لا توصل الطور المباشر L إلى المصباح متجاوزاً القاطعة (إلا في اختبار الإضاءة الدائمة غير المتحكم بها).',
      neutralRule: 'يوصل سلك N الأزرق دائماً بقطب N للمصباح.',
      earthRule: 'معيار NF C 15-100 يلزم إيصال سلك PE إلى كل نقطة إنارة (DCL).',
      polarityOrDirection: 'في المصباح ذي الدواة اللولبية، يُفضل وضع SW في التلامس المركزي وN في الطوق الجانبي للسلامة.',
      wiringMistakes: [
        'توصيل القاطعة على الحيادي وإبقاء الطور الدائم على المصباح (خطير جداً عند استبدال اللمبة!).',
        'إهمال سلك PE في نقاط الإنارة أو الحمامات.',
      ],
    },
    specifications: [
      { label: 'التوتر الاسمي', value: '230 V AC', ltr: true },
      { label: 'الاستطاعة الاختيارية', value: '40 W – 100 W (واختيارات أكبر)', ltr: true },
      { label: 'مقطع سلك الإنارة القياسي', value: '1.5 mm²', ltr: true },
      { label: 'القاطع الموصى به', value: 'MCB 10 A / 16 A', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'ربط مصباحين على التسلسل بدل التوازي', cause: 'خلط قواعد التوازي بالتسلسل', prevention: 'في المنزل تُربط المصابيح دائماً على التفرع/التوازي لتعمل بـ 230V كاملة.' },
    ],
    safetyWarnings: [
      'افصل القاطع الفرعي للإنارة قبل تغيير المصباح أو لمس الدواة، خصوصاً إذا لم تتأكد من سلامة قطع الطور.',
    ],
    circuitExample: {
      title: 'تغذية مصباح إنارة مع حماية أرضية في نقطة سقف',
      subtitle: 'مصدر + قاطع حماية + قاطعة + مصباح بأسلاكه الثلاثة (SW, N, PE)',
      nodes: [
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع إنارة 16A', x: 80, y: 115 },
        { id: 'sw', symbolKey: 'switch_1way', labelAr: 'قاطعة S1', x: 225, y: 75 },
        { id: 'pebar', symbolKey: 'pe_bar', labelAr: 'قضيب PE', x: 225, y: 185 },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح 230V', x: 435, y: 115, isTarget: true },
      ],
      wires: [
        { from: 'mcb', to: 'sw', role: 'L', arrow: true },
        { from: 'sw', to: 'lamp', role: 'SW', label: 'SW', arrow: true },
        { from: 'mcb', to: 'lamp', role: 'N', label: 'N', via: [[245, 130]] },
        { from: 'pebar', to: 'lamp', role: 'PE', label: 'PE', via: [[340, 185]] },
      ],
      steps: [
        'ينتقل الطور إلى القاطعة ثم يعود سلك SW إلى المصباح.',
        'يتصل الحيادي N وقضيب التأريض PE مباشرة بنقطة المصباح.',
      ],
      currentNote: 'يسري تيار الإضاءة عبر SW ويعود عبر N، ويبقى PE متصلاً للوقاية.',
    },
    references: ['NF C 15-100 — دارات الإنارة ونقاط التوصيل DCL'],
  },

  socket: {
    entryKey: 'res:socket',
    domain: 'residential',
    componentId: 'socket',
    componentNameAr: RES_CATALOG.socket.name,
    componentNameEn: getResCompEnglishName('socket'),
    category: 'الأحمال والمآخذ والأجهزة المنزلية',
    image: getResCompImageUrl('socket'),
    electricalSymbol: 'socket',
    symbolCaptionAr: 'مأخذ تيار كهربائي منزلي بقطبين مع أرضي (2P+T)',
    description:
      'منفذ جداري يوفر التغذية الكهربائية 230V لتوصيل الأجهزة الكهربائية المحمولة أو المنزلية، ومزود بقطب تأريض بارز (T) لحماية المستخدم عند أي تسرب.',
    purpose: {
      mainRole: 'توصيل الأجهزة المحمولة بالشبكة الكهربائية بسهولة وأمان.',
      whyNeeded: 'تحتاج الأجهزة مثل التلفاز والحاسوب والمكنسة والمحمص إلى مآخذ مرنة في كل غرفة.',
      problemSolved: 'يمنع التوصيلات العشوائية الخطرة ويوفر حماية أرضية وميكانيكية (غوالق أمان للأطفال).',
      residentialUse: 'على الجدران في الصالون وغرف النوم والمطبخ والحمام (خارج المناطق الممنوعة وبحماية 30mA).',
      differenceFromSimilar: 'المأخذ العادي يُوصل بسلك 2.5mm² وقاطع 16A/20A، بينما الأجهزة الثابتة الكبيرة (كالفرن 32A) تُخصَّص لها دارة مستقلة بمقطع أكبر.',
    },
    workingPrinciple: {
      summary: 'يوفر جهداً دائماً 230V بين ثقبي الطور L والحيادي N فور إغلاق القواطع، مع بروز دبوس التأريض PE.',
      steps: [
        'يتصل الثقب الأيمن بالطور L والأيسر بالحيادي N والدبوس البارز بسلك التأريض PE.',
        'عند إدخال القابس يدخل دبوس الأرضي أولاً للوقاية قبل تلامس القطبين الحيين.',
        'يمر التيار عبر الجهاز الموصول بحسب استطاعته.',
      ],
      states: [
        { label: 'مأخذ مغذّى', badge: '230V 2P+T', tone: 'on', detail: 'التوتر متاح بين L وN والحماية الأرضية PE متصلة.' },
      ],
    },
    terminals: [
      { id: 'L', label: 'L', role: 'L', wireColor: 'بني / أحمر (2.5mm²)', wireHex: PH, description: 'قطب الطور من قاطع المآخذ 20A.' },
      { id: 'N', label: 'N', role: 'N', wireColor: 'أزرق (2.5mm²)', wireHex: NU, description: 'قطب الحيادي من قاطع المآخذ 20A.' },
      { id: 'PE', label: 'PE', role: 'PE', wireColor: 'أخضر / أصفر (2.5mm²)', wireHex: PE, description: 'قطب التأريض من قضيب PE.' },
    ],
    connectionInstructions: {
      summary: 'تُوصَل المآخذ دائماً بمقطع سلك 2.5mm² وقاطع 16A أو 20A محمي بقاطع تفاضلي 30mA مع سلك PE.',
      phaseRule: 'سلك طور 2.5mm² من القاطع الفرعي 20A إلى قطب L.',
      neutralRule: 'سلك حيادي 2.5mm² من القاطع الفرعي 20A إلى قطب N.',
      earthRule: 'سلك PE بسمك 2.5mm² إلزامي إلى القطب الأوسط للتأريض.',
      polarityOrDirection: 'التزام مقطع ≥2.5mm² لجميع المآخذ القياسية.',
      wiringMistakes: [
        'استعمال سلك رفيع 1.5mm² لمأخذ 20A (يسخن وقد يسبب حريقاً).',
        'ترك قطب التأريض PE غير موصول ("مأخذ وهمي بدون أرضي").',
        'تشغيل المأخذ بدون حماية تفاضلية 30mA.',
      ],
    },
    specifications: [
      { label: 'التوتر والتيار القياسي', value: '230 V AC · 16 A', ltr: true },
      { label: 'النوع', value: '2P + T (قطبان + أرضي)' },
      { label: 'أدنى مقطع سلك', value: '2.5 mm²', ltr: true },
      { label: 'القاطع الموصى به', value: 'MCB 20 A + RCD 30 mA', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'مد مأخذ جديد من علبة مصباح بسلك 1.5mm²', cause: 'الاستسهال وتقليل الأسلاك', prevention: 'اسحب خطاً مستقلّاً 2.5mm² من قاطع المآخذ 20A.' },
    ],
    safetyWarnings: [
      'يُحظر تركيب مآخذ 230V داخل الحجمين 0 و1 في الحمام؛ يجب احترام مسافات الأمان والاعتماد على DDR 30mA.',
    ],
    circuitExample: {
      title: 'توصيل مأخذ كهربائي قياسي 2P+T',
      subtitle: 'تفاضلي 30mA + قاطع 20A + أسلاك 2.5mm² (L + N + PE)',
      nodes: [
        { id: 'rcd', symbolKey: 'rcd', labelAr: 'تفاضلي 30mA', x: 80, y: 115 },
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع مآخذ 20A', x: 220, y: 115 },
        { id: 'pebar', symbolKey: 'pe_bar', labelAr: 'قضيب PE', x: 220, y: 185 },
        { id: 'sock', symbolKey: 'socket', labelAr: 'مأخذ 2P+T', x: 435, y: 115, isTarget: true },
      ],
      wires: [
        { from: 'rcd', to: 'mcb', role: 'L', arrow: true },
        { from: 'rcd', to: 'mcb', role: 'N', via: [[150, 140]] },
        { from: 'mcb', to: 'sock', role: 'L', label: 'L (2.5mm²)', arrow: true },
        { from: 'mcb', to: 'sock', role: 'N', label: 'N (2.5mm²)', via: [[325, 140]] },
        { from: 'pebar', to: 'sock', role: 'PE', label: 'PE (2.5mm²)', via: [[340, 185]] },
      ],
      steps: [
        'تمر التغذية من التفاضلي إلى القاطع الفرعي للمآخذ 20A.',
        'تذهب الأسلاك الثلاثة L وN وPE بمقطع 2.5mm² نحو المأخذ.',
      ],
      currentNote: 'يحمي قاطع 20A السلك 2.5mm² بينما يحمي التفاضلي 30mA المستخدم عند التوصيل.',
    },
    references: ['NF C 15-100 — دوائر المآخذ 2.5mm² ومناطق الحمام'],
  },

  water_heater: {
    entryKey: 'res:water_heater',
    domain: 'residential',
    componentId: 'water_heater',
    componentNameAr: RES_CATALOG.water_heater.name,
    componentNameEn: getResCompEnglishName('water_heater'),
    category: 'الأحمال والمآخذ والأجهزة المنزلية',
    image: getResCompImageUrl('water_heater'),
    electricalSymbol: 'water_heater',
    symbolCaptionAr: 'سخان ماء كهربائي (حمل مخصص بمقاومة تسخين وتأريض إلزامي)',
    description:
      'جهاز حراري ذو استطاعة عالية (عادة 1500W–2500W) يسخن الماء بواسطة مقاومة كهربائية مغمورة داخل خزان معدني. وجود الماء والهيكل المعدني يفرض تغذية مستقلة وتأريضاً وتفاضلياً 30mA دون استثناء.',
    purpose: {
      mainRole: 'تسخين المياه المنزلية بدرجة حرارة مضبوطة بالمنظم الحراري (Thermostat).',
      whyNeeded: 'يعمل لساعات متواصلة بتيار مرتفع (~9A)، لذلك يحتاج دارة مخصصة مستقلة.',
      problemSolved: 'يمنع تحميل دارات المآخذ العامة ويوفر حماية من التكهرب داخل الحمام.',
      residentialUse: 'في الحمام أو غرفة الغسيل (أو خزانة مخصصة) بدارة مخصصة.',
      differenceFromSimilar: 'يتطلب خطاً مخصصاً من لوحة التوزيع (مثل الغسالة والمكيف) ولا يُشارك مع مآخذ الغرفة.',
    },
    workingPrinciple: {
      summary: 'يمر التيار في مقاومة التسخين عندما تكون حرارة الماء أقل من قيمة المنظم الحراري، ويفصل المنظم عند الوصول إليها.',
      steps: [
        'تغذية مستقلة 230V عبر قاطع فرعي 20A ومقطع 2.5mm² بعد تفاضلي 30mA.',
        'تسخن المقاومة الماء وترتفع حرارته تدريجياً.',
        'يُفرّغ أي تسرب محتمل من المقاومة نحو الغلاف المعدني مباشرة عبر PE نحو الأرض.',
      ],
      states: [
        { label: 'تسخين نشط', badge: 'ON ~8.7A', tone: 'on', detail: 'يمر تيار كبير عبر مقاومة التسخين مع مراقبة التفاضلي.' },
        { label: 'متوقف / مفصول', badge: 'OFF', tone: 'off', detail: 'لا يمر تيار عند فصل القاطع أو فتح الدارة.' },
      ],
    },
    terminals: [
      { id: 'L', label: 'L', role: 'L', wireColor: 'بني / أحمر (2.5mm²)', wireHex: PH, description: 'الطور من قاطع مخصص 20A.' },
      { id: 'N', label: 'N', role: 'N', wireColor: 'أزرق (2.5mm²)', wireHex: NU, description: 'الحيادي من القاطع المخصص.' },
      { id: 'PE', label: 'PE', role: 'PE', wireColor: 'أخضر / أصفر (2.5mm²)', wireHex: PE, description: 'التأريض الإلزامي للهيكل المعدني.' },
    ],
    connectionInstructions: {
      summary: 'خصص للسخان قاطع MCB 20A وسلك 2.5mm² وتفاضلي 30mA وتأريضاً مباشراً، مع احترام منطقة الحمام.',
      phaseRule: 'سلك طور 2.5mm² مباشرة من القاطع المخصص.',
      neutralRule: 'سلك حيادي 2.5mm² من القاطع نفسه.',
      earthRule: 'إلزامي 100% بسبب الجمع بين الماء والكهرباء.',
      polarityOrDirection: 'يوصل بالدارة المخصصة دون مشاركة مع إنارة أو مآخذ أخرى.',
      wiringMistakes: [
        'إهمال سلك PE على سخان الماء (خطر صعق قاتل أثناء الاستحمام).',
        'وضعه بدون حماية تفاضلية 30mA.',
      ],
    },
    specifications: [
      { label: 'الاستطاعة الافتراضية', value: '2000 W (230 V AC)', ltr: true },
      { label: 'أدنى مقطع سلك', value: '2.5 mm²', ltr: true },
      { label: 'القاطع الموصى به', value: 'MCB 20 A + DDR 30 mA (مخصص)', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'ربط السخان مع مآخذ المطبخ أو سلك 1.5mm²', cause: 'غياب التخطيط للدارات المخصصة', prevention: 'اسحب خطاً مستقلاً لكل جهاز تسخين ثقيل من اللوحة.' },
    ],
    safetyWarnings: [
      'الجمع بين الماء والكهرباء شديد الخطورة؛ لا تشغّل أي سخان دون فحص التأريض والقاطع التفاضلي 30mA.',
    ],
    circuitExample: {
      title: 'الدارة المخصصة لسخان الماء الكهربائي',
      subtitle: 'تفاضلي 30mA + قاطع مخصص 20A + سخان مؤرض بمقطع 2.5mm²',
      nodes: [
        { id: 'rcd', symbolKey: 'rcd', labelAr: 'تفاضلي 30mA', x: 80, y: 115 },
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع سخان 20A', x: 220, y: 115 },
        { id: 'pebar', symbolKey: 'pe_bar', labelAr: 'قضيب PE', x: 220, y: 185 },
        { id: 'wh', symbolKey: 'water_heater', labelAr: 'سخان ماء 2000W', x: 435, y: 115, isTarget: true },
      ],
      wires: [
        { from: 'rcd', to: 'mcb', role: 'L', arrow: true },
        { from: 'rcd', to: 'mcb', role: 'N', via: [[150, 140]] },
        { from: 'mcb', to: 'wh', role: 'L', label: 'L (2.5mm²)', arrow: true },
        { from: 'mcb', to: 'wh', role: 'N', label: 'N (2.5mm²)', via: [[325, 140]] },
        { from: 'pebar', to: 'wh', role: 'PE', label: 'PE إلزامي', via: [[340, 185]] },
      ],
      steps: [
        'يتغذى السخان من قاطع مستقل 20A محمي بالتفاضلي 30mA.',
        'يُربط غلاف السخان بسلك التأريض PE بمسار مباشر إلى اللوحة.',
      ],
      currentNote: 'يمر نحو 8.7A أثناء التسخين في خط مخصص، مما يمنع تأثر بقية المنزل.',
    },
    references: ['NF C 15-100 — الدارات المخصصة والحمامات (Volume rules)'],
  },

  washer: {
    entryKey: 'res:washer',
    domain: 'residential',
    componentId: 'washer',
    componentNameAr: RES_CATALOG.washer.name,
    componentNameEn: getResCompEnglishName('washer'),
    category: 'الأحمال والمآخذ والأجهزة المنزلية',
    image: getResCompImageUrl('washer'),
    electricalSymbol: 'washer',
    symbolCaptionAr: 'غسالة ملابس (حمل مخصص رطب بموتور وسخان ماء)',
    description:
      'جهاز كهرومنزلي يجمع بين محرك كهربائي ومقاومة تسخين ومضخة ماء داخل هيكل معدني في بيئة رطبة، ما يستلزم دارة مخصصة مستقلة بمقطع 2.5mm² وقاطع 20A وتفاضلي 30mA.',
    purpose: {
      mainRole: 'توفير طاقة آمنة ومستقرة لتشغيل برامج الغسل والتسخين والعصر.',
      whyNeeded: 'تصل استطاعتها إلى 2500W (تيار ~11A) مع احتمالية رطوبة واهتزازات.',
      problemSolved: 'يحمي الغسالة والشخص عند ملامسة الباب أو الهيكل المعدني في المطبخ أو غرفة الغسيل.',
      residentialUse: 'المطبخ أو غرفة الغسيل على دارة مستقلة خاصة بها.',
      differenceFromSimilar: 'شبيه بالسخان في متطلبات الدارة المخصصة (2.5mm² + 20A + 30mA)، ويزداد ضرورة استخدام تفاضلي حساس للمكونات الإلكترونية (Type A في الواقع).',
    },
    workingPrinciple: {
      summary: 'تُغذي الدارة كلاً من لوحة التحكم والمحرك ومقاومة التسخين على 230V، مع عزل وتأريض الهيكل.',
      steps: [
        'ينتقل الطور والحيادي بمقطع 2.5mm² من القاطع المخصص 20A.',
        'يؤرض الهيكل المعدني وأسطوانة الغسيل عبر سلك PE.',
        'في حال أي تسرب ماء نحو الأسلاك يفصل التفاضلي 30mA فوراً.',
      ],
      states: [
        { label: 'قيد التشغيل', badge: 'ACTIVE ~10.9A', tone: 'on', detail: 'الدارة المخصصة تغذي الغسالة بأمان.' },
        { label: 'متوقفة', badge: 'OFF', tone: 'off', detail: 'التغذية مقطوعة عن الغسالة.' },
      ],
    },
    terminals: [
      { id: 'L', label: 'L', role: 'L', wireColor: 'بني / أحمر (2.5mm²)', wireHex: PH, description: 'الطور من قاطع الغسالة المخصص 20A.' },
      { id: 'N', label: 'N', role: 'N', wireColor: 'أزرق (2.5mm²)', wireHex: NU, description: 'الحيادي من قاطع الغسالة.' },
      { id: 'PE', label: 'PE', role: 'PE', wireColor: 'أخضر / أصفر (2.5mm²)', wireHex: PE, description: 'التأريض الإلزامي للهيكل.' },
    ],
    connectionInstructions: {
      summary: 'تُربط على دارة مستقلة 2.5mm² + MCB 20A + DDR 30mA + تأريض PE.',
      phaseRule: 'سلك طور 2.5mm² مستقل عن باقي المآخذ.',
      neutralRule: 'سلك حيادي 2.5mm² مستقل من القاطع.',
      earthRule: 'إلزامي لحماية الهيكل المعدني في البيئة الرطبة.',
      polarityOrDirection: 'تجنب الموزعات المتعددة (Multiprise) لهذا الجهاز.',
      wiringMistakes: [
        'تشغيل الغسالة مع غلاية أو فرن على نفس الموزع الكهربائي.',
        'عدم توصيل التأريض مما يسبب تنميلاً كهربائياً عند لمس الغسالة.',
      ],
    },
    specifications: [
      { label: 'الاستطاعة الافتراضية', value: '2500 W (230 V AC)', ltr: true },
      { label: 'أدنى مقطع سلك', value: '2.5 mm²', ltr: true },
      { label: 'القاطع الموصى به', value: 'MCB 20 A + DDR 30 mA', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'تجاهل الشعور بتنميل خفيف على جسم الغسالة', cause: 'غياب التأريض الفعلي PE', prevention: 'أصلح خط التأريض فوراً وتأكد من تفعيل 30mA.' },
    ],
    safetyWarnings: [
      'وجود تنميل كهربائي على الغسالة علامة خطر حقيقية تعني غياب التأريض؛ افصل الجهاز فوراً.',
    ],
    circuitExample: {
      title: 'تغذية مستقلة لغسالة ملابس محمية بالتفاضلي 30mA',
      subtitle: 'دارة مخصصة بمقطع 2.5mm² وقاطع 20A وتأريض كامل',
      nodes: [
        { id: 'rcd', symbolKey: 'rcd', labelAr: 'تفاضلي 30mA', x: 80, y: 115 },
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع غسالة 20A', x: 220, y: 115 },
        { id: 'pebar', symbolKey: 'pe_bar', labelAr: 'قضيب PE', x: 220, y: 185 },
        { id: 'wash', symbolKey: 'washer', labelAr: 'غسالة 2500W', x: 435, y: 115, isTarget: true },
      ],
      wires: [
        { from: 'rcd', to: 'mcb', role: 'L', arrow: true },
        { from: 'rcd', to: 'mcb', role: 'N', via: [[150, 140]] },
        { from: 'mcb', to: 'wash', role: 'L', label: 'L (2.5mm²)', arrow: true },
        { from: 'mcb', to: 'wash', role: 'N', label: 'N (2.5mm²)', via: [[325, 140]] },
        { from: 'pebar', to: 'wash', role: 'PE', label: 'PE', via: [[340, 185]] },
      ],
      steps: [
        'يُخصَّص قاطع 20A منفصل لغسالة الملابس بعد التفاضلي.',
        'يمر الطور والحيادي والأرضي بسمك 2.5mm² دون مشاركة مع أجهزة أخرى.',
      ],
      currentNote: 'يحمي القاطع الدارة عند ارتفاع تيار التسخين كما يكشف التفاضلي أي تسرب ماء.',
    },
    references: ['NF C 15-100 — الدارة المخصصة لغسالة الملابس (Type A 30mA)'],
  },

  ac_unit: {
    entryKey: 'res:ac_unit',
    domain: 'residential',
    componentId: 'ac_unit',
    componentNameAr: RES_CATALOG.ac_unit.name,
    componentNameEn: getResCompEnglishName('ac_unit'),
    category: 'الأحمال والمآخذ والأجهزة المنزلية',
    image: getResCompImageUrl('ac_unit'),
    electricalSymbol: 'ac_unit',
    symbolCaptionAr: 'مكيف هواء سبليت (Climatiseur) بدارة مخصصة وتأريض',
    description:
      'جهاز تكييف وتبريد يضم ضاغطاً (Compressor) ومراوح ذات تيار إقلاع ملحوظ واستطاعة مرتفعة (2500W تقريباً)، لذا يغذى بخط مستقل من اللوحة بمقطع 2.5mm² وقاطع 20A وتأريض.',
    purpose: {
      mainRole: 'تبريد أو تدفئة هواء الغرفة بكفاءة عبر دارة طاقة مستقرة.',
      whyNeeded: 'تيار الإقلاع والتشغيل المستمر للمكيف في الصيف يجهد دارات المآخذ العامة إن ربط معها.',
      problemSolved: 'يمنع انخفاض الجهد والفصل المزعج للمآخذ عند تشغيل الضاغط.',
      residentialUse: 'الصالون وغرف النوم، مُركّب عادة في ارتفاع علوي مع توصيل مباشر من اللوحة.',
      differenceFromSimilar: 'يشابه الغسالة في الحاجة لدارة مخصصة 20A / 2.5mm²، بينما يحتاج الفرن الأكبر (5500W) إلى 32A / 6mm².',
    },
    workingPrinciple: {
      summary: 'يعمل الضاغط والمروحة عند وصول 230V بين L وN، مع مراقبة مستمرة للتسرب عبر التفاضلي وPE.',
      steps: [
        'ينساب التيار من قاطع المكيف المخصص 20A عبر سلك 2.5mm².',
        'يقوم الضاغط بضغط وسيط التبريد وتبادل الحرارة.',
        'يُفرغ سلك PE أي شحنة أو تسرب من الوحدة الداخلية والخارجية.',
      ],
      states: [
        { label: 'يعمل', badge: 'ACTIVE ~10.9A', tone: 'on', detail: 'المكيف يبرد ويستقبل تغذية مستقلة سليمة.' },
        { label: 'متوقف', badge: 'OFF', tone: 'off', detail: 'القاطع مفصول.' },
      ],
    },
    terminals: [
      { id: 'L', label: 'L', role: 'L', wireColor: 'بني / أحمر (2.5mm²)', wireHex: PH, description: 'الطور من القاطع المخصص 20A.' },
      { id: 'N', label: 'N', role: 'N', wireColor: 'أزرق (2.5mm²)', wireHex: NU, description: 'الحيادي من القاطع المخصص.' },
      { id: 'PE', label: 'PE', role: 'PE', wireColor: 'أخضر / أصفر (2.5mm²)', wireHex: PE, description: 'التأريض الإلزامي للوحدة.' },
    ],
    connectionInstructions: {
      summary: 'خصص خطاً مستقلاً 2.5mm² من قاطع 20A (مع 30mA وتأريض PE) للمكيف.',
      phaseRule: 'سلك 2.5mm² على الأقل من قاطع المكيف المخصص.',
      neutralRule: 'سلك حيادي 2.5mm² من القاطع نفسه.',
      earthRule: 'إلزامي لحماية الوحدة المعدنية الداخلية والخارجية المعرضة للمطر.',
      polarityOrDirection: 'احرص على إحكام المرابط لأن التيار المستمر لعدة ساعات يسخن التوصيلات الضعيفة.',
      wiringMistakes: [
        'توصيل مكيف قوي على سلك 1.5mm² أو مأخذ غرفة عادي.',
        'نسيان تأريض الوحدة الخارجية.',
      ],
    },
    specifications: [
      { label: 'الاستطاعة الافتراضية', value: '2500 W (230 V AC)', ltr: true },
      { label: 'أدنى مقطع سلك', value: '2.5 mm²', ltr: true },
      { label: 'القاطع الموصى به', value: 'MCB 20 A + DDR 30 mA', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'تركيب فيشة ومأخذ عادي 10/16A لمكيف ضخم أو إهمال سلك PE', cause: 'تجنب مد خط من اللوحة', prevention: 'وصّل المكيف بدارة مستقلة من لوحة التوزيع مباشرة.' },
    ],
    safetyWarnings: [
      'التشغيل المستمر للمكيف لفترات طويلة يتطلب شد البراغي جيداً والتأكد من مقطع السلك 2.5mm² على الأقل.',
    ],
    circuitExample: {
      title: 'توصيل مكيف هواء صالون بدارة مخصصة',
      subtitle: 'تفاضلي 30mA + قاطع 20A + خط 2.5mm² مستقل حتى الوحدة',
      nodes: [
        { id: 'rcd', symbolKey: 'rcd', labelAr: 'تفاضلي 30mA', x: 80, y: 115 },
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع مكيف 20A', x: 220, y: 115 },
        { id: 'pebar', symbolKey: 'pe_bar', labelAr: 'قضيب PE', x: 220, y: 185 },
        { id: 'ac', symbolKey: 'ac_unit', labelAr: 'مكيف هواء 2500W', x: 435, y: 115, isTarget: true },
      ],
      wires: [
        { from: 'rcd', to: 'mcb', role: 'L', arrow: true },
        { from: 'rcd', to: 'mcb', role: 'N', via: [[150, 140]] },
        { from: 'mcb', to: 'ac', role: 'L', label: 'L (2.5mm²)', arrow: true },
        { from: 'mcb', to: 'ac', role: 'N', label: 'N (2.5mm²)', via: [[325, 140]] },
        { from: 'pebar', to: 'ac', role: 'PE', label: 'PE', via: [[340, 185]] },
      ],
      steps: [
        'ينفرد المكيف بقاطع آلي 20A وموصلات 2.5mm².',
        'يُربط طرف التأريض PE بقضيب التأريض في اللوحة.',
      ],
      currentNote: 'تيار المكيف يظل معزولاً عن دارات الإنارة والمآخذ لمنع تأثرها عند إقلاع الضاغط.',
    },
    references: ['NF C 15-100 — الأجهزة التخصيصية عالية الاستطاعة'],
  },

  oven: {
    entryKey: 'res:oven',
    domain: 'residential',
    componentId: 'oven',
    componentNameAr: RES_CATALOG.oven.name,
    componentNameEn: getResCompEnglishName('oven'),
    category: 'الأحمال والمآخذ والأجهزة المنزلية',
    image: getResCompImageUrl('oven'),
    electricalSymbol: 'oven',
    symbolCaptionAr: 'فرن / موقد طبخ كهربائي بقدرة عالية (32A / 6mm²)',
    description:
      'أعلى الأجهزة المنزلية استهلاكاً للطاقة الكهربائية (قد يصل إلى 5500W أو 7200W، أي ~24A–31A)، ولذلك يُفرض له معيارياً خط مستقل سميك بمقطع 6mm² وقاطع 32A وتوصيل أرضي إجباري.',
    purpose: {
      mainRole: 'تغذية موقد أو فرن الطبخ الكهربائي بأمان دون سخونة الأسلاك.',
      whyNeeded: 'مرور 24A إلى 32A عبر سلك 2.5mm² يسبب احتراق السلك وخطر حريق محقق.',
      problemSolved: 'يمنح سعة تيار عالية (32A) بموصل 6mm² ومخرج كابل متخصص.',
      residentialUse: 'في المطبخ بدارة مستقلة 32A مباشرة من لوحة التوزيع.',
      differenceFromSimilar: 'يحتاج مقطع 6mm² وقاطع 32A؛ بينما تكتفي الغسالة والسخان والمكيف بمقطع 2.5mm² وقاطع 20A.',
    },
    workingPrinciple: {
      summary: 'تحوّل وشائع التسخين الطاقة الكبيرة إلى حرارة للطبخ عند جهد 230V، بمرور تيار عالٍ يصل إلى ~24A.',
      steps: [
        'تنتقل الطاقة عبر سلك 6mm² من قاطع 32A المحمي بتفاضلي 30mA.',
        'تسخن عناصر الطهي بسرعة وتستقر عبر منظمات الحرارة.',
        'يؤمن سلك PE حماية الهيكل المعدني في بيئة المطبخ الرطبة.',
      ],
      states: [
        { label: 'تسخين عالٍ', badge: 'ACTIVE 32A', tone: 'on', detail: 'يعمل الفرن على خط 6mm² مخصص بقدرة آمنة.' },
        { label: 'مفصول', badge: 'OFF', tone: 'off', detail: 'التغذية مقطوعة.' },
      ],
    },
    terminals: [
      { id: 'L', label: 'L', role: 'L', wireColor: 'بني / أحمر (6mm²)', wireHex: PH, description: 'الطور السميك 6mm² من قاطع 32A.' },
      { id: 'N', label: 'N', role: 'N', wireColor: 'أزرق (6mm²)', wireHex: NU, description: 'الحيادي السميك 6mm² من قاطع 32A.' },
      { id: 'PE', label: 'PE', role: 'PE', wireColor: 'أخضر / أصفر (6mm²)', wireHex: PE, description: 'التأريض الإلزامي للهيكل المعدني.' },
    ],
    connectionInstructions: {
      summary: 'استخدم مقطع 6mm² على الأقل مع قاطع MCB 32A وتفاضلي 30mA وتأريض PE، دون أي مآخذ أخرى على هذا الخط.',
      phaseRule: 'سلك طور 6mm² مباشرة من قاطع 32A.',
      neutralRule: 'سلك حيادي 6mm² من قاطع 32A.',
      earthRule: 'سلك PE 6mm² من قضيب PE.',
      polarityOrDirection: 'يوصل بمخرج كابل (Sortie de câble) أو مأخذ 32A وليس مأخذ 16A عادياً.',
      wiringMistakes: [
        'توصيل الفرن على سلك 1.5mm² أو 2.5mm² (خطر احتراق السلك وفوري في قواعد السلامة!).',
        'استخدام قاطع 16A أو 20A (سيفصل عند تشغيل الفرن بالكامل).',
      ],
    },
    specifications: [
      { label: 'الاستطاعة الافتراضية', value: '5500 W (230 V AC)', ltr: true },
      { label: 'أدنى مقطع سلك إلزامي', value: '6 mm²', ltr: true },
      { label: 'القاطع الموصى به', value: 'MCB 32 A + DDR 30 mA', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'نسيان تغيير مقطع السلك من 1.5mm² إلى 6mm² عند رسم أسلاك الفرن', cause: 'استخدام المقطع الافتراضي للإنارة', prevention: 'اختر مقطع 6mm² من شريط المقاطع قبل رسم أسلاك الفرن.' },
    ],
    safetyWarnings: [
      'تيار 24–32A يولّد حرارة شديدة عند أي برغي مرتخٍ أو سلك رفيع؛ تأكد دائماً من مقطع 6mm².',
    ],
    circuitExample: {
      title: 'الدارة المتخصصة للفرن الكهربائي (32A / 6mm²)',
      subtitle: 'تفاضلي + قاطع 32A + أسلاك سميكة 6mm² (L + N + PE) إلى الفرن',
      nodes: [
        { id: 'rcd', symbolKey: 'rcd', labelAr: 'تفاضلي 30mA', x: 80, y: 115 },
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع فرن 32A', x: 220, y: 115 },
        { id: 'pebar', symbolKey: 'pe_bar', labelAr: 'قضيب PE', x: 220, y: 185 },
        { id: 'oven', symbolKey: 'oven', labelAr: 'فرن كهربائي 5500W', x: 435, y: 115, isTarget: true },
      ],
      wires: [
        { from: 'rcd', to: 'mcb', role: 'L', arrow: true },
        { from: 'rcd', to: 'mcb', role: 'N', via: [[150, 140]] },
        { from: 'mcb', to: 'oven', role: 'L', label: 'L (6mm²)', arrow: true },
        { from: 'mcb', to: 'oven', role: 'N', label: 'N (6mm²)', via: [[325, 140]] },
        { from: 'pebar', to: 'oven', role: 'PE', label: 'PE (6mm²)', via: [[340, 185]] },
      ],
      steps: [
        'ينطلق الخط من قاطع 32A بأسلاك 6mm² نحاسية.',
        'يغذي الفرن مباشرة مع سلك حماية أرضي PE كامل.',
      ],
      currentNote: 'يتحمل سلك 6mm² تيار ~24A المستمر دون سخونة غير آمنة.',
    },
    references: ['NF C 15-100 — الدارة التخصصية لموقد/فرن الطبخ (32A · 6mm²)'],
  },

  'wire:L': {
    entryKey: 'res:wire:L',
    domain: 'residential',
    componentId: 'wire:L',
    componentNameAr: CONDUCTOR_META.L.label,
    componentNameEn: getResWireEnglishName('L'),
    category: 'الموصلات والمسارات والعلب',
    image: getResWireImageUrl('L'),
    electricalSymbol: 'wire_L',
    symbolCaptionAr: 'موصل الطور الحي (Phase L) باللون البني أو الأحمر',
    description:
      'السلك الذي يحمل الجهد الكهربائي 230V من مصدر التغذية عبر القواطع والمفاتيح وصولاً إلى الأجهزة. ملامسته خطيرة جداً ويجب عزله وقطعه عبر القواطع.',
    purpose: {
      mainRole: 'نقل الطاقة الكهربائية الفعالة (الكمون 230V) إلى المفاتيح والأحمال.',
      whyNeeded: 'هو الطرف المغذي للجهد في التيار المتناوب.',
      problemSolved: 'تمييز السلك الحي بلون قياسي (بني/أحمر/أسود) يقي الفني والتلميذ من لمسه خطأً.',
      residentialUse: 'في كل دارات المنزل بين القواطع والمفاتيح والمآخذ.',
      differenceFromSimilar: 'الطور يحمل جهداً 230V نسبةً للأرض، بخلاف الحيادي N (مرجع العودة) وPE (حماية أرضية) وSW (رجوع قاطعة).',
    },
    workingPrinciple: {
      summary: 'يتذبذب جهده بمقدار فعال 230V (50Hz) ويدفع التيار عبر الحمل ليعود عبر الحيادي N.',
      steps: [
        'يخرج من القاطع الرئيسي ← التفاضلي ← القاطع الفرعي MCB.',
        'في دارة المآخذ يصل مباشرة إلى المأخذ؛ وفي الإنارة يدخل القاطعة أولاً عند COM.',
      ],
      states: [
        { label: 'مغذّى (حي)', badge: '230V L', tone: 'on', detail: 'يحمل توتراً حياً 230V ويمرر التيار نحو الحمل.' },
        { label: 'معزول', badge: 'OFF', tone: 'off', detail: 'القاطع مفتوح والخط آمن.' },
      ],
    },
    terminals: [
      { id: 'a', label: 'بداية الموصل', role: 'L', wireColor: 'بني / أحمر', wireHex: PH, description: 'قطب خروج الطور من المصدر أو القاطع.' },
      { id: 'b', label: 'نهاية الموصل', role: 'L', wireColor: 'بني / أحمر', wireHex: PH, description: 'مدخل الطور في القاطعة أو المأخذ أو القاطع التالي.' },
    ],
    connectionInstructions: {
      summary: 'احترم المقطع المناسب: 1.5mm² للإنارة، 2.5mm² للمآخذ والأجهزة 20A، و6mm² للفرن 32A.',
      phaseRule: 'يُربط دائماً بقطب L في الأجهزة وبـ COM في القاطعة البسيطة.',
      neutralRule: 'ممنوع توصيل سلك L بطرف N (يسبب دارة قِصر!).',
      earthRule: 'ممنوع توصيل سلك L بطرف PE (يسبب تسرباً/قصراً أرضياً!).',
      polarityOrDirection: 'الألوان الممنوعة للطور: الأزرق (محجوز لـ N) والأخضر/الأصفر (محجوز لـ PE).',
      wiringMistakes: ['استعمال مقطع 1.5mm² للمآخذ أو الفرن.', 'ربطه مع N داخل علبة تفرع.'],
    },
    specifications: [
      { label: 'الرمز واللون', value: 'L — بني / أحمر / أسود', ltr: true },
      { label: 'المقاطع المتاحة', value: '1.5 / 2.5 / 4 / 6 / 10 mm²', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'نسيان ضبط مقطع السلك عند التبديل من الإنارة إلى المآخذ', cause: 'بقاء الاختيار على 1.5mm²', prevention: 'اختر 2.5mm² للمآخذ و6mm² للفرن من شريط المقاطع.' },
    ],
    safetyWarnings: ['سلك الطور مميت عند التلامس المباشر؛ لا تلمسه بدون فحص انعدام التوتر.'],
    circuitExample: {
      title: 'مسار موصل الطور L من القاطع إلى القاطعة',
      subtitle: 'تتبع سلك الطور الأحمر/البني من MCB إلى COM القاطعة',
      nodes: [
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع MCB 16A', x: 95, y: 120 },
        { id: 'sw', symbolKey: 'switch_1way', labelAr: 'قاطعة S1', x: 280, y: 120 },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح', x: 455, y: 120 },
      ],
      wires: [
        { from: 'mcb', to: 'sw', role: 'L', label: 'موصل الطور L', arrow: true },
        { from: 'sw', to: 'lamp', role: 'SW', label: 'SW بعد القاطعة', arrow: true },
        { from: 'mcb', to: 'lamp', role: 'N', label: 'N', via: [[280, 175]] },
      ],
      steps: ['يصل الطور L من القاطع MCB إلى COM.', 'يتحول بعد القاطعة إلى سلك رجوع SW.'],
      currentNote: 'الطور L هو الجزء الحامل للتوتر الدائم قبل القاطعة.',
    },
    references: ['NF C 15-100 — رموز ألوان الموصلات الكهربائية'],
  },

  'wire:N': {
    entryKey: 'res:wire:N',
    domain: 'residential',
    componentId: 'wire:N',
    componentNameAr: CONDUCTOR_META.N.label,
    componentNameEn: getResWireEnglishName('N'),
    category: 'الموصلات والمسارات والعلب',
    image: getResWireImageUrl('N'),
    electricalSymbol: 'wire_N',
    symbolCaptionAr: 'الموصل الحيادي (Neutral N) باللون الأزرق القياسي',
    description:
      'الموصل المسؤول عن إرجاع التيار الكهربائي من جميع الأحمال (المصابيح، المآخذ، الأجهزة، ووشائع التحكم) إلى المصدر لإغلاق الدارة الكهربائية.',
    purpose: {
      mainRole: 'إكمال الدارة وإرجاع التيار من الأحمال نحو القاطع التفاضلي والمحول.',
      whyNeeded: 'بدون مسار عودة لا يمر أي تيار ولا يعمل أي جهاز.',
      problemSolved: 'اللون الأزرق محجوز دولياً للحيادي لتجنب الخلط مع الطور أو التأريض.',
      residentialUse: 'من قضيب الحيادي واللوحة إلى كل حمل وملف تحكم (A2/N).',
      differenceFromSimilar: 'يحمل تيار العودة الفعلي للدارة، بعكس التأريض PE الذي لا يحمل تياراً إلا وقت الأعطال.',
    },
    workingPrinciple: {
      summary: 'يبقى جهده قريباً من جهد الأرض لكنه يمرر نفس قيمة التيار الذاهب في الطور.',
      steps: [
        'ينطلق من مخرج القاطع التفاضلي نحو القواطع الفرعية أو قضيب N.',
        'يذهب مباشرة إلى طرف N في المصابيح والمآخذ والأجهزة دون أن يُقطع بقواطع الإنارة.',
      ],
      states: [
        { label: 'مسار عودة مكتمل', badge: 'N (أزرق)', tone: 'on', detail: 'يعيد التيار بانتظام نحو القاطع التفاضلي.' },
      ],
    },
    terminals: [
      { id: 'a', label: 'بداية الموصل', role: 'N', wireColor: 'أزرق', wireHex: NU, description: 'قطب N في القاطع أو قضيب التوزيع.' },
      { id: 'b', label: 'نهاية الموصل', role: 'N', wireColor: 'أزرق', wireHex: NU, description: 'قطب N في الحمل أو الوشيعة.' },
    ],
    connectionInstructions: {
      summary: 'استعمل اللون الأزرق ومقطعاً مماثلاً لمقطع سلك الطور في نفس الدارة.',
      phaseRule: 'ممنوع وصله بالطور L (قِصر مباشر).',
      neutralRule: 'يوصل مباشرة بالأحمال وبأقطاب N / A2 في المرحلات والمؤقتات.',
      earthRule: 'ممنوع وصله بسلك التأريض PE بعد القاطع التفاضلي.',
      polarityOrDirection: 'اللون الأزرق محجوز حصرياً للموصل الحيادي N.',
      wiringMistakes: ['قطع الحيادي بقاطعة الإنارة بدل الطور.', 'إغفاله عن القطب A2 في التيليريبتور.'],
    },
    specifications: [
      { label: 'الرمز واللون القياسي', value: 'N — أزرق (Blue)', ltr: true },
      { label: 'المقطع', value: 'يطابق مقطع الطور (1.5–10 mm²)', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'استخدام السلك الأزرق كسلك رجوع قاطعة SW', cause: 'أخذ أي سلك متوفر في الورشة', prevention: 'اترك السلك الأزرق للحيادي N حصراً.' },
    ],
    safetyWarnings: ['انقطاع الحيادي أو ارتخاؤه في لوحة التوزيع يسبب أعطالاً وتذبذباً خطيراً للجهد.'],
    circuitExample: {
      title: 'مسار عودة الحيادي N المباشر إلى المصباح',
      subtitle: 'يتصل الحيادي مباشرة بين القاطع والحمل دون المرور بقاطعة الإنارة',
      nodes: [
        { id: 'mcb', symbolKey: 'mcb', labelAr: 'قاطع MCB', x: 95, y: 120 },
        { id: 'nbar', symbolKey: 'n_bar', labelAr: 'قضيب N', x: 265, y: 165 },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح', x: 445, y: 120 },
      ],
      wires: [
        { from: 'mcb', to: 'nbar', role: 'N', label: 'N أزرق', arrow: true },
        { from: 'nbar', to: 'lamp', role: 'N', label: 'N إلى المصباح', arrow: true },
        { from: 'mcb', to: 'lamp', role: 'L', label: 'عبر القاطعة', via: [[265, 70]] },
      ],
      steps: ['يخرج الحيادي الأزرق من القاطع نحو قضيب N ثم المصباح مباشرة.'],
      currentNote: 'يحمل نفس شدة التيار العائد من المصباح لإكمال الحلقة الكهربائية.',
    },
    references: ['NF C 15-100 — اللون الأزرق المحجوز للحيادي'],
  },

  'wire:PE': {
    entryKey: 'res:wire:PE',
    domain: 'residential',
    componentId: 'wire:PE',
    componentNameAr: CONDUCTOR_META.PE.label,
    componentNameEn: getResWireEnglishName('PE'),
    category: 'الموصلات والمسارات والعلب',
    image: getResWireImageUrl('PE'),
    electricalSymbol: 'wire_PE',
    symbolCaptionAr: 'موصل الحماية الأرضية (PE) مخطط بالأخضر والأصفر',
    description:
      'موصل أمان مخصص باللون الأخضر والأصفر يربط جميع المآخذ والهياكل المعدنية للأجهزة ونقاط الإنارة بمنظومة التأريض الأرضي لحماية الإنسان من الصعق الكهربائي.',
    purpose: {
      mainRole: 'تصريف تيارات التسرب الكهربائي إلى الأرض فوراً وإسقاط جهد التلامس عن الأجسام المعدنية.',
      whyNeeded: 'إذا لامس سلك الطور هيكل غسالة أو فرن داخلياً، يتحول السطح إلى خطر قاتل ما لم يجد مساراً أرضياً.',
      problemSolved: 'يؤمّن مع القاطع التفاضلي 30mA فصلاً فورياً قبل إصابة الإنسان.',
      residentialUse: 'يمر من قضيب PE إلى كل مأخذ 2P+T وكل جهاز وكل نقطة إنارة.',
      differenceFromSimilar: 'لا يُقطع أبداً ولا يحمل تيار تشغيل، لونه الأخضر/الأصفر ممنوع استخدامه لأي دور آخر.',
    },
    workingPrinciple: {
      summary: 'في التشغيل العادي تياره صفر؛ وعند العطل ينقل تيار العطل نحو الأرض ليفتح التفاضلي الدارة.',
      steps: [
        'يصل من أرضي المصدر إلى قضيب PE.',
        'يتفرع دون أي قاطع إلى المآخذ والأجهزة والمصابيح.',
      ],
      states: [
        { label: 'مسار وقاية مستمر', badge: 'PE حماية', tone: 'on', detail: 'حماية مستمرة ضد التسرب الكهربائي.' },
      ],
    },
    terminals: [
      { id: 'a', label: 'بداية الموصل', role: 'PE', wireColor: 'أخضر / أصفر', wireHex: PE, description: 'قطب في قضيب التأريض PE.' },
      { id: 'b', label: 'نهاية الموصل', role: 'PE', wireColor: 'أخضر / أصفر', wireHex: PE, description: 'قطب التأريض في المأخذ أو الجهاز.' },
    ],
    connectionInstructions: {
      summary: 'يوصل بطرف PE فقط، دون المرور بأي قاطع أو مفتاح، وبمقطع يساوي مقطع الطور في الدارة.',
      phaseRule: 'ممنوع وصله بالطور L.',
      neutralRule: 'ممنوع وصله بالحيادي N.',
      earthRule: 'إلزامي على جميع المآخذ والسخانات والغسالات والمكيفات والأفران والإنارة.',
      polarityOrDirection: 'الأخضر والأصفر محجوز مطلقاً لـ PE فقط.',
      wiringMistakes: ['ترك المآخذ بدون PE.', 'إدخاله إلى قاطع فصل.'],
    },
    specifications: [
      { label: 'الرمز واللون القياسي', value: 'PE — أخضر / أصفر', ltr: true },
      { label: 'القواطع على المسار', value: 'ممنوع أي قاطع (اتصال دائم)' },
    ],
    commonMistakes: [
      { mistake: 'استخدام سلك PE كسلك رجوع أو حيادي لنقص الأسلاك', cause: 'إهمال قواعد السلامة', prevention: 'يُمنع منعاً باتاً تغيير وظيفة السلك الأخضر والأصفر.' },
    ],
    safetyWarnings: ['عدم وجود سلك PE في الحمام والمطبخ يعرض الساكنين لخطر صعق مميت.'],
    circuitExample: {
      title: 'ربط مأخذ وغسالة بسلك الحماية الأرضية PE',
      subtitle: 'اتصال مستمر بالأخضر والأصفر من قضيب التأريض إلى الهيكل',
      nodes: [
        { id: 'pebar', symbolKey: 'pe_bar', labelAr: 'قضيب PE', x: 110, y: 120 },
        { id: 'sock', symbolKey: 'socket', labelAr: 'مأخذ 2P+T', x: 430, y: 80 },
        { id: 'wash', symbolKey: 'washer', labelAr: 'غسالة', x: 430, y: 170 },
      ],
      wires: [
        { from: 'pebar', to: 'sock', role: 'PE', label: 'PE (أخضر/أصفر)', arrow: true },
        { from: 'pebar', to: 'wash', role: 'PE', label: 'PE (أخضر/أصفر)', arrow: true },
      ],
      steps: ['يمتد سلك التأريض الأخضر/الأصفر مباشرة دون قواطع إلى كل جهاز ومأخذ.'],
      currentNote: 'يوفر مسار أمان منخفض المقاومة إلى الأرض عند أي تسرب.',
    },
    references: ['NF C 15-100 — اللون الأخضر والأصفر الحصري للتأريض'],
  },

  'wire:SW': {
    entryKey: 'res:wire:SW',
    domain: 'residential',
    componentId: 'wire:SW',
    componentNameAr: CONDUCTOR_META.SW.label,
    componentNameEn: getResWireEnglishName('SW'),
    category: 'الموصلات والمسارات والعلب',
    image: getResWireImageUrl('SW'),
    electricalSymbol: 'wire_SW',
    symbolCaptionAr: 'سلك رجوع القاطعة / المراسلة (Switched Live SW) بلون مميز',
    description:
      'سلك الطور المُتحكَّم به الذي يخرج من القاطعة (أو بين قاطعتي ذهاب وإياب أو من الزر الضاغط والمؤقت) نحو المصباح أو وشيعة التحكم، ويكون حياً فقط عند تفعيل التحكم.',
    purpose: {
      mainRole: 'نقل أمر التشغيل من المفاتيح والأزرار الضاغطة والمرحلات إلى المصابيح.',
      whyNeeded: 'يميز بين الطور الدائم (L) قبل المفتاح والطور المقطوع/المُحوّل (SW) بعد المفتاح.',
      problemSolved: 'يسهّل تتبع أسلاك الإنارة في العلب واللوحات ويمنع الخلط مع الطور الدائم والحيادي.',
      residentialUse: 'بين القاطعة والمصباح، أو سلكي Navettes بين قاطعتي Va-et-vient، أو من الأزرار إلى المرحل.',
      differenceFromSimilar: 'يحمل جهداً متناوباً فقط عند التفعيل، بخلاف الطور L الدائم.',
    },
    workingPrinciple: {
      summary: 'يصبح بجهد 230V عندما تغلق القاطعة أو ينشط التماس، وينعدم جهده عند الفتح.',
      steps: [
        'ينطلق من مخرج L1 في القاطعة البسيطة، أو L1/L2/COM في الذهاب والإياب، أو BP في الزر الضاغط.',
        'ينتهي في طرف المصباح (L/SW) أو مدخل الوشيعة A1/BP.',
      ],
      states: [
        { label: 'مفعل (إنارة مضاءة)', badge: 'SW ON', tone: 'on', detail: 'يحمل التوتر نحو المصباح.' },
        { label: 'مفصول (إنارة مطفأة)', badge: 'SW OFF', tone: 'off', detail: 'لا يوجد جهد عليه عندما تكون القاطعة مفتوحة.' },
      ],
    },
    terminals: [
      { id: 'a', label: 'بداية الموصل', role: 'SW', wireColor: 'برتقالي / بنفسجي', wireHex: SW, description: 'مخرج القاطعة أو الزر الضاغط أو المرحل.' },
      { id: 'b', label: 'نهاية الموصل', role: 'SW', wireColor: 'برتقالي / بنفسجي', wireHex: SW, description: 'طرف المصباح L/SW أو مدخل A1.' },
    ],
    connectionInstructions: {
      summary: 'استعمل لوناً مميزاً غير الأزرق والأخضر/الأصفر (مثل البرتقالي أو البنفسجي) بمقطع 1.5mm² للإنارة.',
      phaseRule: 'يأتي بعد الطور عبر مفتاح/مرحل ولا يحل محل التغذية الرئيسية.',
      neutralRule: 'لا يربط بالحيادي إلا عبر المصباح أو الوشيعة.',
      earthRule: 'لا يربط بـ PE.',
      polarityOrDirection: 'لتمييزه داخل العلب استخدم ألواناً مغايرة للطور الدائم (L).',
      wiringMistakes: ['استعمال سلك أزرق كسلك رجوع، مما يخدع الفني التالي فيظنه حيادياً!'],
    },
    specifications: [
      { label: 'الرمز واللون التعليمي', value: 'SW — برتقالي (Switched Live)', ltr: true },
      { label: 'المقطع المعتاد للإنارة', value: '1.5 mm²', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'الربط المباشر من MCB إلى المصباح بسلك L وتجاوز القاطعة', cause: 'تجاهل دور سلك SW', prevention: 'أدخل L إلى القاطعة أولاً ثم أخرج SW إلى المصباح.' },
    ],
    safetyWarnings: ['افصل قاطع الإنارة قبل لمس أسلاك الرجوع لأنها تصبح حية بـ 230V عند الضغط على المفتاح.'],
    circuitExample: {
      title: 'دور سلك الرجوع SW بين القاطعة والمصباح',
      subtitle: 'يفصل هذا السلك القاطع عن الحمل فقط عند فتح القاطعة',
      nodes: [
        { id: 'sw', symbolKey: 'switch_1way', labelAr: 'قاطعة S1', x: 110, y: 120 },
        { id: 'lamp', symbolKey: 'lamp', labelAr: 'مصباح 230V', x: 430, y: 120 },
      ],
      wires: [
        { from: 'sw', to: 'lamp', role: 'SW', label: 'سلك الرجوع SW (1.5mm²)', arrow: true },
      ],
      steps: ['عند إغلاق S1 ينقل سلك SW التوتر 230V إلى طرف المصباح.'],
      currentNote: 'يكون السلك معزولاً عن الجهد تماماً عندما تكون القاطعة مفتوحة.',
    },
    references: ['NF C 15-100 — توصيل رجوع المصباح والمراسلات'],
  },
};
