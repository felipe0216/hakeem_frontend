import type { Language } from '../i18n/I18nProvider';
import type { AgentMessage } from './types';

type Scenario = Omit<AgentMessage, 'id'> | { error: true };

const table: Record<Language, Scenario> = {
  en: {
    text: [
      'Here are **total sales by region** for last quarter.',
      '',
      '| Region | Sales (USD m) | Change vs. prior quarter |',
      '|---|---:|---:|',
      '| Central | 48.2 | +6.1% |',
      '| Eastern | 36.7 | +2.4% |',
      '| Western | 29.9 | -1.8% |',
      '| Northern | 17.4 | +9.3% |',
      '| Southern | 12.1 | +0.6% |',
      '',
      'Central leads, and Northern grew fastest. Western is the only region that declined.',
    ].join('\n'),
    citations: [],
    suggestedActions: ['Break Central down by month', 'Why did Western decline?'],
    cards: [],
  },
  ar: {
    text: [
      'هذه **إجمالي المبيعات حسب المنطقة** للربع الأخير.',
      '',
      '| المنطقة | المبيعات (مليون دولار) | التغيّر عن الربع السابق |',
      '|---|---:|---:|',
      '| الوسطى | 48.2 | +6.1% |',
      '| الشرقية | 36.7 | +2.4% |',
      '| الغربية | 29.9 | -1.8% |',
      '| الشمالية | 17.4 | +9.3% |',
      '| الجنوبية | 12.1 | +0.6% |',
      '',
      'المنطقة الوسطى في الصدارة، والشمالية هي الأسرع نمواً. الغربية هي المنطقة الوحيدة التي تراجعت.',
    ].join('\n'),
    citations: [],
    suggestedActions: ['فصّل الوسطى حسب الشهر', 'لماذا تراجعت الغربية؟'],
    cards: [],
  },
};

const knowledge: Record<Language, Scenario> = {
  en: {
    text: [
      'The remote work policy allows **up to two remote days per week** for eligible roles, with manager approval [1].',
      '',
      '- Requests go through the HR portal at least three working days ahead [1].',
      '- Core hours of 10:00 to 15:00 apply on remote days [2].',
      '- Roles that handle restricted data need a security review first [2].',
    ].join('\n'),
    citations: [
      {
        id: '1',
        title: 'Remote Work Policy v3.2',
        url: 'https://example.com/policies/remote-work',
        snippet: 'Eligible employees may work remotely for up to two days per week…',
      },
      {
        id: '2',
        title: 'Information Security Handbook',
        url: 'https://example.com/handbook/security',
        snippet: 'Remote access to restricted data requires prior review…',
      },
    ],
    suggestedActions: ['Which roles are eligible?'],
    cards: [],
  },
  ar: {
    text: [
      'تسمح سياسة العمل عن بُعد **بيومين كحد أقصى أسبوعياً** للوظائف المؤهلة، بموافقة المدير [1].',
      '',
      '- تُقدَّم الطلبات عبر بوابة الموارد البشرية قبل ثلاثة أيام عمل على الأقل [1].',
      '- تُطبَّق ساعات العمل الأساسية من 10:00 إلى 15:00 في أيام العمل عن بُعد [2].',
      '- الوظائف التي تتعامل مع بيانات مقيّدة تحتاج إلى مراجعة أمنية أولاً [2].',
    ].join('\n'),
    citations: [
      {
        id: '1',
        title: 'سياسة العمل عن بُعد 3.2',
        url: 'https://example.com/policies/remote-work',
        snippet: 'يجوز للموظفين المؤهلين العمل عن بُعد لمدة تصل إلى يومين أسبوعياً…',
      },
      {
        id: '2',
        title: 'دليل أمن المعلومات',
        url: 'https://example.com/handbook/security',
        snippet: 'يتطلب الوصول عن بُعد إلى البيانات المقيّدة مراجعة مسبقة…',
      },
    ],
    suggestedActions: ['ما الوظائف المؤهلة؟'],
    cards: [],
  },
};

const research: Record<Language, Scenario> = {
  en: {
    text: [
      '### Three trends stand out this year',
      '',
      '1. **Automation of routine analysis.** Teams are moving reporting work to self-service tools.',
      '2. **Data quality as a priority.** Budgets are shifting from new dashboards to cleaner sources.',
      '3. **Conversational access.** People increasingly ask questions in plain language instead of writing queries.',
      '',
      '> This is a scripted demo answer. The real agent researches your own sources.',
    ].join('\n'),
    citations: [],
    suggestedActions: ['Expand on trend 2', 'What should we do first?'],
    cards: [],
  },
  ar: {
    text: [
      '### ثلاثة اتجاهات بارزة هذا العام',
      '',
      '1. **أتمتة التحليل الروتيني.** تنقل الفرق أعمال التقارير إلى أدوات الخدمة الذاتية.',
      '2. **جودة البيانات كأولوية.** تتحول الميزانيات من لوحات جديدة إلى مصادر أنظف.',
      '3. **الوصول عبر المحادثة.** يطرح الناس أسئلتهم بلغة بسيطة بدلاً من كتابة الاستعلامات.',
      '',
      '> هذه إجابة تجريبية مُعدّة مسبقاً. الوكيل الحقيقي يبحث في مصادرك.',
    ].join('\n'),
    citations: [],
    suggestedActions: ['توسّع في الاتجاه الثاني', 'بماذا نبدأ؟'],
    cards: [],
  },
};

const fallback: Record<Language, Scenario> = {
  en: {
    text: [
      'I am running in **demo mode**, so this answer is scripted.',
      '',
      'Try one of these to see how different answers look:',
      '',
      '- Ask about *sales* or *costs* to see a data table and chart.',
      '- Ask about a *policy* or *document* to see sources.',
      '- Ask about *trends* to see a longer written answer.',
      '- Type *error* to see how a failure is shown.',
    ].join('\n'),
    citations: [],
    suggestedActions: ['Show total sales by region', 'What does our policy say about remote work?'],
    cards: [],
  },
  ar: {
    text: [
      'أعمل الآن في **وضع العرض**، لذا هذه الإجابة مُعدّة مسبقاً.',
      '',
      'جرّب أحد هذه الأسئلة لترى أشكال الإجابات المختلفة:',
      '',
      '- اسأل عن *المبيعات* أو *التكاليف* لترى جدول بيانات ورسماً بيانياً.',
      '- اسأل عن *سياسة* أو *مستند* لترى المصادر.',
      '- اسأل عن *الاتجاهات* لترى إجابة مكتوبة أطول.',
      '- اكتب *خطأ* لترى كيف يظهر الفشل.',
    ].join('\n'),
    citations: [],
    suggestedActions: ['اعرض إجمالي المبيعات حسب المنطقة', 'ماذا تقول سياستنا عن العمل عن بُعد؟'],
    cards: [],
  },
};

const rules: { pattern: RegExp; scenario: Record<Language, Scenario> }[] = [
  { pattern: /\berror\b|خطأ/i, scenario: { en: { error: true }, ar: { error: true } } },
  {
    pattern: /sales|cost|revenue|region|how many|total|month|مبيعات|تكاليف|إجمالي|المنطقة|شهر/i,
    scenario: table,
  },
  {
    pattern: /policy|document|remote|handbook|eligible|سياس|مستند|عن بُعد|المؤهلة/i,
    scenario: knowledge,
  },
  { pattern: /trend|research|summar|sector|اتجاه|لخّص|قطاع|ابحث/i, scenario: research },
];

export function pickScenario(text: string, language: Language): Scenario {
  const match = rules.find((rule) => rule.pattern.test(text));
  return (match?.scenario ?? fallback)[language];
}
