import { NAMES } from '../engine/types';
import { PALETTE_ICONS } from '../board/symbols';
import type { ElectricalGuideEntry } from './types';

export const LAB_GUIDE_ENTRIES: Record<string, ElectricalGuideEntry> = {
  battery: {
    entryKey: 'lab:battery',
    domain: 'lab',
    componentId: 'battery',
    componentNameAr: NAMES.battery,
    componentNameEn: 'DC Voltage Source / Battery',
    category: 'المصادر والقواطع',
    image: PALETTE_ICONS.battery,
    electricalSymbol: 'lab_battery',
    symbolCaptionAr: 'عمود كهربائي (بطارية تيار مستمر: قطب موجب + طويل وقطب سالب − سميك)',
    description:
      'مصدر الطاقة الكهربائية في دارات التيار المستمر (DC). يولّد فرق جهد ثابت بين قطبه الموجب (+) وقطبه السالب (−) لدفع الشحنات الكهربائية في الدارة المغلقة.',
    purpose: {
      mainRole: 'تزويد الدارة الكهربائية بفرق الجهد اللازم لسريان التيار المستمر.',
      whyNeeded: 'دون مولد يخلق فرق كمون، تبقى الإلكترونات ساكنة ولا يعمل أي مصباح أو محرك.',
      problemSolved: 'يوفر تغذية آمنة ومنخفضة التوتر (1.5V – 12V) للتجارب التعليمية.',
      residentialUse: 'في الحياة اليومية تستعمل البطاريات في الكشافات والسيارات وأجهزة التحكم والإنذار الاحتياطي (بخلاف شبكة 230V المتناوبة).',
      differenceFromSimilar: 'ينتج تياراً مستمراً (DC) بقطبية ثابتة (+) و(−)، بينما مصدر السكن يعطي تياراً متناوباً (AC 230V).',
    },
    workingPrinciple: {
      summary: 'تحوّل البطارية الطاقة الكيميائية إلى طاقة كهربائية وتحافظ على فرق جهد بين قطبيها.',
      steps: [
        'القطب الموجب (+) ذو كمون مرتفع والقطب السالب (−) ذو كمون منخفض.',
        'عند إغلاق الدارة يسري التيار الاصطلاحي من (+) عبر الأسلاك والأحمال عائداً إلى (−).',
        'شدة التيار الكلية تعتمد على جهد البطارية ومجموع مقاومات الدارة (I = U / R).',
      ],
      states: [
        { label: 'دارة مغلقة سليمة', badge: 'ACTIVE', tone: 'on', detail: 'تغذي البطارية الأحمال بتوترها الاسمي (1.5V – 12V).' },
        { label: 'دارة قصيرة (خطر)', badge: 'SHORT', tone: 'warn', detail: 'وصل القطب (+) مباشرة بالقطب (−) دون حمل يسبب تياراً ضخماً وتلف البطارية.' },
      ],
    },
    terminals: [
      { id: '1', label: '+ (القطب الموجب)', role: 'POS', wireColor: 'أحمر (+)', wireHex: '#dc2626', description: 'القطب ذو الجهد الأعلى (المشار إليه بـ +).' },
      { id: '0', label: '− (القطب السالب)', role: 'NEG', wireColor: 'أسود / أزرق (−)', wireHex: '#2563eb', description: 'قطب العودة ذو الجهد المرجعي 0V.' },
    ],
    connectionInstructions: {
      summary: 'صل القطب الموجب (+) بمسار الذهاب (عبر القاطعة نحو الحمل)، والقطب السالب (−) بمسار العودة.',
      phaseRule: 'في دارات DC يُستخدم (+) بدل الطور L.',
      neutralRule: 'في دارات DC يُستخدم (−) لعودة الدارة بدل الحيادي N.',
      earthRule: 'لا تتطلب بطاريات الجهد المنخفض تأريضاً وقائياً.',
      polarityOrDirection: 'القطبية مهمة جداً عند تشغيل الصمام الثنائي (Diode) والمحرك والأجهزة المستقطبة.',
      wiringMistakes: [
        'وصل القطب (+) بالقطب (−) مباشرة بسلك دون مقاومة أو مصباح (دارة قِصر).',
        'عكس أقطاب البطارية مع الأمبيرمتر أو الفولطمتر أو الصمام الثنائي.',
      ],
    },
    specifications: [
      { label: 'التوترات المتوفرة في المختبر', value: '1.5 / 3 / 4.5 / 6 / 9 / 12 V DC', ltr: true },
      { label: 'الأقطاب', value: '2 (0: − السالب، 1: + الموجب)' },
    ],
    commonMistakes: [
      { mistake: 'توصيل بطارية 12V مع مصباح 3V دون مقاومة حماية', cause: 'تجاوز التوتر الاسمي للحمل', prevention: 'اختر جهد بطارية يناسب التوتر الاسمي للمصباح أو أضف مقاومة.' },
    ],
    safetyWarnings: ['لا تُحدث دارة قِصر على البطارية في الواقع لأن الأسلاك والبطارية تسخن بسرعة وقد تنفجر.'],
    circuitExample: {
      title: 'دارة كهربائية بسيطة تغذيها بطارية 4.5V',
      subtitle: 'بطارية + قاطعة + مصباح على حلقة واحدة مغلقة',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 4.5V', x: 95, y: 120, isTarget: true },
        { id: 'sw', symbolKey: 'lab_switch', labelAr: 'قاطعة', x: 280, y: 75 },
        { id: 'lamp', symbolKey: 'lab_lamp', labelAr: 'مصباح', x: 450, y: 120 },
      ],
      wires: [
        { from: 'bat', to: 'sw', role: 'POS', label: '+', arrow: true },
        { from: 'sw', to: 'lamp', role: 'POS', arrow: true },
        { from: 'lamp', to: 'bat', role: 'NEG', label: '− عودة', arrow: true, via: [[280, 175]] },
      ],
      steps: [
        'يخرج التيار من القطب الموجب (+) للبطارية نحو القاطعة.',
        'عند غلق القاطعة يمر عبر المصباح ويعود إلى القطب السالب (−).',
      ],
      currentNote: 'التيار الاصطلاحي يسري من (+) إلى (−) عبر الدارة المغلقة.',
    },
    references: ['منهاج الفيزياء والتكنولوجيا — الدارة الكهربائية البسيطة'],
  },

  switch: {
    entryKey: 'lab:switch',
    domain: 'lab',
    componentId: 'switch',
    componentNameAr: NAMES.switch,
    componentNameEn: 'SPST Knife Switch',
    category: 'المصادر والقواطع',
    image: PALETTE_ICONS['switch-off'],
    electricalSymbol: 'lab_switch',
    symbolCaptionAr: 'قاطعة بسيطة (مفتوحة أو مغلقة) للتحكم في مرور التيار',
    description:
      'عنصر تحكم ثنائي القطب يسمح بفتح الدارة الكهربائية (قطع التيار) أو إغلاقها (تمرير التيار) يدوياً بنقرة واحدة.',
    purpose: {
      mainRole: 'التحكم في تشغيل وإيقاف الدارة الكهربائية.',
      whyNeeded: 'بدون قاطعة تظل الدارة تعمل باستمرار حتى تنفد البطارية أو يُفصل السلك.',
      problemSolved: 'توفر فصلاً ووصلاً آمناً وسريعاً للدارة.',
      residentialUse: 'نفس مبدأ قاطعة الإنارة البسيطة في المنازل (switch_1way).',
      differenceFromSimilar: 'القاطعة إما موصلة أو قاطعة تماماً، أما المقاومة فتقلل التيار دون قطعه كلياً.',
    },
    workingPrinciple: {
      summary: 'ذراع موصل يغلق الفجوة بين نقطتي التوصيل عند الضغط عليه.',
      steps: [
        'عند فتح القاطعة يوجد هواء عازل بين القطبين فينعدم التيار (I = 0).',
        'عند إغلاقها يتصل الطرفان معدنياً فيمر التيار بحرية.',
      ],
      states: [
        { label: 'مفتوحة', badge: 'OPEN', tone: 'off', detail: 'الدارة مقطوعة والشدة تساوي 0A.' },
        { label: 'مغلقة', badge: 'CLOSED', tone: 'on', detail: 'يمر التيار وتعمل مكونات الدارة.' },
      ],
    },
    terminals: [
      { id: '0', label: 'قطب 1', role: 'PASS', wireColor: 'أحمر / سلك توصيل', wireHex: '#4f46e5', description: 'أحد طرفي القاطعة على التسلسل.' },
      { id: '1', label: 'قطب 2', role: 'PASS', wireColor: 'سلك توصيل', wireHex: '#4f46e5', description: 'الطرف الثاني المتجه إلى الحمل.' },
    ],
    connectionInstructions: {
      summary: 'تُركب القاطعة دائماً على التسلسل (في المسار نفسه) مع البطارية والمصباح.',
      phaseRule: 'توضع في فرع الذهاب أو مع العنصر المراد التحكم به.',
      neutralRule: 'تكمل المسار عند غلقها نحو الحمل ثم القطب السالب.',
      earthRule: 'غير مطلوب في دارات البطاريات.',
      polarityOrDirection: 'غير مستقطبة؛ تعمل بنفس الشكل في كلا الاتجاهين.',
      wiringMistakes: [
        'تركيب القاطعة على التوازي مع البطارية والمصباح (عند غلقها تُحدث دارة قِصر!).',
      ],
    },
    specifications: [
      { label: 'الأقطاب', value: '2 (غير مستقطب)' },
      { label: 'الوضع الافتراضي', value: 'مفتوحة (OFF)' },
      { label: 'طريقة الربط', value: 'على التسلسل (Series)' },
    ],
    commonMistakes: [
      { mistake: 'توصيل القاطعة مباشرة بين قطبي البطارية', cause: 'توصيل على التوازي بالخطأ', prevention: 'اجعل البطارية والقاطعة والمصباح في حلقة تسلسلية واحدة.' },
    ],
    safetyWarnings: ['تأكد دائماً من وجود حمل (مصباح/مقاومة/محرك) قبل إغلاق القاطعة لتجنب القِصر.'],
    circuitExample: {
      title: 'تحكم قاطعة في مصباح داخل دارة تسلسلية',
      subtitle: 'بطارية + قاطعة (على التسلسل) + مصباح',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 4.5V', x: 95, y: 120 },
        { id: 'sw', symbolKey: 'lab_switch', labelAr: 'قاطعة (تسلسل)', x: 275, y: 80, isTarget: true },
        { id: 'lamp', symbolKey: 'lab_lamp', labelAr: 'مصباح', x: 455, y: 120 },
      ],
      wires: [
        { from: 'bat', to: 'sw', role: 'POS', arrow: true },
        { from: 'sw', to: 'lamp', role: 'POS', arrow: true },
        { from: 'lamp', to: 'bat', role: 'NEG', arrow: true, via: [[275, 175]] },
      ],
      steps: ['افتح القاطعة لإطفاء المصباح وأغلقها لإضاءته.'],
      currentNote: 'عند إغلاق القاطعة تتكون حلقة مغلقة يمر فيها التيار.',
    },
    references: ['مبادئ الدارات الكهربائية — القاطعة البسيطة'],
  },

  lamp: {
    entryKey: 'lab:lamp',
    domain: 'lab',
    componentId: 'lamp',
    componentNameAr: NAMES.lamp,
    componentNameEn: 'Incandescent / DC Circuit Lamp',
    category: 'الأحمال والمقاومات والملفات',
    image: PALETTE_ICONS.lamp,
    electricalSymbol: 'lab_lamp',
    symbolCaptionAr: 'مصباح كهربائي (دائرة بداخلها علامة ×)',
    description:
      'ثنائي قطب مستقبل يحوّل الطاقة الكهربائية إلى طاقة ضوئية وحرارية عند مرور تيار مناسب، ويتغير توهجه حسب الجهد المطبق مقارنة بتوتره الاسمي.',
    purpose: {
      mainRole: 'إصدار الضوء وكشف مرور التيار الكهربائي في الدارة بصرياً.',
      whyNeeded: 'يعمل كحمل مرئي يبيّن للتلميذ هل الدارة مغلقة وهل الجهد كافٍ أو زائد.',
      problemSolved: 'يستهلك الجهد بأمان ويظهر أثر الربط على التسلسل مقابل التفرع.',
      residentialUse: 'يناسب فهم مصابيح الإنارة المنزلية لاحقاً.',
      differenceFromSimilar: 'غير مستقطب مثل المقاومة، بخلاف الصمام الثنائي الذي يمرر التيار في اتجاه واحد.',
    },
    workingPrinciple: {
      summary: 'يتوهج الفتيل عند مرور التيار الكهربائي؛ يضعف التوهج إذا قل التوتر، ويحدث فرط توتر إذا زاد كثيراً.',
      steps: [
        'يطبق فرق توتر بين قطبي المصباح فيسري تيار حسب مقاومته.',
        'إضاءة عادية عندما يقارب التوتر قيمته الاسمية (مثلاً 6V).',
        'عند زيادة الجهد عن الحد المسموح يظهر تحذير فرط التوتر (Overvolt).',
      ],
      states: [
        { label: 'مضيء', badge: 'ON', tone: 'on', detail: 'يتوهج المصباح بشدة تتناسب مع الطاقة المستهلكة.' },
        { label: 'مطفأ', badge: 'OFF', tone: 'off', detail: 'لا يمر تيار.' },
      ],
    },
    terminals: [
      { id: '0', label: 'طرف 1', role: 'LOAD', wireColor: 'سلك توصيل', wireHex: '#4f46e5', description: 'أحد قطبي المصباح.' },
      { id: '1', label: 'طرف 2', role: 'LOAD', wireColor: 'سلك توصيل', wireHex: '#4f46e5', description: 'القطب الآخر للمصباح.' },
    ],
    connectionInstructions: {
      summary: 'غير مستقطب؛ وصله على التسلسل مع القاطعة والبطارية أو على التفرع مع مصباح آخر.',
      phaseRule: 'يصل أحد الطرفين بجهة القطب الموجب عبر القاطعة.',
      neutralRule: 'يصل الطرف الثاني بجهة القطب السالب.',
      earthRule: 'غير مطلوب في المختبر.',
      polarityOrDirection: 'لا يتأثر بقلب الأسلاك.',
      wiringMistakes: ['تشغيل مصباح 3V ببطارية 12V دون مقاومة حماية.', 'ربط سلك على قطبيه بالتوازي (يُقصر المصباح فلا يضيء!).'],
    },
    specifications: [
      { label: 'التوترات الاسمية المتاحة', value: '3 / 4.5 / 6 / 12 V', ltr: true },
      { label: 'الأقطاب', value: '2 (غير مستقطب)' },
    ],
    commonMistakes: [
      { mistake: 'توصيل سلك مباشر بين طرفي المصباح', cause: 'خطأ في الرسم', prevention: 'تأكد من عدم اختصار المصباح بسلك جانبي.' },
    ],
    safetyWarnings: ['تجنب تطبيق جهد أعلى من القيمة الاسمية للمصباح حتى لا يتلف الفتيل.'],
    circuitExample: {
      title: 'إضاءة مصباح 4.5V عبر قاطعة',
      subtitle: 'بطارية 4.5V + قاطعة مغلقة + مصباح 4.5V',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 4.5V', x: 95, y: 120 },
        { id: 'sw', symbolKey: 'lab_switch', labelAr: 'قاطعة', x: 275, y: 80 },
        { id: 'lamp', symbolKey: 'lab_lamp', labelAr: 'مصباح 4.5V', x: 455, y: 120, isTarget: true },
      ],
      wires: [
        { from: 'bat', to: 'sw', role: 'POS', arrow: true },
        { from: 'sw', to: 'lamp', role: 'POS', arrow: true },
        { from: 'lamp', to: 'bat', role: 'NEG', arrow: true, via: [[275, 175]] },
      ],
      steps: ['يتساوى جهد المصباح مع جهد البطارية فيضيء توهجاً مثالياً.'],
      currentNote: 'يسري التيار عبر فتيل المصباح من الطرف الأعلى جهداً إلى الأدنى.',
    },
    references: ['تجارب المصابيح الكهربائية والتوتر الاسمي'],
  },

  resistor: {
    entryKey: 'lab:resistor',
    domain: 'lab',
    componentId: 'resistor',
    componentNameAr: NAMES.resistor,
    componentNameEn: 'Electrical Resistor',
    category: 'الأحمال والمقاومات والملفات',
    image: PALETTE_ICONS.resistor,
    electricalSymbol: 'lab_resistor',
    symbolCaptionAr: 'ناقل أومي / مقاومة كهربائية (مستطيل أو خط متعرج) بالأوم Ω',
    description:
      'عنصر كهربائي ثنائي القطب يقاوم مرور التيار الكهربائي لتحديد قيمته أو حماية عناصر حساسة، وتُقاس قيمته بالأوم (Ω) وتُقرأ عبر حلقاته اللونية.',
    purpose: {
      mainRole: 'تقليل شدة التيار الكهربائي وتوزيع الجهد حسب قانون أوم (U = R × I).',
      whyNeeded: 'كثير من العناصر مثل الترانزستور والصمامات والمصابيح منخفضة الجهد تتلف إذا مر بها تيار غير محدد.',
      problemSolved: 'يضبط تيار القاعدة في الترانزستور ويحمي الدارات من التيار الزائد.',
      residentialUse: 'في اللوحات الإلكترونية داخل أجهزة التلفاز والمؤقتات ومنظمات الإضاءة.',
      differenceFromSimilar: 'المقاومة تحد التيار وتشتت الطاقة حرارةً، بينما الملف (Inductor) يقاوم التغيرات المفاجئة للتيار ويخزّن مجالاً مغناطيسياً.',
    },
    workingPrinciple: {
      summary: 'كلما زادت قيمة المقاومة R (بالأوم Ω) انخفضت شدة التيار I عند ثبات الجهد (I = U / R).',
      steps: [
        'ينساب التيار عبر المادة المقاومة وتتحول جزء من الطاقة إلى حرارة.',
        'يحدث هبوط في التوتر بين طرفي المقاومة مقداره U = R × I.',
      ],
      states: [
        { label: 'ناقل أومي فعال', badge: 'U = R·I', tone: 'on', detail: 'يحد التيار وفق قيمته بالأوم وحلقاته اللونية.' },
      ],
    },
    terminals: [
      { id: '0', label: 'طرف 1', role: 'PASS', wireColor: 'سلك توصيل', wireHex: '#4f46e5', description: 'أحد طرفي المقاومة.' },
      { id: '1', label: 'طرف 2', role: 'PASS', wireColor: 'سلك توصيل', wireHex: '#4f46e5', description: 'الطرف الآخر للمقاومة.' },
    ],
    connectionInstructions: {
      summary: 'المقاومة غير مستقطبة؛ تُركب على التسلسل مع العنصر المراد تحديد تياره (مثل قاعدة الترانزستور أو مصباح).',
      phaseRule: 'توضع في طريق التيار قبل الحمل الحساس أو بعده.',
      neutralRule: 'تكمل الدارة مع الطرف الآخر.',
      earthRule: 'لا يتطلب تأريضاً.',
      polarityOrDirection: 'تعمل في الاتجاهين دون قطبية.',
      wiringMistakes: ['اختيار مقاومة كبيرة جداً (1000Ω) مع مصباح فتضعف الإضاءة حتى تنعدم.', 'إغفال المقاومة قبل قاعدة الترانزستور.'],
    },
    specifications: [
      { label: 'القيم المتوفرة', value: '10 / 22 / 47 / 100 / 220 / 470 / 1000 Ω', ltr: true },
      { label: 'القراءة البصرية', value: 'حلقات الشفرة اللونية القياسية (4 حلقات)' },
      { label: 'القطبية', value: 'غير مستقطبة (2 أقطاب)' },
    ],
    commonMistakes: [
      { mistake: 'تركيب مقاومة على التوازي بدل التسلسل عند الرغبة بتقليل تيار المصباح', cause: 'سوء فهم الربط التسلسلي', prevention: 'ضع المقاومة على التسلسل مع المصباح أو قاعدة الترانزستور.' },
    ],
    safetyWarnings: ['في المختبرات الحقيقية تسخن المقاومات الصغيرة إذا فاق استطاعتها الحد المسموح.'],
    circuitExample: {
      title: 'حماية مصباح وتحديد شدة التيار بمقاومة 100Ω',
      subtitle: 'بطارية + مقاومة (على التسلسل) + مصباح',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 9V', x: 95, y: 120 },
        { id: 'res', symbolKey: 'lab_resistor', labelAr: 'مقاومة 100Ω', x: 275, y: 80, isTarget: true },
        { id: 'lamp', symbolKey: 'lab_lamp', labelAr: 'مصباح 6V', x: 455, y: 120 },
      ],
      wires: [
        { from: 'bat', to: 'res', role: 'POS', arrow: true },
        { from: 'res', to: 'lamp', role: 'POS', arrow: true },
        { from: 'lamp', to: 'bat', role: 'NEG', arrow: true, via: [[275, 175]] },
      ],
      steps: ['تُخفض المقاومة جزءاً من توتر البطارية 9V وتحد شدة التيار المار في المصباح.'],
      currentNote: 'يحقق التوزيع قانون أوم وقانون العرى: U_bat = U_res + U_lamp.',
    },
    references: ['قانون أوم والشفرة اللونية للمقاومات'],
  },

  ammeter: {
    entryKey: 'lab:ammeter',
    domain: 'lab',
    componentId: 'ammeter',
    componentNameAr: NAMES.ammeter,
    componentNameEn: 'Ammeter',
    category: 'أجهزة القياس',
    image: PALETTE_ICONS.ammeter,
    electricalSymbol: 'lab_ammeter',
    symbolCaptionAr: 'جهاز الأمبيرمتر (دائرة بداخلها الحرف A) لقياس شدة التيار',
    description:
      'جهاز قياس دقيق يُقيس شدة التيار الكهربائي المار في فرع من الدارة بوحدة الأمبير (A) أو الميلي أمبير (mA)، ويجب دائماً وصله على التسلسل.',
    purpose: {
      mainRole: 'معرفة شدة التيار (I) المارة عبر الدارة أو أحد فروعها.',
      whyNeeded: 'بدون قياس التيار لا يمكن التحقق عملياً من قانون أوم أو استهلاك الأحمال.',
      problemSolved: 'يعطي قراءة رقمية وعقرب قياس دقيق للتيار.',
      residentialUse: 'في اللوحات الصناعية أو أجهزة القياس الرقمية (Multimeter / Pince ampèremétrique) لقياس سحب الدارات المنزلية.',
      differenceFromSimilar: 'الأمبيرمتر مقاومته الداخلية ضعيفة جداً ويُركب على التسلسل، أما الفولطمتر فمقاومته ضخمة جداً ويُركب على التفرع.',
    },
    workingPrinciple: {
      summary: 'يمر كل تيار الفرع عبر الجهاز (مقاومته مهملة ~0.05Ω) فيقيس مقدار الشحنة المارة في الثانية.',
      steps: [
        'يُفتح الفرع المراد قياس تياره ويُدرج الأمبيرمتر بين نقطتي الفتح.',
        'يقيس الجهاز التيار المار من قطبه الأول إلى الثاني ويعرضه مع اختيار العيار الآلي المناسب.',
      ],
      states: [
        { label: 'قراءة تسلسلية سليمة', badge: 'SERIES (A)', tone: 'on', detail: 'يعرض الشدة I بالأمبير أو الميلي أمبير.' },
        { label: 'تحذير قِصر (توازي خطأ)', badge: 'SHORT!', tone: 'warn', detail: 'وصله على التوازي بين قطبي البطارية أو حمل يحدث قِصراً!' },
      ],
    },
    terminals: [
      { id: '0', label: 'مدخل A', role: 'IN', wireColor: 'أحمر (جهة +)', wireHex: '#dc2626', description: 'يدخل منه التيار القادم من جهة القطب الموجب.' },
      { id: '1', label: 'مخرج COM', role: 'OUT', wireColor: 'أسود (جهة −)', wireHex: '#2563eb', description: 'يخرج منه التيار متجهاً إلى بقية الدارة.' },
    ],
    connectionInstructions: {
      summary: 'يركب دائماً على التسلسل (Series) داخل الحلقة، وممنوع منعاً باتاً تركيبه على التفرع!',
      phaseRule: 'يُقطع السلك في نقطة القياس ويوضع الأمبيرمتر مكانه.',
      neutralRule: 'لا يوضع بين (+) و(−) مباشرة.',
      earthRule: 'غير مطلوب.',
      polarityOrDirection: 'قراءة موجبة إذا دخل التيار من جهة القطب (+) وخرج نحو (−).',
      wiringMistakes: [
        'توصيل الأمبيرمتر على التوازي مع البطارية أو المصباح (يحدث دارة قِصر فوراً ويكشفها المحاكي!).',
      ],
    },
    specifications: [
      { label: 'العيارات التلقائية', value: '10mA / 50mA / 100mA / 0.5A / 1A / 3A', ltr: true },
      { label: 'طريقة التركيب الإلزامية', value: 'على التسلسل (Series)' },
    ],
    commonMistakes: [
      { mistake: 'وصل الأمبيرمتر على التفرع كما يُوصل الفولطمتر', cause: 'الخلط بين جهازي القياس', prevention: 'تذكر القاعدة: Ammeter = تسلسل، Voltmeter = تفرع.' },
    ],
    safetyWarnings: ['توصيل أمبيرمتر على التفرع في الحقيقة يحرق منصهره فوراً وقد يتلف الجهاز.'],
    circuitExample: {
      title: 'الطريقة الصحيحة لقياس شدة تيار المصباح بالأمبيرمتر',
      subtitle: 'إدراج الأمبيرمتر على التسلسل داخل الحلقة المغلقة',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 4.5V', x: 85, y: 120 },
        { id: 'amm', symbolKey: 'lab_ammeter', labelAr: 'أمبيرمتر (A) تسلسل', x: 270, y: 80, isTarget: true },
        { id: 'lamp', symbolKey: 'lab_lamp', labelAr: 'مصباح', x: 455, y: 120 },
      ],
      wires: [
        { from: 'bat', to: 'amm', role: 'POS', arrow: true },
        { from: 'amm', to: 'lamp', role: 'POS', arrow: true },
        { from: 'lamp', to: 'bat', role: 'NEG', arrow: true, via: [[270, 175]] },
      ],
      steps: ['يمر تيار البطارية بالكامل عبر الأمبيرمتر ثم المصباح فيُقاس بدقة.'],
      currentNote: 'الأمبيرمتر هنا عنصر تسلسلي لا يقطع المسار ولا يقصر البطارية.',
    },
    references: ['القياسات الكهربائية — تركيب الأمبيرمتر على التسلسل'],
  },

  voltmeter: {
    entryKey: 'lab:voltmeter',
    domain: 'lab',
    componentId: 'voltmeter',
    componentNameAr: NAMES.voltmeter,
    componentNameEn: 'Voltmeter',
    category: 'أجهزة القياس',
    image: PALETTE_ICONS.voltmeter,
    electricalSymbol: 'lab_voltmeter',
    symbolCaptionAr: 'جهاز الفولطمتر (دائرة بداخلها الحرف V) لقياس التوتر',
    description:
      'جهاز قياس يُقيس فرق الكمون (التوتر الكهربائي U) بين نقطتين في الدارة بوحدة الفولط (V)، ويجب دائماً توصيله على التفرع (التوازي) مع العنصر المراد قياس جهده.',
    purpose: {
      mainRole: 'قياس الجهد الكهربائي على طرفي المولد أو المصباح أو المقاومة.',
      whyNeeded: 'للتحقق من قيمة البطارية وفقدان الجهد على المقاومات والمصابيح.',
      problemSolved: 'يقيس التوتر دون التأثير على عمل الدارة بفضل مقاومته الداخلية العالية جداً.',
      residentialUse: 'يستخدمه الكهربائي لفحص وجود 230V على المآخذ والقواطع السكنية.',
      differenceFromSimilar: 'الفولطمتر يُربط على التفرع ومقاومته كبيرة جداً (~1MΩ)، بعكس الأمبيرمتر التسلسلي ذي المقاومة المهملة.',
    },
    workingPrinciple: {
      summary: 'يتفرع بمقاومة عالية جداً تمنع مرور تيار ملحوظ عبره، ويحسب فرق الجهد بين قطبيه.',
      steps: [
        'يوصل قطباه مباشرة على طرفي المصباح أو البطارية بالتوازي.',
        'لا يقطع المسار الرئيسي ولا يبدد تياراً يذكر.',
        'إذا رُبط بالخطأ على التسلسل فسيمنع توهج المصباح بسبب مقاومته الضخمة.',
      ],
      states: [
        { label: 'قراءة على التفرع', badge: 'PARALLEL (V)', tone: 'on', detail: 'يعرض فرق التوتر بالفولط U بدقة.' },
        { label: 'خطأ تسلسل', badge: 'OPEN SERIES!', tone: 'warn', detail: 'مقاومته الكبيرة تقطع التيار عن المصباح إذا ركب على التسلسل.' },
      ],
    },
    terminals: [
      { id: '0', label: 'طرف V', role: 'PROBE', wireColor: 'سلك قياس', wireHex: '#2563eb', description: 'يوصل بأحد طرفي العنصر المقاس.' },
      { id: '1', label: 'طرف COM', role: 'PROBE', wireColor: 'سلك قياس', wireHex: '#dc2626', description: 'يوصل بالطرف الآخر للعنصر المقاس.' },
    ],
    connectionInstructions: {
      summary: 'يوصل دائماً على التفرع (التوازي) بين قطبي العنصر المراد قياس جهده، بعد إكمال الدارة الأساسية.',
      phaseRule: 'طرف نحو النقطة الأعلى جهداً في العنصر.',
      neutralRule: 'الطرف الآخر نحو النقطة الأدنى جهداً في نفس العنصر.',
      earthRule: 'غير مطلوب.',
      polarityOrDirection: 'تحديد القطبين يعطي إشارة موجبة أو سالبة للجهد.',
      wiringMistakes: [
        'تركيب الفولطمتر على التسلسل داخل الحلقة (يقطع التيار عن المصباح فلا يضيء!).',
      ],
    },
    specifications: [
      { label: 'العيارات التلقائية', value: '3 V / 6 V / 15 V DC', ltr: true },
      { label: 'طريقة التركيب الإلزامية', value: 'على التفرع / التوازي (Parallel)' },
    ],
    commonMistakes: [
      { mistake: 'إدراج الفولطمتر بدل سلك في الحلقة الرئيسية', cause: 'الاعتقاد أنه مثل الأمبيرمتر', prevention: 'ركب الدارة أولاً دون فولطمتر، ثم أضف الفولطمتر فوق العنصر بالتوازي.' },
    ],
    safetyWarnings: ['عند قياس 230V الحقيقي استخدم مسابير معزولة وعيار AC المناسب فوق 250V.'],
    circuitExample: {
      title: 'قياس توتر مصباح بواسطة فولطمتر موصول على التفرع',
      subtitle: 'الدارة الأساسية مغلقة، والفولطمتر موصول على طرفي المصباح بالتوازي',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 4.5V', x: 90, y: 120 },
        { id: 'lamp', symbolKey: 'lab_lamp', labelAr: 'مصباح', x: 270, y: 120 },
        { id: 'vm', symbolKey: 'lab_voltmeter', labelAr: 'فولطمتر (V) تفرع', x: 445, y: 120, isTarget: true },
      ],
      wires: [
        { from: 'bat', to: 'lamp', role: 'POS', arrow: true },
        { from: 'lamp', to: 'bat', role: 'NEG', arrow: true, via: [[180, 175]] },
        { from: 'lamp', to: 'vm', role: 'POS', label: 'توازي (+)' },
        { from: 'lamp', to: 'vm', role: 'NEG', label: 'توازي (−)', via: [[360, 165]] },
      ],
      steps: ['المصباح موصول مباشرة بالبطارية ليضيء.', 'الفولطمتر موصول بين قطبي المصباح فيقيس التوتر عليه (4.5V) دون قطع التيار.'],
      currentNote: 'التيار الرئيسي يمر في المصباح، وتيار مهمل فقط يعبر الفولطمتر لقياس الجهد.',
    },
    references: ['القياسات الكهربائية — تركيب الفولطمتر على التفرع'],
  },

  buzzer: {
    entryKey: 'lab:buzzer',
    domain: 'lab',
    componentId: 'buzzer',
    componentNameAr: NAMES.buzzer,
    componentNameEn: 'Piezoelectric / DC Buzzer',
    category: 'الأحمال والمقاومات والملفات',
    image: PALETTE_ICONS.buzzer,
    electricalSymbol: 'lab_buzzer',
    symbolCaptionAr: 'صمام صوتي / طنّان (Buzzer) يصدر نغمة تنبيه مستمرة',
    description:
      'عنصر صوتي إلكتروني يصدر صوت تنبيه أو طنيناً مستمراً عند تغذيته بتوتر مستمر مناسب، ويُستخدم في أنظمة الإنذار والمؤشرات الصوتية.',
    purpose: {
      mainRole: 'تحويل الطاقة الكهربائية إلى إشارة صوتية للتنبيه.',
      whyNeeded: 'يعطي تنبيهاً مسموعاً دون الحاجة لمراقبة مصباح بالعين.',
      problemSolved: 'ينبه في دارات الإنذار، حساسات التماس، والأجهزة المنزلية (مثل الميكروويف والغسالة).',
      residentialUse: 'في أجهزة الإنذار، اللوحات الذكية، وأزرار التنبيه.',
      differenceFromSimilar: 'الصمام الصوتي إلكتروني وبصوت طنين نقي منخفض التيار، بينما الجرس الكهربائي (Bell) يقرع ميكانيكياً بمطرقة ووشيعة.',
    },
    workingPrinciple: {
      summary: 'يهتز غشاء كهرضغطي داخله بسرعة عند تطبيق الجهد، مولداً موجة صوتية.',
      steps: ['عند غلق الدارة وتوفر التوتر الكافي ينشط الطنّان.', 'تصدر حلقات اهتزاز صوتي ظاهرة في المحاكي.'],
      states: [
        { label: 'يصدر صوتاً', badge: 'ON', tone: 'on', detail: 'الجهد كافٍ والدارة مغلقة.' },
        { label: 'صامت', badge: 'OFF', tone: 'off', detail: 'الدارة مفتوحة أو التوتر ضعيف.' },
      ],
    },
    terminals: [
      { id: '0', label: 'طرف 1', role: 'LOAD', wireColor: 'سلك توصيل', wireHex: '#4f46e5', description: 'أحد قطبي الصمام الصوتي.' },
      { id: '1', label: 'طرف 2', role: 'LOAD', wireColor: 'سلك توصيل', wireHex: '#4f46e5', description: 'القطب الثاني.' },
    ],
    connectionInstructions: {
      summary: 'يوصل على التسلسل مع قاطعة أو مرحل أو ترانزستور مع مطابقة الجهد الاسمي (6V مثلاً).',
      phaseRule: 'جهة الموجب عبر أداة التحكم.',
      neutralRule: 'جهة السالب لإغلاق الدارة.',
      earthRule: 'غير مطلوب.',
      polarityOrDirection: 'في المختبر يعمل في الاتجاهين؛ في القطع الإلكترونية الحقيقية احترم (+) و(−).',
      wiringMistakes: ['إغفال الجهد الاسمي وربطه ببطارية أكبر بكثير.', 'تركيب مقاومة ضخمة على التسلسل مع الطنّان فيضعف صوته.'],
    },
    specifications: [
      { label: 'التوترات الاسمية المتاحة', value: '3 / 4.5 / 6 / 9 / 12 V DC', ltr: true },
      { label: 'الأقطاب', value: '2 أقطاب' },
    ],
    commonMistakes: [
      { mistake: 'عكس قطبية طنّان إلكتروني في التطبيقات العملية', cause: 'عدم ملاحظة إشارة +', prevention: 'انتبه دائماً لعلامة + على الغطاء الحقيقي.' },
    ],
    safetyWarnings: ['تجنب تجاوز الجهد الاسمي للطنّان لئلا يحترق المذبذب الداخلي.'],
    circuitExample: {
      title: 'دارة إنذار صوتي بسيطة بقاطعة وبطارية 6V',
      subtitle: 'بطارية 6V + قاطعة + صمام صوتي (Buzzer 6V)',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 6V', x: 95, y: 120 },
        { id: 'sw', symbolKey: 'lab_switch', labelAr: 'قاطعة إنذار', x: 275, y: 80 },
        { id: 'buz', symbolKey: 'lab_buzzer', labelAr: 'صمام صوتي 6V', x: 455, y: 120, isTarget: true },
      ],
      wires: [
        { from: 'bat', to: 'sw', role: 'POS', arrow: true },
        { from: 'sw', to: 'buz', role: 'POS', arrow: true },
        { from: 'buz', to: 'bat', role: 'NEG', arrow: true, via: [[275, 175]] },
      ],
      steps: ['عند غلق القاطعة يصل جهد 6V للطنّان فيصدر صوت التنبيه.'],
      currentNote: 'يسري تيار منخفض نسبياً لتشغيل الدارة الصوتية.',
    },
    references: ['دوائر التنبيه والإنذار الأساسية'],
  },

  motor: {
    entryKey: 'lab:motor',
    domain: 'lab',
    componentId: 'motor',
    componentNameAr: NAMES.motor,
    componentNameEn: 'DC Electric Motor',
    category: 'الأحمال والمقاومات والملفات',
    image: PALETTE_ICONS.motor,
    electricalSymbol: 'lab_motor',
    symbolCaptionAr: 'محرك كهربائي تيار مستمر (دائرة بداخلها الحرف M)',
    description:
      'آلة كهربائية تحوّل الطاقة الكهربائية إلى طاقة حركية دورانية بواسطة التفاعل المغناطيسي بين الوشيعة الدوارة والمغناطيس الدائم، وينعكس اتجاه دورانه عند عكس الأقطاب.',
    purpose: {
      mainRole: 'توليد حركة دورانية لتدوير المراوح، المضخات، الروبوتات، أو الألعاب.',
      whyNeeded: 'المصابيح والمقاومات لا تنتج حركة ميكانيكية.',
      problemSolved: 'يحول الكهرباء إلى شغل ميكانيكي منضبط السرعة بالجهد.',
      residentialUse: 'في مراوح الشفط، الستائر الكهربائية، الغسالات، ومضخات المياه.',
      differenceFromSimilar: 'ينتج حركة دورانية بينما ينتج الجرس طرقاً متكرراً والملف مجالاً مغناطيسياً ثابتاً/تخزينياً.',
    },
    workingPrinciple: {
      summary: 'يمر التيار في ملفات العضو الدوار فينشأ عزم دوران يحرك المحور (تتأثر السرعة بقيمة الجهد).',
      steps: [
        'توصيل التغذية بالمحرك يولّد قوة كهرومغناطيسية (لورنتز) تدير المحور.',
        'عكس توصيل (+) و(−) يعكس اتجاه الدوران.',
      ],
      states: [
        { label: 'يدور', badge: 'SPINNING', tone: 'on', detail: 'المحرك يدور باتجاه يتبع قطبية التغذية.' },
        { label: 'متوقف', badge: 'STOPPED', tone: 'off', detail: 'لا يوجد تيار كافٍ أو الدارة مفتوحة.' },
      ],
    },
    terminals: [
      { id: '0', label: 'طرف 1', role: 'LOAD', wireColor: 'سلك توصيل', wireHex: '#4f46e5', description: 'أحد قطبي المحرك.' },
      { id: '1', label: 'طرف 2', role: 'LOAD', wireColor: 'سلك توصيل', wireHex: '#4f46e5', description: 'القطب الثاني؛ قلبهما يعكس الدوران.' },
    ],
    connectionInstructions: {
      summary: 'وصله بالبطارية عبر قاطعة أو مرحل/ترانزستور بحيث يناسب جهد البطارية جهد المحرك الاسمي.',
      phaseRule: 'جهة (+) عبر عنصر التحكم.',
      neutralRule: 'جهة (−) للعودة.',
      earthRule: 'في المحركات المعدنية المنزلية 230V يكون التأريض PE إلزامياً.',
      polarityOrDirection: 'تبديل القطبين يعكس اتجاه دوران المحور.',
      wiringMistakes: ['تطبيق 12V على محرك 3V مما يحرق وشائعه.', 'توصيله عبر مقاومة كبيرة جداً فلا يملك عزماً لبدء الدوران.'],
    },
    specifications: [
      { label: 'التوترات الاسمية المتاحة', value: '3 / 4.5 / 6 / 9 / 12 V DC', ltr: true },
      { label: 'الأقطاب', value: '2 (يعكس الدوران بقلب القطبية)' },
    ],
    commonMistakes: [
      { mistake: 'تشغيل محرك ثقيل مباشرة عبر مرحل أو ترانزستور بدون مصدر طاقة مناسب', cause: 'عدم فصل دارة التحكم عن القدرة', prevention: 'استعن بمرحل لتشغيل المحركات ذات التيار الكبير.' },
    ],
    safetyWarnings: ['في التجارب الحقيقية امتنع عن إمساك محور المحرك الدوار بيدك وهو يعمل.'],
    circuitExample: {
      title: 'تشغيل محرك كهربائي 6V والتحكم فيه بقاطعة',
      subtitle: 'بطارية 6V + قاطعة + محرك M',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 6V', x: 95, y: 120 },
        { id: 'sw', symbolKey: 'lab_switch', labelAr: 'قاطعة تشغيل', x: 275, y: 80 },
        { id: 'mot', symbolKey: 'lab_motor', labelAr: 'محرك M 6V', x: 455, y: 120, isTarget: true },
      ],
      wires: [
        { from: 'bat', to: 'sw', role: 'POS', arrow: true },
        { from: 'sw', to: 'mot', role: 'POS', arrow: true },
        { from: 'mot', to: 'bat', role: 'NEG', arrow: true, via: [[275, 175]] },
      ],
      steps: ['أغلق القاطعة ليدور المحرك عند تغذيته بـ 6V.'],
      currentNote: 'يرتبط اتجاه الدوران مباشرة باتجاه التيار بين قطبي المحرك.',
    },
    references: ['تحويل الطاقة الكهربائية إلى طاقة حركية'],
  },

  transistor: {
    entryKey: 'lab:transistor',
    domain: 'lab',
    componentId: 'transistor',
    componentNameAr: NAMES.transistor,
    componentNameEn: 'NPN Transistor (B-C-E)',
    category: 'أشباه الموصلات والتحكم',
    image: PALETTE_ICONS.transistor,
    electricalSymbol: 'lab_transistor',
    symbolCaptionAr: 'ترانزستور ثنائي القطب NPN بثلاثة أقطاب: القاعدة B والمجمع C والباعث E',
    description:
      'مكون إلكتروني من أشباه الموصلات يعمل كمفتاح إلكتروني سريع أو مضخم: يتحكم تيار صغير جداً داخل القاعدة (B) في فتح مرور تيار كبير بين المجمع (C) والباعث (E).',
    purpose: {
      mainRole: 'التحكم الإلكتروني في تشغيل أحمال أو تضخيم إشارات دون تحريك أجزاء ميكانيكية.',
      whyNeeded: 'تحتاج الحساسات والمتحكمات ذات التيار الضعيف لوسيط يفتح تياراً أكبر لتشغيل مصباح أو مرحل.',
      problemSolved: 'يمكن تيار ميلي أمبير في القاعدة من تشغيل حمل أكبر عشرات المرات.',
      residentialUse: 'داخل مؤقتات السلالم، الحساسات الضوئية، ومفاتيح اللمس الحديثة.',
      differenceFromSimilar: 'شبيه في وظيفة التبديل بالمرحل Relay لكنه إلكتروني صامت وسريع ولا يعزل كهربائياً مثل المرحل.',
    },
    workingPrinciple: {
      summary: 'إذا انحازت وصلة القاعدة–الباعث أمامياً (V_BE ≈ 0.7V) وسرى تيار قاعدة، يصبح المسار C→E موصلاً.',
      steps: [
        'يوصل الباعث (E) بجهة القطب السالب (−).',
        'توصل إشارة تحكم موجبة إلى القاعدة (B) عبر مقاومة حماية (مثل 470Ω أو 1kΩ).',
        'يمر تيار الحمل من المجمع (C) إلى الباعث (E) ليضيء المصباح أو يعمل المرحل.',
      ],
      states: [
        { label: 'مُشبع / موصل', badge: 'ON (B→E)', tone: 'on', detail: 'وجود تيار قاعدة يفتح التوصيل بين المجمع C والباعث E.' },
        { label: 'مقطوع (مانع)', badge: 'OFF', tone: 'off', detail: 'غياب تيار القاعدة يقطع التيار بين C وE.' },
      ],
    },
    terminals: [
      { id: '0', label: 'B (القاعدة)', role: 'SIG', wireColor: 'أخضر / إشارة', wireHex: '#0d9488', description: 'القطب 0: مدخل إشارة التحكم (عبر مقاومة!).' },
      { id: '1', label: 'C (المجمع)', role: 'POS', wireColor: 'أحمر (من الحمل)', wireHex: '#dc2626', description: 'القطب 1: يستقبل التيار من الحمل المتصل بـ (+).' },
      { id: '2', label: 'E (الباعث)', role: 'NEG', wireColor: 'أزرق (نحو −)', wireHex: '#2563eb', description: 'القطب 2: يتصل بمرجع القطب السالب (−).' },
    ],
    connectionInstructions: {
      summary: 'اجعل E نحو السالب (−)، وضع الحمل بين (+) وC، وضع مقاومة حماية قبل القاعدة B.',
      phaseRule: 'من (+) ← الحمل ← C، ومن (+) ← قاطعة ← مقاومة ← B.',
      neutralRule: 'الباعث E يتصل مباشرة بالقطب السالب (−).',
      earthRule: 'غير مطلوب.',
      polarityOrDirection: 'مستقطب بثلاثة أقطاب مختلفة؛ لا تخلط بين B وC وE!',
      wiringMistakes: [
        'ربط القاعدة B بالبطارية مباشرة بدون مقاومة (تيار مفرط في وصلة B-E!).',
        'عكس C مع E أو إهمال ربط E بالسالب المشترك.',
      ],
    },
    specifications: [
      { label: 'النوع المنطقي', value: 'NPN Bipolar Junction Transistor', ltr: true },
      { label: 'الأقطاب (فهرسة المحاكي)', value: '0: B (Base), 1: C (Collector), 2: E (Emitter)', ltr: true },
      { label: 'عتبة التوصيل V_BE', value: '≈ 0.7 V', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'نسيان وضع مقاومة في خط القاعدة B', cause: 'معاملة الترانزستور كقاطعة عادية', prevention: 'أضف دائماً مقاومة (100Ω–1kΩ) قبل القطب B.' },
    ],
    safetyWarnings: ['وصل القاعدة بالجهد المباشر دون مقاومة يتلف الترانزستور الحقيقي خلال لحظات.'],
    circuitExample: {
      title: 'تشغيل مصباح عبر ترانزستور NPN ومقاومة قاعدة',
      subtitle: 'تيار تحكم صغير في B يشغّل تيار المصباح المار من C إلى E',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 6V', x: 75, y: 120 },
        { id: 'res', symbolKey: 'lab_resistor', labelAr: 'مقاومة قاعدة 470Ω', x: 190, y: 155 },
        { id: 'tr', symbolKey: 'lab_transistor', labelAr: 'ترانزستور NPN', x: 320, y: 120, isTarget: true },
        { id: 'lamp', symbolKey: 'lab_lamp', labelAr: 'مصباح الحمل', x: 455, y: 75 },
      ],
      wires: [
        { from: 'bat', to: 'lamp', role: 'POS', label: '+', arrow: true, via: [[265, 65]] },
        { from: 'lamp', to: 'tr', role: 'POS', label: '→ C', arrow: true },
        { from: 'bat', to: 'res', role: 'SIG', label: 'إشارة تحكم', arrow: true },
        { from: 'res', to: 'tr', role: 'SIG', label: '→ B', arrow: true },
        { from: 'tr', to: 'bat', role: 'NEG', label: 'E → −', arrow: true, via: [[200, 195]] },
      ],
      steps: [
        'يمر تيار ضعيف من البطارية عبر المقاومة إلى القاعدة B ليصل إلى E.',
        'ينفتح المسار من المجمع C إلى الباعث E فيضيء المصباح.',
      ],
      currentNote: 'الباعث E يجمع كلاً من تيار القاعدة الصغير وتيار المجمع الكبير نحو السالب.',
    },
    references: ['أساسيات أشباه الموصلات — الترانزستور كمبدّل (Commutation)'],
  },

  diode: {
    entryKey: 'lab:diode',
    domain: 'lab',
    componentId: 'diode',
    componentNameAr: NAMES.diode,
    componentNameEn: 'Semiconductor Diode',
    category: 'أشباه الموصلات والتحكم',
    image: PALETTE_ICONS.diode,
    electricalSymbol: 'lab_diode',
    symbolCaptionAr: 'صمام ثنائي (مثلث يشير من المصعد + نحو المهبط − ذي الخط العمودي)',
    description:
      'عنصر نصف ناقل يسمح بمرور التيار الكهربائي في اتجاه واحد فقط (الانحياز المباشر من المصعد إلى المهبط) ويمنعه في الاتجاه المعاكس، لحماية الدارات وتقويم التيار.',
    purpose: {
      mainRole: 'توجيه التيار في مسار وحيد ومنع التيار العكسي.',
      whyNeeded: 'بعض الدارات الإلكترونية تتلف فوراً إذا وُصلت البطارية بالمقلوب.',
      problemSolved: 'يحمي الأجهزة من عكس القطبية ويحوّل المتناوب إلى نبضات باتجاه واحد.',
      residentialUse: 'في محولات التغذية، شواحن الهواتف، ومؤشرات الإضاءة LED.',
      differenceFromSimilar: 'الصمام العادي يمرر فقط بالاتجاه المباشر، أما المقاومة فتمرر في الاتجاهين.',
    },
    workingPrinciple: {
      summary: 'يمرر التيار عندما يتصل المصعد (المثلث) بجهة (+) والمهبط (الخط) بجهة (−) مع هبوط جهد ~0.7V.',
      steps: [
        'الانحياز المباشر: يتغلب جهد البطارية (>0.7V) على الحاجز الداخلي فيمر التيار ويعمل الحمل.',
        'الانحياز العكسي: تمنع الوصلة مرور التيار (I ≈ 0) ولا يعمل الحمل.',
      ],
      states: [
        { label: 'انحياز مباشر (يمرر)', badge: 'FORWARD', tone: 'on', detail: 'هبوط جهد ≈ 0.7V والتيار يمر باتجاه السهم.' },
        { label: 'انحياز عكسي (يمنع)', badge: 'BLOCKED', tone: 'off', detail: 'يقطع مرور التيار لحماية الدارة.' },
      ],
    },
    terminals: [
      { id: '0', label: 'Anode (المصعد)', role: 'POS', wireColor: 'أحمر (جهة +)', wireHex: '#dc2626', description: 'قاعدة المثلث: توصل نحو القطب الموجب (+).' },
      { id: '1', label: 'Cathode (المهبط)', role: 'NEG', wireColor: 'أزرق / خط كهرماني (جهة −)', wireHex: '#d97706', description: 'الطرف ذو الخط العمودي: يتجه نحو (−) أو الحمل.' },
    ],
    connectionInstructions: {
      summary: 'يجب مطابقة اتجاه سهم الصمام مع اتجاه التيار الاصطلاحي (من + نحو −).',
      phaseRule: 'جهة (+) تتصل بالمصعد (Anode).',
      neutralRule: 'جهة (−) عبر الحمل تتصل بالمهبط (Cathode).',
      earthRule: 'غير مطلوب.',
      polarityOrDirection: 'مستقطب بالكامل! قلب الاتجاه يوقف الدارة.',
      wiringMistakes: [
        'تركيب الصمام مقلوباً وتوقع إضاءة المصباح.',
        'وصله مباشرة بالبطارية بدون حمل أو مقاومة في الانحياز المباشر (تيار قصر حارق للصمام!).',
      ],
    },
    specifications: [
      { label: 'جهد العتبة الأمامي (Si)', value: '≈ 0.7 V', ltr: true },
      { label: 'الأقطاب', value: '2 (0: Anode، 1: Cathode)' },
    ],
    commonMistakes: [
      { mistake: 'تركيب الصمام بالاتجاه المعاكس ثم الشك بوجود عطل في البطارية', cause: 'إغفال النظر إلى اتجاه المثلث والخط', prevention: 'اتجاه السهم يجب أن يشير دائماً بعيداً عن (+) ونحو (−).' },
    ],
    safetyWarnings: ['لا تربط الصمام الثنائي بالبطارية دون مقاومة أو حمل في المسار.'],
    circuitExample: {
      title: 'حماية مصباح من عكس القطبية باستخدام صمام ثنائي',
      subtitle: 'يمرر الصمام التيار فقط عندما يتجه المثلث من (+) نحو المصباح',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 4.5V', x: 95, y: 120 },
        { id: 'dio', symbolKey: 'lab_diode', labelAr: 'صمام ثنائي (مباشر)', x: 275, y: 80, isTarget: true },
        { id: 'lamp', symbolKey: 'lab_lamp', labelAr: 'مصباح', x: 455, y: 120 },
      ],
      wires: [
        { from: 'bat', to: 'dio', role: 'POS', label: '+ → Anode', arrow: true },
        { from: 'dio', to: 'lamp', role: 'POS', label: 'Cathode →', arrow: true },
        { from: 'lamp', to: 'bat', role: 'NEG', arrow: true, via: [[275, 175]] },
      ],
      steps: ['المصعد متصل بالقطب الموجب والمهبط بالمصباح، فيضيء المصباح عند الإغلاق.'],
      currentNote: 'إذا عُكس الصمام أو البطارية يتوقف التيار تماماً عن المصباح.',
    },
    references: ['الصمام الثنائي وتوحيد اتجاه التيار'],
  },

  inductor: {
    entryKey: 'lab:inductor',
    domain: 'lab',
    componentId: 'inductor',
    componentNameAr: NAMES.inductor,
    componentNameEn: 'Inductor / Coil',
    category: 'الأحمال والمقاومات والملفات',
    image: PALETTE_ICONS.inductor,
    electricalSymbol: 'lab_inductor',
    symbolCaptionAr: 'ملف كهربائي / وشيعة (أقواس متتالية) تقاس ذاتيتها بالهنري mH',
    description:
      'سلك نحاسي معزول ملفوف بشكل حلزوني يولّد مجالاً مغناطيسياً عند مرور التيار فيه، ويتميز بممانعته للتغيرات المفاجئة للتيار ومقاومته الأومية الداخلية للسلك.',
    purpose: {
      mainRole: 'تخزين الطاقة في مجال مغناطيسي أو تكوين مغناطيس كهربائي وتنعيم التيار.',
      whyNeeded: 'هو الأساس المغناطيسي في المرحلات، المحولات، الأجراس، ومصفيات الطاقة.',
      problemSolved: 'يمنع التغيرات السريعة الحادة للتيار ويولّد قوة جذب مغناطيسية.',
      residentialUse: 'في ملفات القواطع التفاضلية والمرحلات ومصابيح التفريغ والمحركات.',
      differenceFromSimilar: 'يشابه المقاومة في سلوكه المستقر للتيار المستمر (حسب مقاومته الداخلية بالـ Ω)، لكنه يختزن طاقة مغناطيسية (mH).',
    },
    workingPrinciple: {
      summary: 'يمر التيار عبر اللفات النحاسية فينشأ حقل مغناطيسي حول الملف وتهبط قيمة التوتر حسب مقاومته الداخلية.',
      steps: [
        'يُضبط للملف قيمة ذاتية (L بالـ mH) ومقاومة داخلية (R بالأوم Ω).',
        'عند التغذية بالتيار المستمر ينشأ مجال مغناطيسي مستقر وتعمل مقاومته على تحديد التيار.',
      ],
      states: [
        { label: 'مغذى (مُمَغنط)', badge: 'MAGNETIZED', tone: 'on', detail: 'يمر تيار عبر الوشيعة ويتكون مجال مغناطيسي.' },
      ],
    },
    terminals: [
      { id: '0', label: 'طرف 1', role: 'PASS', wireColor: 'سلك توصيل', wireHex: '#0d9488', description: 'بداية سلك الوشيعة.' },
      { id: '1', label: 'طرف 2', role: 'PASS', wireColor: 'سلك توصيل', wireHex: '#0d9488', description: 'نهاية سلك الوشيعة.' },
    ],
    connectionInstructions: {
      summary: 'غير مستقطب؛ يُركب على التسلسل في الدارة أو ضمن فرع مستقل كوشيعة مغناطيسية.',
      phaseRule: 'يربط بأحد طرفي القاطعة أو المصدر.',
      neutralRule: 'يربط بالطرف الآخر لإكمال الحلقة.',
      earthRule: 'غير مطلوب.',
      polarityOrDirection: 'تبديل الطرفين يعكس أقطاب المغناطيس فقط ولا يمنع مرور التيار.',
      wiringMistakes: ['اختيار مقاومة داخلية صغيرة جداً على جهد عالٍ دون حمل إضافي.'],
    },
    specifications: [
      { label: 'الذاتية المتوفرة (L)', value: '1 / 10 / 47 / 100 / 470 mH', ltr: true },
      { label: 'المقاومة الداخلية (R)', value: '10 / 22 / 47 / 100 Ω', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'الظن بأن الملف لا يمرر التيار المستمر', cause: 'الخلط بين المكثف (يمنع DC) والملف (يمرر DC)', prevention: 'الملف سلك متصل يمرر التيار المستمر وتتحكم فيه مقاومته الداخلية.' },
    ],
    safetyWarnings: ['عند فصل ملف كبير فجأة في الحقيقة تتولد نبضة توتر عكسية، لذا تستعمل ثنائيات حماية في الدارات الحقيقية.'],
    circuitExample: {
      title: 'مغناطيس كهربائي بسيط بملف 10mH ومصباح دلالة',
      subtitle: 'بطارية + قاطعة + ملف كهربائي على التسلسل',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 4.5V', x: 95, y: 120 },
        { id: 'sw', symbolKey: 'lab_switch', labelAr: 'قاطعة', x: 270, y: 80 },
        { id: 'ind', symbolKey: 'lab_inductor', labelAr: 'ملف 10mH (22Ω)', x: 450, y: 120, isTarget: true },
      ],
      wires: [
        { from: 'bat', to: 'sw', role: 'POS', arrow: true },
        { from: 'sw', to: 'ind', role: 'POS', arrow: true },
        { from: 'ind', to: 'bat', role: 'NEG', arrow: true, via: [[270, 175]] },
      ],
      steps: ['عند غلق القاطعة يسري تيار نحو الملف فيتولد فيه مجال مغناطيسي.'],
      currentNote: 'قيمة التيار المستقر تحددها المقاومة الداخلية للملف (R=22Ω).',
    },
    references: ['المغناطيس الكهربائي والوشائع (L/R)'],
  },

  relay: {
    entryKey: 'lab:relay',
    domain: 'lab',
    componentId: 'relay',
    componentNameAr: NAMES.relay,
    componentNameEn: 'Electromagnetic Relay',
    category: 'أشباه الموصلات والتحكم',
    image: PALETTE_ICONS.relay,
    electricalSymbol: 'lab_relay',
    symbolCaptionAr: 'مرحل كهرومغناطيسي (0-1 ملف تحكم أيسر، 2-3 تماس قدرة أيمن معزول)',
    description:
      'مفتاح كهرومغناطيسي ذو دارتين معزولتين كهربائياً: عند تغذية ملف التحكم الأيسر (0–1)، ينجذب التماس الميكانيكي الأيمن (2–3) ليغلق دارة ثانية منفصلة تماماً.',
    purpose: {
      mainRole: 'التحكم في دارة عالية القدرة أو الجهد بواسطة دارة تحكم منخفضة الجهد ومعزولة.',
      whyNeeded: 'يسمح لدارة إلكترونية أو بطارية 6V بتشغيل حمل ثقيل أو محرك في دارة ثانية معزولة.',
      problemSolved: 'يحمي دائرة التحكم والمستخدم بعزل تام بين دارة الوشيعة ودارة الحمل.',
      residentialUse: 'هو الأصل النظري للكونتاكتور والمرحل النبضي (Télérupteur) في المنازل.',
      differenceFromSimilar: 'بعكس الترانزستور، يوفر المرحل عزلاً كهربائياً تاماً بين الدارتين ويسمع له صوت طقطقة ميكانيكية.',
    },
    workingPrinciple: {
      summary: 'تحوّل وشيعة التحكم التيار إلى جذب مغناطيسي يغلق تماساً ميكانيكياً مستقلاً.',
      steps: [
        'الدارة الأولى (التحكم): توصل بين القطبين 0 و1 ببطارية وقاطعة.',
        'عند غلق قاطعة التحكم يتغذي الملف ويجذب ذراع التماس بين القطبين 2 و3.',
        'الدارة الثانية (الحمل): تتصل بالقطبين 2 و3 لتعمل بمصدرها المستقل.',
      ],
      states: [
        { label: 'منشّط (تماس مغلق)', badge: 'RELAY ON', tone: 'on', detail: 'الملف مغذى والقطبان 2 و3 متصلان ببعضهما.' },
        { label: 'غير منشّط (مفتوح)', badge: 'RELAY OFF', tone: 'off', detail: 'القطبان 2 و3 منفصلان والدارة الثانوية متوقفة.' },
      ],
    },
    terminals: [
      { id: '0', label: '0 (ملف أ)', role: 'SIG', wireColor: 'أخضر (تحكم)', wireHex: '#0d9488', description: 'أحد طرفي وشيعة التحكم.' },
      { id: '1', label: '1 (ملف ب)', role: 'SIG', wireColor: 'أخضر (تحكم)', wireHex: '#0d9488', description: 'الطرف الثاني لوشيعة التحكم.' },
      { id: '2', label: '2 (تماس أ)', role: 'POS', wireColor: 'كهرماني / أحمر (قدرة)', wireHex: '#d97706', description: 'القطب الأول للتماس المعزول.' },
      { id: '3', label: '3 (تماس ب)', role: 'POS', wireColor: 'كهرماني / أحمر (قدرة)', wireHex: '#d97706', description: 'القطب الثاني للتماس المعزول.' },
    ],
    connectionInstructions: {
      summary: 'صل دارة التحكم على القطبين 0 و1، وصل دارة الحمل الثانية عبر القطبين 2 و3 كأنها قاطعة.',
      phaseRule: 'جهة التحكم على (0–1)، وجهة القدرة المقطوعة على (2–3).',
      neutralRule: 'كل دارة تكمل عودتها إلى مصدرها الخاص.',
      earthRule: 'غير مطلوب.',
      polarityOrDirection: 'ملف التحكم (0–1) والتماس (2–3) معزولان؛ لا توصل البطارية نفسها بين 1 و2 دون حاجة.',
      wiringMistakes: [
        'خلط أقطاب الملف (0–1) مع أقطاب التماس (2–3).',
        'عدم وضع مصدر تغذية في الدارة الثانوية (لن يعمل الحمل بمجرد إغلاق 2–3 دون بطاريته!).',
      ],
    },
    specifications: [
      { label: 'توتر تشغيل الملف', value: '3 / 4.5 / 6 / 9 / 12 V DC', ltr: true },
      { label: 'الأقطاب', value: '4 أقطاب (0–1 ملف، 2–3 تماس NO)', ltr: true },
    ],
    commonMistakes: [
      { mistake: 'نسيان وضع مصدر طاقة في حلقة الحمل الثانوية', cause: 'الاعتقاد أن المرحل يولد طاقة', prevention: 'المرحل مفتاح معزول فقط؛ الدارة الثانية تحتاج بطاريتها الخاصة.' },
    ],
    safetyWarnings: ['افحص العزل بين دائرة التحكم ودائرة الحمل دائماً عند العمل بجهود مختلفة.'],
    circuitExample: {
      title: 'عزل دارة تحكم 6V عن دارة محرك ثانوية عبر المرحل',
      subtitle: 'دارة تحكم يسارية تغلق وشيعة (0–1) فتعمل دارة المحرك اليمنى (2–3)',
      nodes: [
        { id: 'b1', symbolKey: 'lab_battery', labelAr: 'بطارية تحكم 6V', x: 75, y: 120 },
        { id: 'sw', symbolKey: 'lab_switch', labelAr: 'قاطعة تحكم', x: 165, y: 70 },
        { id: 'rel', symbolKey: 'lab_relay', labelAr: 'مرحل Relay', x: 280, y: 120, isTarget: true },
        { id: 'b2', symbolKey: 'lab_battery', labelAr: 'بطارية قدرة', x: 420, y: 170 },
        { id: 'mot', symbolKey: 'lab_motor', labelAr: 'محرك / مصباح', x: 470, y: 75 },
      ],
      wires: [
        { from: 'b1', to: 'sw', role: 'SIG', arrow: true },
        { from: 'sw', to: 'rel', role: 'SIG', label: '0', arrow: true },
        { from: 'rel', to: 'b1', role: 'NEG', label: '1', arrow: true, via: [[170, 165]] },
        { from: 'b2', to: 'rel', role: 'POS', label: '2', arrow: true },
        { from: 'rel', to: 'mot', role: 'POS', label: '3', arrow: true },
        { from: 'mot', to: 'b2', role: 'NEG', arrow: true },
      ],
      steps: [
        'تغلق قاطعة التحكم حلقة الوشيعة (0–1) فتجذب التماس (2–3).',
        'يكمل التماس (2–3) حلقة القدرة المستقلة فيدور المحرك.',
      ],
      currentNote: 'دارتا التحكم والقدرة منفصلتان تماماً ولا يمتزج تياراهما.',
    },
    references: ['المرحلات الكهرومغناطيسية وعزل الدارات'],
  },

  bell: {
    entryKey: 'lab:bell',
    domain: 'lab',
    componentId: 'bell',
    componentNameAr: NAMES.bell,
    componentNameEn: 'Electric Bell',
    category: 'الأحمال والمقاومات والملفات',
    image: PALETTE_ICONS.bell,
    electricalSymbol: 'lab_bell',
    symbolCaptionAr: 'جرس كهربائي كهرومغناطيسي بمطرقة وناقوس',
    description:
      'جهاز تنبيه صوتي يعتمد على مغناطيس كهربائي يجذب مطرقة معدنية لتضرب الناقوس بشكل متكرر أو رنّان عندما تغلق الدارة بتوتره الاسمي.',
    purpose: {
      mainRole: 'إصدار رنين قوي مسموع في المدارس والمنازل والتنبيهات.',
      whyNeeded: 'يعطي صوتاً رناناً واضحاً في المساحات الواسعة مقارنة بالصمام الصوتي الصغير.',
      problemSolved: 'ينبه عند الباب أو انتهاء الحصص أو حدوث حالة خاصة في دارة إنذار.',
      residentialUse: 'جرس الباب الخارجي للمنازل مع زر ضاغط (Push Button).',
      differenceFromSimilar: 'الجرس يعتمد على وشيعة ومطرقة ميكانيكية بينما البازر يعتمد على رقاقة كهرضغطية.',
    },
    workingPrinciple: {
      summary: 'يمر التيار في وشيعة الجرس فيجذب المطرقة نحو الناقوس لتصدر رنيناً مستمراً طالما الزر مضغوط.',
      steps: [
        'غلق القاطعة يغذي الجرس بجهده الاسمي (مثلاً 6V).',
        'تهتز المطرقة على الناقوس وتصدر رنيناً حتى تُفتح القاطعة.',
      ],
      states: [
        { label: 'يرن', badge: 'RINGING', tone: 'on', detail: 'التغذية متصلة والمطرقة تقرع الناقوس.' },
        { label: 'متوقف', badge: 'IDLE', tone: 'off', detail: 'الدارة مفتوحة.' },
      ],
    },
    terminals: [
      { id: '0', label: 'طرف 1', role: 'LOAD', wireColor: 'سلك توصيل', wireHex: '#4f46e5', description: 'أحد قطبي تغذية وشيعة الجرس.' },
      { id: '1', label: 'طرف 2', role: 'LOAD', wireColor: 'سلك توصيل', wireHex: '#4f46e5', description: 'القطب الثاني.' },
    ],
    connectionInstructions: {
      summary: 'وصله على التسلسل مع قاطعة أو زر ضاغط ومصدر يطابق توتره الاسمي.',
      phaseRule: 'من (+) عبر القاطعة إلى أحد طرفي الجرس.',
      neutralRule: 'من الطرف الثاني للجرس إلى (−).',
      earthRule: 'غير مطلوب في الجهد المنخفض.',
      polarityOrDirection: 'يعمل في كلا الاتجاهين.',
      wiringMistakes: ['تشغيله بجهد أقل بكثير من الاسمى (مثلاً 1.5V لجرس 12V) فلا يكفي الجذب المغناطيسي للرنين.'],
    },
    specifications: [
      { label: 'التوترات الاسمية المتاحة', value: '3 / 4.5 / 6 / 9 / 12 V DC', ltr: true },
      { label: 'الأقطاب', value: '2 (غير مستقطب)' },
    ],
    commonMistakes: [
      { mistake: 'نسيان القاطعة على التسلسل وربطه مباشرة بالبطارية', cause: 'توصيل دائم', prevention: 'أضف قاطعة دائماً للتحكم في وقت الرنين.' },
    ],
    safetyWarnings: ['تجنب تجاوز الجهد الاسمي لئلا تسخن وشيعة الجرس.'],
    circuitExample: {
      title: 'دارة جرس كهربائي ببطارية 6V وقاطعة تحكم',
      subtitle: 'بطارية 6V + قاطعة + جرس كهربائي 6V',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية 6V', x: 95, y: 120 },
        { id: 'sw', symbolKey: 'lab_switch', labelAr: 'قاطعة الباب', x: 275, y: 80 },
        { id: 'bell', symbolKey: 'lab_bell', labelAr: 'جرس كهربائي 6V', x: 455, y: 120, isTarget: true },
      ],
      wires: [
        { from: 'bat', to: 'sw', role: 'POS', arrow: true },
        { from: 'sw', to: 'bell', role: 'POS', arrow: true },
        { from: 'bell', to: 'bat', role: 'NEG', arrow: true, via: [[275, 175]] },
      ],
      steps: ['عند غلق القاطعة يرن الجرس فوراً؛ وعند فتحها يتوقف.'],
      currentNote: 'يسري التيار عبر وشيعة الجرس محركاً المطرقة الميكانيكية.',
    },
    references: ['التطبيقات الكهرومغناطيسية — الجرس الكهربائي'],
  },

  wire: {
    entryKey: 'lab:wire',
    domain: 'lab',
    componentId: 'wire',
    componentNameAr: NAMES.wire,
    componentNameEn: 'Connecting Wire / Conductor',
    category: 'التوصيل والأسلاك',
    image: PALETTE_ICONS.wire,
    electricalSymbol: 'lab_wire',
    symbolCaptionAr: 'سلك توصيل كهربائي يربط أقطاب العناصر لتشكيل الدارة',
    description:
      'ناقل معدني (من النحاس عادة) مغلف بعازل بلاستيكي يربط أقطاب المولد والقواطع والأحمال معاً لتوفير مسار مستمر قليل المقاومة لسريان التيار الكهربائي.',
    purpose: {
      mainRole: 'ربط عناصر الدارة ببعضها ونقل التيار الكهربائي بأقل فقد ممكن للجهد.',
      whyNeeded: 'العناصر المنفصلة على الطاولة لا تتصل كهربائياً دون أسلاك تصل بين أقطابها.',
      problemSolved: 'يؤمن استمرارية الحلقة الكهربائية وتنظيم مسار الدارة وتفريعاتها.',
      residentialUse: 'ينقسم في المنازل إلى طور L وحيادي N وتأريض PE وسلك رجوع SW بمقاطع وألوان محددة.',
      differenceFromSimilar: 'السلك المستقيم والزاوية القائمة في المختبر يؤديان نفس الوظيفة الكهربائية تماماً مع اختلاف المسار البصري فقط.',
    },
    workingPrinciple: {
      summary: 'يمتاز النحاس بمقاومة شبه معدومة، فيكون الجهد متساوياً على طول السلك الواحد.',
      steps: [
        'ينقر التلميذ على قطب العنصر الأول ثم يسحب إلى قطب العنصر الثاني (أو إلى سلك آخر لعمل تفرع).',
        'عند اكتمال الحلقة تتحرك نقاط التدفق على طول السلك في اتجاه التيار.',
      ],
      states: [
        { label: 'سلك متصل', badge: 'CONNECTED', tone: 'on', detail: 'الطرفان مربوطان بأقطاب أو عقدة تفرع.' },
        { label: 'طرف حر', badge: 'LOOSE', tone: 'warn', detail: 'أحد طرفي السلك غير متصل بعد بالدارة.' },
      ],
    },
    terminals: [
      { id: 'a', label: 'نهاية أ', role: 'PASS', wireColor: 'نحاس معزول', wireHex: '#18324b', description: 'نقطة الاتصال الأولى.' },
      { id: 'b', label: 'نهاية ب', role: 'PASS', wireColor: 'نحاس معزول', wireHex: '#18324b', description: 'نقطة الاتصال الثانية.' },
    ],
    connectionInstructions: {
      summary: 'صل بين الأقطاب بدقة حتى يظهر التثبيت الأخضر، وتجنب توصيل قطبي البطارية مباشرة بسلك واحد.',
      phaseRule: 'في العرض الواقعي يتلون السلك المتصل بجهة (+) بالأحمر.',
      neutralRule: 'يتلون السلك المتصل بجهة (−) بالرمادي الداكن.',
      earthRule: 'في التركيبات السكنية يستخدم السلك الأخضر/الأصفر.',
      polarityOrDirection: 'السلك يمرر التيار في الاتجاه الذي يفرضه فرق الجهد.',
      wiringMistakes: ['ترك طرف سلك سائباً دون اتصال (دارة مفتوحة).', 'قصر قطبي البطارية أو المصباح بسلك مباشر.'],
    },
    specifications: [
      { label: 'الأنماط البصرية', value: 'مستقيم / زاوية قائمة (L-wire)' },
      { label: 'المقاومة المثالية', value: '≈ 0 Ω (ناقل مثالي)' },
    ],
    commonMistakes: [
      { mistake: 'ظهور السلك قريباً من القطب دون التصاق فعلي', cause: 'عدم انتظار نقطة الالتقاط الخضراء', prevention: 'اسحب نهاية السلك حتى تلتصق بدائرة القطب تماماً.' },
    ],
    safetyWarnings: ['في المختبر الحقيقي لا تلمس أسلاكاً مكشوفة العازل ولا تحدث قصراً مباشراً على المولد.'],
    circuitExample: {
      title: 'استخدام الأسلاك في إغلاق حلقة التوصيل',
      subtitle: 'سلك الذهاب وسلك العودة بين البطارية والمصباح',
      nodes: [
        { id: 'bat', symbolKey: 'lab_battery', labelAr: 'بطارية', x: 100, y: 120 },
        { id: 'lamp', symbolKey: 'lab_lamp', labelAr: 'مصباح', x: 435, y: 120 },
      ],
      wires: [
        { from: 'bat', to: 'lamp', role: 'POS', label: 'سلك الذهاب (+)', arrow: true },
        { from: 'lamp', to: 'bat', role: 'NEG', label: 'سلك العودة (−)', arrow: true, via: [[270, 175]] },
      ],
      steps: ['يصل السلك الأول القطب الموجب بأحد طرفي المصباح.', 'يغلق السلك الثاني الدارة من الطرف الآخر إلى القطب السالب.'],
      currentNote: 'لا يكتمل التيار إلا بوجود مسارين متصلين (ذهاب وعودة) عبر الأسلاك.',
    },
    references: ['أساسيات التوصيل في الدارات الكهربائية'],
  },
};
