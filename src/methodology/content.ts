/** Everything written on the Methodology page. Edit the wording here; the layout follows. */
export interface MethodologyContent {
  eyebrow: string;
  title: string;
  lead: string;
  pillarsTitle: string;
  pillars: { title: string; body: string }[];
  compareTitle: string;
  compareHeaders: [string, string, string];
  compareRows: [string, string, string][];
  stepsTitle: string;
  steps: { title: string; body: string }[];
  scenarioTitle: string;
  scenarioBody: string[];
  scenarioModelsLabel: string;
  scenarioCta: string;
  sourcesTitle: string;
  sourcesIntro: string;
  kindLabels: { documents: string; data: string };
  askLabel: string;
  sources: { name: string; kind: 'documents' | 'data'; covers: string; ask: string }[];
  limitsTitle: string;
  limits: string[];
  ctaTitle: string;
  ctaAsk: string;
}

export const methodologyEn: MethodologyContent = {
  eyebrow: 'Methodology',
  title: 'A decision tool, not just a chatbot',
  lead: "Hakeem brings NEOM's approved data together in one place and answers your questions from it. Every source is curated, tested and signed off before Hakeem can use it, so the answer you get comes from the latest approved numbers.",

  pillarsTitle: 'What makes Hakeem different',
  pillars: [
    {
      title: 'Governed sources only',
      body: 'Hakeem answers from sources that their owners have curated, quality-checked and approved. A figure that has not been through that process is not available to it.',
    },
    {
      title: 'Every source in one place',
      body: 'Board papers and agreements sit alongside financial and forecasting tables. You ask one question, and Hakeem draws on whichever sources hold the answer.',
    },
    {
      title: 'It understands the question',
      body: "Hakeem knows what each source contains and how NEOM's own terms map to it. It goes to the right source for your question instead of searching everything.",
    },
    {
      title: 'What-if questions, calculated',
      body: "Ask a hypothetical and Hakeem runs it through the model's own logic, with every knock-on effect included. It then explains what changed and why.",
    },
  ],

  compareTitle: 'How it compares with a general chatbot',
  compareHeaders: ['', 'A general chatbot', 'Hakeem'],
  compareRows: [
    ['Where answers come from', 'Whatever file you give it', 'Approved, governed sources'],
    ['How current it is', 'As current as the file you have', 'The latest approved version'],
    ['Numbers', 'Read out of text', 'Taken from the governed data'],
    ['Kinds of source', 'One document at a time', 'Documents and data tables together'],
    ['What-if questions', 'A reasoned guess', "Calculated by the model's formulas"],
    ['Built for', 'Productivity: summarising, drafting', 'Decisions: accurate, consistent answers'],
  ],

  stepsTitle: 'How an answer is produced',
  steps: [
    {
      title: 'Sources are approved',
      body: 'Data owners curate each source, test it and sign it off. Only then does it reach Hakeem.',
    },
    {
      title: 'Hakeem reads your question',
      body: 'It works out what you are asking and which sources hold the answer.',
    },
    {
      title: 'It gathers the facts',
      body: 'Figures come from the governed tables and wording from the approved documents. For a what-if, the model is run.',
    },
    {
      title: 'You get a clear answer',
      body: 'A well-formatted answer, with tables or charts where they help, and the sources it came from.',
    },
  ],

  scenarioTitle: 'Scenario questions',
  scenarioBody: [
    'Change one assumption and many other numbers move with it. A higher tariff changes revenue, which changes the funding need, which changes the return.',
    'Hakeem does not estimate these effects. It passes your change to the model, and the model recalculates everything downstream with its own formulas and relationships. Hakeem then tells you what changed and which driver mattered most.',
  ],
  scenarioModelsLabel: 'Connected models',
  scenarioCta: 'Open Scenario Analyst',

  sourcesTitle: 'What Hakeem knows today',
  sourcesIntro:
    'These governed sources are connected. Select an example to ask it, or ask your own question about any of them.',
  kindLabels: { documents: 'Documents', data: 'Data' },
  askLabel: 'For example',
  sources: [
    {
      name: 'BOD64 slide deck',
      kind: 'documents',
      covers: 'The presentation prepared for BOD64.',
      ask: 'What are the key points in the BOD64 slide deck?',
    },
    {
      name: 'BOD financials',
      kind: 'data',
      covers: 'CapEx, OpEx, revenue and net cash flow for every sector, with their projections.',
      ask: 'What is the projected CapEx by sector for next year?',
    },
    {
      name: 'Socioeconomic forecasting data',
      kind: 'data',
      covers: 'Forecasts of population and other socioeconomic measures.',
      ask: 'What is the population forecast for 2030?',
    },
    {
      name: 'DataVolt commercial agreement',
      kind: 'documents',
      covers: 'The terms of the commercial agreement with DataVolt.',
      ask: 'What are the main commitments in the DataVolt commercial agreement?',
    },
    {
      name: 'Topian capital allocation',
      kind: 'data',
      covers: 'How capital is allocated across Topian.',
      ask: 'How is capital allocated across Topian?',
    },
    {
      name: 'Oxagon dry bulk',
      kind: 'data',
      covers: 'The dry bulk business at Oxagon.',
      ask: 'What are the projected dry bulk volumes at Oxagon?',
    },
    {
      name: 'Oxagon business case',
      kind: 'documents',
      covers: 'The business case for Oxagon and the assumptions behind it.',
      ask: 'What are the main assumptions in the Oxagon business case?',
    },
  ],

  limitsTitle: 'Good to know',
  limits: [
    'Hakeem answers only from its governed sources. If the answer is not in them, it tells you so.',
    'A source changes in Hakeem when a new version is approved, not before.',
    'Hakeem explains figures; it does not create them. For an important decision, check the figure against the source it cites.',
  ],

  ctaTitle: 'Try it with a real question',
  ctaAsk: 'Ask Hakeem',
};

export const methodologyAr: MethodologyContent = {
  eyebrow: 'المنهجية',
  title: 'أداة لاتخاذ القرار، وليست مجرد روبوت محادثة',
  lead: 'يجمع حكيم بيانات نيوم المعتمدة في مكان واحد ويجيب عن أسئلتك منها. كل مصدر يُنقَّح ويُختبر ويُعتمد قبل أن يستخدمه حكيم، لذا تأتي إجابتك من أحدث الأرقام المعتمدة.',

  pillarsTitle: 'ما الذي يميّز حكيم',
  pillars: [
    {
      title: 'مصادر محوكمة فقط',
      body: 'يجيب حكيم من مصادر نقّحها أصحابها وتحققوا من جودتها واعتمدوها. أي رقم لم يمرّ بهذه العملية غير متاح له.',
    },
    {
      title: 'كل المصادر في مكان واحد',
      body: 'أوراق مجلس الإدارة والاتفاقيات إلى جانب الجداول المالية وجداول التوقعات. تطرح سؤالاً واحداً، ويعتمد حكيم على المصادر التي تحمل الإجابة.',
    },
    {
      title: 'يفهم السؤال',
      body: 'يعرف حكيم ما يحتويه كل مصدر وكيف ترتبط به مصطلحات نيوم. يتجه إلى المصدر الصحيح لسؤالك بدلاً من البحث في كل شيء.',
    },
    {
      title: 'أسئلة «ماذا لو» محسوبة',
      body: 'اطرح افتراضاً فيمرّره حكيم عبر منطق النموذج نفسه، مع كل الآثار المترتبة عليه. ثم يشرح ما تغيّر ولماذا.',
    },
  ],

  compareTitle: 'مقارنة مع روبوت محادثة عام',
  compareHeaders: ['', 'روبوت محادثة عام', 'حكيم'],
  compareRows: [
    ['مصدر الإجابات', 'أي ملف تقدّمه له', 'مصادر معتمدة ومحوكمة'],
    ['حداثة المعلومات', 'بقدر حداثة الملف الذي لديك', 'أحدث نسخة معتمدة'],
    ['الأرقام', 'تُقرأ من النص', 'تؤخذ من البيانات المحوكمة'],
    ['أنواع المصادر', 'مستند واحد في كل مرة', 'المستندات وجداول البيانات معاً'],
    ['أسئلة «ماذا لو»', 'تخمين مدروس', 'تُحسب بمعادلات النموذج'],
    ['الغرض', 'الإنتاجية: التلخيص والصياغة', 'القرارات: إجابات دقيقة ومتسقة'],
  ],

  stepsTitle: 'كيف تُبنى الإجابة',
  steps: [
    {
      title: 'اعتماد المصادر',
      body: 'ينقّح أصحاب البيانات كل مصدر ويختبرونه ويعتمدونه. بعدها فقط يصل إلى حكيم.',
    },
    {
      title: 'حكيم يقرأ سؤالك',
      body: 'يحدّد ما تسأل عنه وأي المصادر تحمل الإجابة.',
    },
    {
      title: 'يجمع الحقائق',
      body: 'الأرقام تأتي من الجداول المحوكمة، والصياغة من المستندات المعتمدة. وفي أسئلة «ماذا لو» يُشغَّل النموذج.',
    },
    {
      title: 'تحصل على إجابة واضحة',
      body: 'إجابة منسّقة جيداً، مع جداول أو رسوم بيانية حيث تفيد، والمصادر التي جاءت منها.',
    },
  ],

  scenarioTitle: 'أسئلة السيناريوهات',
  scenarioBody: [
    'غيّر افتراضاً واحداً فتتحرك معه أرقام كثيرة. ارتفاع التعرفة يغيّر الإيرادات، فتتغيّر الحاجة التمويلية، فيتغيّر العائد.',
    'لا يقدّر حكيم هذه الآثار تقديراً. يمرّر تغييرك إلى النموذج، فيعيد النموذج حساب كل ما يترتب عليه بمعادلاته وعلاقاته. ثم يخبرك حكيم بما تغيّر وأي المحرّكات كان الأكثر تأثيراً.',
  ],
  scenarioModelsLabel: 'النماذج المتصلة',
  scenarioCta: 'افتح محلل السيناريوهات',

  sourcesTitle: 'ما يعرفه حكيم اليوم',
  sourcesIntro: 'هذه المصادر المحوكمة متصلة. اختر مثالاً لطرحه، أو اطرح سؤالك عن أي منها.',
  kindLabels: { documents: 'مستندات', data: 'بيانات' },
  askLabel: 'مثال',
  sources: [
    {
      name: 'عرض BOD64',
      kind: 'documents',
      covers: 'العرض التقديمي المُعدّ لاجتماع BOD64.',
      ask: 'ما أهم النقاط في عرض BOD64؟',
    },
    {
      name: 'البيانات المالية لمجلس الإدارة',
      kind: 'data',
      covers:
        'النفقات الرأسمالية والتشغيلية والإيرادات وصافي التدفق النقدي لكل القطاعات، مع توقعاتها.',
      ask: 'ما النفقات الرأسمالية المتوقعة حسب القطاع للعام المقبل؟',
    },
    {
      name: 'بيانات التوقعات الاجتماعية والاقتصادية',
      kind: 'data',
      covers: 'توقعات السكان وغيرها من المؤشرات الاجتماعية والاقتصادية.',
      ask: 'ما توقعات عدد السكان لعام 2030؟',
    },
    {
      name: 'الاتفاقية التجارية مع DataVolt',
      kind: 'documents',
      covers: 'شروط الاتفاقية التجارية مع DataVolt.',
      ask: 'ما أهم الالتزامات في الاتفاقية التجارية مع DataVolt؟',
    },
    {
      name: 'توزيع رأس المال في Topian',
      kind: 'data',
      covers: 'كيف يُوزَّع رأس المال في Topian.',
      ask: 'كيف يُوزَّع رأس المال في Topian؟',
    },
    {
      name: 'البضائع السائبة الجافة في أوكساجون',
      kind: 'data',
      covers: 'نشاط البضائع السائبة الجافة في أوكساجون.',
      ask: 'ما أحجام البضائع السائبة الجافة المتوقعة في أوكساجون؟',
    },
    {
      name: 'دراسة الجدوى لأوكساجون',
      kind: 'documents',
      covers: 'دراسة الجدوى لأوكساجون والافتراضات التي تقوم عليها.',
      ask: 'ما أهم الافتراضات في دراسة الجدوى لأوكساجون؟',
    },
  ],

  limitsTitle: 'من المفيد أن تعرف',
  limits: [
    'يجيب حكيم من مصادره المحوكمة فقط. إن لم تكن الإجابة فيها، يخبرك بذلك.',
    'يتغيّر المصدر في حكيم عند اعتماد نسخة جديدة، لا قبل ذلك.',
    'حكيم يشرح الأرقام ولا يُنشئها. في القرارات المهمة، تحقّق من الرقم في المصدر الذي يذكره.',
  ],

  ctaTitle: 'جرّبه بسؤال حقيقي',
  ctaAsk: 'اسأل حكيم',
};
