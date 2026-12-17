// src/index.tsx
import { ROUTES_AREA, SIDEBAR_NAV_AREA } from "@hermes/plugin-sdk";

// src/locales/ar.ts
var ar = {
  // ── header ──────────────────────────────────────────────────────────────────
  "pane.title": "Hermes Visual Orchestrator",
  "pane.subtitle": "سير العمل والحالة الحية وما يحتاج إلى انتباه على لوحة Hermes.",
  "pane.reload": "إعادة التحميل",
  "advisor.title": "المستشار",
  "advisor.what": "يعيد المستشار قراءة اللوحة، ويفتح عنصرًا في «يحتاج إلى انتباه» لكل مشكلة يراها، و— فقط حيث تسمح الخطة بإعادة المحاولة تلقائيًا — يعيد محاولة خطوة أوقفها Hermes بعد إخفاقات متكررة. لا ينشئ مهمة أبدًا ولا يعدّلها ولا يعيد إسنادها، ولا يحتاج إلى أي نموذج.",
  "advisor.last": "آخر فحص {time} ({trigger}): {findings} ملاحظة، {opened} عنصر جديد، {performed} خطوة أُعيدت محاولتها، {held} متروكة لقرارك.",
  "advisor.never": "لم يفحص المستشار بعد، لذا لا شيء هنا يدل على أن الخطط سليمة.",
  "advisor.trigger.cron": "مجدول",
  "advisor.trigger.person": "بواسطتك",
  "advisor.budget": "عمليات الاسترداد التلقائية في هذه الخطة: {used} من {cap} · الوضع {mode}",
  "advisor.run": "افحص الآن",
  "advisor.runHint": "شغّل المستشار مرة واحدة الآن",
  "advisor.runAck": "يعيد هذا الآن قراءة لوحة هذه الخطة، ويفتح عناصر في «يحتاج إلى انتباه» لما يجده، ويعيد محاولة خطوة متوقفة حيث تسمح الخطة بإعادة المحاولة تلقائيًا.",
  "advisor.runAckAll": "يعيد هذا الآن قراءة لوحة كل خطة، ويفتح عناصر في «يحتاج إلى انتباه» لما يجده، ويعيد محاولة خطوة متوقفة حيث تسمح خطتها بإعادة المحاولة تلقائيًا.",
  "advisor.recovered": "{node}: أُعيدت المحاولة — {reason}",
  "advisor.held": "{node}: متروكة لقرارك — {reason}",
  "advisor.job.button": "وفق جدول",
  "advisor.job.hint": "دع Hermes يُجري هذا الفحص وفق جدول",
  "advisor.job.what": "يمكن لـ Hermes إجراء الفحص نفسه وفق جدول، كمهمة {name} ({schedule}). كل تشغيل هو دور وكيل واحد، لذا يستخدم نموذجك. تبقى متوقفة حتى تشغّلها؛ وتزيلها من «الروتينات» في Hermes.",
  "advisor.job.unavailable": "لا يتيح Hermes هذا للإضافات أي طريقة لجدولة مهمة: {detail}",
  "advisor.job.ack": "ينشئ هذا المهمة المجدولة {name} في Hermes ({schedule}، دور وكيل واحد في كل مرة).",
  "action.pauseFinished": "هذه الخطة في الحالة {status}: لم يتبقَّ فيها ما يمكن إيقافه مؤقتًا",
  "direction.label": "الاتجاه {arrow}",
  "direction.toRight": "تتدفق الخطة من الأعلى إلى الأسفل — اعرضها من اليسار إلى اليمين",
  "direction.toDown": "تتدفق الخطة من اليسار إلى اليمين — اعرضها من الأعلى إلى الأسفل",
  "retry.what": "توقف Hermes عن محاولة البطاقة {task} بعد إخفاقات متكررة. إعادة المحاولة تصفّر عدّاد إخفاقاتها، فيمنحها المُرسِل محاولات جديدة.",
  "retry.ack": "يرفع هذا الحظر عن البطاقة {task} لتُحاوَل الخطوة {node} من جديد؛ ويُحتسب ذلك من ميزانية الاسترداد لهذه الخطة.",
  "replay.boardGap": "تعذرت قراءة محاولات اللوحة ({gap})؛ يعرض هذا سجل هذه الإضافة فقط.",
  "view.col.started": "البدء",
  "view.col.duration": "المدة",
  "view.stillRunning": "لا يزال قيد التشغيل",
  "view.timesBasis": "يأتي «البدء» و«المدة» من اللوحة: من أول استلام للبطاقة حتى اكتمالها، بما في ذلك إعادات المحاولة. الخطوة التي ليس لها بطاقة ليس لها أي منهما.",
  "backup.button": "نسخ احتياطي الآن",
  "backup.hint": "انسخ قاعدة بيانات الإضافة إلى مجلد النسخ الاحتياطية الآن",
  "backup.ack": "ينسخ هذا قاعدة بيانات الإضافة إلى backups/ ضمن {dir}؛ وتُحفظ أحدث خمس نسخ. الاستعادة نسخ ملف والبوابة متوقفة (README).",
  "view.group": "اعرض الخطة على شكل",
  "view.graph": "مخطط",
  "view.list": "قائمة",
  "view.count": "{n} {state}",
  "view.noWork": "لا توجد خطوات عمل في هذه الخطة.",
  "view.notStarted": "لم تبدأ",
  "view.unassigned": "غير مُسندة",
  "view.col.step": "الخطوة",
  "view.col.kind": "النوع",
  "view.col.bot": "البوت",
  "view.col.state": "الحالة",
  "view.col.card": "البطاقة",
  "action.template": "حفظ كقالب",
  "template.saveHint": "احتفظ بمخطط هذه الخطة كقالب لمسارات عمل جديدة",
  "template.saveWhat": "يحتفظ بمخطط المراجعة الحالية — بلا بطاقات ولا استقلالية ولا مشروع — كملف في مجلد بيانات الإضافة.",
  "template.name": "اسم القالب",
  "template.description": "الغرض منه (اختياري)",
  "template.nameRequired": "سمِّ القالب أولًا",
  "template.ack.save": "يحفظ هذا مخطط الخطة كالقالب «{name}» (ملف في مجلد بيانات الإضافة).",
  "template.pick": "البدء من قالب",
  "template.none": "— لا شيء: اكتب المخطط بنفسك —",
  "template.builtin": "{name} (مُضمَّن)",
  "template.noDescription": "لا يوجد وصف.",
  "template.delete": "حذف هذا القالب",
  "template.ack.delete": "يُحذف القالب «{name}» نهائيًا. وتبقى الخطط المنشأة منه كما هي.",
  "first.title": "الخطوات الأولى",
  "first.count": "{done} من {of} جاهزة",
  "first.intro": "ما يحتاجه المنسّق قبل أن يتمكن من التخطيط والبناء — مقروء من هذا البوت، فلا شيء يُملأ مرتين. يشير السهم إلى ما هو التالي.",
  "first.allDone": "كل شيء جاهز. اختر خطة أعلاه، أو أنشئ مشروعًا ودعه يُخطَّط.",
  "first.kind.recommended": "موصى به",
  "first.kind.optional": "اختياري",
  "first.backend.title": "الواجهة الخلفية للمنسّق تستجيب",
  "first.backend.done": "هذا البوت يشغّل الواجهة الخلفية؛ تذهب القراءات والكتابات إليه.",
  "first.backend.open": "غير قابلة للوصول من هنا. ثبّت الإضافة في هذا البوت (README) وأعد تشغيل بوابته مرة واحدة.",
  "first.backend.unknown": "—",
  "first.bot.title": "بوت واحد هو المنسّق",
  "first.bot.done": "تم الاختيار: يتحدث التبويب إلى ذلك البوت من كل محادثة.",
  "first.bot.open": "لم يُختر: يتبع التبويب البوت الذي تكون محادثته في التركيز. اختر واحدًا ضمن الإعدادات.",
  "first.bot.unknown": "يمكن الحكم عليه بعد أن تستجيب الواجهة الخلفية.",
  "first.bot.go": "اختيار البوت",
  "first.board.title": "توجد لوحة Kanban",
  "first.board.done": "يُبلغ Hermes عن لوحة يمكن أن يذهب إليها العمل.",
  "first.board.open": "لا توجد لوحة بعد: شغّل hermes kanban init (أو hermes kanban boards create <name>) مرة واحدة.",
  "first.board.unknown": "يمكن الحكم عليه بعد أن تستجيب الواجهة الخلفية.",
  "first.agents.title": "بوتات يمكنها أداء العمل",
  "first.agents.done": "يُبلغ Hermes عن بوتات يمكن إسناد المهام إليها.",
  "first.agents.open": "لم يُبلَّغ عن أي بوت: أنشئ واحدًا باستخدام hermes profile create <name>.",
  "first.agents.unknown": "يمكن الحكم عليه بعد أن تستجيب الواجهة الخلفية.",
  "first.autonomy.title": "مقدار ما يجوز له فعله بمفرده",
  "first.autonomy.done": "ضبطته أنت ضمن الإعدادات.",
  "first.autonomy.open": "لا يزال على الوضع المُضمَّن «يدوي»: كل بدء يحتاج إلى نقرتك. غيّره ضمن الإعدادات إن أردت المزيد.",
  "first.autonomy.unknown": "يمكن الحكم عليه بعد أن تستجيب الواجهة الخلفية.",
  "first.autonomy.go": "فتح الإعدادات",
  "first.project.title": "مشروعك الأول",
  "first.project.done": "يوجد مشروع.",
  "first.project.open": "سمّه وصِف ما ينبغي بناؤه، في جملة أو جملتين.",
  "first.project.unknown": "يمكن الحكم عليه بعد أن تستجيب الواجهة الخلفية.",
  "first.project.go": "إنشاء مشروع",
  "first.plan.title": "خطة له",
  "first.plan.done": "توجد خطة — اخترها أعلاه لرؤيتها وبدئها.",
  "first.plan.open": "اضغط «خطّط وابنِ» على المشروع، أو فعّل «التخطيط تلقائيًا» في الإعدادات قبل إنشائه.",
  "first.plan.unknown": "يمكن الحكم عليه بعد أن تستجيب الواجهة الخلفية.",
  "first.plan.go": "إلى المشاريع",
  "replay.start": "إعادة العرض",
  "replay.stop": "العرض الحي",
  "replay.hint": "تنقّل عبر حالات العُقد كما سجّلها سجل الأحداث — لا يُشغَّل أي شيء مرة أخرى",
  "replay.loading": "جارٍ قراءة سجل أحداث هذه الخطة …",
  "replay.failed": "تعذرت قراءة سجل الأحداث: {error}",
  "replay.empty": "لم يُسجَّل بعد أي تغيّر لخطوة في هذه الخطة — لا في سجل هذه الإضافة ولا في اللوحة.",
  "replay.back": "خطوة إلى الوراء",
  "replay.forward": "خطوة إلى الأمام",
  "replay.play": "تشغيل",
  "replay.pause": "إيقاف مؤقت",
  "replay.scrubber": "الموضع في تاريخ الخطة",
  "replay.step": "الخطوة {n} من {of} · {time} · {type} → {node}: {state}",
  "replay.note": "نظرة إلى الوراء على ما سُجِّل — سجل هذه الإضافة وكل محاولة احتفظت بها اللوحة (board.attempt.*)؛ لا يُنفَّذ أي شيء مرة أخرى، ولا يُملأ أي شيء لم يُسجَّل.",
  "revisions.button": "مراجعة {n} ▾",
  "revisions.hint": "مراجعات الخطة: سبب حفظ كل منها، وما الذي تغيّر، وأي البطاقات الموجودة تمسّها",
  "revisions.title": "مراجعات هذه الخطة ({total})",
  "revisions.rev": "المراجعة {n}",
  "revisions.nodes": "عُقد",
  "revisions.first": "المراجعة الأولى: الخطة كما حُفظت أول مرة.",
  "revisions.same": "العُقد والحواف نفسها كما في المراجعة السابقة.",
  "revisions.added": "+{count} ({names})",
  "revisions.removed": "−{count} ({names})",
  "revisions.changed": "تغيّر: {name} ({fields})",
  "revisions.edges": "الحواف +{added} / −{removed}",
  "revisions.impact": "تمسّ عُقدًا لها بطاقة بالفعل: {list}. المراجعة لا تغيّر أي بطاقة أبدًا — تبقى كما أُنشئت.",
  "zoom.fullscreen": "ملء الشاشة",
  "zoom.fullscreenExit": "الخروج من ملء الشاشة",
  "zoom.fullscreenHint": "اعرض الخطة فقط، على الشاشة كلها (Esc للخروج)",
  "zoom.fullscreenExitHint": "العودة إلى الاستوديو (Esc يفعل الشيء نفسه)",
  "zoom.fullscreenUnavailable": "هذه النافذة لا تسمح بملء الشاشة",
  "zoom.fullscreenFailed": "رُفض ملء الشاشة: {error}",
  "minimap.label": "نظرة عامة على الخطة كلها؛ الإطار هو ما تراه",
  "minimap.hint": "انقر لعرض ذلك الجزء من الخطة",
  "settings.key.allowed_agents.label": "الوكلاء المسموح بهم",
  "settings.key.allowed_agents.summary": "أي بوتات Hermes يجوز للمنسّق أن يُسند إليها عملًا. إن لم يُحدَّد أي منها: كل بوت لدى Hermes. يُتحقق من ذلك على الخادم أينما حصل العمل على مُسنَد إليه — خطة محفوظة، أو اختيار وكيل، أو كل بطاقة جديدة — ويُذكر في موجز المخطِّط.",
  "settings.agents.all": "كل بوت",
  "settings.agents.one": "السماح لـ {name}",
  "settings.agents.unknown": "ليس ضمن البوتات التي يُبلغ عنها Hermes الآن",
  "settings.agents.noneRead": "تعذرت قراءة قائمة البوتات الآن؛ يُحتفظ بالاختيار الحالي.",
  "diag.title": "التشخيص",
  "diag.save": "حفظ التشخيص",
  "diag.saveHint": "احفظ ملف دعم: الإصدارات والأحجام والفحوص وآخر المشكلات — بلا خطط ولا موجّهات ولا مفاتيح",
  "diag.loading": "جارٍ قراءة التشخيص …",
  "diag.what": "ما تحتاجه حالة الدعم، مقروءًا من هذا البوت: الإصدارات، وحجم البيانات، وكل فحص للقدرات، وآخر المشكلات التي سجّلها سجل الأحداث.",
  "diag.versions": "{plugin} · المخطط {schema} · Hermes {hermes}",
  "diag.size": "{mb} ميغابايت في {dir}",
  "diag.probes": "الفحوص: {ok} سليمة، {other} غير سليمة",
  "diag.noProblems": "لا مشكلة في آخر 2000 حدث.",
  "diag.noBackups": "لا توجد نسخة احتياطية بعد — تُنشأ واحدة عندما يغيّر تحديثٌ قاعدة البيانات، أو الآن عبر «نسخ احتياطي الآن».",
  "diag.backups": "{count} نسخة احتياطية محفوظة (قبل الترحيلات وعند الطلب)، أحدثها: {newest} (في backups/ بجوار قاعدة البيانات).",
  "diag.problems": "{count} مشكلة في آخر 2000 حدث — أحدثها:",
  "diag.saved": "عُرض للحفظ باسم {file}.",
  "diag.note": "ليس في الملف: الخطط والموجّهات ونصوص المهام والتعليقات والحمولات والتذاكر والمفاتيح؛ ويُكتب مجلدك الرئيسي على شكل ~. قد يذكر سبب مشكلةٍ خطةً أو بطاقة بعنوانها — اقرأه قبل مشاركة الملف.",
  "emergency.button": "إيقاف طارئ",
  "emergency.resumeButton": "الاستئناف بعد الإيقاف",
  "emergency.hint": "أوقف كل خطة مفتوحة مؤقتًا دفعة واحدة — خطواتنا التالية فقط؛ يواصل Hermes إرسال ما هو جاهز",
  "emergency.title": "إيقاف طارئ",
  "emergency.scope": "يمنع هذا المنسّق من إنشاء عمل Kanban أو تغييره لكل خطة مفتوحة دفعة واحدة. لا يمنع مُرسِل Hermes من بدء البطاقات الجاهزة بالفعل، والعمّال قيد التشغيل يُنهون دورهم الحالي — لإيقاف أحدهم الآن، افتح جلسته من مفتش العقدة وأوقفه هناك.",
  "emergency.ack.stop": "يوقف هذا الآن جميع الخطط المفتوحة وعددها {count} مؤقتًا. ولا تتوقف به البطاقات الجاهزة ولا العمّال قيد التشغيل.",
  "emergency.ack.resume": "يستأنف هذا الخطط التي أوقفها الإيقاف الطارئ وعددها {count}، كلٌّ إلى الحالة التي كانت عليها؛ وتبقى الخطط التي أوقفتها بنفسك متوقفة.",
  // ── tabs ────────────────────────────────────────────────────────────────────
  "tab.graph": "سير العمل",
  "tab.board": "اللوحة والاستيراد",
  "tab.agents": "الوكلاء",
  "tab.sessions": "الجلسات",
  "tab.attention": "يحتاج إلى انتباه ({count})",
  // ── backend / channel badges ────────────────────────────────────────────────
  "badge.backend.ok": "الواجهة الخلفية متاحة",
  "badge.backend.unreachable": "الواجهة الخلفية غير متاحة",
  "badge.backend.mismatch": "عدم تطابق إصدار الواجهة/الواجهة الخلفية",
  "badge.live": "حي",
  "badge.stale": "قديم",
  "badge.pending": "لا قراءة بعد",
  "badge.plain": "مقروء",
  // ── graph pane ──────────────────────────────────────────────────────────────
  "graph.workflows": "مسارات العمل",
  "graph.graph": "المخطط",
  "graph.events": "سجل الأحداث الحي",
  "graph.noWorkflow": "لا يوجد سير عمل بعد — يجب إنشاء خطة قبل أن يمكن رسم مخطط.",
  "graph.selectWorkflow": "اختر سير عمل",
  // ── node inspector ──────────────────────────────────────────────────────────
  "inspector.title": "مفتش العقدة",
  "step.attempt": "المحاولة {n}",
  "step.assignment": "الإسناد",
  "step.agent": "البوت: {agent}",
  "step.ranAs": "جرت هذه المحاولة باسم {profile}",
  "step.why": "لماذا هذا البوت؟",
  "why.none": "لم تُسند هذه الخطوة إلى أحد بعد.",
  "why.fromPlan": "تسمّي الخطة هذا البوت لهذه الخطوة.",
  "why.chosenByPerson": "اختاره {who} للمراجعة {rev}.",
  "why.chosenByAgent": "اختاره الوكيل {who} للمراجعة {rev}.",
  "why.role": "دوره: {role}",
  "why.noRole": "لا يوجد دور مكتوب له (الإعدادات ▸ وظيفة كل بوت).",
  "why.allowed": "إنه ضمن القائمة المسموح بها.",
  "why.notAllowed": "ليس ضمن القائمة المسموح بها ({list}): لن تُنشأ له بطاقة.",
  "step.purpose": "الغرض من هذه الخطوة",
  "step.result": "يجب أن يترك: {result}",
  "step.activity": "النشاط المباشر",
  "step.callNow": "{name} … (قيد التشغيل)",
  "step.noLiveCalls": "لا يستدعي أي عامل أدوات الآن (آخر تشغيل: {status}).",
  "step.noRunYet": "البطاقة موجودة؛ لم يتسلمها أي عامل بعد.",
  "step.noCard": "لا توجد بطاقة بعد: لم تبدأ هذه الخطوة.",
  "step.openLive": "فتح الجلسة المباشرة",
  "step.openNoSession": "لا تذكر اللوحة جلسة عامل لهذه الخطوة بعد.",
  "step.instruct": "إرسال تعليمات",
  "step.instructHint": "كتابة تعليق على بطاقة هذه الخطوة؛ يقرأه عاملها",
  "step.instructNoCard": "لا توجد بطاقة للكتابة عليها حتى تبدأ الخطوة.",
  "step.instructPlaceholder": "ما الذي يجب أن يفعله العامل أو يعرفه؟",
  "step.instructEmpty": "اكتب التعليمات أولًا.",
  "step.instructAck": "يُضاف نصك كتعليق إلى البطاقة {task}، حيث يقرأه {agent} في دوره التالي؛ ولا يوقف ذلك الخطوة أو يعيد تشغيلها.",
  "step.details": "التفاصيل التقنية",
  "inspector.noNode": "لم تُحدَّد أي عقدة. انقر عقدة في المخطط لترى ما تفعله.",
  "inspector.assignee": "المُسنَد إليه",
  "inspector.status": "الحالة",
  "inspector.lease": "عقد الإيجار",
  "inspector.dependencies": "الاعتماديات",
  "inspector.nextStep": "الخطوة التالية",
  // ── board pane ──────────────────────────────────────────────────────────────
  "board.title": "لوحة Kanban (للقراءة فقط)",
  "board.importPreview": "معاينة الاستيراد",
  "board.empty": "لا توجد لوحة Kanban قابلة للقراءة على هذا المضيف.",
  // ── agents pane ─────────────────────────────────────────────────────────────
  "agents.title": "سجل الوكلاء",
  "agents.count": "{count} وكيل",
  "agents.empty": "لم يُضبط أي وكيل لهذا المنسّق بعد.",
  // ── sessions ────────────────────────────────────────────────────────────────
  "sessions.live": "الجلسات الحية — host session.active_list",
  "sessions.stored": "الجلسات المحفوظة — host session.list",
  "sessions.seen": "الجلسات التي ظهرت في سجلنا الخاص",
  "sessions.rows": "{count} صف",
  "sessions.empty": "لم تُرصد أي جلسة بعد.",
  // ── attention ───────────────────────────────────────────────────────────────
  "attention.title": "يحتاج إلى انتباه",
  "attention.empty": "لا شيء يحتاج إلى شخص الآن.",
  "attention.open": "مفتوح",
  "attention.resolved": "تم حلّه",
  "attention.reply": "رد",
  "attention.sendReply": "إرسال الرد",
  "attention.limits": "ما لا تستطيع هذه القائمة قوله",
  // ── controls ────────────────────────────────────────────────────────────────
  "control.pause": "إيقاف مؤقت",
  "control.resume": "استئناف",
  "control.paused": "متوقف مؤقتًا",
  "control.running": "قيد التشغيل",
  "control.ack": "قرأت ما يفعله هذا",
  "control.cancel": "إلغاء",
  "control.noWorkflow": "لم يُحدَّد سير عمل — الإيقاف المؤقت لكل سير عمل على حدة.",
  // ── generic states ──────────────────────────────────────────────────────────
  "state.loading": "جارٍ التحميل…",
  "state.empty": "لا شيء لعرضه.",
  "state.error": "فشلت القراءة — {error}",
  "state.noSelection": "لم يُحدَّد شيء.",
  "state.retry": "إعادة المحاولة",
  // ── host state card ─────────────────────────────────────────────────────────
  "host.title": "البيئة",
  "host.viewport": "النافذة",
  "host.statusbar": "شريط الحالة",
  // ── autonomy control ────────────────────────────────────────────────────────
  "policy.title": "الاستقلالية",
  "policy.current": "الاستقلالية السارية (أُعيدت قراءتها): {mode}",
  "policy.noWorkflow": "لم يُحدَّد سير عمل — الاستقلالية لكل سير عمل على حدة",
  "policy.noChange": "غيّر الوضع أو حدًا أولًا؛ إرسال ما هو سارٍ بالفعل لن يكتب سوى صف تدقيق",
  "policy.send": "تطبيق",
  "policy.ack": "يغيّر هذا ما يجوز لـ {plugin} فعله دون أن يسألك مجددًا: من «{from}» إلى «{to}». لا يمكنه منح صلاحيات يحجبها Hermes نفسه، ولا يسمح أبدًا لوكيل برفع استقلاليته بنفسه.",
  "policy.mode.manual": "يدوي — اسأل قبل كل خطوة",
  "policy.mode.assisted": "بمساعدة — تصرّف ثم أبلغ لأتمكن من الاعتراض",
  "policy.mode.autonomous": "مستقل — تصرّف ضمن الحدود أعلاه",
  "policy.mode.unattended": "دون مراقبة — المستشار المجدول فقط، بلا تعديلات",
  "policy.mode.short.manual": "يدوي",
  "policy.mode.short.assisted": "مُساعَد",
  "policy.mode.short.autonomous": "مستقل",
  "policy.mode.short.unattended": "دون إشراف",
  "limit.max_parallel_tasks.label": "بطاقات في وقت واحد",
  "limit.max_parallel_tasks.hint": "كم بطاقة من الخطة يمكن أن تعمل في الوقت نفسه؛ لا يُنشئ البدء أكثر من ذلك",
  "limit.max_agents.label": "بوتات في وقت واحد",
  "limit.max_agents.hint": "كم بوتًا يمكنه العمل على هذه الخطة في الوقت نفسه",
  "limit.max_fan_out.label": "فروع لكل تفرّع",
  "limit.max_fan_out.hint": "كم خطوة يمكن لتفرّع واحد أن يبدأها جنبًا إلى جنب",
  "limit.max_nodes.label": "خطوات في الخطة",
  "limit.max_nodes.hint": "أكبر خطة يمكن أن يحتويها سير العمل هذا",
  "limit.max_automatic_retries.label": "إعادات تلقائية لكل خطوة",
  "limit.max_automatic_retries.hint": "الحد الأعلى لسماح الخطوة؛ 0 يعني أنه لا يُعاد أي شيء دون شخص",
  "limit.max_automatic_recoveries_per_workflow.label": "عمليات استرداد تلقائية لكل خطة",
  "limit.max_automatic_recoveries_per_workflow.hint": "بعد ذلك، تذهب كل مشكلة أخرى إلى «يحتاج إلى انتباه»",
  "limit.blocked_attention_window_s.label": "ثوانٍ محظورة قبل إنشاء عنصر",
  "limit.blocked_attention_window_s.hint": "كم يمكن أن تبقى البطاقة محظورة قبل أن تصبح عنصرًا في «يحتاج إلى انتباه»",
  "policy.limitInvalid": "أعداد صحيحة ضمن حدودها فقط: {limits}",
  "policy.ackLimits": "ويغيّر أيضًا: {limits}.",
  "head.mode": "الوضع: {mode}",
  "head.attention": "{count} تحتاج إلى انتباه",
  "head.attentionOne": "1 يحتاج إلى انتباه",
  "head.attentionHint": "فتح «يحتاج إلى انتباه» لهذه الخطة",
  // ── create a workflow ───────────────────────────────────────────────────────
  "create.new": "سير عمل جديد",
  "create.cancel": "إلغاء",
  "create.key": "المفتاح (فريد، يُستخدم للعثور على سير العمل مجددًا)",
  "create.title": "العنوان (اختياري)",
  "create.graph": "الخطة بصيغة JSON — العُقد والحواف",
  "create.noKey": "المفتاح مطلوب: به يُعثر على سير العمل هذا مجددًا",
  "create.send": "حفظ الخطة",
  "create.ack": "يحفظ هذا خطة في قاعدة بيانات هذه الإضافة الخاصة. لا يُنشئ أي مهمة Kanban، ولا يبدأ أي وكيل، ولا يمسّ أي مستودع — إنشاء المهام خطوة منفصلة تُؤكَّد على حدة.",
  "create.invalid": "لم تُرسَل الخطة: {error}",
  "create.none": "لا يوجد سير عمل في قاعدة بيانات هذه الإضافة الخاصة بعد. لا شيء هنا مُزيَّف: يبقى المخطط والمفتش وتقرير التحقق فارغة حتى تُحفظ مراجعة.",
  "create.close": "إغلاق",
  // ── import a board ──────────────────────────────────────────────────────────
  "import.send": "تبنّي هذه اللوحة كخطة",
  "import.ack": "يتبنّى هذا اللوحة التي تنظر إليها كسير عمل لهذه الإضافة. يقرأ تلك اللوحة للقراءة فقط ولا يكتب إلا صفوفنا الخاصة — لا يُنشئ أي مهمة Kanban ولا يحرّرها ولا يعيد إسنادها، ولا يبدأ أي شيء.",
  "import.blocked": "في المعاينة أخطاء من المدقق، لذا سيحفظ الاستيراد خطة لا يمكنها البدء: أصلح اللوحة أو اختر لوحة أخرى",
  // ── assign an agent ─────────────────────────────────────────────────────────
  "assign.title": "إسناد بوت",
  "assign.send": "إسناد",
  "assign.ack": "يسجّل هذا «{agent}» وكيلًا للعقدة «{node}». يكتب صفنا الخاص فقط — لا تُنشأ أي مهمة Kanban، ولا يبدأ أي شيء، ولا تُمنح أي صلاحية.",
  "assign.pick": "اختر ملفًا شخصيًا من القائمة أعلاه: تعدّ الواجهة الخلفية هذا الاختيار اختيارَ المستخدم، وبدونه لا دليل على أي اختيار",
  "assign.bound": "هذه العقدة مرتبطة بالفعل بمهمة Kanban؛ ليس لدى Hermes أداة لإعادة الإسناد، لذا ثُبِّت المُسنَد إليه عند الإنشاء",
  "assign.same": "هذا هو المُسنَد إليه لهذه العقدة بالفعل",
  "assign.noOptions": "لم يُقرأ أي خيار للمُسنَد إليه: لم يستجب /agents بعد، أو لا توجد ملفات شخصية على هذا المضيف",
  // ── projects ────────────────────────────────────────────────────────────────
  "project.title": "المشاريع",
  "project.none": "لا يوجد مشروع بعد. المشروع هو نظام الأرشفة لديك: يضم الخطط، وحذفه لا يحذف أيًا منها.",
  "project.new": "مشروع جديد",
  "project.more": "المزيد …",
  "project.moreFor": "إجراءات أخرى لـ «{name}»",
  "project.export": "تصدير",
  "project.exportHint": "احفظ هذا المشروع كملف: خططه بكل مراجعاتها وإعداداته — بلا بطاقات Kanban ولا استقلالية",
  "project.exported": "عُرض للحفظ باسم {file} — الخطط بكل مراجعاتها؛ بلا روابط Kanban ولا استقلالية.",
  "project.exportFailed": "فشل التصدير: {error}",
  "project.duplicate": "تكرار",
  "project.copyName": "{name} (نسخة)",
  "project.ack.duplicate": "يُنشئ هذا مشروعًا جديدًا «{to}» يضم نسخًا من خطط «{name}» وعددها {count}؛ تبدأ النسخ كمسودات في الوضع اليدوي، بلا بطاقات Kanban.",
  "project.import": "استيراد",
  "project.importPick": "استيراد مشروع من ملف تصدير",
  "project.importPreview": "{plans} خطة بـ {revisions} مراجعة من {file}",
  "project.importLeavesOut": "لا يحملها ملف أبدًا: بطاقات Kanban (تبدأ الخطة المستوردة غير مرتبطة)، والاستقلالية (تبدأ كل خطة في الوضع اليدوي)، والأحداث، وعناصر «يحتاج إلى انتباه»، وعمليات التخطيط.",
  "project.importInvalid": "لا يمكن استيراد هذا الملف: {reason}",
  "project.ack.import": "يُنشئ هذا المشروع «{to}» بـ {plans} خطة من هذا الملف؛ تبدأ كمسودات في الوضع اليدوي، بلا بطاقات Kanban.",
  "project.importClose": "إغلاق",
  "project.search": "البحث في المشاريع",
  "project.searchPlaceholder": "ابحث بالاسم أو الهدف أو المعرّف",
  "project.searchCount": "{shown} من {total}",
  "project.searchNone": "لا يطابق أي مشروع «{query}».",
  "project.name": "الاسم",
  "project.goal": "ما الذي ينبغي بناؤه؟ (تكفي جملة أو جملتان؛ يقرؤها المخطِّط)",
  "project.ack.createAndPlan": "يفتح هذا مشروعًا في قاعدة بيانات هذه الإضافة الخاصة، و— لأن «التخطيط تلقائيًا» مفعّل في الإعدادات — يبدأ فورًا جلسة وكيل Hermes تخطّط له على النموذج الذي ضبطتَه، وقد يكلّف ذلك رموزًا.",
  "skew.backendBehind": "تم التحديث، لكنه ليس نشطًا بعد: هذه الواجهة بالإصدار v{pane}، بينما لا تزال البوابة تشغّل الواجهة الخلفية v{backend}. أعد تشغيل البوابة (`hermes gateway restart`) وأعد تحميل هذا التبويب؛ وحتى ذلك الحين، كل ما هو أحدث من v{backend} — الإعدادات والتخطيط وتقدّم المشروع — غير متاح أو يُعرض على أنه غير معروف.",
  "skew.paneBehind": "هذه الواجهة (v{pane}) أقدم من الواجهة الخلفية التي تشغّلها البوابة (v{backend}). أعد تحميل هذا التبويب ليلتقط التطبيق الواجهة المثبّتة.",
  "scope.profile": "الملف الشخصي: {profile}",
  "scope.profileHint": "يتبع المنسّق المحادثة التي في التركيز: كل ما يقرؤه ويكتبه ويبدؤه — المشاريع والخطط ووكلاء التخطيط — ينتمي إلى هذا الملف الشخصي. ضع محادثة لملف شخصي آخر في التركيز للعمل هناك.",
  "badge.backend.notHere": "غير مُعدّ في هذا الملف الشخصي",
  "notHere.title": "غير مُعدّ في الملف الشخصي «{profile}»",
  "notHere.body": "هذه الواجهة تابعة لـ Hermes Desktop وتظهر في كل ملف شخصي، لكن المنسّق نفسه — بياناته وأدواته وواجهته الخلفية — يُعدّ لكل ملف شخصي على حدة. المحادثة التي في التركيز تنتمي إلى الملف الشخصي «{profile}»، ولا تستجيب هناك أي واجهة خلفية للمنسّق: إما أنه غير مثبّت في ذلك الملف الشخصي، أو غير مفعّل. لذا لا يُقرأ شيء هنا، ولا يمكن كتابة شيء في ملف شخصي آخر عن طريق الخطأ.",
  "notHere.switch": "إما أن تضع في التركيز محادثة لملف شخصي أُعدّ فيه — فتتبعه الواجهة فورًا —",
  "notHere.install": "لإعداده في «{profile}»، شغّل هذين السطرين في مجلد الإضافة وأعد تشغيل البوابة مرة واحدة:",
  "progress.unknown": "التقدّم غير معروف: الواجهة الخلفية العاملة في البوابة لا تُبلغ عنه بعد (انظر الإشعار أعلاه).",
  "control.pauseNoWorkflow": "الإيقاف المؤقت: لم يُحدَّد سير عمل",
  "control.statusReread": "حالة سير العمل (أُعيدت قراءتها): {status}",
  "control.alreadyPaused": "سير العمل هذا متوقف مؤقتًا بالفعل",
  "control.alreadyRunning": "سير العمل هذا ليس متوقفًا مؤقتًا",
  "confirm.sending": "جارٍ الإرسال…",
  "emergency.do.stop": "إيقاف كل الخطط",
  "emergency.do.resume": "استئناف الخطط المتوقفة",
  "advisor.job.create": "إنشاء الفحص المجدول",
  "project.importDo": "استيراد المشروع",
  "project.createDo": "إنشاء المشروع",
  "project.createAndPlanDo": "إنشاء وتخطيط",
  "project.confirm.archive": "أرشفة «{name}»؟",
  "project.confirm.restore": "إعادة «{name}» إلى القائمة؟",
  "project.confirm.delete": "حذف المشروع «{name}»؟",
  "settings.resetDo": "إعادة تعيين",
  "verdict.save": "حفظ الحكم",
  "task.createDo": "إنشاء البطاقة",
  "handoff.do.comment": "نشر التعليق",
  "handoff.do.link": "ربط البطاقات",
  "handoff.do.review": "إرسال إلى المراجعة",
  "handoff.do.unblock": "رفع الحظر",
  "pause.effect.pause": "يتوقف المنسّق عن إنشاء عمل Kanban لـ «{name}» أو تغييره. مُرسِل Hermes لا يتوقف: البطاقات الجاهزة بالفعل تستمر في الوصول إلى العمّال.",
  "pause.effect.resume": "يجوز للمنسّق مجددًا إنشاء عمل Kanban لـ «{name}» وتغييره. تعود الحالة إلى «قيد التشغيل» (أو «مُتحقَّق منها» إن لم توجد مراجعة)؛ ولا يخمّن ما كانت عليه الحالة قبل الإيقاف المؤقت — اللوحة هي مرجع الحقيقة عن العمل.",
  "retry.do": "إعادة المحاولة",
  "attention.replyDo": "إرسال الإجابة",
  "template.confirmDelete": "حذف القالب «{name}»؟",
  "confirm.delete": "حذف",
  "template.saveDo": "حفظ القالب",
  "confirm.title": "{action}؟",
  "confirm.cancel": "إلغاء",
  "view.label": "العرض",
  "view.hint": "يعرض البسيط ما تحتاجه لتخطيط العمل ومتابعته؛ ويضيف الخبير الإصدارات وسجل الأحداث وتجزئات المراجعات واستيراد اللوحة والجلسات ومحرر JSON.",
  "view.simple": "بسيط",
  "view.expert": "خبير",
  "task.section": "إنشاء بطاقة هذه الخطوة",
  "handoff.section": "العمل على البطاقة",
  "log.pause": "تثبيت",
  "log.pauseHint": "أوقف قراءة الأحداث الجديدة حتى تعود إلى البث الحي",
  "log.resume": "البث الحي",
  "log.resumeHint": "اقرأ الأحداث الجديدة مجددًا",
  "status.readFailed": "فشلت قراءة الحالة — {error}",
  "pane.intro": "خطّط للعمل الذي ينجزه عدة وكلاء معًا وتابعه. يضم المشروع خططًا؛ والخطة مخطط سير عمل تصبح خطواته بطاقات Kanban. قبل كتابة أي شيء — مشروع أو بطاقة، أو تسليم عمل، أو إجابة، أو إيقاف مؤقت، أو استئناف، أو إنهاء خطة، أو إعداد، أو وكيل تخطيط — تخبرك نافذة صغيرة بما سيحدث وتنتظر موافقتك. لا يُرسَل شيء من وراء ظهرك: مُرسِل Hermes نفسه يقرر متى تعمل البطاقة. يُظهر عرض الخبير (أعلى اليمين) من أين يقرأ كل عرض.",
  "row.transport": "النقل",
  "row.policy": "السياسة",
  "row.tasks": "المهام",
  "row.kanban": "kanban",
  "row.contentHash": "تجزئة المحتوى",
  "row.board": "اللوحة",
  "row.bindings": "الروابط",
  "row.projectionRows": "صفوف الإسقاط",
  "row.id": "المعرّف",
  "row.type": "النوع",
  "row.assignee": "المُسنَد إليه",
  "row.retries": "إعادات المحاولة",
  "row.prompt": "الموجّه",
  "row.boundTask": "المهمة المرتبطة",
  "row.derivedState": "الحالة المشتقة",
  "row.kanbanStatus": "حالة kanban",
  "row.lease": "عقد الإيجار",
  "row.basis": "الأساس",
  "row.seenAt": "شوهد في",
  "row.targetTask": "المهمة المستهدفة",
  "row.focusedSession": "الجلسة في التركيز",
  "row.focusedProfile": "الملف الشخصي في التركيز",
  "row.activeSession": "الجلسة النشطة",
  "row.gatewaySocket": "مقبس البوابة",
  "row.busy": "مشغول",
  "row.profile": "الملف الشخصي",
  "row.model": "النموذج",
  "row.cwd": "cwd",
  "row.viewport": "منفذ العرض",
  "row.workflow": "سير العمل",
  "row.nodeTask": "العقدة / المهمة",
  "row.problem": "المشكلة",
  "row.observedCause": "السبب المرصود",
  "row.tried": "ما جُرِّب",
  "row.options": "الخيارات",
  "row.recommendation": "التوصية",
  "row.waiting": "بانتظاره",
  "row.afterAnswer": "بعد إجابتك",
  "value.noStepWaits": "لم تُذكر أي خطوة من الخطة",
  "after.reply_resumes": "يصل ردك إلى العامل كتعليق على بطاقته؛ ويمكنه المتابعة",
  "after.retry_or_change": "أعد محاولة الخطوة، أو غيّر الخطوة أو بوتها",
  "after.unblock_or_change": "البطاقة تنتظر على اللوحة: ألغِ حظرها هناك أو غيّر الخطة",
  "after.fix_plan": "لم يُشغَّل شيء: احفظ مراجعة مصححة للخطة",
  "after.recreate": "أنشئ بطاقة الخطوة مجددًا أو استوردها من اللوحة",
  "after.check_board": "راجع اللوحة، ثم وفّق الخطة",
  "after.decide": "يقرر شخص؛ لا شيء يحدث تلقائيًا",
  "row.modeContext": "سياق الوضع",
  "row.created": "أُنشئ",
  "row.taskNow": "المهمة الآن",
  "row.pauseMeans": "معنى الإيقاف المؤقت",
  "row.replyDoor": "منفذ الرد",
  "col.node": "العقدة",
  "col.rule": "القاعدة",
  "col.finding": "النتيجة",
  "col.taskCreated": "أُنشئت المهمة",
  "col.assignee": "المُسنَد إليه",
  "col.status": "الحالة",
  "col.type": "النوع",
  "col.nodeTask": "العقدة / المهمة",
  "col.source": "المصدر",
  "col.at": "في",
  "col.agent": "الوكيل",
  "col.profile": "الملف الشخصي",
  "col.onBoard": "على اللوحة",
  "col.gateway": "البوابة",
  "col.model": "النموذج",
  "col.skills": "المهارات",
  "col.task": "المهمة",
  "col.lease": "عقد الإيجار",
  "col.fails": "الإخفاقات",
  "col.session": "الجلسة",
  "col.messages": "الرسائل",
  "col.lastActive": "آخر نشاط",
  "col.title": "العنوان",
  "col.started": "بدأ",
  "col.host": "المضيف",
  "col.events": "الأحداث",
  "col.last": "الأخير",
  "value.yes": "نعم",
  "value.no": "لا",
  "value.unknown": "غير معروف",
  "value.untitled": "(بلا عنوان)",
  "value.notBound": "— (غير مرتبط)",
  "value.policyDefault": "افتراضي السياسة",
  "value.noBinding": "— (لا رابط)",
  "value.neverObserved": "— (لم يُرصد قط)",
  "value.noneFocused": "— (لا شيء في التركيز)",
  "value.freshDraft": "— (مسودة جديدة)",
  "value.detached": "— (منفصل)",
  "value.narrow": "ضيّق",
  "value.nothingObserved": "— (لم يُسجَّل أي شيء مرصود)",
  "value.nothingRecorded": "— (لم يُسجَّل شيء)",
  "value.noneOffered": "— (لا شيء معروض)",
  "call.noReply": "لم يصل أي رد، لذا لا تستطيع هذه الصفحة أن تقول هل كُتب شيء. لا يُدّعى شيء أدناه؛ أعد التحميل واقرأ الحالة نفسها. الضغط مجددًا آمن — {handoff} و{create} يجيبان على التكرار بـ «نُفِّذ بالفعل» — لكن هذا ضمان من الواجهة الخلفية، لا دليل من هذه الواجهة.",
  "call.limitBreached": "تم تجاوز الحد: {limit}",
  "call.dismiss": "تجاهل الإجابة",
  "call.details": "التفاصيل",
  "call.lessDetails": "تفاصيل أقل",
  "call.dismissNote": "يُخفي هذا الرد فقط — لا يرسل أي شيء مجددًا ولا يغيّر ما حدث",
  "graph.validationHead": "التحقق من المراجعة المحفوظة",
  "graph.gapNoProjection": "لا صفوف إسقاط: لم تُرصد حالة هذه العُقد قط لسير العمل هذا",
  "log.empty": "لا أحداث منذ المؤشر {cursor}. هذا السجل جدولنا الخاص للإلحاق فقط — الذيل الفارغ يعني أنه لم يحدث شيء، لا أن التغذية معطّلة.",
  "log.window": "عرض آخر {shown} صف من نافذة تضم {window}. المؤشر موضع في السجل، لا طابع زمني.",
  "agents.sources": "تأتي الملفات الشخصية من {source}؛ والحضور على اللوحة من المُسنَد إليهم الظاهرين على المهام. الوضع الموزّع: {distributed}.",
  "agents.default": "افتراضي",
  "agents.seenOnTasks": "ظهر على المهام",
  "agents.neverAssigned": "لم يُسنَد إليه قط",
  "agents.gatewayRunning": "قيد التشغيل",
  "agents.gatewayStopped": "متوقف",
  "board.importPreviewTitle": "معاينة الاستيراد — ما ستصبح عليه هذه المهام",
  "board.previewNodes": "{count} عقدة",
  "board.previewFindings": "{errors} خطأ · {warnings} تحذير",
  "inspector.relatedEvents": "الأحداث الأخيرة التي تذكر هذه العقدة",
  "inspector.nothingSelected": "لم يُحدَّد شيء. يعرض المفتش فقط ما تحتويه فعلًا المراجعة المحفوظة والإسقاط — والعقدة التي ليس لها رابط ولا صف إسقاط تقول ذلك بدل التخمين.",
  "task.notTaskNode": "{type} ليست عقدة مهمة (عُقد المهام هي task وreview وrecovery)، لذا لا تصبح هذه العقدة مهمة Kanban أبدًا.",
  "task.alreadyBound": "هذه العقدة مرتبطة بالفعل بالمهمة {task}، فلا يوجد ما يُنشأ.",
  "task.agentsLoading": "لم تُحمَّل قائمة الوكلاء بعد، لذا لا يوجد مُسنَد إليه لاختياره. لا يُرسَل شيء حتى تُحمَّل — فالاسم المختلَق سيُرفض.",
  "task.noAgents": "لا تضم قائمة الوكلاء أي ملفات شخصية ولا أي مُسنَد إليهم ظاهرين على اللوحة، لذا لا يوجد أحد حقيقي لاختياره. لا تُنشأ أبدًا مهمة لا يملكها أحد.",
  "task.pickAssignee": "اختر ملفًا شخصيًا من القائمة أعلاه. هذا الاختيار هو اختيار الشخص الذي تطلبه السياسة؛ وبدونه لا تُنشأ المهمة.",
  "task.createBlurb": "يُنشئ مهمة Kanban واحدة على اللوحة التي ثُبّت عليها سير العمل هذا ({workflow}). ليس لدى Hermes أداة لإعادة الإسناد، لذا يُثبَّت المُسنَد إليه الذي تختاره هنا عند الإنشاء.",
  "task.assigneeFromList": "المُسنَد إليه (من قائمة الوكلاء)",
  "task.assigneeLoading": "المُسنَد إليه (لم تُحمَّل قائمة الوكلاء بعد)",
  "task.createAck": "يُنشئ هذا مهمة Kanban حقيقية على اللوحة للعقدة «{node}»، مُسندة إلى {assignee} — مثبّتة عند الإنشاء، لأن Hermes لا يستطيع إعادة الإسناد. ومُرسِل Hermes، لا هذه الإضافة، هو من يقرر متى تعمل.",
  "handoff.kind.comment": "تعليق",
  "handoff.kind.link": "ربط",
  "handoff.kind.review": "مراجعة",
  "handoff.kind.unblock": "رفع الحظر",
  "handoff.blurb.comment": "يكتب تعليقًا على المهمة المرتبطة. المضيف يقرر أي عامل يراه؛ هذه الإضافة لا توقظ أي جلسة.",
  "handoff.blurb.link": "يضيف اعتمادية أب→ابن بعد وقوعها. يجعل العمل متاحًا بترتيب معيّن؛ ولا يبدأ أي شيء.",
  "handoff.blurb.review": "ينقل المهمة إلى المراجعة. إن سمّيت مراجِعًا، يعيد المضيف إسناد المهمة إليه — إعادة إسناد من المضيف نفسه، لا منا.",
  "handoff.blurb.unblock": "الطريق الوحيد المعتمد للخروج من blocked. يغيّر حالة المهمة على اللوحة؛ ولا يزال المُرسِل يقرر متى تعمل.",
  "handoff.controlNode": "{type} عقدة تحكم في التدفق؛ التسليمات تكتب إلى مهمة Kanban، وعُقد task وreview وrecovery وحدها لها مهمة.",
  "handoff.noTask": "لا توجد مهمة Kanban مرتبطة بهذه العقدة، لذا لا يوجد ما يُسلَّم إليه. أنشئ المهمة أولًا، أو استورد اللوحة التي تضمها بالفعل.",
  "handoff.emptyComment": "التعليق يحتاج إلى نص — يُرفض التعليق الفارغ بدل نشره فارغًا.",
  "handoff.noSummary": "طلب المراجعة يحتاج إلى ملخص لما أُنجز؛ وبدونه لا يُرسَل شيء.",
  "handoff.noParent": "الربط يحتاج إلى مهمة أب يملكها سير العمل هذا. لا تسجّل هذه المراجعة أي حافة واردة من عقدة مرتبطة بمهمة Kanban، لذا سيكون أي أب مجرد تخمين — لا يُعرض شيء.",
  "handoff.pickParent": "اختر الأب المسجَّل الذي ينبغي ربط هذه العقدة تحته؛ تضم القائمة حواف المراجعة نفسها، فالاختيار بين اعتماديات حقيقية.",
  "handoff.bodyLabel": "النص — يُنشر حرفيًا كتعليق على المهمة",
  "handoff.summaryLabel": "الملخص — ما الذي أُنجز (مطلوب لطلب المراجعة)",
  "handoff.reviewerLabel": "المراجِع (اختياري، من قائمة الوكلاء)",
  "handoff.parentLabel": "المهمة الأب (الحواف الواردة إلى هذه العقدة في المراجعة {revision})",
  "handoff.unboundParents": "لهذه العقدة حواف واردة من {nodes}، لكن لا عقدة من تلك العُقد مرتبطة بمهمة Kanban في سير العمل هذا، لذا لا يوجد ما يُربط به. أنشئ ذلك الأب أو استورده أولًا.",
  "handoff.targetFallback": "المهمة المرتبطة بـ {node}",
  "handoff.ack.comment": "يُنشر النص أعلاه كتعليق على مهمة Kanban {target} — مرئيًا لكل من يقرأ تلك المهمة، ولا يمكن سحبه من هنا.",
  "handoff.ack.link": "يربط هذا مهمة Kanban {parent} بوصفها الأب لـ {target}، فتُبقي اللوحة {target} معلّقة حتى تكتمل — اعتمادية ينتظرها الآن عمل آخر.",
  "handoff.ack.review": "ينقل هذا مهمة Kanban {target} إلى المراجعة، وهي كتابة يمكن لملف شخصي آخر رؤيتها.",
  "handoff.ack.reviewTo": "ينقل هذا مهمة Kanban {target} إلى المراجعة ويعيد إسنادها إلى {reviewer}، وهي كتابة يمكن لملف شخصي آخر رؤيتها.",
  "handoff.ack.unblock": "يرفع هذا الحظر عن مهمة Kanban {target} على اللوحة، فتصبح مؤهلة لمُرسِل Hermes.",
  "sessions.focusedMark": "(في التركيز)",
  "sessions.thisMark": "(هذه)",
  "sessions.ids": "{count} معرّف جلسة",
  "sessions.noIds": "لا يحمل أي حدث في سجلنا معرّف جلسة بعد. الحدث الذي لا يحمل معرّفًا ليس دليلًا على جلسة، وهذه الواجهة لا تستنتج واحدة.",
  "attention.replyLabel": "الرد على العنصر #{id} — يُنشر كتعليق على المهمة {task}",
  "attention.replyEmpty": "الرد فارغ — سيُرفض ويبقى العنصر مفتوحًا، لذا لا يُعرض شيء.",
  "row.question": "السؤال",
  "attention.questionsBadge": "{count} يسألون",
  "question.title": "عامل يسأل · {step}",
  "question.onCard": "السؤال موجود على البطاقة {task} — عمل عاملها في بوت بدون هذا الملحق، لذا النص موجود على البطاقة فقط.",
  "question.answerLabel": "إجابتك — تذهب إلى البطاقة {task}",
  "question.ack": "تُنشر إجابتك كتعليق على البطاقة {task} وتستأنف البطاقة، ليقرأها {agent} ويتابع.",
  "attention.replyAckContinue": "يُنشر ردك كتعليق على البطاقة {task} وتستأنف البطاقة — وحتى ذلك الحين تنتظر شخصًا (العنصر #{id}).",
  "next.question": "{step} يسألك شيئًا — أجب في Needs Attention",
  "notify.question": "عامل يسألك شيئًا",
  "notify.questionOnCard": "السؤال موجود على البطاقة",
  "attention.replyAck": "يُنشر النص أعلاه كتعليق على مهمة Kanban {task} ويُوضع على عنصر الانتباه #{id} علامة «تم الحل». المضيف — لا هذه الإضافة — يقرر أي عامل يقرأ ذلك التعليق، ويظهر بهوية المضيف.",
  "attention.filter.open": "مفتوحة",
  "attention.filter.resolved": "تم حلّها",
  "attention.filter.dismissed": "مُتجاهَلة",
  "attention.filter.all": "الكل",
  "attention.workflowValue": "{title} · اللوحة {board} · الحالة {status}",
  "attention.taskNowValue": "الحالة {status} · الجلسة {session}",
  "attention.taskGone": "مهمة Kanban التي أشار إليها هذا العنصر لم تعد موجودة — {note}",
  "attention.noReplyBox": "لا مربع رد: {note}",
  "attention.notOpen": "هذا العنصر في الحالة {state}، لذا لا يُعرض عليه رد — يُظهره المرشّح للسجل التاريخي.",
  "project.namePlaceholder": "ملاحظات الإصدار",
  "project.goalPlaceholder": "اكتب ملاحظات الإصدار 0.5 من سجل التغييرات",
  "define.titlePlaceholder": "بوت ملاحظات الإصدار",
  "graphCanvas.empty": "لا يوجد مخطط بعد — لم يُسقَط شيء لسير العمل هذا.",
  "graphCanvas.aria": "مخطط سير العمل، {count} عقدة",
  "graphCanvas.lease": "عقد الإيجار {lease}",
  "graphCanvas.type": "النوع {type}",
  "graphCanvas.state": "الحالة {state}",
  "node.state.planned": "مخطط لها",
  "node.state.ready": "جاهزة",
  "node.state.running": "قيد التشغيل",
  "node.state.blocked": "محظورة",
  "node.state.review": "قيد المراجعة",
  "node.state.done": "منجزة",
  "node.state.failed": "فشلت",
  "node.state.cancelled": "ملغاة",
  "node.state.unknown": "غير معروف",
  "node.state.not_started": "لم تبدأ",
  "node.toolcall": "استدعاء أداة: {tool}",
  "node.blocked.needs_input": "بانتظار إجابة",
  "node.blocked.dependency": "بانتظار خطوة أخرى",
  "node.blocked.capability": "يحتاج إلى بوت أو أداة أخرى",
  "node.blocked.transient": "متوقفة بسبب مشكلة عابرة",
  "node.blocked.stopped": "توقفت بعد محاولات فاشلة",
  "node.blocked.failed": "تخلى Hermes بعد الإخفاقات",
  "node.blocked.other": "محظورة",
  "lifecycle.draft": "مسودة",
  "lifecycle.validated": "تم التحقق",
  "lifecycle.running": "قيد التشغيل",
  "lifecycle.waiting": "في الانتظار",
  "lifecycle.blocked": "محظور",
  "lifecycle.paused": "متوقف مؤقتًا",
  "lifecycle.reviewing": "بانتظار القبول",
  "lifecycle.completed": "مكتمل",
  "lifecycle.failed": "فشل",
  "lifecycle.abandoned": "متروك",
  "canvas.root.subtitle": "التخطيط والتنسيق · {state}",
  "canvas.root.unknown": "المنسق",
  "graphCanvas.selected": "محدَّدة",
  "studio.readyToComplete": "كل مهمة منجزة، كما تُبلغ اللوحة. «إكمال» يُغلق سير العمل — لا شيء يُغلقه من تلقاء نفسه.",
  "studio.resizeLeft": "غيّر حجم عمود المفتش — اسحب أو ← →؛ النقر المزدوج أو Enter يعيد الضبط",
  "studio.resizeRight": "غيّر حجم عمود الخطة — اسحب أو ← →؛ النقر المزدوج أو Enter يعيد الضبط",
  "notify.one": "المنسّق يحتاج إليك",
  "notify.many": "المنسّق يحتاج إليك ({count} عنصر جديد)",
  "zoom.group": "حجم اللوحة القماشية",
  "zoom.out": "تصغير",
  "zoom.in": "تكبير",
  "zoom.fit": "ملاءمة",
  "zoom.fitHint": "لائم الخطة مع العمود — لا تصغر أبدًا عن حد القراءة؛ والخطة الأعرض تُمرَّر",
  "graphCanvas.agent": "الوكيل {agent}",
  "worker.node.running": "قيد التشغيل منذ {for} · نبضة قبل {beat}",
  "worker.node.runningStep": "قيد التشغيل منذ {for} · {step}",
  "worker.node.claimed": "مُستلمة · العامل يبدأ",
  "worker.node.quiet": "لا نبضة منذ {quiet}",
  "worker.node.ended": "{outcome} · قبل {ago}",
  "dry.title": "ماذا سيحدث؟ — تشغيل تجريبي",
  "dry.intro": "يعرض ما سيفعله بدء هذه الخطة — أي المهام تظهر، وبأي ترتيب، ولمن، وما الذي تحسمه نقرتك، وأين سيصطف العمل، وما الذي قد يسوء — دون إنشاء أي شيء ودون استدعاء أي نموذج.",
  "dry.run": "عرض التشغيل التجريبي",
  "dry.rerun": "الحساب مجددًا",
  "dry.loading": "جارٍ الحساب…",
  "dry.failed": "تعذر حساب التشغيل التجريبي: {error}",
  "dry.noWrites": "التشغيل التجريبي لا يكتب شيئًا، ولا يُنشئ أي مهمة، ولا يستدعي أي نموذج.",
  "dry.possible": "البدء سينجح",
  "dry.blocked": "البدء لن ينجح بعد",
  "dry.blocker.paused": "سير العمل متوقف مؤقتًا",
  "dry.blocker.no_board": "تعذر تحديد أي لوحة Kanban",
  "dry.blocker.policy": "سياسة الاستقلالية ترفض حتى النقرة المؤكَّدة",
  "dry.blocker.nothing_to_create": "كل مهمة موجودة بالفعل أو لا يوجد من ينجزها",
  "dry.blocker.cards_at_once": "تم بلوغ حد بطاقات في وقت واحد: ابدأ المزيد عندما تنتهي بطاقة",
  "dry.blocker.validator": "الخطة تفشل في الفحص {code}",
  "dry.summary": "ستُنشأ {create} مهمة Kanban (تُتخطى {skipped} لعدم وجود مُسنَد إليه) · {steps} خطوة متتالية · حتى {parallel} في وقت واحد · {attempts} محاولة كحد أقصى بما فيها إعادات المحاولة التلقائية",
  "dry.held": "{count} محجوزة بسبب حد بطاقات في وقت واحد ({cap}): {nodes}. ابدأها مجددًا عندما تنتهي بطاقة.",
  "dry.wavesHead": "الترتيب",
  "dry.waveCapped": " — يمكن أن يعمل {width} معًا، وتسمح السياسة بـ {atOnce} في وقت واحد",
  "dry.criticalPath": "أطول سلسلة: {path}",
  "dry.agentsHead": "من سينجز العمل",
  "dry.col.tasks": "المهام",
  "dry.col.provider": "المزوّد",
  "dry.col.known": "معروف لدى Hermes",
  "dry.noAgents": "لا توجد مهمة لها مُسنَد إليه بعد.",
  "dry.permissionsHead": "الصلاحيات",
  "dry.you.click": "نقرتك المؤكَّدة تكفي لبدئها (الوضع {mode}).",
  "dry.you.owed": "حتى بعد نقرتك لا يزال هذا ناقصًا: {owed}",
  "dry.agent.may": "يجوز لوكيل أن يبدأ هذه المهام بنفسه (الوضع {mode}).",
  "dry.agent.mayNot": "لا يجوز لوكيل أن يبدأ هذه المهام بنفسه (الوضع {mode})؛ يبدؤها شخص.",
  "dry.bottlenecksHead": "أين سيصطف العمل",
  "dry.bottleneck.join": "{nodes} تنتظر جميع السوابق وعددها {count} — الأبطأ يحسم",
  "dry.bottleneck.gate": "{count} من {of} مهمة تنتظر {nodes}",
  "dry.bottleneck.parallel_cap": "{nodes}: يمكن أن يعمل {count} معًا، وتسمح السياسة بـ {of} في وقت واحد",
  "dry.bottleneck.one_assignee": "{count} من {of} مهمة تذهب إلى {name}",
  "dry.noBottlenecks": "لم يُعثر على اختناق.",
  "dry.risksHead": "ما الذي قد يسوء",
  "dry.severity.error": "يمنع",
  "dry.severity.warning": "تحذير",
  "dry.severity.info": "ملاحظة",
  "dry.risk.unassigned": "لم يُختر أو يُخطَّط أحد لـ {nodes}؛ ستُتخطى هذه المهام.",
  "dry.risk.unknown_assignee": "المُسنَد إليه لـ {nodes} ليس في قائمة الوكلاء التي يُبلغ عنها Hermes.",
  "dry.risk.paused": "سير العمل متوقف مؤقتًا؛ لا يُنشأ شيء حتى يُستأنف.",
  "dry.risk.no_board": "تعذر تحديد أي لوحة Kanban، لذا لن يُنشئ البدء شيئًا.",
  "dry.risk.agent_may_start": "في الوضع {mode} يجوز لوكيل أن يبدأ هذه المهام دون أن يسألك.",
  "dry.risk.no_spend_cap": "لم تُضبط أي ميزانية تكلفة أو رموز لسير العمل هذا.",
  "dry.noRisks": "لم يُعثر على ما قد يسوء.",
  "dry.spend": "التكلفة: لا يقدّم Hermes للإضافة أي توقع للرموز أو التكلفة، لذا لا تقدّر هذه المعاينة أيًا منهما. تعمل كل مهمة على النموذج المضبوط للمُسنَد إليه.",
  "dry.budget": "الميزانية المعلنة: {usd} دولار أمريكي.",
  "progress.none": "لا توجد خطة بعد — استخدم «خطّط وابنِ»، أو أنشئ واحدة في تبويب المخطط واربطها هنا.",
  "progress.aria": "تقدّم المشروع {percent} %",
  "progress.line": "{done} من {planned} مهمة منجزة · {active} قيد التشغيل · {waiting} في الطابور · {stuck} تحتاج إلى انتباه · {notStarted} لم تبدأ",
  "agent.failed": "وكيل التخطيط: فشل التسليم — {detail}",
  "agent.working": "وكيل التخطيط يعمل (الجلسة {session})",
  "agent.waiting": "وكيل التخطيط ينتظرك (الجلسة {session})",
  "agent.idle": "أنهى وكيل التخطيط دوره — اقرأ ما قاله (الجلسة {session})",
  "agent.closed": "جلسة التخطيط {session} ليست حية (أُغلقت، أو أُعيد تشغيل البوابة)؛ ولا تزال محادثتها محفوظة",
  "agent.open": "فتح الجلسة",
  "agent.openFailed": "تعذر فتح الجلسة: {error}",
  "project.showPlan": "عرض الخطة: {title} ({done}/{planned})",
  "plan.button": "خطّط وابنِ",
  "plan.running": "جارٍ تسليم الموجز إلى جلسة وكيل جديدة…",
  "plan.ack": "يفتح هذا جلسة وكيل Hermes جديدة في هذا الملف الشخصي ويرسل إليها موجز «{name}». تعمل على النموذج الذي ضبطتَه وقد تكلّف رموزًا. يخطّط الوكيل بأدوات المنسّق؛ أما هل يجوز له أيضًا بدء المهام أو إصلاح المشكلات بنفسه فتقرره استقلالية المشروع (تبويب الإعدادات)، والسياسة تفرض ذلك.",
  "plan.ok": "ذهب الموجز إلى الجلسة {session}. الوكيل يخطّط الآن: تظهر خطته تحت هذا المشروع وفي تبويب المخطط، وتظهر أسئلته في تلك الجلسة.",
  "plan.failed": "لم يبدأ التخطيط (الخطوة: {stage}): {error}",
  "plan.needsGoal": "أضف وصفًا أولًا: يحتاج المخطِّط إلى معرفة ما يُبنى",
  "project.plans": "{count} خطة",
  "project.archive": "أرشفة",
  "project.rename": "إعادة التسمية",
  "project.restore": "استعادة",
  "project.delete": "حذف",
  "project.close": "إغلاق",
  "project.nameRequired": "المشروع يحتاج إلى اسم",
  "project.ack.create": "يفتح هذا مشروعًا في قاعدة بيانات هذه الإضافة الخاصة. يضم خططًا؛ ولا يُنشئ أي مهمة Kanban ولا يمسّ أي مستودع.",
  "project.ack.archive": "يُخفي هذا «{name}» من القائمة فقط. لا يُحذف شيء — تبقى خططه وعددها {count} حيث هي تمامًا.",
  "project.ack.restore": "يعيد هذا «{name}» إلى القائمة.",
  "project.ack.delete": "يُزال المشروع «{name}» من قاعدة بيانات هذه الإضافة، مع إعداداته الخاصة بالمشروع وسجلات تخطيطه. خططه لا تُحذف — يُحتفظ بها ويُفك ارتباطها فقط. لا تُمسّ أي مهمة Kanban ولا أي ملف ولا أي جلسة Hermes ولا أي ملف شخصي لوكيل.",
  "project.ack.rename": "يعيد هذا تسمية المشروع «{name}» إلى «{to}». يتغير اسمه فقط؛ وتبقى خططه ومراجعاتها وكل مهمة Kanban كما هي تمامًا.",
  "project.renameSame": "هذا هو اسم المشروع بالفعل",
  "project.link": "ربط خطة",
  "project.unlink": "فك الربط",
  "project.pickWorkflow": "الخطة المراد ربطها",
  "project.noWorkflows": "لا توجد خطة بعد — أنشئ واحدة في تبويب المخطط أولًا، ثم ضعها هنا",
  "project.ack.link": "يضع هذا «{plan}» تحت «{project}». يغيّر صف ربط واحدًا؛ وتبقى الخطة وكل مهمة Kanban كما هي تمامًا.",
  "project.ack.unlink": "يُخرج هذا «{plan}» من «{project}». الخطة نفسها لا تُمسّ — يزول الرابط فقط.",
  // ── completing a workflow ───────────────────────────────────────────────────
  "complete.noWorkflow": "لم يُحدَّد سير عمل — الإكمال لكل سير عمل على حدة",
  "complete.status": "الحالة (أُعيدت قراءتها): {status}",
  "complete.alreadyDone": "سير العمل هذا يُقرأ مكتملًا بالفعل",
  "complete.send": "إنهاء الخطة",
  "verdict.title": "هل النتيجة صحيحة؟",
  "verdict.none": "لا يوجد حكم بعد. لا يُعد أي شيء هنا الخطة مفحوصة حتى يقول شخص ذلك.",
  "verdict.nowAccepted": "قبله {who} للمراجعة {rev} ({at}).",
  "verdict.nowChanges": "يلزم إجراء تغييرات، قال {who} عن المراجعة {rev} ({at}): {note}",
  "verdict.accept": "قبول",
  "verdict.changes": "يلزم تغييرات",
  "verdict.note": "ما يجب تغييره",
  "verdict.notePlaceholder": "ما الناقص أو الخاطئ في النتيجة؟",
  "verdict.needNote": "قل أولًا ما الذي يجب تغييره.",
  "verdict.ackAccept": "يسجّل هذا، كتصريح منك، أن نتيجة هذه المراجعة صحيحة. ولا يجري أي فحص بنفسه.",
  "verdict.ackChanges": "يسجّل هذا، كتصريح منك، أن النتيجة تحتاج إلى التغييرات التي كتبتها. ولا يُعاد تشغيل أي شيء به.",
  "report.title": "التقرير الختامي",
  "report.goal": "الهدف: {goal}",
  "report.done": "{done}/{total} خطوات منجزة",
  "report.recoveries": "عمليات الاسترداد: {count}",
  "report.open": "عناصر مفتوحة: {count}",
  "report.noVerdict": "لا حكم بعد",
  "report.accepted": "قبله شخص",
  "report.changes": "يلزم تغييرات",
  "report.step": "الخطوة",
  "report.bot": "البوت",
  "report.state": "الحالة",
  "report.took": "المدة",
  "report.card": "البطاقة",
  "report.note": "ملاحظة الحكم: {note}",
  "report.basis": "مبني على سجلات هذه الإضافة وقراءة واحدة للوحة؛ مخرجات العمال موجودة على بطاقاتهم.",
  "complete.ack": "يضع هذا علامة «مكتمل» على «{name}» في عمود الحالة الخاص بهذه الإضافة. تبقى Kanban مرجع الحقيقة عن العمل: كل بطاقة مرتبطة لا تزال آخر قراءة للوحة تُظهرها غير منتهية يُبلَّغ عنها كفجوة، لا تُخفى.",
  // ── read states, call outcomes, option labels ───────────────────────────────
  "read.reading": "{label}: جارٍ القراءة…",
  "read.failed": "{label}: فشلت القراءة — {error}",
  "readState.workflowDetail": "تفاصيل سير العمل",
  "readState.agentRegistry": "سجل الوكلاء",
  "readState.board": "اللوحة",
  "readState.inspector": "المفتش",
  "readState.attention": "قائمة الانتباه",
  "gaps.title": "ما لا تستطيع هذه القراءة قوله",
  "gaps.more": "… {count} أخرى",
  "gaps.none": "لم تُبلغ هذه القراءة عن أي فجوات.",
  "call.theRequest": "الطلب",
  "call.sent": "{label}: أُرسل، بانتظار الإجابة…",
  "call.notSatisfied": "هذا الاستدعاء لم يستوفِ:",
  "call.notCreated": "لم يُنشأ:",
  "call.written": "كُتب",
  "call.refused": "رُفض",
  "call.modePolicy": "{action} · الوضع يقول {verdict} — {reason}",
  "call.allowed": "مسموح",
  "call.notAllowed": "غير مسموح",
  "agents.runElsewherePresent": "الواجهة البرمجية موجودة (السلوك غير مقيس)",
  "badge.readAt": "قُرئ {at}",
  "graph.selectHead": "اختر سير عمل أعلاه لقراءة مراجعته الأحدث.",
  "agents.noneRead": "تعذرت قراءة أي وكيل. الفجوات أدناه هي الإجابة كلها.",
  "board.returned": "{returned} من {total}",
  "board.noTasks": "لا مهام",
  "board.noRows": "لا صفوف مهام في هذه اللوحة. هذه الإضافة لا تقرأ أبدًا نصوص المهام ونتائجها، لذا لا يمكن أن تظهر هنا.",
  "board.readAt": "قُرئ {at}",
  "board.reread": "إعادة قراءة اللوحة",
  "graph.noBoundTasks": "لا مهام مرتبطة",
  "graph.boardUnknown": "اللوحة غير معروفة (انظر الفجوات)",
  "graph.boardMissing": "{missing} من {bound} بطاقة ليست على اللوحة",
  "graph.boardCards": "اللوحة: {done} من {total} منجزة · {running} قيد التشغيل · {blocked} محظورة",
  "graph.notReadable": "المخطط غير قابل للقراءة: {error}",
  "graph.noNodes": "لا عُقد في هذه المراجعة.",
  "inspector.selectWorkflow": "اختر سير عمل لفحص عُقده.",
  "option.current": "الحالي",
  "option.select": "اختر…",
  "option.noAssignee": "لا يتوفر خيار للمُسنَد إليه",
  "option.selectAssignee": "اختر مُسنَدًا إليه…",
  "option.noReviewer": "لا يتوفر خيار للمراجِع",
  "option.leaveOwner": "— إبقاء المالك الحالي —",
  "option.noBoundParent": "لا مهمة أب مرتبطة في هذه المراجعة",
  "option.selectParent": "اختر أبًا…",
  "host.callFailed": "لم يكتمل استدعاء المضيف (مقبس البوابة: {gateway}).",
  "host.noStoredSessions": "لم يُرجع المضيف أي جلسات محفوظة.",
  "sessions.logFailed": "فشلت قراءة سجل الجلسات — {error}",
  "sessions.noneLive": "لا جلسات حية في عملية البوابة هذه (مقبس البوابة: {gateway}).",
  "sessions.notIdle": "{count} غير خاملة",
  "sessions.push": "دفع: sessions.changed ×{count}",
  "sessions.rereadHost": "إعادة قراءة جلسات المضيف",
  "sessions.rereadLog": "إعادة قراءة السجل",
  "inspector.reread": "إعادة قراءة المفتش",
  "graph.rereadRevision": "إعادة قراءة المراجعة",
  "agents.rereadRegistry": "إعادة قراءة السجل",
  "attention.reread": "إعادة القراءة",
  "attention.totals": "مفتوحة {open} · تم حلّها {resolved} · مُتجاهَلة {dismissed}",
  "attention.readUnknown": "وقت قراءة اللوحة غير معروف",
  "attention.none": "لا عناصر انتباه لـ {workflow} في هذه القراءة. هذه إجابة الواجهة الخلفية، لا قيمة فارغة افتراضية: استُعلم الجدول ولم يطابق شيء.",
  "attention.noneFiltered": "لا عناصر انتباه {filter} لـ {workflow} في هذه القراءة. هذه إجابة الواجهة الخلفية، لا قيمة فارغة افتراضية: استُعلم الجدول ولم يطابق شيء.",
  "attention.anyWorkflow": "أي سير عمل",
  // ── settings tab ────────────────────────────────────────────────────────────
  "tab.settings": "الإعدادات",
  "tab.projects": "المشاريع",
  "studio.root": "Orchestrator",
  "studio.none": "لم يُحدَّد سير عمل — اختر واحدًا في لوحة سير العمل، أو أنشئ مشروعًا ودعه يُخطَّط.",
  "noPlan.noProject.title": "لا يوجد مشروع بعد",
  "noPlan.noProject.body": "أنشئ مشروعًا وصِف ما يجب بناؤه؛ ستظهر خطته هنا بعد ذلك.",
  "noPlan.noPlan.title": "لا يوجد بعد مشروع له خطة",
  "noPlan.noPlan.body": "افتح مشروعًا في «المشاريع» واضغط «خطّط وابنِ»؛ ستظهر خطته هنا بعد ذلك.",
  "noPlan.withoutProject": "خطط بلا مشروع: {count}. تبقى محفوظة لكنها لا تظهر هنا؛ يعرضها عرض الخبير، ويمكن في «المشاريع» ربط خطة بمشروع.",
  "studio.rev": "المراجعة {rev}",
  "studio.board": "اللوحة {board}",
  "studio.noBoard": "لا لوحة مثبّتة",
  "metric.progress.label": "التقدّم المُتحقَّق منه",
  "metric.progress.basis": "المهام المنتهية فقط، كما تُبلغ عنها اللوحة",
  "metric.progress.none": "لا عمل مخطَّط بعد",
  "metric.tasks.label": "المهام",
  "metric.tasks.detail": "{active} قيد التشغيل · {waiting} بالانتظار · {stuck} عالقة",
  "metric.workers.label": "وكلاء يعملون",
  "metric.workers.detail": "بطاقات قيد التشغيل الآن، مقروءة من اللوحة",
  "metric.eta.label": "الوقت المتبقي",
  "metric.eta.value": "غير معروف",
  "metric.eta.detail": "لا يُبلغ Hermes عن أي أوقات تشغيل، لذا لا يُقدَّر شيء",
  "panel.plan.title": "خطة المشروع",
  "panel.plan.empty": "الخطة المحدَّدة ليس فيها عُقد مهام بعد.",
  "panel.plan.count": "{done} من {planned} منجزة",
  "panel.plan.revision": "المراجعة {rev} · {done}/{total} خطوات منجزة",
  "panel.plan.unphased": "خطوات أخرى",
  "progress.title": "الجدول الزمني",
  "progress.span": "منذ {from}",
  "progress.noTimes": "لم يُشغَّل شيء بعد، لذا لا توجد أوقات. لا يُرسم أي توقع.",
  "progress.open": "لا يزال قيد العمل — ينتهي الشريط الآن",
  "progress.closed": "منتهٍ، كما سجّلته اللوحة",
  "progress.now": "الآن",
  "progress.next": "الإجراء التالي",
  "progress.toAttention": "الرد",
  "progress.toStep": "عرض",
  "next.answer": "رُدّ: {problem} ({step})",
  "next.accept": "اكتملت جميع الخطوات: افحص النتيجة واقبلها أو اطلب تغييرات.",
  "next.paused": "الخطة متوقفة مؤقتًا: لن يبدأ شيء جديد حتى تستأنفها.",
  "next.start": "يمكن البدء: {step} ({agent}) و{more} أخرى",
  "next.running": "قيد التشغيل: {step} ({agent}) و{more} أخرى",
  "next.startOne": "يمكن البدء: {step} ({agent})",
  "next.runningOne": "قيد التشغيل: {step} ({agent})",
  "next.nothing": "لا شيء يحتاج إليك الآن.",
  "next.completed": "اكتملت الخطة.",
  "next.abandoned": "تُركت الخطة.",
  "panel.order.title": "الترتيب",
  "panel.order.note": "الترتيب الذي تسمح به اعتماديات الخطة — وليس محورًا زمنيًا: لا يُبلغ Hermes عن أي أوقات تشغيل.",
  "panel.order.wave": "الموجة {n}",
  "panel.activity": "النشاط",
  "activity.all": "الكل",
  "activity.selected": "العقدة المحدَّدة",
  "row.worker": "العامل",
  "worker.trail.now": "الآن: {name}",
  "worker.trail.recent": "مؤخرًا: {list}",
  "worker.trail.none": "لا استدعاء أداة بعد",
  "worker.trail.unreadable": "الأثر الحي غير قابل للقراءة: {error}",
  "worker.trail.basis": "أسماء الأدوات فقط — تُقرأ كل 3 ثوانٍ، للقراءة فقط، من مخزن جلسات الملف الشخصي للعامل نفسه ما دامت هذه العقدة محدَّدة ومحاولتها تعمل؛ لا وسائط ولا نتائج ولا نصوص أبدًا",
  "worker.badge.running": "قيد التشغيل",
  "worker.badge.claimed": "بالانتظار",
  "worker.badge.quiet": "هادئ",
  "worker.badge.ended": "انتهى",
  "worker.running": "المحاولة {attempt} على {profile} منذ {for} · نبضة قبل {beat}",
  "worker.claimed": "استُلمت المحاولة {attempt} قبل {for} · لم تبدأ جلسة عاملها بعد",
  "worker.quiet": "المحاولة {attempt} على {profile} · لا نبضة منذ {quiet}",
  "worker.ended": "المحاولة {attempt}: {outcome} · قبل {ago}",
  "worker.open": "فتح الجلسة",
  "worker.openHint": "افتح جلسة العامل في الملف الشخصي «{profile}» (للقراءة فقط حتى تكتب فيها)",
  "inspector.nodes": "{count} عقدة",
  "inspector.node": "الخطوة",
  "scope.orchestrator": "المنسّق: {profile}",
  "scope.orchestratorHint": "كل قراءة وكتابة وجلسة تخطيط في هذا التبويب تذهب إلى هذا البوت، أيًا كان البوت الذي محادثته في التركيز. غيّره ضمن الإعدادات ▸ الإضافات ▸ Orchestrator.",
  "scope.follows": "يتبع المحادثة في التركيز: {profile}",
  "choice.title": "بوت المنسّق",
  "choice.intro": "بوت واحد هو المنسّق: يحتفظ بالمشاريع والخطط، ويشغّل التخطيط، ويمسك بعناصر التحكم. يعمل تبويب Orchestrator من محادثة كل بوت ويتحدث دائمًا إلى هذا البوت. وتبقى جميع البوتات الأخرى عمّالًا على لوحة Kanban المشتركة في Hermes.",
  "choice.currentIs": "المنسّق هو «{profile}».",
  "choice.none": "لم يُختر منسّق بعد: يتبع التبويب البوت الذي تكون محادثته في التركيز.",
  "choice.checking": "جارٍ التحقق…",
  "choice.ready": "جاهز · v{version}",
  "choice.missing": "غير مُعدّ",
  "choice.error": "غير قابل للوصول",
  "choice.use": "استخدامه كمنسّق",
  "choice.installIn": "لإعداده في «{profile}»، شغّل هذه في مجلد الإضافة، ثم أعد تشغيل البوابة مرة واحدة:",
  "choice.recheck": "التحقق مجددًا",
  "choice.row": "المنسّق",
  "choice.placeholder": "اختر بوتًا…",
  "choice.noneReady": "لم يُعدّ المنسّق في أي بوت بعد؛ أعدّه في أحدها أدناه.",
  "choice.setupOther": "إعداده في بوت آخر",
  "choice.setupPick": "البوت المراد إعداده",
  "choice.ask.title": "استخدام «{profile}» منسّقًا؟",
  "choice.ask.body": "تبقى المشاريع والخطط في «{from}» هناك. من الآن يعرض تبويب المنسّق تلك الموجودة في «{to}» ويغيّرها.",
  "choice.clear": "اتباع المحادثة في التركيز بدلًا من ذلك",
  "choice.open": "اختيار بوت المنسّق",
  "choice.noRoutes": "لا يستطيع Hermes Desktop هذا سرد بوتاته لإضافة، لذا يتبع التبويب المحادثة التي في التركيز.",
  "notHere.chosenTitle": "بوت المنسّق «{profile}» غير مُعدّ",
  "notHere.chosenBody": "اخترت «{profile}» منسّقًا، لكن لا تستجيب هناك أي واجهة خلفية للمنسّق (غير مثبّتة، أو غير مفعّلة، أو أقدم من هذا التبويب). لا يُقرأ شيء من أي بوت آخر ولا يُكتب إليه بدلًا من ذلك.",
  "notHere.chooseOther": "أو اختر بوتًا آخر منسّقًا:",
  "notHere.choose": "أو اختر بوتًا واحدًا منسّقًا لها جميعًا — عندها يعمل هذا التبويب من كل محادثة:",
  "studio.pickWorkflow": "سير العمل",
  "studio.noWorkflows": "لا يوجد سير عمل بعد",
  "action.dryRun": "تشغيل تجريبي",
  "action.newWorkflow": "سير عمل جديد",
  "action.needsWorkflow": "أنشئ سير عمل أو اختر واحدًا أولًا",
  "action.policy": "الاستقلالية",
  "action.autonomy": "الاستقلالية {mode}",
  "action.complete": "إكمال",
  "action.pause": "إيقاف مؤقت",
  "action.resume": "استئناف",
  "canvas.meta": "اللوحة {board} · {bindings} بطاقة مرتبطة · تجزئة المراجعة {hash}…",
  "bucket.done": "منجزة",
  "bucket.active": "قيد التشغيل",
  "bucket.waiting": "بالانتظار",
  "bucket.stuck": "عالقة",
  "bucket.not_started": "لم تبدأ",
  "settings.title": "إعدادات المنسّق",
  "settings.intro": "تحدد هذه ما يجوز للمنسّق فعله بمفرده. تنطبق على مشاريع المنسّق فقط — لا تُمسّ محادثات Hermes العادية ولا إعدادات Hermes لديك ولا الإضافات الأخرى. لغة الواجهة تتبع Hermes Desktop.",
  "settings.scope.label": "ينطبق على",
  "settings.scope.global": "جميع المشاريع (الافتراضي العام)",
  "settings.scope.project": "المشروع: {name}",
  "settings.source.default": "الافتراضي المُضمَّن",
  "settings.source.global": "القيمة العامة",
  "settings.source.project": "هذا المشروع فقط",
  "settings.on": "مفعّل",
  "settings.off": "متوقف",
  "settings.empty": "(فارغ)",
  "settings.change": "تغيير",
  "settings.reset": "إعادة الضبط إلى {fallback}",
  "settings.send": "حفظ",
  "settings.saved": "تم الحفظ.",
  "settings.now": "الآن: {value}",
  "settings.ask.title": "تغيير «{label}»؟",
  "settings.ask.resetTitle": "إعادة تعيين «{label}»؟",
  "settings.bots.title": "البوتات ودور كل منها",
  "settings.bots.summary": "كل بوتات Hermes، مكتشفة تلقائيًا. يحدّد المفتاح ما إذا كان يجوز للمنسّق أن يُسند عملًا إلى البوت؛ ويقول السطر ما الغرض منه، ويُسند المخطِّط العمل بحسبه. إذا بقي السطر فارغًا يُستخدم البوت مع ذلك، لكن دون دور.",
  "settings.bots.roleLabel": "ما الغرض من {name}",
  "settings.bots.rolePlaceholder": "ما الغرض من هذا البوت؟ مثلًا: يراجع الشيفرة",
  "settings.bots.isDefault": "(الافتراضي)",
  "settings.bots.lastOn": "يجب أن يبقى بوت واحد على الأقل قادرًا على تلقي العمل.",
  "settings.bots.ask.on": "إسناد عمل إلى «{name}»؟",
  "settings.bots.ask.off": "التوقف عن إسناد عمل إلى «{name}»؟",
  "settings.bots.ack.on": "لـ {scope}، يجوز للمنسّق من الآن أن يُسند عملًا إلى «{name}».",
  "settings.bots.ack.off": "لـ {scope}، لا يُسند المنسّق عملًا جديدًا إلى «{name}»: تُرفض الخطة التي تسمّيه، ولا تذهب إليه أي بطاقة جديدة. البطاقات التي لديه بالفعل تستمر.",
  "settings.bots.ask.roles": "حفظ الأدوار؟",
  "settings.bots.ack.roles": "لـ {scope}: {changes}. يُسند المخطِّط العمل بحسب هذه الأدوار بدءًا من الخطة التالية.",
  "settings.bots.change.set": "{name} ← «{role}»",
  "settings.bots.change.clear": "{name} ← بلا دور",
  "settings.bots.source": "«{label}»: {source}",
  "settings.unchanged": "هذه هي القيمة السارية بالفعل",
  "settings.tooLong": "محدود بـ {max} حرفًا",
  "settings.ack.set": "يغيّر هذا «{label}» لـ {scope} من «{from}» إلى «{to}». يغيّر ما يجوز للمنسّق فعله دون أن يسألك مجددًا، في مشاريع المنسّق فقط.",
  "settings.ack.reset": "يزيل هذا القيمة المحفوظة لـ «{label}» لـ {scope}؛ ثم تعود إلى {fallback}.",
  "settings.key.default_autonomy.label": "الاستقلالية للخطط الجديدة",
  "settings.key.default_autonomy.summary": "يدوي: يرسم الوكيل الخطة، وبدء المهام يحتاج إلى نقرتك. بمساعدة: يجوز له بدء المهام ويُبلغ لتتمكن من الاعتراض. مستقل: يتصرف ضمن حدود السياسة.",
  "settings.key.auto_plan_on_create.label": "التخطيط تلقائيًا عند إنشاء مشروع",
  "settings.key.auto_plan_on_create.summary": "يبدأ وكيل التخطيط بمجرد وجود مشروع له وصف. متوقف افتراضيًا، لأنه يبدأ جلسة وكيل Hermes على النموذج الذي ضبطته، وقد يكلّف ذلك رموزًا.",
  "settings.key.agent_roles.label": "الغرض من كل بوت",
  "settings.key.agent_roles.summary": "سطر لكل بوت، «البوت: الدور». يقرؤه المخطِّط ويُسند العمل بحسبه، ويضع المراجعة على بوت غير الذي أنجز العمل الذي تفحصه. البوت الذي لا سطر له يمكن استخدامه مع ذلك.",
  "settings.key.quiet_hours.label": "ساعات الهدوء لإشعارات سطح المكتب",
  "settings.key.quiet_hours.summary": "نافذة يومية مثل 22:00-07:00 (بتوقيت حاسوبك) بلا إشعارات سطح المكتب من المنسّق. ما يطرأ في أثنائها يُعلَن مرة واحدة عند انتهائها. فارغ: لا شيء. لا يتأثر «يحتاج إلى انتباه».",
  "settings.key.planner_instructions.label": "تعليمات إضافية للمخطِّط",
  "settings.key.planner_instructions.summary": "تُلحق بكل موجز تخطيط: الاصطلاحات، والأدوات المفضّلة، وما يجب تجنّبه. إنها إرشاد للمخطِّط، ولا تتجاوز قواعد الأمان أبدًا.",
  "settings.choice.manual": "يدوي",
  "settings.choice.assisted": "بمساعدة",
  "settings.choice.autonomous": "مستقل",
  // ── errors ──────────────────────────────────────────────────────────────────
  "error.noSession": "لم يفتح المضيف جلسة بعد، لذا لا يمكن تشغيل هذه القراءة.",
  "error.rpcMissing": "إصدار المضيف هذا لا يتيح الاستدعاء الذي يحتاجه هذا الإجراء."
};

// src/locales/de.ts
var de = {
  "pane.title": "Hermes Visual Orchestrator",
  "pane.subtitle": "Workflows, Live-Zustand und „Needs Attention“ über dem Hermes-Board.",
  "pane.reload": "Neu laden",
  "advisor.title": "Advisor",
  "advisor.what": "Der Advisor liest das Board erneut, öffnet für jedes Problem, das er sieht, einen Eintrag in Needs Attention und versucht — nur wo der Plan automatische Wiederholungen erlaubt — einen Schritt erneut, den Hermes nach wiederholten Fehlschlägen angehalten hat. Er legt nie eine Aufgabe an, ändert oder verteilt keine um und braucht kein Modell.",
  "advisor.last": "Letzte Prüfung {time} ({trigger}): {findings} Befund(e), {opened} neue(r) Eintrag/Einträge, {performed} Schritt(e) erneut versucht, {held} dir überlassen.",
  "advisor.never": "Der Advisor hat noch nicht geprüft — hier sagt also nichts, dass die Pläne in Ordnung sind.",
  "advisor.trigger.cron": "geplant",
  "advisor.trigger.person": "von dir",
  "advisor.budget": "Automatische Wiederherstellungen in diesem Plan: {used} von {cap} · Modus {mode}",
  "advisor.run": "Jetzt prüfen",
  "advisor.runHint": "Den Advisor jetzt einmal laufen lassen",
  "advisor.runAck": "Das liest das Board dieses Plans jetzt erneut, öffnet für das Gefundene Einträge in Needs Attention und versucht einen angehaltenen Schritt erneut, wo der Plan automatische Wiederholungen erlaubt.",
  "advisor.runAckAll": "Das liest das Board jedes Plans jetzt erneut, öffnet für das Gefundene Einträge in Needs Attention und versucht einen angehaltenen Schritt erneut, wo sein Plan automatische Wiederholungen erlaubt.",
  "advisor.recovered": "{node}: erneut versucht — {reason}",
  "advisor.held": "{node}: dir überlassen — {reason}",
  "advisor.job.button": "Nach Zeitplan",
  "advisor.job.hint": "Hermes diese Prüfung nach Zeitplan ausführen lassen",
  "advisor.job.what": "Hermes kann dieselbe Prüfung nach Zeitplan ausführen, als Job {name} ({schedule}). Jeder Lauf ist ein Agenten-Turn und nutzt also dein Modell. Er bleibt aus, bis du ihn einschaltest; entfernen kannst du ihn wieder unter Routinen in Hermes.",
  "advisor.job.unavailable": "Dieses Hermes bietet Plugins keine Möglichkeit, einen Job zu planen: {detail}",
  "advisor.job.ack": "Das legt den geplanten Job {name} in Hermes an ({schedule}, jedes Mal ein Agenten-Turn).",
  "action.pauseFinished": "Dieser Plan ist {status}: darin gibt es nichts mehr anzuhalten",
  "direction.label": "Richtung {arrow}",
  "direction.toRight": "Der Plan läuft von oben nach unten — von links nach rechts zeigen",
  "direction.toDown": "Der Plan läuft von links nach rechts — von oben nach unten zeigen",
  "retry.what": "Hermes hat Karte {task} nach wiederholten Fehlschlägen angehalten. Erneut versuchen setzt ihren Fehlerzähler zurück, der Dispatcher versucht es dann wieder.",
  "retry.ack": "Das entsperrt Karte {task}, damit Schritt {node} erneut versucht wird; das zählt gegen das Recovery-Budget dieses Plans.",
  "replay.boardGap": "Die Versuche auf dem Board ließen sich nicht lesen ({gap}); gezeigt wird nur das Protokoll dieses Plugins.",
  "view.col.started": "Begonnen",
  "view.col.duration": "Dauer",
  "view.stillRunning": "läuft noch",
  "view.timesBasis": "Begonnen und Dauer stammen vom Board: erste Übernahme der Karte bis erledigt, Wiederholungen eingeschlossen. Ein Schritt ohne Karte hat keine.",
  "backup.button": "Jetzt sichern",
  "backup.hint": "Die Datenbank des Plugins jetzt in ihren Sicherungsordner kopieren",
  "backup.ack": "Das kopiert die Datenbank des Plugins nach backups/ unter {dir}; die neuesten fünf Kopien bleiben. Wiederherstellen ist ein Dateikopieren bei gestopptem Gateway (README).",
  "view.group": "Den Plan zeigen als",
  "view.graph": "Graph",
  "view.list": "Liste",
  "view.count": "{n} {state}",
  "view.noWork": "Dieser Plan hat keine Arbeitsschritte.",
  "view.notStarted": "nicht gestartet",
  "view.unassigned": "nicht zugewiesen",
  "view.col.step": "Schritt",
  "view.col.kind": "Art",
  "view.col.bot": "Bot",
  "view.col.state": "Zustand",
  "view.col.card": "Karte",
  "action.template": "Als Vorlage",
  "template.saveHint": "Den Graphen dieses Plans als Vorlage für neue Workflows behalten",
  "template.saveWhat": "Behält den Graphen der aktuellen Revision — keine Karten, keine Autonomie, kein Projekt — als Datei im Datenordner des Plugins.",
  "template.name": "Name der Vorlage",
  "template.description": "Wofür sie gedacht ist (optional)",
  "template.nameRequired": "Gib der Vorlage zuerst einen Namen",
  "template.ack.save": "Das speichert den Graphen des Plans als Vorlage „{name}“ (eine Datei im Datenordner des Plugins).",
  "template.pick": "Mit einer Vorlage beginnen",
  "template.none": "— keine: den Graphen selbst schreiben —",
  "template.builtin": "{name} (eingebaut)",
  "template.noDescription": "Keine Beschreibung.",
  "template.delete": "Diese Vorlage löschen",
  "template.ack.delete": "Die Vorlage „{name}“ wird endgültig gelöscht. Daraus entstandene Pläne bleiben, wie sie sind.",
  "first.title": "Erste Schritte",
  "first.count": "{done} von {of} erledigt",
  "first.intro": "Was der Orchestrator braucht, bevor er planen und bauen kann — von diesem Bot gelesen, nichts doppelt einzutragen. Der Pfeil zeigt, was als Nächstes kommt.",
  "first.allDone": "Alles ist bereit. Wähle oben einen Plan, oder lege ein Projekt an und lass es planen.",
  "first.kind.recommended": "empfohlen",
  "first.kind.optional": "optional",
  "first.backend.title": "Das Orchestrator-Backend antwortet",
  "first.backend.done": "Dieser Bot betreibt das Backend; Lesen und Schreiben gehen dorthin.",
  "first.backend.open": "Von hier nicht erreichbar. Installiere das Plugin in diesen Bot (README) und starte sein Gateway einmal neu.",
  "first.backend.unknown": "—",
  "first.bot.title": "Ein Bot ist der Orchestrator",
  "first.bot.done": "Gewählt: Der Tab spricht aus jedem Chat mit diesem Bot.",
  "first.bot.open": "Nicht gewählt: Der Tab folgt dem Bot, dessen Chat im Fokus ist. Wähle einen unter Einstellungen.",
  "first.bot.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.bot.go": "Bot wählen",
  "first.board.title": "Ein Kanban-Board ist vorhanden",
  "first.board.done": "Hermes meldet ein Board, auf das die Arbeit gehen kann.",
  "first.board.open": "Noch kein Board: einmal hermes kanban init (oder hermes kanban boards create <Name>) ausführen.",
  "first.board.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.agents.title": "Bots, die die Arbeit tun",
  "first.agents.done": "Hermes meldet Bots, denen Aufgaben zugewiesen werden können.",
  "first.agents.open": "Kein Bot gemeldet: einen mit hermes profile create <Name> anlegen.",
  "first.agents.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.autonomy.title": "Wie viel er selbst tun darf",
  "first.autonomy.done": "Von dir unter Einstellungen festgelegt.",
  "first.autonomy.open": "Noch das eingebaute Manuell: Jeder Start braucht deinen Klick. Unter Einstellungen änderbar, wenn du mehr willst.",
  "first.autonomy.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.autonomy.go": "Einstellungen öffnen",
  "first.project.title": "Dein erstes Projekt",
  "first.project.done": "Ein Projekt existiert.",
  "first.project.open": "Gib ihm einen Namen und beschreibe in ein, zwei Sätzen, was gebaut werden soll.",
  "first.project.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.project.go": "Projekt anlegen",
  "first.plan.title": "Ein Plan dafür",
  "first.plan.done": "Ein Plan existiert — wähle ihn oben, um ihn zu sehen und zu starten.",
  "first.plan.open": "Drücke beim Projekt „Planen & bauen“, oder schalte vor dem Anlegen „Automatisch planen“ in den Einstellungen ein.",
  "first.plan.unknown": "Lässt sich beurteilen, sobald das Backend antwortet.",
  "first.plan.go": "Zu den Projekten",
  "replay.start": "Verlauf",
  "replay.stop": "Live-Ansicht",
  "replay.hint": "Die Knotenzustände durchgehen, wie das Ereignisprotokoll sie aufgezeichnet hat — nichts wird erneut ausgeführt",
  "replay.loading": "Das Ereignisprotokoll dieses Plans wird gelesen …",
  "replay.failed": "Das Ereignisprotokoll ließ sich nicht lesen: {error}",
  "replay.empty": "Für diesen Plan ist noch kein Wechsel eines Schritts aufgezeichnet — weder im Protokoll dieses Plugins noch auf dem Board.",
  "replay.back": "Einen Schritt zurück",
  "replay.forward": "Einen Schritt vor",
  "replay.play": "Abspielen",
  "replay.pause": "Anhalten",
  "replay.scrubber": "Position im Verlauf des Plans",
  "replay.step": "Schritt {n} von {of} · {time} · {type} → {node}: {state}",
  "replay.note": "Ein Rückblick auf das Aufgezeichnete — das Protokoll dieses Plugins und jeden Versuch, den das Board festgehalten hat (board.attempt.*); nichts wird erneut ausgeführt, und nichts Unaufgezeichnetes ergänzt.",
  "revisions.button": "Rev. {n} ▾",
  "revisions.hint": "Die Revisionen des Plans: warum jede gespeichert wurde, was sich geändert hat, welche bestehenden Karten sie betrifft",
  "revisions.title": "Revisionen dieses Plans ({total})",
  "revisions.rev": "Revision {n}",
  "revisions.nodes": "Knoten",
  "revisions.first": "Die erste Revision: der Plan, wie er zuerst gespeichert wurde.",
  "revisions.same": "Dieselben Knoten und Kanten wie die Revision davor.",
  "revisions.added": "+{count} ({names})",
  "revisions.removed": "−{count} ({names})",
  "revisions.changed": "geändert: {name} ({fields})",
  "revisions.edges": "Kanten +{added} / −{removed}",
  "revisions.impact": "Betrifft Knoten, die schon eine Karte haben: {list}. Eine Revision ändert nie eine Karte — sie bleibt, wie sie angelegt wurde.",
  "zoom.fullscreen": "Vollbild",
  "zoom.fullscreenExit": "Vollbild beenden",
  "zoom.fullscreenHint": "Nur den Plan zeigen, auf dem ganzen Bildschirm (Esc beendet)",
  "zoom.fullscreenExitHint": "Zurück ins Studio (Esc tut dasselbe)",
  "zoom.fullscreenUnavailable": "Dieses Fenster erlaubt kein Vollbild",
  "zoom.fullscreenFailed": "Vollbild wurde abgelehnt: {error}",
  "minimap.label": "Übersicht über den ganzen Plan; der Rahmen ist, was du siehst",
  "minimap.hint": "Klicken holt diesen Teil des Plans in den Blick",
  "settings.key.allowed_agents.label": "Erlaubte Agenten",
  "settings.key.allowed_agents.summary": "Welchen Bots von Hermes der Orchestrator Arbeit geben darf. Keiner angehakt: jedem Bot, den Hermes hat. Der Server prüft das überall, wo Arbeit einen Zuständigen bekommt — beim Speichern eines Plans, bei einer Agentenwahl, bei jeder neuen Karte — und das Briefing des Planers nennt die Liste.",
  "settings.agents.all": "jeder Bot",
  "settings.agents.one": "{name} erlauben",
  "settings.agents.unknown": "nicht unter den Bots, die Hermes gerade meldet",
  "settings.agents.noneRead": "Die Liste der Bots ließ sich gerade nicht lesen; die aktuelle Wahl bleibt.",
  "diag.title": "Diagnose",
  "diag.save": "Diagnose speichern",
  "diag.saveHint": "Eine Support-Datei speichern: Versionen, Größen, Prüfungen und die letzten Probleme — keine Pläne, Prompts oder Schlüssel",
  "diag.loading": "Diagnose wird gelesen …",
  "diag.what": "Was ein Supportfall braucht, gelesen von diesem Bot: Versionen, wie groß die Daten sind, jede Fähigkeitsprüfung und die letzten Probleme aus dem Ereignisprotokoll.",
  "diag.versions": "{plugin} · Schema {schema} · Hermes {hermes}",
  "diag.size": "{mb} MB in {dir}",
  "diag.probes": "Prüfungen: {ok} in Ordnung, {other} nicht",
  "diag.noProblems": "Kein Problem in den letzten 2000 Ereignissen.",
  "diag.noBackups": "Noch keine Sicherung — sie entsteht, wenn ein Update die Datenbank ändert, oder jetzt mit „Jetzt sichern“.",
  "diag.backups": "{count} Sicherung(en) aufbewahrt (vor Migrationen und auf Wunsch), die neueste: {newest} (in backups/ neben der Datenbank).",
  "diag.problems": "{count} Problem(e) in den letzten 2000 Ereignissen — die neuesten:",
  "diag.saved": "Als {file} angeboten.",
  "diag.note": "Nicht in der Datei: Pläne, Prompts, Aufgabentexte, Kommentare, Nutzdaten, Tickets und Schlüssel; dein Home-Ordner steht als ~. Der Grund eines Problems kann einen Plan oder eine Karte beim Titel nennen — lies ihn, bevor du die Datei teilst.",
  "emergency.button": "Notstopp",
  "emergency.resumeButton": "Nach dem Notstopp fortsetzen",
  "emergency.hint": "Alle offenen Pläne auf einmal anhalten — nur unsere nächsten Schritte; Hermes verteilt weiter, was bereit ist",
  "emergency.title": "Notstopp",
  "emergency.scope": "Das hält den Orchestrator davon ab, für alle offenen Pläne auf einmal Kanban-Arbeit anzulegen oder zu ändern. Es hält den Dispatcher von Hermes nicht davon ab, bereits bereite Karten zu starten, und laufende Worker beenden ihren aktuellen Schritt — um einen sofort zu stoppen, öffne seine Sitzung im Knoten-Inspektor und stoppe sie dort.",
  "emergency.ack.stop": "Das hält jetzt alle {count} offenen Pläne an. Bereite Karten und laufende Worker werden dadurch nicht gestoppt.",
  "emergency.ack.resume": "Das setzt die {count} Pläne fort, die der Notstopp angehalten hat, jeweils mit ihrem vorherigen Status; Pläne, die du selbst angehalten hast, bleiben angehalten.",
  "tab.graph": "Workflow",
  "tab.board": "Board & Import",
  "tab.agents": "Agenten",
  "tab.sessions": "Sitzungen",
  "tab.attention": "Needs Attention ({count})",
  "badge.backend.ok": "Backend erreichbar",
  "badge.backend.unreachable": "Backend nicht erreichbar",
  "badge.backend.mismatch": "Pane und Backend haben verschiedene Versionen",
  "badge.live": "live",
  "badge.stale": "veraltet",
  "badge.pending": "noch nicht gelesen",
  "badge.plain": "gelesen",
  "graph.workflows": "Workflows",
  "graph.graph": "Graph",
  "graph.events": "Live-Ereignisprotokoll",
  "graph.noWorkflow": "Noch kein Workflow — ohne Plan lässt sich kein Graph zeichnen.",
  "graph.selectWorkflow": "Workflow auswählen",
  "inspector.title": "Knoten-Inspektor",
  "step.attempt": "Versuch {n}",
  "step.assignment": "Zuweisung",
  "step.agent": "Bot: {agent}",
  "step.ranAs": "dieser Versuch lief als {profile}",
  "step.why": "Warum dieser Bot?",
  "why.none": "Dieser Schritt ist noch niemandem zugewiesen.",
  "why.fromPlan": "Der Plan nennt diesen Bot für den Schritt.",
  "why.chosenByPerson": "Von {who} für Revision {rev} gewählt.",
  "why.chosenByAgent": "Vom Agenten {who} für Revision {rev} gewählt.",
  "why.role": "Seine Rolle: {role}",
  "why.noRole": "Für ihn ist keine Rolle hinterlegt (Einstellungen ▸ Wofür jeder Bot da ist).",
  "why.allowed": "Er steht auf der Liste erlaubter Bots.",
  "why.notAllowed": "Er steht nicht auf der Liste erlaubter Bots ({list}): Für ihn wird keine Karte angelegt.",
  "step.purpose": "Wofür dieser Schritt da ist",
  "step.result": "Soll hinterlassen: {result}",
  "step.activity": "Live-Aktivität",
  "step.callNow": "{name} … (läuft)",
  "step.noLiveCalls": "Gerade ruft kein Worker Werkzeuge auf (letzter Lauf: {status}).",
  "step.noRunYet": "Die Karte existiert; noch hat sie kein Worker übernommen.",
  "step.noCard": "Noch keine Karte: Dieser Schritt wurde nicht gestartet.",
  "step.openLive": "Live-Sitzung öffnen",
  "step.openNoSession": "Das Board nennt für diesen Schritt noch keine Worker-Sitzung.",
  "step.instruct": "Anweisung senden",
  "step.instructHint": "Einen Kommentar auf die Karte dieses Schritts schreiben; sein Worker liest ihn",
  "step.instructNoCard": "Bis der Schritt gestartet ist, gibt es keine Karte, auf die man schreiben kann.",
  "step.instructPlaceholder": "Was soll der Worker tun oder wissen?",
  "step.instructEmpty": "Zuerst die Anweisung schreiben.",
  "step.instructAck": "Dein Text kommt als Kommentar an Karte {task}, wo {agent} ihn beim nächsten Durchgang liest; der Schritt wird dadurch weder angehalten noch neu gestartet.",
  "step.details": "Technische Details",
  "inspector.noNode": "Kein Knoten ausgewählt. Im Graphen auf einen Knoten klicken.",
  "inspector.assignee": "Zugewiesen an",
  "inspector.status": "Status",
  "inspector.lease": "Lease",
  "inspector.dependencies": "Abhängigkeiten",
  "inspector.nextStep": "Nächster Schritt",
  "board.title": "Kanban-Board (nur lesend)",
  "board.importPreview": "Import-Vorschau",
  "board.empty": "Auf diesem Host ist kein Kanban-Board lesbar.",
  "agents.title": "Agenten-Registry",
  "agents.count": "{count} Agenten",
  "agents.empty": "Für diesen Orchestrator ist noch kein Agent eingerichtet.",
  "sessions.live": "Aktive Sitzungen — Host session.active_list",
  "sessions.stored": "Gespeicherte Sitzungen — Host session.list",
  "sessions.seen": "Sitzungen aus unserem eigenen Protokoll",
  "sessions.rows": "{count} Zeilen",
  "sessions.empty": "Es wurde noch keine Sitzung beobachtet.",
  "attention.title": "Needs Attention",
  "attention.empty": "Derzeit braucht nichts eine Person.",
  "attention.open": "Offen",
  "attention.resolved": "Erledigt",
  "attention.reply": "Antworten",
  "attention.sendReply": "Antwort senden",
  "attention.limits": "Was diese Liste nicht aussagen kann",
  "control.pause": "Pausieren",
  "control.resume": "Fortsetzen",
  "control.paused": "pausiert",
  "control.running": "läuft",
  "control.ack": "Ich habe gelesen, was das bewirkt",
  "control.cancel": "Abbrechen",
  "control.noWorkflow": "Kein Workflow gewählt — Pause gilt pro Workflow.",
  "state.loading": "Wird geladen…",
  "state.empty": "Nichts anzuzeigen.",
  "state.error": "Lesen fehlgeschlagen — {error}",
  "state.noSelection": "Nichts ausgewählt.",
  "state.retry": "Erneut versuchen",
  "host.title": "Umgebung",
  "host.viewport": "Fenster",
  "host.statusbar": "Statusleiste",
  "policy.title": "Autonomie",
  "policy.current": "geltende Autonomie (neu gelesen): {mode}",
  "policy.noWorkflow": "kein Workflow gewählt — Autonomie gilt pro Workflow",
  "policy.noChange": "zuerst den Modus oder eine Grenze ändern; das bereits Geltende zu senden schriebe nur eine Audit-Zeile",
  "policy.send": "Übernehmen",
  "policy.ack": "Damit ändert sich, was {plugin} ohne erneute Nachfrage tun darf: von „{from}“ zu „{to}“. Es erweitert keine Rechte, die Hermes selbst verweigert, und niemals darf ein Agent seine eigene Autonomie erhöhen.",
  "policy.mode.manual": "Manuell — vor jedem Schritt fragen",
  "policy.mode.assisted": "Assistiert — handeln und melden, damit ich widersprechen kann",
  "policy.mode.autonomous": "Autonom — innerhalb der obigen Grenzen handeln",
  "policy.mode.unattended": "Unbeaufsichtigt — nur der geplante Advisor, keine Änderungen",
  "policy.mode.short.manual": "Manuell",
  "policy.mode.short.assisted": "Assistiert",
  "policy.mode.short.autonomous": "Autonom",
  "policy.mode.short.unattended": "Unbeaufsichtigt",
  "limit.max_parallel_tasks.label": "Karten gleichzeitig",
  "limit.max_parallel_tasks.hint": "Wie viele Karten des Plans gleichzeitig laufen dürfen; ein Start legt nicht mehr an",
  "limit.max_agents.label": "Bots gleichzeitig",
  "limit.max_agents.hint": "Wie viele Bots gleichzeitig an diesem Plan arbeiten dürfen",
  "limit.max_fan_out.label": "Zweige pro Verzweigung",
  "limit.max_fan_out.hint": "Wie viele Schritte eine Verzweigung nebeneinander starten darf",
  "limit.max_nodes.label": "Schritte im Plan",
  "limit.max_nodes.hint": "Der größte Plan, den dieser Workflow haben darf",
  "limit.max_automatic_retries.label": "Automatische Wiederholungen pro Schritt",
  "limit.max_automatic_retries.hint": "Die Obergrenze für die Erlaubnis eines Schritts; 0 heißt: ohne Person wird nichts wiederholt",
  "limit.max_automatic_recoveries_per_workflow.label": "Automatische Wiederherstellungen pro Plan",
  "limit.max_automatic_recoveries_per_workflow.hint": "Danach geht jedes weitere Problem an Needs Attention",
  "limit.blocked_attention_window_s.label": "Sekunden blockiert bis zum Eintrag",
  "limit.blocked_attention_window_s.hint": "Wie lange eine Karte blockiert sein darf, bevor daraus ein Needs-Attention-Eintrag wird",
  "policy.limitInvalid": "Nur ganze Zahlen innerhalb der Grenzen: {limits}",
  "policy.ackLimits": "Außerdem ändert sich: {limits}.",
  "head.mode": "Modus: {mode}",
  "head.attention": "{count} brauchen Aufmerksamkeit",
  "head.attentionOne": "1 braucht Aufmerksamkeit",
  "head.attentionHint": "Needs Attention für diesen Plan öffnen",
  "create.new": "Neuer Workflow",
  "create.cancel": "Abbrechen",
  "create.key": "Schlüssel (eindeutig, um den Workflow wiederzufinden)",
  "create.title": "Titel (optional)",
  "create.graph": "Plan als JSON — Knoten und Kanten",
  "create.noKey": "ein Schlüssel ist nötig: über ihn wird der Workflow wiedergefunden",
  "create.send": "Plan speichern",
  "create.ack": "Das legt einen Plan in der Datenbank dieses Plugins ab. Es entsteht keine Kanban-Aufgabe, kein Agent startet und kein Repository wird berührt — Aufgaben anzulegen ist ein eigener, separat bestätigter Schritt.",
  "create.invalid": "Der Plan wurde nicht gesendet: {error}",
  "create.none": "In der Datenbank dieses Plugins existiert noch kein Workflow. Nichts hier ist vorgetäuscht: Graph, Inspektor und Validierungsbericht bleiben leer, bis eine Revision gespeichert ist.",
  "create.close": "Schließen",
  "import.send": "Dieses Board als Plan übernehmen",
  "import.ack": "Das übernimmt das Board, das du gerade siehst, als Workflow dieses Plugins. Es liest dieses Board nur lesend und schreibt ausschließlich eigene Zeilen — es legt keine Kanban-Aufgabe an, ändert keine und weist keine zu, und es startet nichts.",
  "import.blocked": "die Vorschau hat Validierungsfehler; ein Import würde einen Plan speichern, der nicht starten kann: Board korrigieren oder ein anderes wählen",
  "assign.title": "Bot zuweisen",
  "assign.send": "Zuweisen",
  "assign.ack": "Das hält „{agent}“ als Agenten für Knoten „{node}“ fest. Es schreibt nur eine eigene Zeile — keine Kanban-Aufgabe entsteht, nichts startet und keine Berechtigung wird erteilt.",
  "assign.pick": "wähle oben ein Profil: der Backend zählt diese Auswahl als Nutzerentscheidung, ohne sie gibt es keinen Beleg für eine Wahl",
  "assign.bound": "dieser Knoten ist bereits an eine Kanban-Aufgabe gebunden; Hermes hat kein Re-Assign, die Zuweisung wurde beim Anlegen festgelegt",
  "assign.same": "das ist bereits der Assignee dieses Knotens",
  "assign.noOptions": "es wurde keine Assignee-Option gelesen: /agents hat noch nicht geantwortet oder dieser Host hat keine Profile",
  "project.title": "Projekte",
  "project.none": "Noch kein Projekt. Ein Projekt ist deine Ablage: es hält Pläne, und es zu löschen löscht keinen davon.",
  "project.new": "Neues Projekt",
  "project.more": "Mehr …",
  "project.moreFor": "Weitere Aktionen für „{name}“",
  "project.export": "Exportieren",
  "project.exportHint": "Dieses Projekt als Datei sichern: seine Pläne mit allen Revisionen und seine Einstellungen — keine Kanban-Karten, keine Autonomie",
  "project.exported": "Als {file} angeboten — die Pläne mit allen Revisionen; keine Kanban-Bindungen, keine Autonomie.",
  "project.exportFailed": "Export fehlgeschlagen: {error}",
  "project.duplicate": "Duplizieren",
  "project.copyName": "{name} (Kopie)",
  "project.ack.duplicate": "Das legt ein neues Projekt „{to}“ mit Kopien der {count} Plan/Pläne von „{name}“ an; die Kopien beginnen als Entwürfe im Modus Manuell, ohne Kanban-Karten.",
  "project.import": "Importieren",
  "project.importPick": "Ein Projekt aus einer Exportdatei importieren",
  "project.importPreview": "{plans} Plan/Pläne mit {revisions} Revision(en) aus {file}",
  "project.importLeavesOut": "Was eine Datei nie mitbringt: Kanban-Karten (ein importierter Plan beginnt ungebunden), Autonomie (jeder Plan beginnt im Modus Manuell), Ereignisse, Needs-Attention-Einträge und Planungsläufe.",
  "project.importInvalid": "Diese Datei kann nicht importiert werden: {reason}",
  "project.ack.import": "Das legt das Projekt „{to}“ mit {plans} Plan/Plänen aus dieser Datei an; sie beginnen als Entwürfe im Modus Manuell, ohne Kanban-Karten.",
  "project.importClose": "Schließen",
  "project.search": "Projekte durchsuchen",
  "project.searchPlaceholder": "Nach Name, Ziel oder ID suchen",
  "project.searchCount": "{shown} von {total}",
  "project.searchNone": "Kein Projekt passt zu „{query}“.",
  "project.name": "Name",
  "project.goal": "Was soll gebaut werden? (ein, zwei Sätze genügen; der Planer liest das)",
  "project.ack.createAndPlan": "Das legt ein Projekt in der Datenbank dieses Plugins an und startet — weil „Automatisch planen“ in den Einstellungen an ist — sofort eine Hermes-Agentensitzung, die es mit deinem Modell plant, was Tokens kosten kann.",
  "skew.backendBehind": "Aktualisiert, aber noch nicht aktiv: dieses Pane ist v{pane}, das Gateway führt noch Backend v{backend} aus. Gateway neu starten (`hermes gateway restart`) und diesen Tab neu laden; bis dahin ist alles, was neuer als v{backend} ist — Einstellungen, Planung, Projektfortschritt — nicht verfügbar oder wird als unbekannt angezeigt.",
  "skew.paneBehind": "Dieses Pane (v{pane}) ist älter als das Backend im Gateway (v{backend}). Diesen Tab neu laden, damit die App das installierte Pane übernimmt.",
  "scope.profile": "Profil: {profile}",
  "scope.profileHint": "Der Orchestrator folgt dem Chat im Fokus: Alles, was er liest, schreibt und startet — Projekte, Pläne, Planungsagenten — gehört zu diesem Profil. Für ein anderes Profil einen Chat dieses Profils fokussieren.",
  "badge.backend.notHere": "in diesem Profil nicht eingerichtet",
  "notHere.title": "Im Profil „{profile}“ nicht eingerichtet",
  "notHere.body": "Diese Ansicht gehört zu Hermes Desktop und erscheint in jedem Profil. Der Orchestrator selbst — seine Daten, seine Werkzeuge, sein Backend — wird aber pro Profil eingerichtet. Der Chat im Fokus gehört zum Profil „{profile}“, und dort antwortet kein Orchestrator-Backend: Es ist in diesem Profil nicht installiert oder nicht aktiviert. Deshalb wird hier nichts gelesen, und nichts kann versehentlich in ein anderes Profil geschrieben werden.",
  "notHere.switch": "Entweder einen Chat eines Profils fokussieren, in dem er eingerichtet ist — die Ansicht folgt sofort —",
  "notHere.install": "Zum Einrichten in „{profile}“ diese zwei Zeilen im Ordner des Plugins ausführen und das Gateway einmal neu starten:",
  "progress.unknown": "Fortschritt unbekannt: das Backend im Gateway meldet ihn noch nicht (siehe Hinweis oben).",
  "control.pauseNoWorkflow": "Pause: kein Workflow ausgewählt",
  "control.statusReread": "Workflow-Status (neu gelesen): {status}",
  "control.alreadyPaused": "dieser Workflow ist bereits pausiert",
  "control.alreadyRunning": "dieser Workflow ist nicht pausiert",
  "confirm.sending": "wird gesendet…",
  "emergency.do.stop": "Alle Pläne anhalten",
  "emergency.do.resume": "Angehaltene Pläne fortsetzen",
  "advisor.job.create": "Geplante Prüfung anlegen",
  "project.importDo": "Projekt importieren",
  "project.createDo": "Projekt anlegen",
  "project.createAndPlanDo": "Anlegen und planen",
  "project.confirm.archive": "„{name}“ archivieren?",
  "project.confirm.restore": "„{name}“ wieder in die Liste holen?",
  "project.confirm.delete": "Das Projekt „{name}“ löschen?",
  "settings.resetDo": "Zurücksetzen",
  "verdict.save": "Urteil speichern",
  "task.createDo": "Karte anlegen",
  "handoff.do.comment": "Kommentar senden",
  "handoff.do.link": "Karten verknüpfen",
  "handoff.do.review": "Zur Prüfung geben",
  "handoff.do.unblock": "Freigeben",
  "pause.effect.pause": "Der Orchestrator legt für „{name}“ keine Kanban-Arbeit mehr an und ändert keine. Hermes’ Dispatcher wird NICHT angehalten: Karten, die schon bereit sind, gehen weiter an Worker.",
  "pause.effect.resume": "Der Orchestrator darf für „{name}“ wieder Kanban-Arbeit anlegen und ändern. Der Status geht zurück auf „läuft“ (oder „validiert“, wenn es keine Revision gibt); er rät nicht, welcher Status vor der Pause galt — das Board ist die Wahrheit über die Arbeit.",
  "retry.do": "Erneut versuchen",
  "attention.replyDo": "Antwort senden",
  "template.confirmDelete": "Die Vorlage „{name}“ löschen?",
  "confirm.delete": "Löschen",
  "template.saveDo": "Vorlage speichern",
  "confirm.title": "{action}?",
  "confirm.cancel": "Abbrechen",
  "view.label": "Ansicht",
  "view.hint": "Einfach zeigt, was du zum Planen und Verfolgen der Arbeit brauchst; Experte zeigt zusätzlich Versionen, das Ereignisprotokoll, Revisions-Hashes, den Board-Import, Sitzungen und den JSON-Editor.",
  "view.simple": "Einfach",
  "view.expert": "Experte",
  "task.section": "Karte für diesen Schritt anlegen",
  "handoff.section": "Mit der Karte arbeiten",
  "log.pause": "Anhalten",
  "log.pauseHint": "Keine neuen Ereignisse mehr lesen, bis wieder live geschaltet wird",
  "log.resume": "Live schalten",
  "log.resumeHint": "Neue Ereignisse wieder lesen",
  "status.readFailed": "Status konnte nicht gelesen werden — {error}",
  "pane.intro": "Arbeit planen und verfolgen, die mehrere Agenten gemeinsam erledigen. Ein Projekt enthält Pläne; ein Plan ist ein Workflow-Graph, dessen Schritte zu Kanban-Karten werden. Bevor etwas geschrieben wird — ein Projekt oder eine Karte, eine Übergabe, eine Antwort, eine Pause, ein Fortsetzen, ein Abschluss, eine Einstellung, ein Planungs-Agent — sagt ein kleines Fenster, was passiert, und wartet auf dein OK. Nichts wird hinter deinem Rücken gestartet: wann eine Karte läuft, entscheidet der Dispatcher von Hermes. Die Expertenansicht (oben rechts) zeigt, woher jede Ansicht liest.",
  "row.transport": "Übertragung",
  "row.policy": "Richtlinie",
  "row.tasks": "Aufgabe(n)",
  "row.kanban": "Kanban",
  "row.contentHash": "Inhalts-Hash",
  "row.board": "Board",
  "row.bindings": "Bindungen",
  "row.projectionRows": "Projektionszeilen",
  "row.id": "ID",
  "row.type": "Typ",
  "row.assignee": "zuständig",
  "row.retries": "Wiederholungen",
  "row.prompt": "Prompt",
  "row.boundTask": "gebundene Aufgabe",
  "row.derivedState": "abgeleiteter Zustand",
  "row.kanbanStatus": "Kanban-Status",
  "row.lease": "Lease",
  "row.basis": "Grundlage",
  "row.seenAt": "gesehen um",
  "row.targetTask": "Zielaufgabe",
  "row.focusedSession": "fokussierte Sitzung",
  "row.focusedProfile": "fokussiertes Profil",
  "row.activeSession": "aktive Sitzung",
  "row.gatewaySocket": "Gateway-Socket",
  "row.busy": "beschäftigt",
  "row.profile": "Profil",
  "row.model": "Modell",
  "row.cwd": "Arbeitsverzeichnis",
  "row.viewport": "Ansichtsgröße",
  "row.workflow": "Workflow",
  "row.nodeTask": "Knoten / Aufgabe",
  "row.problem": "Problem",
  "row.observedCause": "beobachtete Ursache",
  "row.tried": "versucht",
  "row.options": "Optionen",
  "row.recommendation": "Empfehlung",
  "row.waiting": "wartet darauf",
  "row.afterAnswer": "nach deiner Antwort",
  "value.noStepWaits": "kein Schritt des Plans ist genannt",
  "after.reply_resumes": "deine Antwort geht als Kommentar auf seine Karte an den Worker; er kann weitermachen",
  "after.retry_or_change": "den Schritt erneut versuchen oder Schritt bzw. Bot ändern",
  "after.unblock_or_change": "die Karte wartet auf dem Board: dort entsperren oder den Plan ändern",
  "after.fix_plan": "nichts lief: eine korrigierte Planrevision speichern",
  "after.recreate": "die Karte des Schritts neu anlegen oder vom Board importieren",
  "after.check_board": "das Board ansehen, dann den Plan abgleichen",
  "after.decide": "eine Person entscheidet; nichts folgt von selbst",
  "row.modeContext": "Modus-Kontext",
  "row.created": "erstellt",
  "row.taskNow": "Aufgabe jetzt",
  "row.pauseMeans": "Pause bedeutet",
  "row.replyDoor": "Antwortweg",
  "col.node": "Knoten",
  "col.rule": "Regel",
  "col.finding": "Befund",
  "col.taskCreated": "erstellte Aufgabe",
  "col.assignee": "zuständig",
  "col.status": "Status",
  "col.type": "Typ",
  "col.nodeTask": "Knoten / Aufgabe",
  "col.source": "Quelle",
  "col.at": "Zeit",
  "col.agent": "Agent",
  "col.profile": "Profil",
  "col.onBoard": "auf dem Board",
  "col.gateway": "Gateway",
  "col.model": "Modell",
  "col.skills": "Skills",
  "col.task": "Aufgabe",
  "col.lease": "Lease",
  "col.fails": "Fehlschläge",
  "col.session": "Sitzung",
  "col.messages": "Nachr.",
  "col.lastActive": "zuletzt aktiv",
  "col.title": "Titel",
  "col.started": "gestartet",
  "col.host": "Host",
  "col.events": "Ereignisse",
  "col.last": "zuletzt",
  "value.yes": "ja",
  "value.no": "nein",
  "value.unknown": "unbekannt",
  "value.untitled": "(ohne Titel)",
  "value.notBound": "— (nicht gebunden)",
  "value.policyDefault": "Standard der Richtlinie",
  "value.noBinding": "— (keine Bindung)",
  "value.neverObserved": "— (nie beobachtet)",
  "value.noneFocused": "— (keine fokussiert)",
  "value.freshDraft": "— (neuer Entwurf)",
  "value.detached": "— (keins)",
  "value.narrow": "schmal",
  "value.nothingObserved": "— (keine Beobachtung erfasst)",
  "value.nothingRecorded": "— (nichts erfasst)",
  "value.noneOffered": "— (keine angeboten)",
  "call.noReply": "Es kam keine Antwort, daher kann diese Seite nicht sagen, ob etwas geschrieben wurde. Unten wird nichts behauptet; neu laden und den Zustand selbst lesen. Erneutes Drücken ist sicher — {handoff} und {create} beantworten eine Wiederholung mit „bereits ausgeführt“ —, aber das ist eine Zusage des Backends, kein Beleg aus diesem Pane.",
  "call.limitBreached": "Grenze überschritten: {limit}",
  "call.dismiss": "Antwort ausblenden",
  "call.details": "Details",
  "call.lessDetails": "Weniger Details",
  "call.dismissNote": "blendet nur diese Antwort aus — es wird nichts erneut gesendet und nichts am Geschehenen geändert",
  "graph.validationHead": "Prüfung der gespeicherten Revision",
  "graph.gapNoProjection": "keine Projektionszeilen: der Zustand dieser Knoten wurde für diesen Workflow noch nie beobachtet",
  "log.empty": "Keine Ereignisse seit Cursor {cursor}. Dieses Protokoll ist unsere eigene, nur anwachsende Tabelle — ein leeres Ende heißt, dass nichts passiert ist, nicht, dass die Anzeige defekt ist.",
  "log.window": "Angezeigt werden die letzten {shown} Zeilen eines Fensters von {window}. Der Cursor ist eine Position im Protokoll, kein Zeitstempel.",
  "agents.sources": "Profile stammen aus {source}; die Anwesenheit auf dem Board aus den Zuständigen, die auf Aufgaben vorkommen. Verteilter Modus: {distributed}.",
  "agents.default": "Standard",
  "agents.seenOnTasks": "auf Aufgaben gesehen",
  "agents.neverAssigned": "nie zugewiesen",
  "agents.gatewayRunning": "läuft",
  "agents.gatewayStopped": "gestoppt",
  "board.importPreviewTitle": "Importvorschau — was aus diesen Aufgaben würde",
  "board.previewNodes": "{count} Knoten",
  "board.previewFindings": "{errors} Fehler · {warnings} Warnungen",
  "inspector.relatedEvents": "Letzte Ereignisse zu diesem Knoten",
  "inspector.nothingSelected": "Nichts ausgewählt. Der Inspektor zeigt nur, was die gespeicherte Revision und die Projektion tatsächlich enthalten — ein Knoten ohne Bindung und ohne Projektionszeile sagt das, statt zu raten.",
  "task.notTaskNode": "{type} ist kein Aufgabenknoten (das sind task, review und recovery), daher wird dieser Knoten nie zu einer Kanban-Aufgabe.",
  "task.alreadyBound": "Dieser Knoten ist bereits an Aufgabe {task} gebunden, daher gibt es nichts anzulegen.",
  "task.agentsLoading": "Die Agentenliste ist noch nicht geladen, daher gibt es niemanden zur Auswahl. Bis sie da ist, wird nichts gesendet — ein erfundener Name würde abgelehnt.",
  "task.noAgents": "Die Agentenliste enthält keine Profile und keine auf dem Board gesehenen Zuständigen, daher gibt es niemanden zur Auswahl. Eine Aufgabe ohne Zuständigen wird nie angelegt.",
  "task.pickAssignee": "Wähle oben ein Profil. Diese Wahl ist die Entscheidung einer Person, die die Richtlinie verlangt; ohne sie wird die Aufgabe nicht angelegt.",
  "task.createBlurb": "Legt eine Kanban-Aufgabe auf dem Board an, an das dieser Workflow gebunden ist ({workflow}). Hermes kann Aufgaben nicht neu zuweisen, daher steht die hier gewählte Person ab dem Anlegen fest.",
  "task.assigneeFromList": "Zuständig (aus der Agentenliste)",
  "task.assigneeLoading": "Zuständig (Agentenliste noch nicht geladen)",
  "task.createAck": "Das legt eine echte Kanban-Aufgabe auf dem Board für den Knoten „{node}“ an, zugewiesen an {assignee} — fest ab dem Anlegen, weil Hermes nicht neu zuweisen kann. Der Dispatcher von Hermes, nicht dieses Plugin, entscheidet, wann sie läuft.",
  "handoff.kind.comment": "Kommentar",
  "handoff.kind.link": "verknüpfen",
  "handoff.kind.review": "Review",
  "handoff.kind.unblock": "entsperren",
  "handoff.blurb.comment": "Schreibt einen Kommentar an die gebundene Aufgabe. Der Host entscheidet, welcher Worker ihn sieht; dieses Plugin weckt keine Sitzung.",
  "handoff.blurb.link": "Fügt nachträglich eine Abhängigkeit Eltern→Kind hinzu. Sie gibt Arbeit in einer Reihenfolge frei; sie startet nichts.",
  "handoff.blurb.review": "Verschiebt die Aufgabe ins Review. Wenn du einen Reviewer nennst, weist der Host die Aufgabe ihm zu — die Zuweisung des Hosts, nicht unsere.",
  "handoff.blurb.unblock": "Der einzige vorgesehene Weg aus „blockiert“. Er ändert den Zustand der Aufgabe auf dem Board; wann sie läuft, entscheidet weiterhin der Dispatcher.",
  "handoff.controlNode": "{type} ist ein Steuerknoten; Übergaben schreiben an eine Kanban-Aufgabe, und nur task-, review- und recovery-Knoten haben eine.",
  "handoff.noTask": "An diesen Knoten ist keine Kanban-Aufgabe gebunden, daher gibt es nichts zu übergeben. Lege die Aufgabe zuerst an oder importiere das Board, das sie schon hat.",
  "handoff.emptyComment": "Ein Kommentar braucht Text — ein leerer Kommentar wird abgelehnt statt leer gepostet.",
  "handoff.noSummary": "Eine Review-Anfrage braucht eine Zusammenfassung des Erledigten; ohne sie wird nichts gesendet.",
  "handoff.noParent": "Eine Verknüpfung braucht eine Elternaufgabe dieses Workflows. Diese Revision verzeichnet keine eingehende Kante von einem Knoten mit Kanban-Aufgabe, daher wäre jede Elternaufgabe geraten — es wird nichts angeboten.",
  "handoff.pickParent": "Wähle, unter welche verzeichnete Elternaufgabe dieser Knoten gehängt wird; die Liste enthält die Kanten der Revision, die Wahl besteht also zwischen echten Abhängigkeiten.",
  "handoff.bodyLabel": "Text — wird wörtlich als Kommentar an die Aufgabe gepostet",
  "handoff.summaryLabel": "Zusammenfassung — was erledigt wurde (für eine Review-Anfrage nötig)",
  "handoff.reviewerLabel": "Reviewer (optional, aus der Agentenliste)",
  "handoff.parentLabel": "Elternaufgabe (eingehende Kanten dieses Knotens in Revision {revision})",
  "handoff.unboundParents": "Dieser Knoten hat eingehende Kanten von {nodes}, aber keiner dieser Knoten ist an eine Kanban-Aufgabe dieses Workflows gebunden, daher gibt es nichts zu verknüpfen. Lege die Elternaufgabe zuerst an oder importiere sie.",
  "handoff.targetFallback": "die an {node} gebundene Aufgabe",
  "handoff.ack.comment": "Der Text oben kommt als Kommentar an Kanban-Aufgabe {target} — sichtbar für alle, die diese Aufgabe lesen, und von hier aus nicht zurückzunehmen.",
  "handoff.ack.link": "Das verknüpft Kanban-Aufgabe {parent} als ELTERNAUFGABE von {target}, sodass das Board {target} zurückhält, bis sie erledigt ist — eine Abhängigkeit, auf die andere Arbeit nun wartet.",
  "handoff.ack.review": "Das verschiebt Kanban-Aufgabe {target} ins Review — ein Schreibvorgang, den ein anderes Profil sehen kann.",
  "handoff.ack.reviewTo": "Das verschiebt Kanban-Aufgabe {target} ins Review und weist sie {reviewer} zu — ein Schreibvorgang, den ein anderes Profil sehen kann.",
  "handoff.ack.unblock": "Das entsperrt Kanban-Aufgabe {target} auf dem Board und gibt sie damit für den Dispatcher von Hermes frei.",
  "sessions.focusedMark": "(fokussiert)",
  "sessions.thisMark": "(diese)",
  "sessions.ids": "{count} Sitzungs-IDs",
  "sessions.noIds": "Noch kein Ereignis in unserem Protokoll trägt eine Sitzungs-ID. Ein Ereignis ohne sie belegt keine Sitzung, und dieses Pane leitet keine ab.",
  "attention.replyLabel": "Antwort auf Eintrag #{id} — wird als Kommentar an Aufgabe {task} gepostet",
  "attention.replyEmpty": "Die Antwort ist leer — sie würde abgelehnt und der Eintrag bliebe offen, daher wird nichts angeboten.",
  "row.question": "Frage",
  "attention.questionsBadge": "{count} fragen",
  "question.title": "Ein Worker fragt · {step}",
  "question.onCard": "Die Frage steht auf Karte {task} — ihr Worker lief in einem Bot ohne dieses Plugin, deshalb hat nur die Karte den Wortlaut.",
  "question.answerLabel": "Deine Antwort — geht an Karte {task}",
  "question.ack": "Deine Antwort kommt als Kommentar auf Karte {task} und die Karte läuft weiter, sodass {agent} sie liest und weitermacht.",
  "attention.replyAckContinue": "Deine Antwort kommt als Kommentar auf Karte {task} und die Karte läuft weiter — bis dahin wartet sie auf eine Person (Eintrag #{id}).",
  "next.question": "{step} fragt dich etwas — antworte unter Needs Attention",
  "notify.question": "Ein Worker fragt dich etwas",
  "notify.questionOnCard": "die Frage steht auf der Karte",
  "attention.replyAck": "Der Text oben kommt als Kommentar an Kanban-Aufgabe {task}, und Eintrag #{id} wird als erledigt markiert. Der Host — nicht dieses Plugin — entscheidet, welcher Worker den Kommentar liest, und er erscheint unter der Identität des Hosts.",
  "attention.filter.open": "offen",
  "attention.filter.resolved": "erledigt",
  "attention.filter.dismissed": "verworfen",
  "attention.filter.all": "alle",
  "attention.workflowValue": "{title} · Board {board} · Status {status}",
  "attention.taskNowValue": "Status {status} · Sitzung {session}",
  "attention.taskGone": "Die Kanban-Aufgabe dieses Eintrags gibt es nicht mehr — {note}",
  "attention.noReplyBox": "Kein Antwortfeld: {note}",
  "attention.notOpen": "Dieser Eintrag ist {state}, daher wird keine Antwort angeboten — der Filter zeigt ihn als Verlauf.",
  "project.namePlaceholder": "Versionshinweise",
  "project.goalPlaceholder": "Versionshinweise für 0.5 aus dem Changelog schreiben",
  "define.titlePlaceholder": "Versionshinweis-Bot",
  "graphCanvas.empty": "Noch kein Graph vorhanden — für diesen Workflow wurde noch nichts projiziert.",
  "graphCanvas.aria": "Workflow-Graph, {count} Knoten",
  "graphCanvas.lease": "Lease {lease}",
  "graphCanvas.type": "Typ {type}",
  "graphCanvas.state": "Zustand {state}",
  "node.state.planned": "geplant",
  "node.state.ready": "bereit",
  "node.state.running": "läuft",
  "node.state.blocked": "blockiert",
  "node.state.review": "im Review",
  "node.state.done": "erledigt",
  "node.state.failed": "fehlgeschlagen",
  "node.state.cancelled": "abgebrochen",
  "node.state.unknown": "unbekannt",
  "node.state.not_started": "nicht begonnen",
  "node.toolcall": "Tool-Aufruf: {tool}",
  "node.blocked.needs_input": "wartet auf eine Antwort",
  "node.blocked.dependency": "wartet auf einen anderen Schritt",
  "node.blocked.capability": "braucht einen anderen Bot oder ein Werkzeug",
  "node.blocked.transient": "durch ein vorübergehendes Problem angehalten",
  "node.blocked.stopped": "nach Fehlversuchen angehalten",
  "node.blocked.failed": "Hermes hat nach Fehlschlägen aufgegeben",
  "node.blocked.other": "blockiert",
  "lifecycle.draft": "Entwurf",
  "lifecycle.validated": "geprüft",
  "lifecycle.running": "läuft",
  "lifecycle.waiting": "wartet",
  "lifecycle.blocked": "blockiert",
  "lifecycle.paused": "pausiert",
  "lifecycle.reviewing": "wartet auf Abnahme",
  "lifecycle.completed": "abgeschlossen",
  "lifecycle.failed": "fehlgeschlagen",
  "lifecycle.abandoned": "aufgegeben",
  "canvas.root.subtitle": "Planung & Orchestrierung · {state}",
  "canvas.root.unknown": "Orchestrator",
  "graphCanvas.selected": "ausgewählt",
  "studio.readyToComplete": "Alle Aufgaben sind laut Board erledigt. „Abschließen“ schließt den Workflow — das passiert nicht von selbst.",
  "studio.resizeLeft": "Breite der Inspektor-Spalte — ziehen oder ← →; Doppelklick oder Enter setzt zurück",
  "studio.resizeRight": "Breite der Plan-Spalte — ziehen oder ← →; Doppelklick oder Enter setzt zurück",
  "notify.one": "Der Orchestrator braucht dich",
  "notify.many": "Der Orchestrator braucht dich ({count} neue Punkte)",
  "zoom.group": "Größe der Zeichenfläche",
  "zoom.out": "Verkleinern",
  "zoom.in": "Vergrößern",
  "zoom.fit": "Einpassen",
  "zoom.fitHint": "Den Plan an die Spalte anpassen — nie kleiner als lesbar; ein breiterer Plan scrollt",
  "graphCanvas.agent": "Agent {agent}",
  "worker.node.running": "läuft {for} · Puls vor {beat}",
  "worker.node.runningStep": "läuft {for} · {step}",
  "worker.node.claimed": "übernommen · Worker startet",
  "worker.node.quiet": "seit {quiet} kein Puls",
  "worker.node.ended": "{outcome} · vor {ago}",
  "dry.title": "Was würde passieren? — Probelauf",
  "dry.intro": "Zeigt, was ein Start dieses Plans bewirken würde — welche Aufgaben entstehen, in welcher Reihenfolge, für wen, was dein Klick klärt, wo sich Arbeit staut und was schiefgehen kann — ohne etwas anzulegen und ohne ein Modell aufzurufen.",
  "dry.run": "Probelauf anzeigen",
  "dry.rerun": "Erneut berechnen",
  "dry.loading": "Wird berechnet…",
  "dry.failed": "Der Probelauf konnte nicht berechnet werden: {error}",
  "dry.noWrites": "Ein Probelauf schreibt nichts, legt keine Aufgabe an und ruft kein Modell auf.",
  "dry.possible": "ein Start würde funktionieren",
  "dry.blocked": "ein Start würde noch nicht funktionieren",
  "dry.blocker.paused": "der Workflow ist angehalten",
  "dry.blocker.no_board": "es ließ sich kein Kanban-Board bestimmen",
  "dry.blocker.policy": "die Autonomie-Richtlinie lehnt selbst einen bestätigten Klick ab",
  "dry.blocker.nothing_to_create": "jede Aufgabe existiert schon oder hat niemanden, der sie erledigt",
  "dry.blocker.cards_at_once": "Karten gleichzeitig ist erreicht: weitere starten, sobald eine Karte fertig ist",
  "dry.blocker.validator": "der Plan besteht die Prüfung {code} nicht",
  "dry.summary": "{create} Kanban-Aufgaben würden angelegt ({skipped} übersprungen, weil niemand zuständig ist) · {steps} Schritte nacheinander · bis zu {parallel} gleichzeitig · höchstens {attempts} Versuche inklusive automatischer Wiederholungen",
  "dry.held": "{count} zurückgehalten durch Karten gleichzeitig ({cap}): {nodes}. Erneut starten, sobald eine Karte fertig ist.",
  "dry.wavesHead": "Reihenfolge",
  "dry.waveCapped": " — {width} könnten gleichzeitig laufen, die Richtlinie erlaubt {atOnce}",
  "dry.criticalPath": "Längste Kette: {path}",
  "dry.agentsHead": "Wer die Arbeit erledigen würde",
  "dry.col.tasks": "Aufgaben",
  "dry.col.provider": "Anbieter",
  "dry.col.known": "in Hermes bekannt",
  "dry.noAgents": "Noch keine Aufgabe hat eine zuständige Person.",
  "dry.permissionsHead": "Berechtigungen",
  "dry.you.click": "Dein bestätigter Klick genügt für den Start (Modus {mode}).",
  "dry.you.owed": "Auch nach deinem Klick fehlt noch: {owed}",
  "dry.agent.may": "Ein Agent darf diese Aufgaben selbst starten (Modus {mode}).",
  "dry.agent.mayNot": "Ein Agent darf diese Aufgaben nicht selbst starten (Modus {mode}); das macht eine Person.",
  "dry.bottlenecksHead": "Wo sich Arbeit staut",
  "dry.bottleneck.join": "{nodes} wartet auf alle {count} Vorgänger — der langsamste bestimmt",
  "dry.bottleneck.gate": "{count} von {of} Aufgaben warten auf {nodes}",
  "dry.bottleneck.parallel_cap": "{nodes}: {count} könnten gleichzeitig laufen, die Richtlinie erlaubt {of}",
  "dry.bottleneck.one_assignee": "{count} von {of} Aufgaben gehen an {name}",
  "dry.noBottlenecks": "Kein Engpass gefunden.",
  "dry.risksHead": "Was schiefgehen kann",
  "dry.severity.error": "blockiert",
  "dry.severity.warning": "Warnung",
  "dry.severity.info": "Hinweis",
  "dry.risk.unassigned": "Für {nodes} ist niemand gewählt oder geplant; diese Aufgaben würden übersprungen.",
  "dry.risk.unknown_assignee": "Die zuständige Person von {nodes} steht nicht in der Agentenliste von Hermes.",
  "dry.risk.paused": "Der Workflow ist angehalten; bis zum Fortsetzen wird nichts angelegt.",
  "dry.risk.no_board": "Es ließ sich kein Kanban-Board bestimmen, ein Start würde also nichts anlegen.",
  "dry.risk.agent_may_start": "Im Modus {mode} darf ein Agent diese Aufgaben starten, ohne dich zu fragen.",
  "dry.risk.no_spend_cap": "Für diesen Workflow ist kein Kosten- oder Token-Budget gesetzt.",
  "dry.noRisks": "Nichts gefunden, was schiefgehen würde.",
  "dry.spend": "Kosten: Hermes gibt einem Plugin keine Token- oder Kostenprognose, daher schätzt dieser Probelauf keine. Jede Aufgabe läuft mit dem Modell, das für ihre zuständige Person eingestellt ist.",
  "dry.budget": "Festgelegtes Budget: {usd} USD.",
  "progress.none": "Noch kein Plan — „Planen & bauen“ nutzen oder im Graph-Tab einen anlegen und hier zuordnen.",
  "progress.aria": "Projektfortschritt {percent} %",
  "progress.line": "{done} von {planned} Aufgaben erledigt · {active} laufen · {waiting} in der Warteschlange · {stuck} brauchen Aufmerksamkeit · {notStarted} nicht begonnen",
  "agent.failed": "Planungs-Agent: Übergabe fehlgeschlagen — {detail}",
  "agent.working": "Planungs-Agent arbeitet (Sitzung {session})",
  "agent.waiting": "Planungs-Agent wartet auf dich (Sitzung {session})",
  "agent.idle": "Planungs-Agent ist mit seinem Schritt fertig — lies seine Antwort (Sitzung {session})",
  "agent.closed": "Planungssitzung {session} ist nicht live (geschlossen oder Gateway neu gestartet); das Gespräch ist weiterhin gespeichert",
  "agent.open": "Sitzung öffnen",
  "agent.openFailed": "Sitzung konnte nicht geöffnet werden: {error}",
  "project.showPlan": "Plan zeigen: {title} ({done}/{planned})",
  "plan.button": "Planen & bauen",
  "plan.running": "Briefing geht an eine neue Agentensitzung…",
  "plan.ack": "Das öffnet eine neue Hermes-Agentensitzung in diesem Profil und schickt ihr das Briefing für „{name}“. Sie läuft mit deinem Modell und kann Tokens kosten. Der Agent plant mit den Orchestrator-Werkzeugen; ob er auch Aufgaben starten oder Probleme selbst lösen darf, entscheidet die Autonomie des Projekts (Einstellungen), und die Policy setzt das durch.",
  "plan.ok": "Das Briefing ging an Sitzung {session}. Der Agent plant jetzt: sein Plan erscheint unter diesem Projekt und im Graph-Tab, seine Rückfragen erscheinen in dieser Sitzung.",
  "plan.failed": "Die Planung ist nicht gestartet (Schritt: {stage}): {error}",
  "plan.needsGoal": "erst eine Beschreibung ergänzen: der Planer muss wissen, was gebaut werden soll",
  "project.plans": "{count} Pläne",
  "project.archive": "Archivieren",
  "project.rename": "Umbenennen",
  "project.restore": "Wiederherstellen",
  "project.delete": "Löschen",
  "project.close": "Schließen",
  "project.nameRequired": "ein Projekt braucht einen Namen",
  "project.ack.create": "Das legt ein Projekt in der Datenbank dieses Plugins an. Es hält Pläne; es entsteht keine Kanban-Aufgabe und kein Repository wird berührt.",
  "project.ack.archive": "Das nimmt „{name}“ nur aus der Liste. Nichts wird gelöscht — die {count} Pläne bleiben, wo sie sind.",
  "project.ack.restore": "Das holt „{name}“ zurück in die Liste.",
  "project.ack.delete": "Das Projekt „{name}“ wird aus der Datenbank dieses Plugins entfernt, zusammen mit seinen projektbezogenen Einstellungen und Planungsprotokollen. Seine Pläne werden NICHT gelöscht — sie bleiben und werden nur entkoppelt. Keine Kanban-Aufgabe, keine Datei, keine Hermes-Sitzung und kein Agentenprofil wird berührt.",
  "project.ack.rename": "Das benennt das Projekt „{name}“ in „{to}“ um. Es ändert sich nur der Name; seine Pläne, deren Revisionen und jede Kanban-Aufgabe bleiben, wie sie sind.",
  "project.renameSame": "das ist bereits der Name des Projekts",
  "project.link": "Plan zuordnen",
  "project.unlink": "Zuordnung lösen",
  "project.pickWorkflow": "zuzuordnender Plan",
  "project.noWorkflows": "es existiert noch kein Plan — lege zuerst einen im Graph-Tab an und ordne ihn dann hier zu",
  "project.ack.link": "Das legt „{plan}“ unter „{project}“ ab. Es ändert eine Verknüpfungszeile; der Plan und jede Kanban-Aufgabe bleiben, wie sie sind.",
  "project.ack.unlink": "Das nimmt „{plan}“ aus „{project}“ heraus. Der Plan selbst bleibt unberührt — nur die Verknüpfung geht.",
  "complete.noWorkflow": "kein Workflow gewählt — Abschließen gilt pro Workflow",
  "complete.status": "Status (neu gelesen): {status}",
  "complete.alreadyDone": "dieser Workflow liest bereits „completed“",
  "complete.send": "Plan abschließen",
  "verdict.title": "Ist das Ergebnis richtig?",
  "verdict.none": "Noch kein Urteil. Hier gilt der Plan erst als geprüft, wenn eine Person das sagt.",
  "verdict.nowAccepted": "Von {who} für Revision {rev} abgenommen ({at}).",
  "verdict.nowChanges": "Änderungen nötig, sagte {who} zu Revision {rev} ({at}): {note}",
  "verdict.accept": "Abnehmen",
  "verdict.changes": "Änderungen nötig",
  "verdict.note": "Was sich ändern muss",
  "verdict.notePlaceholder": "Was fehlt oder stimmt nicht am Ergebnis?",
  "verdict.needNote": "Zuerst sagen, was sich ändern muss.",
  "verdict.ackAccept": "Das hält als deine Aussage fest, dass das Ergebnis dieser Revision stimmt. Es führt selbst keine Prüfung aus.",
  "verdict.ackChanges": "Das hält als deine Aussage fest, dass das Ergebnis die beschriebenen Änderungen braucht. Dadurch wird nichts neu gestartet.",
  "report.title": "Abschlussbericht",
  "report.goal": "Ziel: {goal}",
  "report.done": "{done}/{total} Schritte erledigt",
  "report.recoveries": "Wiederherstellungen: {count}",
  "report.open": "offene Einträge: {count}",
  "report.noVerdict": "noch kein Urteil",
  "report.accepted": "von einer Person abgenommen",
  "report.changes": "Änderungen nötig",
  "report.step": "Schritt",
  "report.bot": "Bot",
  "report.state": "Zustand",
  "report.took": "Dauer",
  "report.card": "Karte",
  "report.note": "Notiz zum Urteil: {note}",
  "report.basis": "Aus den Aufzeichnungen dieses Plugins und einem Board-Lesevorgang erstellt; die Ergebnisse der Worker stehen auf ihren Karten.",
  "complete.ack": "Das markiert „{name}“ in der Statusspalte dieses Plugins als abgeschlossen. Kanban bleibt die Wahrheit über die Arbeit: jede gebundene Karte, die der letzte Board-Lesestand als unfertig zeigt, wird als Lücke gemeldet und nicht versteckt.",
  "read.reading": "{label}: wird gelesen…",
  "read.failed": "{label}: Lesen fehlgeschlagen — {error}",
  "readState.workflowDetail": "Workflow-Details",
  "readState.agentRegistry": "Agenten-Registry",
  "readState.board": "Board",
  "readState.inspector": "Inspektor",
  "readState.attention": "Aufmerksamkeitsliste",
  "gaps.title": "Was dieser Lesevorgang nicht sagen kann",
  "gaps.more": "… {count} weitere",
  "gaps.none": "Keine Lücken von diesem Lesevorgang gemeldet.",
  "call.theRequest": "Die Anfrage",
  "call.sent": "{label}: gesendet, warte auf Antwort…",
  "call.notSatisfied": "Dieser Aufruf erfüllt nicht:",
  "call.notCreated": "Nicht angelegt:",
  "call.written": "geschrieben",
  "call.refused": "abgelehnt",
  "call.modePolicy": "{action} · Modus sagt {verdict} — {reason}",
  "call.allowed": "erlaubt",
  "call.notAllowed": "nicht erlaubt",
  "agents.runElsewherePresent": "Schnittstelle vorhanden (Verhalten nicht gemessen)",
  "badge.readAt": "gelesen {at}",
  "graph.selectHead": "Wähle oben einen Workflow, um dessen Kopf-Revision zu lesen.",
  "agents.noneRead": "Kein Agent konnte gelesen werden. Die Lücken unten sind die ganze Antwort.",
  "board.returned": "{returned} von {total}",
  "board.noTasks": "keine Aufgaben",
  "board.noRows": "Keine Aufgabenzeilen in diesem Board. Aufgabentexte und Ergebnisse werden von diesem Plugin nie gelesen und können daher hier nicht erscheinen.",
  "board.readAt": "gelesen {at}",
  "board.reread": "Board neu lesen",
  "graph.noBoundTasks": "keine gebundenen Aufgaben",
  "graph.boardUnknown": "Board unbekannt (siehe Lücken)",
  "graph.boardMissing": "{missing} von {bound} Karte(n) nicht auf dem Board",
  "graph.boardCards": "Board: {done} von {total} erledigt · {running} aktiv · {blocked} blockiert",
  "graph.notReadable": "Graph nicht lesbar: {error}",
  "graph.noNodes": "Diese Revision hat keine Knoten.",
  "inspector.selectWorkflow": "Wähle einen Workflow, um seine Knoten zu untersuchen.",
  "option.current": "aktuell",
  "option.select": "auswählen…",
  "option.noAssignee": "keine Assignee-Option verfügbar",
  "option.selectAssignee": "Assignee auswählen…",
  "option.noReviewer": "keine Reviewer-Option verfügbar",
  "option.leaveOwner": "— aktuellen Eigentümer behalten —",
  "option.noBoundParent": "keine gebundene Elternaufgabe in dieser Revision",
  "option.selectParent": "Elternaufgabe auswählen…",
  "host.callFailed": "Host-Aufruf nicht abgeschlossen (Gateway-Socket: {gateway}).",
  "host.noStoredSessions": "Der Host hat keine gespeicherten Sitzungen geliefert.",
  "sessions.logFailed": "Sitzungsprotokoll-Lesen fehlgeschlagen — {error}",
  "sessions.noneLive": "Keine laufenden Sitzungen in diesem Gateway-Prozess (Gateway-Socket: {gateway}).",
  "sessions.notIdle": "{count} nicht im Leerlauf",
  "sessions.push": "Push: sessions.changed ×{count}",
  "sessions.rereadHost": "Host-Sitzungen neu lesen",
  "sessions.rereadLog": "Protokoll neu lesen",
  "inspector.reread": "Inspektor neu lesen",
  "graph.rereadRevision": "Revision neu lesen",
  "agents.rereadRegistry": "Registry neu lesen",
  "attention.reread": "Neu lesen",
  "attention.totals": "offen {open} · erledigt {resolved} · verworfen {dismissed}",
  "attention.readUnknown": "Lesezeitpunkt des Boards unbekannt",
  "attention.none": "Keine Aufmerksamkeits-Einträge für {workflow} in diesem Lesevorgang. Das ist die Antwort des Backends, kein leerer Standardwert: die Tabelle wurde abgefragt und nichts passte.",
  "attention.noneFiltered": "Keine {filter} Aufmerksamkeits-Einträge für {workflow} in diesem Lesevorgang. Das ist die Antwort des Backends, kein leerer Standardwert: die Tabelle wurde abgefragt und nichts passte.",
  "attention.anyWorkflow": "jeden Workflow",
  "tab.settings": "Einstellungen",
  "tab.projects": "Projekte",
  "studio.root": "Orchestrator",
  "studio.none": "Kein Workflow ausgewählt — im Workflow-Bereich einen wählen oder ein Projekt anlegen und planen lassen.",
  "noPlan.noProject.title": "Noch kein Projekt",
  "noPlan.noProject.body": "Lege ein Projekt an und beschreibe, was gebaut werden soll; sein Plan erscheint dann hier.",
  "noPlan.noPlan.title": "Noch kein Projekt mit Plan",
  "noPlan.noPlan.body": "Öffne unter Projekte ein Projekt und drücke „Planen & bauen“; sein Plan erscheint dann hier.",
  "noPlan.withoutProject": "Pläne ohne Projekt: {count}. Sie bleiben erhalten, werden hier aber nicht gezeigt; die Experten-Ansicht zeigt sie, und unter Projekte lässt sich ein Plan mit einem Projekt verknüpfen.",
  "studio.rev": "Revision {rev}",
  "studio.board": "Board {board}",
  "studio.noBoard": "kein Board festgelegt",
  "metric.progress.label": "Verifizierter Fortschritt",
  "metric.progress.basis": "nur abgeschlossene Aufgaben, wie das Board sie meldet",
  "metric.progress.none": "noch keine Arbeit geplant",
  "metric.tasks.label": "Aufgaben",
  "metric.tasks.detail": "{active} laufen · {waiting} warten · {stuck} hängen",
  "metric.workers.label": "Agenten bei der Arbeit",
  "metric.workers.detail": "gerade laufende Karten, vom Board gelesen",
  "metric.eta.label": "Restlaufzeit",
  "metric.eta.value": "unbekannt",
  "metric.eta.detail": "Hermes meldet keine Laufzeiten, daher wird nichts geschätzt",
  "panel.plan.title": "Projektplan",
  "panel.plan.empty": "Der gewählte Plan hat noch keine Aufgabenknoten.",
  "panel.plan.count": "{done} von {planned} erledigt",
  "panel.plan.revision": "Revision {rev} · {done}/{total} Schritte erledigt",
  "panel.plan.unphased": "Weitere Schritte",
  "progress.title": "Zeitleiste",
  "progress.span": "seit {from}",
  "progress.noTimes": "Noch lief nichts, also gibt es keine Zeiten. Eine Prognose wird nicht gezeichnet.",
  "progress.open": "noch in Arbeit — der Balken endet jetzt",
  "progress.closed": "fertig, wie das Board es festhielt",
  "progress.now": "jetzt",
  "progress.next": "Nächste Aktion",
  "progress.toAttention": "Antworten",
  "progress.toStep": "Zeigen",
  "next.answer": "Antworten: {problem} ({step})",
  "next.accept": "Alle Schritte sind erledigt: Ergebnis prüfen und abnehmen oder Änderungen verlangen.",
  "next.paused": "Der Plan ist pausiert: Nichts Neues startet, bis du ihn fortsetzt.",
  "next.start": "Kann starten: {step} ({agent}) und {more} weitere",
  "next.running": "Läuft: {step} ({agent}) und {more} weitere",
  "next.startOne": "Kann starten: {step} ({agent})",
  "next.runningOne": "Läuft: {step} ({agent})",
  "next.nothing": "Gerade braucht nichts deine Aufmerksamkeit.",
  "next.completed": "Der Plan ist abgeschlossen.",
  "next.abandoned": "Der Plan wurde aufgegeben.",
  "panel.order.title": "Reihenfolge",
  "panel.order.note": "Die Reihenfolge, die die Abhängigkeiten des Plans erlauben — keine Zeitachse: Hermes meldet keine Laufzeiten.",
  "panel.order.wave": "Welle {n}",
  "panel.activity": "Aktivität",
  "activity.all": "Alle",
  "activity.selected": "Gewählter Knoten",
  "row.worker": "Worker",
  "worker.trail.now": "jetzt: {name}",
  "worker.trail.recent": "zuletzt: {list}",
  "worker.trail.none": "noch kein Werkzeugaufruf",
  "worker.trail.unreadable": "Live-Verlauf nicht lesbar: {error}",
  "worker.trail.basis": "Nur Werkzeugnamen — alle 3 s nur lesend aus dem Sitzungsspeicher des Worker-Profils, solange dieser Knoten gewählt ist und sein Versuch läuft; nie Argumente, Ergebnisse oder Text",
  "worker.badge.running": "läuft",
  "worker.badge.claimed": "wartet",
  "worker.badge.quiet": "still",
  "worker.badge.ended": "beendet",
  "worker.running": "Versuch {attempt} auf {profile} seit {for} · Lebenszeichen vor {beat}",
  "worker.claimed": "Versuch {attempt} vor {for} übernommen · die Sitzung des Workers hat noch nicht begonnen",
  "worker.quiet": "Versuch {attempt} auf {profile} · seit {quiet} kein Lebenszeichen",
  "worker.ended": "Versuch {attempt}: {outcome} · vor {ago}",
  "worker.open": "Sitzung öffnen",
  "worker.openHint": "Die Sitzung des Workers im Profil „{profile}“ öffnen (nur lesen, bis du darin schreibst)",
  "inspector.nodes": "{count} Knoten",
  "inspector.node": "Schritt",
  "scope.orchestrator": "Orchestrator: {profile}",
  "scope.orchestratorHint": "Alles, was dieser Tab liest, schreibt und an Planung startet, geht an diesen Bot — egal, wessen Chat im Fokus ist. Ändern unter Einstellungen ▸ Plugins ▸ Orchestrator.",
  "scope.follows": "folgt dem Chat im Fokus: {profile}",
  "choice.title": "Orchestrator-Bot",
  "choice.intro": "Ein Bot ist der Orchestrator: Er hält die Projekte und Pläne, übernimmt die Planung und die Steuerung. Der Orchestrator-Tab funktioniert aus dem Chat jedes Bots und spricht immer mit diesem einen. Alle anderen Bots bleiben Arbeiter auf dem gemeinsamen Kanban-Board von Hermes.",
  "choice.currentIs": "Der Orchestrator ist „{profile}“.",
  "choice.none": "Noch kein Orchestrator gewählt: Der Tab folgt dem Bot, dessen Chat im Fokus ist.",
  "choice.checking": "wird geprüft…",
  "choice.ready": "bereit · v{version}",
  "choice.missing": "nicht eingerichtet",
  "choice.error": "nicht erreichbar",
  "choice.use": "Als Orchestrator verwenden",
  "choice.installIn": "Zum Einrichten in „{profile}“ im Ordner des Plugins ausführen, dann das Gateway einmal neu starten:",
  "choice.recheck": "Erneut prüfen",
  "choice.row": "Orchestrator",
  "choice.placeholder": "Bot wählen…",
  "choice.noneReady": "Noch in keinem Bot eingerichtet; richte ihn unten in einem ein.",
  "choice.setupOther": "In einem anderen Bot einrichten",
  "choice.setupPick": "Bot zum Einrichten",
  "choice.ask.title": "„{profile}“ als Orchestrator verwenden?",
  "choice.ask.body": "Die Projekte und Pläne in „{from}“ bleiben dort. Der Orchestrator-Tab zeigt und ändert ab jetzt die in „{to}“.",
  "choice.clear": "Stattdessen dem Chat im Fokus folgen",
  "choice.open": "Orchestrator-Bot wählen",
  "choice.noRoutes": "Diese Hermes-Desktop-Version kann ihre Bots einem Plugin nicht auflisten, daher folgt der Tab dem Chat im Fokus.",
  "notHere.chosenTitle": "Der Orchestrator-Bot „{profile}“ ist nicht eingerichtet",
  "notHere.chosenBody": "Du hast „{profile}“ als Orchestrator gewählt, aber dort antwortet kein Orchestrator-Backend (nicht installiert, nicht aktiviert oder älter als dieser Tab). Stattdessen wird nichts aus einem anderen Bot gelesen oder in einen anderen geschrieben.",
  "notHere.chooseOther": "Oder einen anderen Bot als Orchestrator wählen:",
  "notHere.choose": "Oder einen Bot als Orchestrator für alle wählen — dann funktioniert dieser Tab aus jedem Chat:",
  "studio.pickWorkflow": "Workflow",
  "studio.noWorkflows": "noch kein Workflow",
  "action.dryRun": "Probelauf",
  "action.newWorkflow": "Neuer Workflow",
  "action.needsWorkflow": "Erst einen Workflow anlegen oder wählen",
  "action.policy": "Autonomie",
  "action.autonomy": "Autonomie {mode}",
  "action.complete": "Abschließen",
  "action.pause": "Pausieren",
  "action.resume": "Fortsetzen",
  "canvas.meta": "Board {board} · {bindings} Karte(n) gebunden · Revisions-Hash {hash}…",
  "bucket.done": "erledigt",
  "bucket.active": "läuft",
  "bucket.waiting": "wartet",
  "bucket.stuck": "hängt",
  "bucket.not_started": "nicht gestartet",
  "settings.title": "Orchestrator-Einstellungen",
  "settings.intro": "Hier legst du fest, was der Orchestrator selbstständig tun darf. Die Einstellungen gelten nur für Orchestrator-Projekte — normale Hermes-Chats, deine Hermes-Konfiguration und andere Plugins bleiben unberührt. Die Sprache folgt Hermes Desktop.",
  "settings.scope.label": "Gilt für",
  "settings.scope.global": "Alle Projekte (globaler Standard)",
  "settings.scope.project": "Projekt: {name}",
  "settings.source.default": "eingebauter Standard",
  "settings.source.global": "globaler Wert",
  "settings.source.project": "nur dieses Projekt",
  "settings.on": "an",
  "settings.off": "aus",
  "settings.empty": "(leer)",
  "settings.change": "Ändern",
  "settings.reset": "Zurücksetzen auf {fallback}",
  "settings.send": "Speichern",
  "settings.saved": "Gespeichert.",
  "settings.now": "Aktuell: {value}",
  "settings.ask.title": "„{label}“ ändern?",
  "settings.ask.resetTitle": "„{label}“ zurücksetzen?",
  "settings.bots.title": "Bots und wofür sie da sind",
  "settings.bots.summary": "Alle Bots, die Hermes hat, automatisch gefunden. Der Schalter legt fest, ob der Orchestrator einem Bot Arbeit geben darf; die Zeile sagt, wofür er da ist, und danach verteilt der Planer die Arbeit. Bleibt die Zeile leer, wird der Bot trotzdem genutzt, nur ohne Rolle.",
  "settings.bots.roleLabel": "Wofür {name} da ist",
  "settings.bots.rolePlaceholder": "Wofür ist dieser Bot da? z. B. prüft Code",
  "settings.bots.isDefault": "(Standard)",
  "settings.bots.lastOn": "Mindestens ein Bot muss Arbeit bekommen dürfen.",
  "settings.bots.ask.on": "„{name}“ Arbeit geben?",
  "settings.bots.ask.off": "„{name}“ keine Arbeit mehr geben?",
  "settings.bots.ack.on": "Für {scope} darf der Orchestrator „{name}“ ab jetzt Arbeit geben.",
  "settings.bots.ack.off": "Für {scope} gibt der Orchestrator „{name}“ keine neue Arbeit mehr: Ein Plan, der ihn nennt, wird abgelehnt, und keine neue Karte geht an ihn. Karten, die er schon hat, laufen weiter.",
  "settings.bots.ask.roles": "Rollen speichern?",
  "settings.bots.ack.roles": "Für {scope}: {changes}. Ab dem nächsten Plan verteilt der Planer die Arbeit nach diesen Rollen.",
  "settings.bots.change.set": "{name} → „{role}“",
  "settings.bots.change.clear": "{name} → keine Rolle",
  "settings.bots.source": "„{label}“: {source}",
  "settings.unchanged": "das ist bereits der geltende Wert",
  "settings.tooLong": "höchstens {max} Zeichen",
  "settings.ack.set": "Das ändert „{label}“ für {scope} von „{from}“ auf „{to}“. Es ändert, was der Orchestrator ohne erneute Nachfrage tun darf — nur in Orchestrator-Projekten.",
  "settings.ack.reset": "Das entfernt den gespeicherten Wert „{label}“ für {scope}; danach gilt {fallback}.",
  "settings.key.default_autonomy.label": "Autonomie für neue Pläne",
  "settings.key.default_autonomy.summary": "Manuell: der Agent zeichnet den Plan, Aufgaben starten braucht deinen Klick. Assistiert: er darf Aufgaben starten und meldet es, damit du widersprechen kannst. Autonom: er handelt innerhalb der Policy-Grenzen.",
  "settings.key.auto_plan_on_create.label": "Automatisch planen, wenn ein Projekt angelegt wird",
  "settings.key.auto_plan_on_create.summary": "Startet den Planungs-Agenten, sobald ein Projekt mit Beschreibung existiert. Standardmäßig aus, weil dabei eine Hermes-Agentensitzung mit deinem Modell startet, was Tokens kosten kann.",
  "settings.key.agent_roles.label": "Wofür jeder Bot da ist",
  "settings.key.agent_roles.summary": "Eine Zeile pro Bot, „Bot: Rolle“. Der Planer liest das, verteilt die Arbeit danach und gibt eine Prüfung einem anderen Bot als der Arbeit, die sie prüft. Ein Bot ohne Zeile bleibt nutzbar.",
  "settings.key.quiet_hours.label": "Ruhezeit für Desktop-Benachrichtigungen",
  "settings.key.quiet_hours.summary": "Ein tägliches Zeitfenster wie 22:00-07:00 (Uhrzeit deines Rechners) ohne Desktop-Benachrichtigungen des Orchestrators. Was in der Zeit anfällt, wird einmal gemeldet, wenn sie endet. Leer: keine. Needs Attention bleibt unberührt.",
  "settings.key.planner_instructions.label": "Zusätzliche Anweisungen für den Planer",
  "settings.key.planner_instructions.summary": "Wird an jedes Planungs-Briefing angehängt: Konventionen, bevorzugte Werkzeuge, was zu vermeiden ist. Es ist eine Anleitung für den Planer, nie eine Übersteuerung der Sicherheitsregeln.",
  "settings.choice.manual": "Manuell",
  "settings.choice.assisted": "Assistiert",
  "settings.choice.autonomous": "Autonom",
  "error.noSession": "Der Host hat noch keine Sitzung geöffnet, daher kann dieses Lesen nicht laufen.",
  "error.rpcMissing": "Diese Host-Version bietet den Aufruf für diese Aktion nicht an."
};

// src/locales/en.ts
var en = {
  // ── header ──────────────────────────────────────────────────────────────────
  "pane.title": "Hermes Visual Orchestrator",
  "pane.subtitle": "Workflows, live state and Needs Attention over the Hermes board.",
  "pane.reload": "Reload",
  "advisor.title": "Advisor",
  "advisor.what": "The advisor reads the board again, opens a Needs Attention item for each problem it can see and — only where the plan allows automatic retries — tries a step again that Hermes stopped after repeated failures. It never creates, edits or reassigns a task, and it needs no model.",
  "advisor.last": "Last check {time} ({trigger}): {findings} finding(s), {opened} new item(s), {performed} step(s) tried again, {held} left to you.",
  "advisor.never": "The advisor has not checked yet, so nothing here says the plans are healthy.",
  "advisor.trigger.cron": "scheduled",
  "advisor.trigger.person": "by you",
  "advisor.budget": "Automatic recoveries in this plan: {used} of {cap} · mode {mode}",
  "advisor.run": "Check now",
  "advisor.runHint": "Run the advisor once, now",
  "advisor.runAck": "This reads this plan’s board again now, opens Needs Attention items for what it finds, and tries a stopped step again where the plan allows automatic retries.",
  "advisor.runAckAll": "This reads every plan’s board again now, opens Needs Attention items for what it finds, and tries a stopped step again where its plan allows automatic retries.",
  "advisor.recovered": "{node}: tried again — {reason}",
  "advisor.held": "{node}: left to you — {reason}",
  "advisor.job.button": "On a schedule",
  "advisor.job.hint": "Let Hermes run this check on a schedule",
  "advisor.job.what": "Hermes can run the same check on a schedule, as the job {name} ({schedule}). Each run is one agent turn, so it uses your model. It stays off until you turn it on; you remove it again under Routines in Hermes.",
  "advisor.job.unavailable": "This Hermes offers plugins no way to schedule a job: {detail}",
  "advisor.job.ack": "This creates the scheduled job {name} in Hermes ({schedule}, one agent turn each time).",
  "action.pauseFinished": "This plan is {status}: there is nothing left in it to pause",
  "direction.label": "Flow {arrow}",
  "direction.toRight": "The plan flows top to bottom — show it left to right",
  "direction.toDown": "The plan flows left to right — show it top to bottom",
  "retry.what": "Hermes stopped trying card {task} after repeated failures. Trying again resets its failure counter, so the dispatcher gives it new attempts.",
  "retry.ack": "This unblocks card {task} so step {node} is tried again; it counts against this plan’s recovery budget.",
  "replay.boardGap": "The board’s attempts could not be read ({gap}); this shows this plugin’s log only.",
  "view.col.started": "Started",
  "view.col.duration": "Took",
  "view.stillRunning": "still running",
  "view.timesBasis": "Started and Took come from the board: the card’s first claim to its completion, retries included. A step without a card has none.",
  "backup.button": "Back up now",
  "backup.hint": "Copy the plugin’s database into its backups folder now",
  "backup.ack": "This copies the plugin’s database into backups/ under {dir}; the newest five copies are kept. Restoring is a file copy with the gateway stopped (README).",
  "view.group": "Show the plan as",
  "view.graph": "Graph",
  "view.list": "List",
  "view.count": "{n} {state}",
  "view.noWork": "No work steps in this plan.",
  "view.notStarted": "not started",
  "view.unassigned": "not assigned",
  "view.col.step": "Step",
  "view.col.kind": "Kind",
  "view.col.bot": "Bot",
  "view.col.state": "State",
  "view.col.card": "Card",
  "action.template": "Save as template",
  "template.saveHint": "Keep this plan’s graph as a template for new workflows",
  "template.saveWhat": "Keeps the current revision’s graph — no cards, no autonomy, no project — as a file in the plugin’s data folder.",
  "template.name": "Template name",
  "template.description": "What it is for (optional)",
  "template.nameRequired": "Name the template first",
  "template.ack.save": "This saves the plan’s graph as the template “{name}” (a file in the plugin’s data folder).",
  "template.pick": "Start from a template",
  "template.none": "— none: write the graph yourself —",
  "template.builtin": "{name} (built in)",
  "template.noDescription": "No description.",
  "template.delete": "Delete this template",
  "template.ack.delete": "The template “{name}” is deleted for good. Plans made from it stay as they are.",
  "first.title": "First steps",
  "first.count": "{done} of {of} in place",
  "first.intro": "What the orchestrator needs before it can plan and build — read from this bot, nothing to fill in twice. The arrow marks what is next.",
  "first.allDone": "Everything is in place. Pick a plan above, or create a project and let it be planned.",
  "first.kind.recommended": "recommended",
  "first.kind.optional": "optional",
  "first.backend.title": "The orchestrator backend answers",
  "first.backend.done": "This bot runs the backend; reads and writes go there.",
  "first.backend.open": "Not reachable from here. Install the plugin into this bot (README) and restart its gateway once.",
  "first.backend.unknown": "—",
  "first.bot.title": "One bot is the orchestrator",
  "first.bot.done": "Chosen: the tab talks to that bot from every chat.",
  "first.bot.open": "Not chosen: the tab follows whichever bot’s chat is in focus. Choose one under Settings.",
  "first.bot.unknown": "Can be judged once the backend answers.",
  "first.bot.go": "Choose the bot",
  "first.board.title": "A Kanban board exists",
  "first.board.done": "Hermes reports a board the work can go to.",
  "first.board.open": "No board yet: run hermes kanban init (or hermes kanban boards create <name>) once.",
  "first.board.unknown": "Can be judged once the backend answers.",
  "first.agents.title": "Bots that can do the work",
  "first.agents.done": "Hermes reports bots that tasks can be assigned to.",
  "first.agents.open": "No bot reported: create one with hermes profile create <name>.",
  "first.agents.unknown": "Can be judged once the backend answers.",
  "first.autonomy.title": "How much it may do on its own",
  "first.autonomy.done": "Set by you under Settings.",
  "first.autonomy.open": "Still the built-in Manual: every start needs your click. Change it under Settings if you want more.",
  "first.autonomy.unknown": "Can be judged once the backend answers.",
  "first.autonomy.go": "Open Settings",
  "first.project.title": "Your first project",
  "first.project.done": "A project exists.",
  "first.project.open": "Name it and describe what should be built, in a sentence or two.",
  "first.project.unknown": "Can be judged once the backend answers.",
  "first.project.go": "Create a project",
  "first.plan.title": "A plan for it",
  "first.plan.done": "A plan exists — pick it above to see and start it.",
  "first.plan.open": "Press Plan & build on the project, or switch on “Plan automatically” in Settings before creating it.",
  "first.plan.unknown": "Can be judged once the backend answers.",
  "first.plan.go": "To the projects",
  "replay.start": "Replay",
  "replay.stop": "Live view",
  "replay.hint": "Step through the node states as the event log recorded them — nothing is run again",
  "replay.loading": "Reading this plan’s event log …",
  "replay.failed": "The event log could not be read: {error}",
  "replay.empty": "Nothing recorded a step of this plan changing yet — neither this plugin’s log nor the board.",
  "replay.back": "One step back",
  "replay.forward": "One step forward",
  "replay.play": "Play",
  "replay.pause": "Pause",
  "replay.scrubber": "Position in the plan’s history",
  "replay.step": "step {n} of {of} · {time} · {type} → {node}: {state}",
  "replay.note": "A look back at what was recorded — this plugin’s log and every attempt the board kept (board.attempt.*); nothing is executed again, and nothing unrecorded is filled in.",
  "revisions.button": "rev {n} ▾",
  "revisions.hint": "The plan’s revisions: why each was stored, what changed, which existing cards it touches",
  "revisions.title": "Revisions of this plan ({total})",
  "revisions.rev": "revision {n}",
  "revisions.nodes": "nodes",
  "revisions.first": "The first revision: the plan as it was first stored.",
  "revisions.same": "Same nodes and edges as the revision before.",
  "revisions.added": "+{count} ({names})",
  "revisions.removed": "−{count} ({names})",
  "revisions.changed": "changed: {name} ({fields})",
  "revisions.edges": "edges +{added} / −{removed}",
  "revisions.impact": "Touches nodes that already have a card: {list}. A revision never changes a card — it stays as it was made.",
  "zoom.fullscreen": "Fullscreen",
  "zoom.fullscreenExit": "Exit fullscreen",
  "zoom.fullscreenHint": "Show only the plan, on the whole screen (Esc leaves)",
  "zoom.fullscreenExitHint": "Back to the studio (Esc does the same)",
  "zoom.fullscreenUnavailable": "This window does not allow fullscreen",
  "zoom.fullscreenFailed": "Fullscreen was refused: {error}",
  "minimap.label": "Overview of the whole plan; the frame is what you see",
  "minimap.hint": "Click to bring that part of the plan into view",
  "settings.key.allowed_agents.label": "Allowed agents",
  "settings.key.allowed_agents.summary": "Which of Hermes’ bots the orchestrator may give work to. None ticked: every bot Hermes has. Checked on the server wherever work gets an assignee — a stored plan, an agent choice, each new card — and named in the planner’s brief.",
  "settings.agents.all": "every bot",
  "settings.agents.one": "Allow {name}",
  "settings.agents.unknown": "not among the bots Hermes reports now",
  "settings.agents.noneRead": "No bot list could be read right now; the current choice is kept.",
  "diag.title": "Diagnostics",
  "diag.save": "Save diagnostics",
  "diag.saveHint": "Save a support file: versions, sizes, probes and the last problems — no plans, prompts or keys",
  "diag.loading": "Reading the diagnostics …",
  "diag.what": "What a support case needs, read from this bot: versions, how big the data is, every capability probe and the last problems the event log recorded.",
  "diag.versions": "{plugin} · schema {schema} · Hermes {hermes}",
  "diag.size": "{mb} MB in {dir}",
  "diag.probes": "probes: {ok} ok, {other} not ok",
  "diag.noProblems": "No problem in the last 2000 events.",
  "diag.noBackups": "No backup yet — one is made when an update changes the database, or now with “Back up now”.",
  "diag.backups": "{count} backup(s) kept (before migrations and on request), the newest: {newest} (in backups/ next to the database).",
  "diag.problems": "{count} problem(s) in the last 2000 events — the newest:",
  "diag.saved": "Offered as {file}.",
  "diag.note": "Not in the file: plans, prompts, task bodies, comments, payloads, tickets and keys; your home folder is written as ~. A problem’s reason can name a plan or a card by its title — read it before you share the file.",
  "emergency.button": "Emergency stop",
  "emergency.resumeButton": "Resume after the stop",
  "emergency.hint": "Pause every open plan at once — our next steps only; Hermes keeps dispatching what is ready",
  "emergency.title": "Emergency stop",
  "emergency.scope": "This stops the orchestrator from creating or changing Kanban work for every open plan at once. It does not stop Hermes’ dispatcher from starting cards that are already ready, and workers that are running finish their current turn — to stop one now, open its session from the node inspector and stop it there.",
  "emergency.ack.stop": "This pauses all {count} open plan(s) now. Ready cards and running workers are not stopped by it.",
  "emergency.ack.resume": "This resumes the {count} plan(s) the emergency stop paused, each to the status it had; plans you paused yourself stay paused.",
  // ── tabs ────────────────────────────────────────────────────────────────────
  "tab.graph": "Workflow",
  "tab.board": "Board & import",
  "tab.agents": "Agents",
  "tab.sessions": "Sessions",
  "tab.attention": "Needs Attention ({count})",
  // ── backend / channel badges ────────────────────────────────────────────────
  "badge.backend.ok": "backend reachable",
  "badge.backend.unreachable": "backend unreachable",
  "badge.backend.mismatch": "pane/backend version mismatch",
  "badge.live": "live",
  "badge.stale": "stale",
  "badge.pending": "no read yet",
  "badge.plain": "read",
  // ── graph pane ──────────────────────────────────────────────────────────────
  "graph.workflows": "Workflows",
  "graph.graph": "Graph",
  "graph.events": "Live event log",
  "graph.noWorkflow": "No workflow yet — a plan has to be created before a graph can be drawn.",
  "graph.selectWorkflow": "Select a workflow",
  // ── node inspector ──────────────────────────────────────────────────────────
  "inspector.title": "Node inspector",
  "step.attempt": "attempt {n}",
  "step.assignment": "Assignment",
  "step.agent": "Bot: {agent}",
  "step.ranAs": "this attempt ran as {profile}",
  "step.why": "Why this bot?",
  "why.none": "Nobody has been given this step yet.",
  "why.fromPlan": "The plan names this bot for the step.",
  "why.chosenByPerson": "Chosen by {who} for revision {rev}.",
  "why.chosenByAgent": "Chosen by the agent {who} for revision {rev}.",
  "why.role": "Its role: {role}",
  "why.noRole": "No role is written down for it (Settings ▸ What each bot is for).",
  "why.allowed": "It is on the allowed list.",
  "why.notAllowed": "It is not on the allowed list ({list}): no card is created for it.",
  "step.purpose": "What this step is for",
  "step.result": "Should leave behind: {result}",
  "step.activity": "Live activity",
  "step.callNow": "{name} … (running)",
  "step.noLiveCalls": "No worker is calling tools right now (last run: {status}).",
  "step.noRunYet": "The card exists; no worker has picked it up yet.",
  "step.noCard": "No card yet: this step has not been started.",
  "step.openLive": "Open live session",
  "step.openNoSession": "The board names no worker session for this step yet.",
  "step.instruct": "Send instruction",
  "step.instructHint": "Write a comment on this step’s card; its worker reads it",
  "step.instructNoCard": "There is no card to write to until the step is started.",
  "step.instructPlaceholder": "What should the worker do or know?",
  "step.instructEmpty": "Write the instruction first.",
  "step.instructAck": "Your text is added as a comment to card {task}, where {agent} reads it on its next turn; it does not stop or restart the step.",
  "step.details": "Technical details",
  "inspector.noNode": "No node selected. Click a node in the graph to see what it is doing.",
  "inspector.assignee": "Assignee",
  "inspector.status": "Status",
  "inspector.lease": "Lease",
  "inspector.dependencies": "Dependencies",
  "inspector.nextStep": "Next step",
  // ── board pane ──────────────────────────────────────────────────────────────
  "board.title": "Kanban board (read-only)",
  "board.importPreview": "Import preview",
  "board.empty": "No Kanban board is readable on this host.",
  // ── agents pane ─────────────────────────────────────────────────────────────
  "agents.title": "Agent registry",
  "agents.count": "{count} agents",
  "agents.empty": "No agent is configured for this orchestrator yet.",
  // ── sessions ────────────────────────────────────────────────────────────────
  "sessions.live": "Live sessions — host session.active_list",
  "sessions.stored": "Stored sessions — host session.list",
  "sessions.seen": "Sessions seen in our own log",
  "sessions.rows": "{count} rows",
  "sessions.empty": "No session has been observed yet.",
  // ── attention ───────────────────────────────────────────────────────────────
  "attention.title": "Needs Attention",
  "attention.empty": "Nothing needs a person right now.",
  "attention.open": "Open",
  "attention.resolved": "Resolved",
  "attention.reply": "Reply",
  "attention.sendReply": "Send reply",
  "attention.limits": "What this list cannot say",
  // ── controls ────────────────────────────────────────────────────────────────
  "control.pause": "Pause",
  "control.resume": "Resume",
  "control.paused": "paused",
  "control.running": "running",
  "control.ack": "I have read what this does",
  "control.cancel": "Cancel",
  "control.noWorkflow": "No workflow selected — pause is per workflow.",
  // ── generic states ──────────────────────────────────────────────────────────
  "state.loading": "Loading…",
  "state.empty": "Nothing to show.",
  "state.error": "Read failed — {error}",
  "state.noSelection": "Nothing selected.",
  "state.retry": "Try again",
  // ── host state card ─────────────────────────────────────────────────────────
  "host.title": "Environment",
  "host.viewport": "Window",
  "host.statusbar": "Status bar",
  // ── autonomy control ────────────────────────────────────────────────────────
  "policy.title": "Autonomy",
  "policy.current": "autonomy in force (re-read): {mode}",
  "policy.noWorkflow": "no workflow selected — autonomy is per workflow",
  "policy.noChange": "change the mode or a limit first; sending what is already in force would only write an audit row",
  "policy.send": "Apply",
  "policy.ack": "This changes what {plugin} may do without asking you again: from “{from}” to “{to}”. It cannot grant permissions Hermes itself withholds, and it never lets an agent raise its own autonomy.",
  "policy.mode.manual": "Manual — ask before every step",
  "policy.mode.assisted": "Assisted — act, then report so I can veto",
  "policy.mode.autonomous": "Autonomous — act within the limits above",
  "policy.mode.unattended": "Unattended — only the scheduled advisor, no edits",
  "policy.mode.short.manual": "Manual",
  "policy.mode.short.assisted": "Assisted",
  "policy.mode.short.autonomous": "Autonomous",
  "policy.mode.short.unattended": "Unattended",
  "limit.max_parallel_tasks.label": "Cards at once",
  "limit.max_parallel_tasks.hint": "How many of the plan’s cards may run at the same time; a start creates no more than that",
  "limit.max_agents.label": "Bots at once",
  "limit.max_agents.hint": "How many bots may work on this plan at the same time",
  "limit.max_fan_out.label": "Branches per split",
  "limit.max_fan_out.hint": "How many steps one split may start side by side",
  "limit.max_nodes.label": "Steps in the plan",
  "limit.max_nodes.hint": "The largest plan this workflow may hold",
  "limit.max_automatic_retries.label": "Automatic retries per step",
  "limit.max_automatic_retries.hint": "The ceiling for a step’s own allowance; 0 means nothing is retried without a person",
  "limit.max_automatic_recoveries_per_workflow.label": "Automatic recoveries per plan",
  "limit.max_automatic_recoveries_per_workflow.hint": "After this many, every further problem goes to Needs Attention",
  "limit.blocked_attention_window_s.label": "Seconds blocked before an item",
  "limit.blocked_attention_window_s.hint": "How long a card may sit blocked before it becomes a Needs Attention item",
  "policy.limitInvalid": "Whole numbers within their bounds only: {limits}",
  "policy.ackLimits": "It also changes: {limits}.",
  "head.mode": "Mode: {mode}",
  "head.attention": "{count} need attention",
  "head.attentionOne": "1 needs attention",
  "head.attentionHint": "Open Needs Attention for this plan",
  // ── create a workflow ───────────────────────────────────────────────────────
  "create.new": "New workflow",
  "create.cancel": "Cancel",
  "create.key": "Key (unique, used to find the workflow again)",
  "create.title": "Title (optional)",
  "create.graph": "Plan as JSON — nodes and edges",
  "create.noKey": "a key is required: it is how this workflow is found again",
  "create.send": "Save the plan",
  "create.ack": "This stores a plan in this plugin’s own database. It creates no Kanban task, starts no agent and touches no repository — creating the tasks is a separate, separately confirmed step.",
  "create.invalid": "The plan was not sent: {error}",
  "create.none": "No workflow exists in this plugin’s own database yet. Nothing here is faked: the graph, the inspector and the validation report stay empty until a revision is stored.",
  "create.close": "Close",
  // ── import a board ──────────────────────────────────────────────────────────
  "import.send": "Adopt this board as a plan",
  "import.ack": "This adopts the board you are looking at as a workflow of this plugin. It reads that board read-only and writes only our own rows — it creates, edits and reassigns no Kanban task, and it starts nothing.",
  "import.blocked": "the preview has validator errors, so importing would store a plan that cannot start: fix the board or pick another one",
  // ── assign an agent ─────────────────────────────────────────────────────────
  "assign.title": "Assign a bot",
  "assign.send": "Assign",
  "assign.ack": "This records “{agent}” as the agent for node “{node}”. It writes our own row only — no Kanban task is created, nothing is started, and no permission is granted.",
  "assign.pick": "pick a profile from the list above: the backend counts that pick as the user choice, and without it there is no evidence of a choice",
  "assign.bound": "this node is already bound to a Kanban task; Hermes has no re-assign tool, so the assignee was fixed at creation",
  "assign.same": "that is already this node’s assignee",
  "assign.noOptions": "no assignee option has been read: /agents has not answered yet, or this host has no profiles",
  // ── projects ────────────────────────────────────────────────────────────────
  "project.title": "Projects",
  "project.none": "No project yet. A project is your filing system: it holds plans, and deleting it deletes none of them.",
  "project.new": "New project",
  "project.more": "More …",
  "project.moreFor": "More actions for “{name}”",
  "project.export": "Export",
  "project.exportHint": "Save this project as a file: its plans with every revision and its settings — no Kanban cards, no autonomy",
  "project.exported": "Offered as {file} — the plans with every revision; no Kanban bindings, no autonomy.",
  "project.exportFailed": "Export failed: {error}",
  "project.duplicate": "Duplicate",
  "project.copyName": "{name} (copy)",
  "project.ack.duplicate": "This creates a new project “{to}” with copies of the {count} plan(s) of “{name}”; the copies start as drafts in Manual, without Kanban cards.",
  "project.import": "Import",
  "project.importPick": "Import a project from an export file",
  "project.importPreview": "{plans} plan(s) with {revisions} revision(s) from {file}",
  "project.importLeavesOut": "Never carried by a file: Kanban cards (an imported plan starts unbound), autonomy (every plan starts in Manual), events, Needs Attention items and planning runs.",
  "project.importInvalid": "This file cannot be imported: {reason}",
  "project.ack.import": "This creates the project “{to}” with {plans} plan(s) from this file; they start as drafts in Manual, without Kanban cards.",
  "project.importClose": "Close",
  "project.search": "Search projects",
  "project.searchPlaceholder": "Search by name, goal or id",
  "project.searchCount": "{shown} of {total}",
  "project.searchNone": "No project matches “{query}”.",
  "project.name": "Name",
  "project.goal": "What should be built? (a sentence or two is enough; the planner reads it)",
  "project.ack.createAndPlan": "This opens a project in this plugin’s own database and — because “Plan automatically” is on in Settings — immediately starts a Hermes agent session that plans it on your configured model, which may cost tokens.",
  "skew.backendBehind": "Updated, but not active yet: this pane is v{pane}, while the gateway still runs backend v{backend}. Restart the gateway (`hermes gateway restart`) and reload this tab; until then, anything newer than v{backend} — settings, planning, project progress — is unavailable or shown as unknown.",
  "skew.paneBehind": "This pane (v{pane}) is older than the backend the gateway runs (v{backend}). Reload this tab so the app picks up the installed pane.",
  "scope.profile": "profile: {profile}",
  "scope.profileHint": "The orchestrator follows the chat in focus: everything it reads, writes and starts — projects, plans, planning agents — belongs to this profile. Focus a chat of another profile to work there.",
  "badge.backend.notHere": "not set up in this profile",
  "notHere.title": "Not set up in profile “{profile}”",
  "notHere.body": "This pane belongs to Hermes Desktop and shows up in every profile, but the orchestrator itself — its data, its tools, its backend — is set up per profile. The chat in focus belongs to profile “{profile}”, and no orchestrator backend answers there: it is not installed in that profile, or not enabled. So nothing is read here, and nothing can be written into another profile by mistake.",
  "notHere.switch": "Either focus a chat of a profile where it is set up — the pane follows it at once —",
  "notHere.install": "To set it up in “{profile}”, run these two lines in the plugin’s folder and restart the gateway once:",
  "progress.unknown": "Progress unknown: the backend running in the gateway does not report it yet (see the notice above).",
  "control.pauseNoWorkflow": "pause: no workflow selected",
  "control.statusReread": "workflow status (re-read): {status}",
  "control.alreadyPaused": "this workflow is already paused",
  "control.alreadyRunning": "this workflow is not paused",
  "confirm.sending": "sending…",
  "emergency.do.stop": "Stop all plans",
  "emergency.do.resume": "Resume the stopped plans",
  "advisor.job.create": "Create the scheduled check",
  "project.importDo": "Import project",
  "project.createDo": "Create project",
  "project.createAndPlanDo": "Create and plan",
  "project.confirm.archive": "Archive “{name}”?",
  "project.confirm.restore": "Put “{name}” back into the list?",
  "project.confirm.delete": "Delete the project “{name}”?",
  "settings.resetDo": "Reset",
  "verdict.save": "Save verdict",
  "task.createDo": "Create card",
  "handoff.do.comment": "Post comment",
  "handoff.do.link": "Link cards",
  "handoff.do.review": "Send to review",
  "handoff.do.unblock": "Unblock",
  "pause.effect.pause": "The orchestrator stops creating or changing Kanban work for “{name}”. Hermes’ dispatcher is NOT stopped: cards that are already ready keep being handed to workers.",
  "pause.effect.resume": "The orchestrator may create and change Kanban work for “{name}” again. The status goes back to running (or validated if no revision exists); it does not guess what the status was before the pause — the board is the truth about the work.",
  "retry.do": "Try again",
  "attention.replyDo": "Send answer",
  "template.confirmDelete": "Delete the template “{name}”?",
  "confirm.delete": "Delete",
  "template.saveDo": "Save template",
  "confirm.title": "{action}?",
  "confirm.cancel": "Cancel",
  "view.label": "View",
  "view.hint": "Simple shows what you need to plan and follow work; Expert adds versions, the event log, revision hashes, the board import, sessions and the JSON editor.",
  "view.simple": "Simple",
  "view.expert": "Expert",
  "task.section": "Create the card for this step",
  "handoff.section": "Work on the card",
  "log.pause": "Hold",
  "log.pauseHint": "Stop reading new events until you go live again",
  "log.resume": "Go live",
  "log.resumeHint": "Read new events again",
  "status.readFailed": "Status read failed — {error}",
  "pane.intro": "Plan and follow work that several agents do together. A project holds plans; a plan is a workflow graph whose steps become Kanban cards. Before anything is written — a project or a card, a handover, an answer, a pause, a resume, finishing a plan, a setting, a planning agent — a small window says what will happen and waits for your OK. Nothing is dispatched behind your back: Hermes’ own dispatcher decides when a card runs. The Expert view (top right) shows where each view reads from.",
  "row.transport": "transport",
  "row.policy": "policy",
  "row.tasks": "task(s)",
  "row.kanban": "kanban",
  "row.contentHash": "content hash",
  "row.board": "board",
  "row.bindings": "bindings",
  "row.projectionRows": "projection rows",
  "row.id": "id",
  "row.type": "type",
  "row.assignee": "assignee",
  "row.retries": "retries",
  "row.prompt": "prompt",
  "row.boundTask": "bound task",
  "row.derivedState": "derived state",
  "row.kanbanStatus": "kanban status",
  "row.lease": "lease",
  "row.basis": "basis",
  "row.seenAt": "seen at",
  "row.targetTask": "target task",
  "row.focusedSession": "focused session",
  "row.focusedProfile": "focused profile",
  "row.activeSession": "active session",
  "row.gatewaySocket": "gateway socket",
  "row.busy": "busy",
  "row.profile": "profile",
  "row.model": "model",
  "row.cwd": "cwd",
  "row.viewport": "viewport",
  "row.workflow": "workflow",
  "row.nodeTask": "node / task",
  "row.problem": "problem",
  "row.observedCause": "observed cause",
  "row.tried": "tried",
  "row.options": "options",
  "row.recommendation": "recommendation",
  "row.waiting": "waiting on it",
  "row.afterAnswer": "after your answer",
  "value.noStepWaits": "no step of the plan is named",
  "after.reply_resumes": "your reply goes to the worker as a comment on its card; it can continue",
  "after.retry_or_change": "try the step again, or change the step or its bot",
  "after.unblock_or_change": "the card waits on the board: unblock it there, or change the plan",
  "after.fix_plan": "nothing ran: store a corrected plan revision",
  "after.recreate": "create the step’s card again, or import it from the board",
  "after.check_board": "look at the board, then reconcile the plan",
  "after.decide": "a person decides; nothing follows by itself",
  "row.modeContext": "mode context",
  "row.created": "created",
  "row.taskNow": "task now",
  "row.pauseMeans": "pause means",
  "row.replyDoor": "reply door",
  "col.node": "node",
  "col.rule": "rule",
  "col.finding": "finding",
  "col.taskCreated": "task created",
  "col.assignee": "assignee",
  "col.status": "status",
  "col.type": "type",
  "col.nodeTask": "node / task",
  "col.source": "source",
  "col.at": "at",
  "col.agent": "agent",
  "col.profile": "profile",
  "col.onBoard": "on board",
  "col.gateway": "gateway",
  "col.model": "model",
  "col.skills": "skills",
  "col.task": "task",
  "col.lease": "lease",
  "col.fails": "fails",
  "col.session": "session",
  "col.messages": "msgs",
  "col.lastActive": "last active",
  "col.title": "title",
  "col.started": "started",
  "col.host": "host",
  "col.events": "events",
  "col.last": "last",
  "value.yes": "yes",
  "value.no": "no",
  "value.unknown": "unknown",
  "value.untitled": "(untitled)",
  "value.notBound": "— (not bound)",
  "value.policyDefault": "policy default",
  "value.noBinding": "— (no binding)",
  "value.neverObserved": "— (never observed)",
  "value.noneFocused": "— (none focused)",
  "value.freshDraft": "— (fresh draft)",
  "value.detached": "— (detached)",
  "value.narrow": "narrow",
  "value.nothingObserved": "— (nothing observed was recorded)",
  "value.nothingRecorded": "— (nothing recorded)",
  "value.noneOffered": "— (none offered)",
  "call.noReply": "No reply arrived, so this page cannot say whether anything was written. Nothing is claimed below; reload and read the state itself. Pressing again is safe — {handoff} and {create} answer a repeat with “already performed” — but that is the backend’s guarantee, not evidence from this pane.",
  "call.limitBreached": "limit breached: {limit}",
  "call.dismiss": "Dismiss answer",
  "call.details": "Details",
  "call.lessDetails": "Fewer details",
  "call.dismissNote": "hides this reply only — it does not send anything again or change what happened",
  "graph.validationHead": "Validation of the stored revision",
  "graph.gapNoProjection": "no projection rows: the state of these nodes has never been observed for this workflow",
  "log.empty": "No events since cursor {cursor}. This log is our own append-only table — an empty tail means nothing happened, not that the feed is broken.",
  "log.window": "Showing the last {shown} rows of a window of {window}. The cursor is a position in the log, not a timestamp.",
  "agents.sources": "Profiles come from {source}; board presence from the assignees seen on tasks. Distributed mode: {distributed}.",
  "agents.default": "default",
  "agents.seenOnTasks": "seen on tasks",
  "agents.neverAssigned": "never assigned",
  "agents.gatewayRunning": "running",
  "agents.gatewayStopped": "stopped",
  "board.importPreviewTitle": "Import preview — what these tasks would become",
  "board.previewNodes": "{count} nodes",
  "board.previewFindings": "{errors} errors · {warnings} warnings",
  "inspector.relatedEvents": "Recent events naming this node",
  "inspector.nothingSelected": "Nothing selected. The inspector shows only what the stored revision and the projection actually contain — a node with no binding and no projection row says so instead of guessing.",
  "task.notTaskNode": "{type} is not a task node (task, review and recovery are), so this node never becomes a Kanban task.",
  "task.alreadyBound": "This node is already bound to task {task}, so there is nothing to create.",
  "task.agentsLoading": "The agent list has not loaded yet, so there is no assignee to pick. Nothing is sent until it loads — an invented name would be refused.",
  "task.noAgents": "The agent list holds no profiles and no assignees seen on the board, so there is nobody real to pick. A task nobody owns is never created.",
  "task.pickAssignee": "Pick a profile from the list above. That pick is the person’s choice the policy asks for; without it the task is not created.",
  "task.createBlurb": "Creates one Kanban task on the board this workflow is pinned to ({workflow}). Hermes has no re-assign tool, so the assignee you pick here is fixed at creation.",
  "task.assigneeFromList": "Assignee (from the agent list)",
  "task.assigneeLoading": "Assignee (agent list not loaded yet)",
  "task.createAck": "This creates a real Kanban task on the board for node “{node}”, assigned to {assignee} — fixed at creation, because Hermes cannot re-assign. Hermes’ dispatcher, not this plugin, decides when it runs.",
  "handoff.kind.comment": "comment",
  "handoff.kind.link": "link",
  "handoff.kind.review": "review",
  "handoff.kind.unblock": "unblock",
  "handoff.blurb.comment": "Writes a comment on the bound task. The host decides which worker sees it; this plugin does not wake a session.",
  "handoff.blurb.link": "Adds a parent→child dependency after the fact. It makes work available in an order; it does not start anything.",
  "handoff.blurb.review": "Moves the task to review. If you name a reviewer, the host reassigns the task to them — the host’s own reassignment, not ours.",
  "handoff.blurb.unblock": "The only sanctioned way out of blocked. It changes the task’s state on the board; the dispatcher still decides when it runs.",
  "handoff.controlNode": "{type} is a control-flow node; handoffs write to a Kanban task, and only task, review and recovery nodes have one.",
  "handoff.noTask": "This node has no Kanban task bound to it, so there is nothing to hand off to. Create the task first, or import the board that already has it.",
  "handoff.emptyComment": "A comment needs text — an empty comment is refused rather than posted blank.",
  "handoff.noSummary": "A review request needs a summary of what was done; without one nothing is sent.",
  "handoff.noParent": "A link needs a parent task this workflow owns. This revision records no incoming edge from a node that is bound to a Kanban task, so any parent would be a guess — nothing is offered.",
  "handoff.pickParent": "Pick which recorded parent this node should be linked under; the list holds the revision’s own edges, so the choice is between real dependencies.",
  "handoff.bodyLabel": "Text — posted verbatim as a comment on the task",
  "handoff.summaryLabel": "Summary — what was done (required for a review request)",
  "handoff.reviewerLabel": "Reviewer (optional, from the agent list)",
  "handoff.parentLabel": "Parent task (incoming edges of this node in revision {revision})",
  "handoff.unboundParents": "This node has incoming edges from {nodes}, but none of those nodes is bound to a Kanban task of this workflow, so there is nothing to link against. Create or import that parent first.",
  "handoff.targetFallback": "the task bound to {node}",
  "handoff.ack.comment": "The text above is posted as a comment on Kanban task {target} — visible to whoever reads that task, and it cannot be taken back from here.",
  "handoff.ack.link": "This links Kanban task {parent} as the PARENT of {target}, so the board holds {target} back until it is done — a dependency other work now waits on.",
  "handoff.ack.review": "This moves Kanban task {target} to review, which is a write another profile can see.",
  "handoff.ack.reviewTo": "This moves Kanban task {target} to review and reassigns it to {reviewer}, which is a write another profile can see.",
  "handoff.ack.unblock": "This unblocks Kanban task {target} on the board, making it eligible for Hermes’ dispatcher.",
  "sessions.focusedMark": "(focused)",
  "sessions.thisMark": "(this)",
  "sessions.ids": "{count} session ids",
  "sessions.noIds": "No event in our log carries a session id yet. An event without one is not evidence of a session, and this pane does not infer one.",
  "attention.replyLabel": "Reply to item #{id} — posted as a comment on task {task}",
  "attention.replyEmpty": "The reply is empty — it would be refused and the item stays open, so nothing is offered.",
  "row.question": "Question",
  "attention.questionsBadge": "{count} asking",
  "question.title": "A worker asks · {step}",
  "question.onCard": "The question is on card {task} — its worker ran in a bot without this plugin, so only the card has the words.",
  "question.answerLabel": "Your answer — goes to card {task}",
  "question.ack": "Your answer is posted as a comment on card {task} and the card continues, so {agent} reads it and goes on.",
  "attention.replyAckContinue": "Your reply is posted as a comment on card {task} and the card continues — it waits for a person until then (item #{id}).",
  "next.question": "{step} asks you something — answer in Needs Attention",
  "notify.question": "A worker asks you something",
  "notify.questionOnCard": "the question is on the card",
  "attention.replyAck": "The text above is posted as a comment on Kanban task {task} and attention item #{id} is marked resolved. The host — not this plugin — decides which worker reads that comment, and it appears under the host’s identity.",
  "attention.filter.open": "open",
  "attention.filter.resolved": "resolved",
  "attention.filter.dismissed": "dismissed",
  "attention.filter.all": "all",
  "attention.workflowValue": "{title} · board {board} · status {status}",
  "attention.taskNowValue": "status {status} · session {session}",
  "attention.taskGone": "The Kanban task this item pointed at is gone — {note}",
  "attention.noReplyBox": "No reply box: {note}",
  "attention.notOpen": "This item is {state}, so it is not offered a reply — the filter shows it for history.",
  "project.namePlaceholder": "Release notes",
  "project.goalPlaceholder": "Write release notes for 0.5 from the changelog",
  "define.titlePlaceholder": "Release notes bot",
  "graphCanvas.empty": "No graph exists yet — nothing has been projected for this workflow.",
  "graphCanvas.aria": "Workflow graph, {count} nodes",
  "graphCanvas.lease": "lease {lease}",
  "graphCanvas.type": "type {type}",
  "graphCanvas.state": "state {state}",
  "node.state.planned": "planned",
  "node.state.ready": "ready",
  "node.state.running": "running",
  "node.state.blocked": "blocked",
  "node.state.review": "in review",
  "node.state.done": "done",
  "node.state.failed": "failed",
  "node.state.cancelled": "cancelled",
  "node.state.unknown": "unknown",
  "node.state.not_started": "not started",
  "node.toolcall": "toolcall: {tool}",
  "node.blocked.needs_input": "waiting for an answer",
  "node.blocked.dependency": "waiting for another step",
  "node.blocked.capability": "needs another bot or tool",
  "node.blocked.transient": "held by a passing problem",
  "node.blocked.stopped": "stopped after failed attempts",
  "node.blocked.failed": "Hermes gave up after failures",
  "node.blocked.other": "blocked",
  "lifecycle.draft": "draft",
  "lifecycle.validated": "validated",
  "lifecycle.running": "running",
  "lifecycle.waiting": "waiting",
  "lifecycle.blocked": "blocked",
  "lifecycle.paused": "paused",
  "lifecycle.reviewing": "awaiting acceptance",
  "lifecycle.completed": "completed",
  "lifecycle.failed": "failed",
  "lifecycle.abandoned": "abandoned",
  "canvas.root.subtitle": "Planning & orchestration · {state}",
  "canvas.root.unknown": "orchestrator",
  "graphCanvas.selected": "selected",
  "studio.readyToComplete": "Every task is done, as the board reports it. Complete closes the workflow — nothing closes it on its own.",
  "studio.resizeLeft": "Resize the inspector column — drag or ← →; double-click or Enter resets",
  "studio.resizeRight": "Resize the plan column — drag or ← →; double-click or Enter resets",
  "notify.one": "The orchestrator needs you",
  "notify.many": "The orchestrator needs you ({count} new items)",
  "zoom.group": "Canvas size",
  "zoom.out": "Zoom out",
  "zoom.in": "Zoom in",
  "zoom.fit": "Fit",
  "zoom.fitHint": "Fit the plan to the column — never smaller than readable; a wider plan scrolls",
  "graphCanvas.agent": "agent {agent}",
  "worker.node.running": "running {for} · beat {beat} ago",
  "worker.node.runningStep": "running {for} · {step}",
  "worker.node.claimed": "claimed · worker starting",
  "worker.node.quiet": "no heartbeat for {quiet}",
  "worker.node.ended": "{outcome} · {ago} ago",
  "dry.title": "What would happen? — dry run",
  "dry.intro": "Shows what starting this plan would do — which tasks appear, in what order, for whom, what your click settles, where work will queue and what can go wrong — without creating anything and without calling a model.",
  "dry.run": "Show dry run",
  "dry.rerun": "Compute again",
  "dry.loading": "Computing…",
  "dry.failed": "The dry run could not be computed: {error}",
  "dry.noWrites": "A dry run writes nothing, creates no task and calls no model.",
  "dry.possible": "a start would work",
  "dry.blocked": "a start would not work yet",
  "dry.blocker.paused": "the workflow is paused",
  "dry.blocker.no_board": "no Kanban board could be resolved",
  "dry.blocker.policy": "the autonomy policy refuses even a confirmed click",
  "dry.blocker.nothing_to_create": "every task already exists or has nobody to do it",
  "dry.blocker.cards_at_once": "Cards at once is reached: start more when a card has finished",
  "dry.blocker.validator": "the plan fails check {code}",
  "dry.summary": "{create} Kanban tasks would be created ({skipped} skipped for lack of an assignee) · {steps} steps one after another · up to {parallel} at once · at most {attempts} attempts including automatic retries",
  "dry.held": "{count} held back by Cards at once ({cap}): {nodes}. Start them again when a card has finished.",
  "dry.wavesHead": "Order",
  "dry.waveCapped": " — {width} could run together, the policy allows {atOnce} at once",
  "dry.criticalPath": "Longest chain: {path}",
  "dry.agentsHead": "Who would do the work",
  "dry.col.tasks": "tasks",
  "dry.col.provider": "provider",
  "dry.col.known": "known to Hermes",
  "dry.noAgents": "No task has an assignee yet.",
  "dry.permissionsHead": "Permissions",
  "dry.you.click": "Your confirmed click is enough to start it (mode {mode}).",
  "dry.you.owed": "Even after your click this is still missing: {owed}",
  "dry.agent.may": "An agent may start these tasks on its own (mode {mode}).",
  "dry.agent.mayNot": "An agent may not start these tasks on its own (mode {mode}); a person starts them.",
  "dry.bottlenecksHead": "Where work will queue",
  "dry.bottleneck.join": "{nodes} waits for all {count} predecessors — the slowest decides",
  "dry.bottleneck.gate": "{count} of {of} tasks wait on {nodes}",
  "dry.bottleneck.parallel_cap": "{nodes}: {count} could run together, the policy allows {of} at once",
  "dry.bottleneck.one_assignee": "{count} of {of} tasks go to {name}",
  "dry.noBottlenecks": "No bottleneck found.",
  "dry.risksHead": "What can go wrong",
  "dry.severity.error": "blocks",
  "dry.severity.warning": "warning",
  "dry.severity.info": "note",
  "dry.risk.unassigned": "Nobody is chosen or planned for {nodes}; these tasks would be skipped.",
  "dry.risk.unknown_assignee": "The assignee of {nodes} is not in the agent list Hermes reports.",
  "dry.risk.paused": "The workflow is paused; nothing is created until it is resumed.",
  "dry.risk.no_board": "No Kanban board could be resolved, so a start would create nothing.",
  "dry.risk.agent_may_start": "In mode {mode} an agent may start these tasks without asking you.",
  "dry.risk.no_spend_cap": "No cost or token budget is set for this workflow.",
  "dry.noRisks": "Nothing found that would go wrong.",
  "dry.spend": "Cost: Hermes gives a plugin no token or cost forecast, so this preview estimates none. Each task runs on the model configured for its assignee.",
  "dry.budget": "Declared budget: {usd} USD.",
  "progress.none": "No plan yet — use “Plan & build”, or create one in the Graph tab and link it here.",
  "progress.aria": "Project progress {percent} %",
  "progress.line": "{done} of {planned} tasks done · {active} running · {waiting} queued · {stuck} need attention · {notStarted} not started",
  "agent.failed": "Planning agent: the hand-over failed — {detail}",
  "agent.working": "Planning agent is working (session {session})",
  "agent.waiting": "Planning agent is waiting for you (session {session})",
  "agent.idle": "Planning agent finished its turn — read what it said (session {session})",
  "agent.closed": "Planning session {session} is not live (closed, or the gateway restarted); its conversation is still stored",
  "agent.open": "Open session",
  "agent.openFailed": "Could not open the session: {error}",
  "project.showPlan": "Show plan: {title} ({done}/{planned})",
  "plan.button": "Plan & build",
  "plan.running": "Handing the brief to a new agent session…",
  "plan.ack": "This opens a new Hermes agent session in this profile and sends it the brief for “{name}”. It runs on your configured model and may cost tokens. The agent plans with the orchestrator tools; whether it may also start tasks or repair problems on its own is decided by the project’s autonomy (Settings tab), and the policy enforces it.",
  "plan.ok": "The brief went to session {session}. The agent is planning now: its plan appears under this project and in the Graph tab, and its questions appear in that session.",
  "plan.failed": "Planning did not start (step: {stage}): {error}",
  "plan.needsGoal": "add a description first: the planner needs to know what to build",
  "project.plans": "{count} plans",
  "project.archive": "Archive",
  "project.rename": "Rename",
  "project.restore": "Restore",
  "project.delete": "Delete",
  "project.close": "Close",
  "project.nameRequired": "a project needs a name",
  "project.ack.create": "This opens a project in this plugin’s own database. It holds plans; it creates no Kanban task and touches no repository.",
  "project.ack.archive": "This only hides “{name}” from the list. Nothing is deleted — its {count} plans stay exactly where they are.",
  "project.ack.restore": "This puts “{name}” back into the list.",
  "project.ack.delete": "The project “{name}” is removed from this plugin’s database, together with its project-only settings and its planning records. Its plans are NOT deleted — they are kept and merely unlinked. No Kanban task, no file, no Hermes session and no agent profile is touched.",
  "project.ack.rename": "This renames the project “{name}” to “{to}”. Only its name changes; its plans, their revisions and every Kanban task stay exactly as they are.",
  "project.renameSame": "that is already the project’s name",
  "project.link": "Link plan",
  "project.unlink": "Unlink",
  "project.pickWorkflow": "plan to link",
  "project.noWorkflows": "no plan exists yet — create one in the Graph tab first, then file it here",
  "project.ack.link": "This files “{plan}” under “{project}”. It changes one link row; the plan and every Kanban task stay exactly as they are.",
  "project.ack.unlink": "This takes “{plan}” out of “{project}”. The plan itself is untouched — only the link goes.",
  // ── completing a workflow ───────────────────────────────────────────────────
  "complete.noWorkflow": "no workflow selected — completing is per workflow",
  "complete.status": "status (re-read): {status}",
  "complete.alreadyDone": "this workflow already reads completed",
  "complete.send": "Complete the plan",
  "verdict.title": "Is the result right?",
  "verdict.none": "No verdict yet. Nothing here counts the plan as checked until a person says so.",
  "verdict.nowAccepted": "Accepted by {who} for revision {rev} ({at}).",
  "verdict.nowChanges": "Changes needed, said {who} for revision {rev} ({at}): {note}",
  "verdict.accept": "Accept",
  "verdict.changes": "Changes needed",
  "verdict.note": "What has to change",
  "verdict.notePlaceholder": "What is missing or wrong in the result?",
  "verdict.needNote": "Say what has to change first.",
  "verdict.ackAccept": "This records, as your statement, that the result of this revision is right. It runs no check of its own.",
  "verdict.ackChanges": "This records, as your statement, that the result needs the changes you wrote. Nothing is restarted by it.",
  "report.title": "Closing report",
  "report.goal": "Goal: {goal}",
  "report.done": "{done}/{total} steps done",
  "report.recoveries": "recoveries: {count}",
  "report.open": "open items: {count}",
  "report.noVerdict": "no verdict yet",
  "report.accepted": "accepted by a person",
  "report.changes": "changes needed",
  "report.step": "Step",
  "report.bot": "Bot",
  "report.state": "State",
  "report.took": "Took",
  "report.card": "Card",
  "report.note": "Verdict note: {note}",
  "report.basis": "Built from this plugin’s records and one read of the board; the workers’ own output is on their cards.",
  "complete.ack": "This marks “{name}” completed in this plugin’s own status column. Kanban stays the truth about the work: every bound card the last board read still shows unfinished is reported back as a gap, not hidden.",
  // ── read states, call outcomes, option labels ───────────────────────────────
  "read.reading": "{label}: reading…",
  "read.failed": "{label}: read failed — {error}",
  "readState.workflowDetail": "Workflow detail",
  "readState.agentRegistry": "Agent registry",
  "readState.board": "Board",
  "readState.inspector": "Inspector",
  "readState.attention": "Attention list",
  "gaps.title": "What this read cannot say",
  "gaps.more": "… {count} more",
  "gaps.none": "No gaps reported by this read.",
  "call.theRequest": "The request",
  "call.sent": "{label}: sent, waiting for the answer…",
  "call.notSatisfied": "This call did not satisfy:",
  "call.notCreated": "Not created:",
  "call.written": "written",
  "call.refused": "refused",
  "call.modePolicy": "{action} · mode says {verdict} — {reason}",
  "call.allowed": "allowed",
  "call.notAllowed": "not allowed",
  "agents.runElsewherePresent": "interface present (behaviour unmeasured)",
  "badge.readAt": "read {at}",
  "graph.selectHead": "Select a workflow above to read its head revision.",
  "agents.noneRead": "No agent could be read. The gaps below are the whole answer.",
  "board.returned": "{returned} of {total}",
  "board.noTasks": "no tasks",
  "board.noRows": "No task rows in this board. Task bodies and results are never read by this plugin, so they cannot appear here.",
  "board.readAt": "read {at}",
  "board.reread": "Re-read board",
  "graph.noBoundTasks": "no bound tasks",
  "graph.boardUnknown": "board unknown (see gaps)",
  "graph.boardMissing": "{missing} of {bound} card(s) not on the board",
  "graph.boardCards": "board: {done} of {total} done · {running} running · {blocked} blocked",
  "graph.notReadable": "Graph not readable: {error}",
  "graph.noNodes": "This revision has no nodes.",
  "inspector.selectWorkflow": "Select a workflow to inspect its nodes.",
  "option.current": "current",
  "option.select": "select…",
  "option.noAssignee": "no assignee option available",
  "option.selectAssignee": "select an assignee…",
  "option.noReviewer": "no reviewer option available",
  "option.leaveOwner": "— leave the current owner —",
  "option.noBoundParent": "no bound parent task in this revision",
  "option.selectParent": "select a parent…",
  "host.callFailed": "Host call did not complete (gateway socket: {gateway}).",
  "host.noStoredSessions": "Host returned no stored sessions.",
  "sessions.logFailed": "Session log read failed — {error}",
  "sessions.noneLive": "No live sessions in this gateway process (gateway socket: {gateway}).",
  "sessions.notIdle": "{count} not idle",
  "sessions.push": "push: sessions.changed ×{count}",
  "sessions.rereadHost": "Re-read host sessions",
  "sessions.rereadLog": "Re-read log",
  "inspector.reread": "Re-read inspector",
  "graph.rereadRevision": "Re-read revision",
  "agents.rereadRegistry": "Re-read registry",
  "attention.reread": "Re-read",
  "attention.totals": "open {open} · resolved {resolved} · dismissed {dismissed}",
  "attention.readUnknown": "board read time unknown",
  "attention.none": "No attention items for {workflow} in this read. That is the backend’s answer, not an empty default: the table was queried and nothing matched.",
  "attention.noneFiltered": "No {filter} attention items for {workflow} in this read. That is the backend’s answer, not an empty default: the table was queried and nothing matched.",
  "attention.anyWorkflow": "any workflow",
  // ── settings tab ────────────────────────────────────────────────────────────
  "tab.settings": "Settings",
  "tab.projects": "Projects",
  "studio.root": "Orchestrator",
  "studio.none": "No workflow selected — pick one in the Workflow panel, or create a project and let it be planned.",
  "noPlan.noProject.title": "No project yet",
  "noPlan.noProject.body": "Create a project and describe what should be built; its plan then shows here.",
  "noPlan.noPlan.title": "No project with a plan yet",
  "noPlan.noPlan.body": "Open a project under Projects and press “Plan & build”; its plan then shows here.",
  "noPlan.withoutProject": "Plans without a project: {count}. They are kept but not shown here; the expert view shows them, and under Projects a plan can be linked to a project.",
  "studio.rev": "revision {rev}",
  "studio.board": "board {board}",
  "studio.noBoard": "no board pinned",
  "metric.progress.label": "Verified progress",
  "metric.progress.basis": "finished tasks only, as the board reports them",
  "metric.progress.none": "no work planned yet",
  "metric.tasks.label": "Tasks",
  "metric.tasks.detail": "{active} running · {waiting} waiting · {stuck} stuck",
  "metric.workers.label": "Agents at work",
  "metric.workers.detail": "cards running right now, read from the board",
  "metric.eta.label": "Remaining time",
  "metric.eta.value": "unknown",
  "metric.eta.detail": "Hermes reports no run times, so nothing is estimated",
  "panel.plan.title": "Project plan",
  "panel.plan.empty": "The selected plan has no task nodes yet.",
  "panel.plan.count": "{done} of {planned} done",
  "panel.plan.revision": "Revision {rev} · {done}/{total} steps done",
  "panel.plan.unphased": "Other steps",
  "progress.title": "Timeline",
  "progress.span": "since {from}",
  "progress.noTimes": "Nothing has run yet, so there are no times to show. No forecast is drawn.",
  "progress.open": "still at work — the bar ends now",
  "progress.closed": "finished, as the board recorded it",
  "progress.now": "now",
  "progress.next": "Next action",
  "progress.toAttention": "Answer",
  "progress.toStep": "Show",
  "next.answer": "Answer: {problem} ({step})",
  "next.accept": "All steps are done: check the result and accept it, or ask for changes.",
  "next.paused": "The plan is paused: nothing new starts until you resume it.",
  "next.start": "Can start: {step} ({agent}) and {more} more",
  "next.running": "Running: {step} ({agent}) and {more} more",
  "next.startOne": "Can start: {step} ({agent})",
  "next.runningOne": "Running: {step} ({agent})",
  "next.nothing": "Nothing needs you right now.",
  "next.completed": "The plan is completed.",
  "next.abandoned": "The plan was abandoned.",
  "panel.order.title": "Order",
  "panel.order.note": "The order the plan's dependencies allow — not a time axis: Hermes reports no run times.",
  "panel.order.wave": "Wave {n}",
  "panel.activity": "Activity",
  "activity.all": "All",
  "activity.selected": "Selected node",
  "row.worker": "worker",
  "worker.trail.now": "now: {name}",
  "worker.trail.recent": "recent: {list}",
  "worker.trail.none": "no tool call yet",
  "worker.trail.unreadable": "live trail not readable: {error}",
  "worker.trail.basis": "Tool names only — read every 3 s, read-only, from the worker profile’s own session store while this node is selected and its attempt runs; never arguments, results or text",
  "worker.badge.running": "running",
  "worker.badge.claimed": "waiting",
  "worker.badge.quiet": "quiet",
  "worker.badge.ended": "ended",
  "worker.running": "attempt {attempt} on {profile} for {for} · heartbeat {beat} ago",
  "worker.claimed": "attempt {attempt} claimed {for} ago · its worker session has not started yet",
  "worker.quiet": "attempt {attempt} on {profile} · no heartbeat for {quiet}",
  "worker.ended": "attempt {attempt}: {outcome} · {ago} ago",
  "worker.open": "Open session",
  "worker.openHint": "Open the worker's session in profile “{profile}” (read-only until you write in it)",
  "inspector.nodes": "{count} nodes",
  "inspector.node": "Step",
  "scope.orchestrator": "orchestrator: {profile}",
  "scope.orchestratorHint": "Every read, write and planning session of this tab goes to this bot, whichever bot's chat is in focus. Change it under Settings ▸ Plugins ▸ Orchestrator.",
  "scope.follows": "follows the focused chat: {profile}",
  "choice.title": "Orchestrator bot",
  "choice.intro": "One bot is the orchestrator: it keeps the projects and plans, runs the planning and holds the controls. The Orchestrator tab works from every bot's chat and always talks to this one. All other bots stay workers on Hermes' shared Kanban board.",
  "choice.currentIs": "The orchestrator is “{profile}”.",
  "choice.none": "No orchestrator chosen yet: the tab follows whichever bot's chat is in focus.",
  "choice.checking": "checking…",
  "choice.ready": "ready · v{version}",
  "choice.missing": "not set up",
  "choice.error": "not reachable",
  "choice.use": "Use as orchestrator",
  "choice.installIn": "To set it up in “{profile}”, run these in the plugin's folder, then restart the gateway once:",
  "choice.recheck": "Check again",
  "choice.row": "Orchestrator",
  "choice.placeholder": "Choose a bot…",
  "choice.noneReady": "No bot has the orchestrator set up yet; set it up in one below.",
  "choice.setupOther": "Set it up in another bot",
  "choice.setupPick": "Bot to set up",
  "choice.ask.title": "Use “{profile}” as the orchestrator?",
  "choice.ask.body": "The projects and plans in “{from}” stay there. From now on the Orchestrator tab shows and changes the ones in “{to}”.",
  "choice.clear": "Follow the focused chat instead",
  "choice.open": "Choose the orchestrator bot",
  "choice.noRoutes": "This Hermes Desktop cannot list its bots for a plugin, so the tab follows the chat in focus.",
  "notHere.chosenTitle": "The orchestrator bot “{profile}” is not set up",
  "notHere.chosenBody": "You chose “{profile}” as the orchestrator, but no orchestrator backend answers there (not installed, not enabled, or older than this tab). Nothing is read from or written to any other bot instead.",
  "notHere.chooseOther": "Or choose another bot as the orchestrator:",
  "notHere.choose": "Or choose one bot as the orchestrator for all of them — then this tab works from every chat:",
  "studio.pickWorkflow": "Workflow",
  "studio.noWorkflows": "no workflow yet",
  "action.dryRun": "Dry run",
  "action.newWorkflow": "New workflow",
  "action.needsWorkflow": "Create or pick a workflow first",
  "action.policy": "Autonomy",
  "action.autonomy": "autonomy {mode}",
  "action.complete": "Complete",
  "action.pause": "Pause",
  "action.resume": "Resume",
  "canvas.meta": "board {board} · {bindings} card(s) bound · revision hash {hash}…",
  "bucket.done": "done",
  "bucket.active": "running",
  "bucket.waiting": "waiting",
  "bucket.stuck": "stuck",
  "bucket.not_started": "not started",
  "settings.title": "Orchestrator settings",
  "settings.intro": "These decide what the orchestrator may do on its own. They apply to orchestrator projects only — normal Hermes chats, your Hermes configuration and other plugins are not touched. The interface language follows Hermes Desktop.",
  "settings.scope.label": "Applies to",
  "settings.scope.global": "All projects (global default)",
  "settings.scope.project": "Project: {name}",
  "settings.source.default": "built-in default",
  "settings.source.global": "global value",
  "settings.source.project": "this project only",
  "settings.on": "on",
  "settings.off": "off",
  "settings.empty": "(empty)",
  "settings.change": "Change",
  "settings.reset": "Reset to {fallback}",
  "settings.send": "Save",
  "settings.saved": "Saved.",
  "settings.now": "Now: {value}",
  "settings.ask.title": "Change “{label}”?",
  "settings.ask.resetTitle": "Reset “{label}”?",
  "settings.bots.title": "Bots and what each is for",
  "settings.bots.summary": "Every bot Hermes has, found automatically. The switch decides whether the orchestrator may give it work; the line says what it is for, and the planner assigns work by it. An empty line: the bot is still used, just without a role.",
  "settings.bots.roleLabel": "What {name} is for",
  "settings.bots.rolePlaceholder": "What is this bot for? e.g. reviews code",
  "settings.bots.isDefault": "(default)",
  "settings.bots.lastOn": "At least one bot must be able to get work.",
  "settings.bots.ask.on": "Give work to “{name}”?",
  "settings.bots.ask.off": "Stop giving work to “{name}”?",
  "settings.bots.ack.on": "For {scope}, the orchestrator may give work to “{name}” from now on.",
  "settings.bots.ack.off": "For {scope}, the orchestrator gives “{name}” no new work: a plan that names it is refused, and no new card goes to it. Cards it already has keep running.",
  "settings.bots.ask.roles": "Save the roles?",
  "settings.bots.ack.roles": "For {scope}: {changes}. The planner assigns work by these roles from the next plan on.",
  "settings.bots.change.set": "{name} → “{role}”",
  "settings.bots.change.clear": "{name} → no role",
  "settings.bots.source": "“{label}”: {source}",
  "settings.unchanged": "that is already the value in force",
  "settings.tooLong": "limited to {max} characters",
  "settings.ack.set": "This changes “{label}” for {scope} from “{from}” to “{to}”. It changes what the orchestrator may do without asking you again, in orchestrator projects only.",
  "settings.ack.reset": "This removes the stored “{label}” for {scope}; it then falls back to {fallback}.",
  "settings.key.default_autonomy.label": "Autonomy for new plans",
  "settings.key.default_autonomy.summary": "Manual: the agent draws the plan, starting tasks needs your click. Assisted: it may start tasks and reports so you can veto. Autonomous: it acts within the policy limits.",
  "settings.key.auto_plan_on_create.label": "Plan automatically when a project is created",
  "settings.key.auto_plan_on_create.summary": "Starts the planning agent as soon as a project with a description exists. Off by default, because it starts a Hermes agent session on your configured model, which may cost tokens.",
  "settings.key.agent_roles.label": "What each bot is for",
  "settings.key.agent_roles.summary": "One line per bot, “bot: role”. The planner reads it and assigns work by it, and puts a review on a different bot than the work it checks. A bot without a line can still be used.",
  "settings.key.quiet_hours.label": "Quiet hours for desktop notifications",
  "settings.key.quiet_hours.summary": "A daily window like 22:00-07:00 (your computer’s time) without desktop notifications from the orchestrator. What comes up meanwhile is announced once, when it ends. Empty: none. Needs Attention is unaffected.",
  "settings.key.planner_instructions.label": "Extra instructions for the planner",
  "settings.key.planner_instructions.summary": "Appended to every planning brief: conventions, tools to prefer, what to avoid. It is guidance for the planner, never an override of the safety rules.",
  "settings.choice.manual": "Manual",
  "settings.choice.assisted": "Assisted",
  "settings.choice.autonomous": "Autonomous",
  // ── errors ──────────────────────────────────────────────────────────────────
  "error.noSession": "The host has not opened a session yet, so this read cannot run.",
  "error.rpcMissing": "This host version does not expose the call this action needs."
};

// src/locales/es.ts
var es = {
  // ── header ──────────────────────────────────────────────────────────────────
  "pane.title": "Hermes Visual Orchestrator",
  "pane.subtitle": "Flujos de trabajo, estado en vivo y Necesita atención sobre el tablero de Hermes.",
  "pane.reload": "Recargar",
  "advisor.title": "Asesor",
  "advisor.what": "El asesor vuelve a leer el tablero, abre un elemento en Necesita atención por cada problema que ve y —solo donde el plan permite reintentos automáticos— vuelve a intentar un paso que Hermes detuvo tras fallos repetidos. Nunca crea, edita ni reasigna una tarea, y no necesita ningún modelo.",
  "advisor.last": "Última comprobación {time} ({trigger}): {findings} hallazgo(s), {opened} elemento(s) nuevo(s), {performed} paso(s) reintentado(s), {held} pendiente(s) de tu decisión.",
  "advisor.never": "El asesor aún no ha comprobado nada, así que nada aquí indica que los planes estén bien.",
  "advisor.trigger.cron": "programada",
  "advisor.trigger.person": "por ti",
  "advisor.budget": "Recuperaciones automáticas en este plan: {used} de {cap} · modo {mode}",
  "advisor.run": "Comprobar ahora",
  "advisor.runHint": "Ejecutar el asesor una vez, ahora",
  "advisor.runAck": "Esto vuelve a leer ahora el tablero de este plan, abre elementos en Necesita atención para lo que encuentre y vuelve a intentar un paso detenido donde el plan permite reintentos automáticos.",
  "advisor.runAckAll": "Esto vuelve a leer ahora el tablero de cada plan, abre elementos en Necesita atención para lo que encuentre y vuelve a intentar un paso detenido donde su plan permite reintentos automáticos.",
  "advisor.recovered": "{node}: reintentado — {reason}",
  "advisor.held": "{node}: pendiente de tu decisión — {reason}",
  "advisor.job.button": "Programar",
  "advisor.job.hint": "Dejar que Hermes ejecute esta comprobación de forma programada",
  "advisor.job.what": "Hermes puede ejecutar la misma comprobación de forma programada, como la tarea {name} ({schedule}). Cada ejecución es un turno de agente, así que usa tu modelo. Permanece desactivada hasta que la actives; la eliminas de nuevo en Rutinas dentro de Hermes.",
  "advisor.job.unavailable": "Este Hermes no ofrece a los plugins ninguna forma de programar una tarea: {detail}",
  "advisor.job.ack": "Esto crea la tarea programada {name} en Hermes ({schedule}, un turno de agente cada vez).",
  "action.pauseFinished": "Este plan está {status}: no queda nada en él que pausar",
  "direction.label": "Flujo {arrow}",
  "direction.toRight": "El plan fluye de arriba abajo — mostrarlo de izquierda a derecha",
  "direction.toDown": "El plan fluye de izquierda a derecha — mostrarlo de arriba abajo",
  "retry.what": "Hermes dejó de intentar la tarjeta {task} tras fallos repetidos. Reintentarla pone a cero su contador de fallos, así el despachador le da nuevos intentos.",
  "retry.ack": "Esto desbloquea la tarjeta {task} para que el paso {node} se intente de nuevo; cuenta contra el presupuesto de recuperación de este plan.",
  "replay.boardGap": "No se pudieron leer los intentos del tablero ({gap}); esto muestra solo el registro de este plugin.",
  "view.col.started": "Inicio",
  "view.col.duration": "Duración",
  "view.stillRunning": "aún en curso",
  "view.timesBasis": "Inicio y Duración vienen del tablero: desde la primera toma de la tarjeta hasta su finalización, reintentos incluidos. Un paso sin tarjeta no tiene ninguno.",
  "backup.button": "Hacer copia ahora",
  "backup.hint": "Copiar ahora la base de datos del plugin a su carpeta de copias de seguridad",
  "backup.ack": "Esto copia la base de datos del plugin en backups/ dentro de {dir}; se conservan las cinco copias más recientes. Restaurar es copiar un archivo con el gateway detenido (README).",
  "view.group": "Mostrar el plan como",
  "view.graph": "Grafo",
  "view.list": "Lista",
  "view.count": "{n} {state}",
  "view.noWork": "No hay pasos de trabajo en este plan.",
  "view.notStarted": "sin iniciar",
  "view.unassigned": "sin asignar",
  "view.col.step": "Paso",
  "view.col.kind": "Tipo",
  "view.col.bot": "Bot",
  "view.col.state": "Estado",
  "view.col.card": "Tarjeta",
  "action.template": "Guardar como plantilla",
  "template.saveHint": "Conservar el grafo de este plan como plantilla para nuevos flujos de trabajo",
  "template.saveWhat": "Guarda el grafo de la revisión actual — sin tarjetas, sin autonomía, sin proyecto — como un archivo en la carpeta de datos del plugin.",
  "template.name": "Nombre de la plantilla",
  "template.description": "Para qué sirve (opcional)",
  "template.nameRequired": "Primero ponle un nombre a la plantilla",
  "template.ack.save": "Esto guarda el grafo del plan como la plantilla “{name}” (un archivo en la carpeta de datos del plugin).",
  "template.pick": "Empezar desde una plantilla",
  "template.none": "— ninguna: escribe el grafo tú mismo —",
  "template.builtin": "{name} (integrada)",
  "template.noDescription": "Sin descripción.",
  "template.delete": "Eliminar esta plantilla",
  "template.ack.delete": "La plantilla “{name}” se elimina definitivamente. Los planes creados a partir de ella quedan como están.",
  "first.title": "Primeros pasos",
  "first.count": "{done} de {of} listos",
  "first.intro": "Lo que el orquestador necesita antes de poder planificar y construir — leído de este bot, nada que rellenar dos veces. La flecha marca lo siguiente.",
  "first.allDone": "Todo está listo. Elige un plan arriba, o crea un proyecto y deja que se planifique.",
  "first.kind.recommended": "recomendado",
  "first.kind.optional": "opcional",
  "first.backend.title": "El backend del orquestador responde",
  "first.backend.done": "Este bot ejecuta el backend; las lecturas y escrituras van ahí.",
  "first.backend.open": "No es accesible desde aquí. Instala el plugin en este bot (README) y reinicia su gateway una vez.",
  "first.backend.unknown": "—",
  "first.bot.title": "Un bot es el orquestador",
  "first.bot.done": "Elegido: la pestaña habla con ese bot desde cualquier chat.",
  "first.bot.open": "Sin elegir: la pestaña sigue al bot cuyo chat tenga el foco. Elige uno en Configuración.",
  "first.bot.unknown": "Se podrá evaluar cuando responda el backend.",
  "first.bot.go": "Elegir el bot",
  "first.board.title": "Existe un tablero Kanban",
  "first.board.done": "Hermes informa de un tablero al que puede ir el trabajo.",
  "first.board.open": "Aún no hay tablero: ejecuta hermes kanban init (o hermes kanban boards create <name>) una vez.",
  "first.board.unknown": "Se podrá evaluar cuando responda el backend.",
  "first.agents.title": "Bots que pueden hacer el trabajo",
  "first.agents.done": "Hermes informa de bots a los que se pueden asignar tareas.",
  "first.agents.open": "Ningún bot informado: crea uno con hermes profile create <name>.",
  "first.agents.unknown": "Se podrá evaluar cuando responda el backend.",
  "first.autonomy.title": "Cuánto puede hacer por su cuenta",
  "first.autonomy.done": "Definido por ti en Configuración.",
  "first.autonomy.open": "Sigue en el modo Manual integrado: cada inicio necesita tu clic. Cámbialo en Configuración si quieres más.",
  "first.autonomy.unknown": "Se podrá evaluar cuando responda el backend.",
  "first.autonomy.go": "Abrir Configuración",
  "first.project.title": "Tu primer proyecto",
  "first.project.done": "Existe un proyecto.",
  "first.project.open": "Ponle nombre y describe lo que debe construirse, en una o dos frases.",
  "first.project.unknown": "Se podrá evaluar cuando responda el backend.",
  "first.project.go": "Crear un proyecto",
  "first.plan.title": "Un plan para él",
  "first.plan.done": "Existe un plan — elígelo arriba para verlo e iniciarlo.",
  "first.plan.open": "Pulsa Planificar y construir en el proyecto, o activa “Planificar automáticamente” en Configuración antes de crearlo.",
  "first.plan.unknown": "Se podrá evaluar cuando responda el backend.",
  "first.plan.go": "A los proyectos",
  "replay.start": "Reproducir",
  "replay.stop": "Vista en vivo",
  "replay.hint": "Recorrer los estados de los nodos tal como los registró el registro de eventos — no se vuelve a ejecutar nada",
  "replay.loading": "Leyendo el registro de eventos de este plan …",
  "replay.failed": "No se pudo leer el registro de eventos: {error}",
  "replay.empty": "Todavía nada ha registrado un cambio en un paso de este plan — ni el registro de este plugin ni el tablero.",
  "replay.back": "Un paso atrás",
  "replay.forward": "Un paso adelante",
  "replay.play": "Reproducir",
  "replay.pause": "Pausar",
  "replay.scrubber": "Posición en el historial del plan",
  "replay.step": "paso {n} de {of} · {time} · {type} → {node}: {state}",
  "replay.note": "Una mirada atrás a lo que se registró — el registro de este plugin y cada intento que guardó el tablero (board.attempt.*); no se vuelve a ejecutar nada, y nada no registrado se rellena.",
  "revisions.button": "rev {n} ▾",
  "revisions.hint": "Las revisiones del plan: por qué se guardó cada una, qué cambió, qué tarjetas existentes toca",
  "revisions.title": "Revisiones de este plan ({total})",
  "revisions.rev": "revisión {n}",
  "revisions.nodes": "nodos",
  "revisions.first": "La primera revisión: el plan tal como se guardó por primera vez.",
  "revisions.same": "Los mismos nodos y aristas que la revisión anterior.",
  "revisions.added": "+{count} ({names})",
  "revisions.removed": "−{count} ({names})",
  "revisions.changed": "cambiado: {name} ({fields})",
  "revisions.edges": "aristas +{added} / −{removed}",
  "revisions.impact": "Toca nodos que ya tienen tarjeta: {list}. Una revisión nunca cambia una tarjeta — se queda como se creó.",
  "zoom.fullscreen": "Pantalla completa",
  "zoom.fullscreenExit": "Salir de pantalla completa",
  "zoom.fullscreenHint": "Mostrar solo el plan, en toda la pantalla (Esc para salir)",
  "zoom.fullscreenExitHint": "Volver al estudio (Esc hace lo mismo)",
  "zoom.fullscreenUnavailable": "Esta ventana no permite pantalla completa",
  "zoom.fullscreenFailed": "Se rechazó la pantalla completa: {error}",
  "minimap.label": "Vista general de todo el plan; el marco es lo que ves",
  "minimap.hint": "Haz clic para traer esa parte del plan a la vista",
  "settings.key.allowed_agents.label": "Agentes permitidos",
  "settings.key.allowed_agents.summary": "A cuáles de los bots de Hermes puede dar trabajo el orquestador. Ninguno marcado: todos los bots que tenga Hermes. Se comprueba en el servidor allí donde el trabajo recibe un asignado — un plan guardado, una elección de agente, cada tarjeta nueva — y se nombra en las instrucciones del planificador.",
  "settings.agents.all": "todos los bots",
  "settings.agents.one": "Permitir {name}",
  "settings.agents.unknown": "no está entre los bots que Hermes informa ahora",
  "settings.agents.noneRead": "Ahora mismo no se pudo leer ninguna lista de bots; se mantiene la elección actual.",
  "diag.title": "Diagnóstico",
  "diag.save": "Guardar diagnóstico",
  "diag.saveHint": "Guardar un archivo de soporte: versiones, tamaños, sondeos y los últimos problemas — sin planes, prompts ni claves",
  "diag.loading": "Leyendo el diagnóstico …",
  "diag.what": "Lo que necesita un caso de soporte, leído de este bot: versiones, el tamaño de los datos, cada sondeo de capacidades y los últimos problemas que registró el registro de eventos.",
  "diag.versions": "{plugin} · esquema {schema} · Hermes {hermes}",
  "diag.size": "{mb} MB en {dir}",
  "diag.probes": "sondeos: {ok} correctos, {other} no correctos",
  "diag.noProblems": "Ningún problema en los últimos 2000 eventos.",
  "diag.noBackups": "Aún no hay copia de seguridad — se hace una cuando una actualización cambia la base de datos, o ahora con “Hacer copia ahora”.",
  "diag.backups": "{count} copia(s) de seguridad conservada(s) (antes de migraciones y a petición), la más reciente: {newest} (en backups/ junto a la base de datos).",
  "diag.problems": "{count} problema(s) en los últimos 2000 eventos — el más reciente:",
  "diag.saved": "Ofrecido como {file}.",
  "diag.note": "No está en el archivo: planes, prompts, cuerpos de tareas, comentarios, payloads, tickets y claves; tu carpeta personal se escribe como ~. El motivo de un problema puede nombrar un plan o una tarjeta por su título — léelo antes de compartir el archivo.",
  "emergency.button": "Parada de emergencia",
  "emergency.resumeButton": "Reanudar tras la parada",
  "emergency.hint": "Pausar todos los planes abiertos a la vez — solo nuestros próximos pasos; Hermes sigue despachando lo que está listo",
  "emergency.title": "Parada de emergencia",
  "emergency.scope": "Esto impide que el orquestador cree o cambie trabajo de Kanban para todos los planes abiertos a la vez. No impide que el despachador de Hermes inicie tarjetas que ya están listas, y los trabajadores en ejecución terminan su turno actual — para detener uno ahora, abre su sesión desde el inspector de nodos y detenlo allí.",
  "emergency.ack.stop": "Esto pausa ahora los {count} plan(es) abierto(s). No detiene las tarjetas listas ni los trabajadores en ejecución.",
  "emergency.ack.resume": "Esto reanuda los {count} plan(es) que pausó la parada de emergencia, cada uno al estado que tenía; los planes que pausaste tú mismo siguen pausados.",
  // ── tabs ────────────────────────────────────────────────────────────────────
  "tab.graph": "Flujo de trabajo",
  "tab.board": "Tablero e importación",
  "tab.agents": "Agentes",
  "tab.sessions": "Sesiones",
  "tab.attention": "Necesita atención ({count})",
  // ── backend / channel badges ────────────────────────────────────────────────
  "badge.backend.ok": "backend accesible",
  "badge.backend.unreachable": "backend inaccesible",
  "badge.backend.mismatch": "versiones de panel y backend no coinciden",
  "badge.live": "en vivo",
  "badge.stale": "desactualizado",
  "badge.pending": "sin lectura aún",
  "badge.plain": "leído",
  // ── graph pane ──────────────────────────────────────────────────────────────
  "graph.workflows": "Flujos de trabajo",
  "graph.graph": "Grafo",
  "graph.events": "Registro de eventos en vivo",
  "graph.noWorkflow": "Aún no hay flujo de trabajo — hay que crear un plan antes de poder dibujar un grafo.",
  "graph.selectWorkflow": "Selecciona un flujo de trabajo",
  // ── node inspector ──────────────────────────────────────────────────────────
  "inspector.title": "Inspector de nodos",
  "step.attempt": "intento {n}",
  "step.assignment": "Asignación",
  "step.agent": "Bot: {agent}",
  "step.ranAs": "este intento se ejecutó como {profile}",
  "step.why": "¿Por qué este bot?",
  "why.none": "Este paso aún no se ha asignado a nadie.",
  "why.fromPlan": "El plan nombra este bot para el paso.",
  "why.chosenByPerson": "Elegido por {who} para la revisión {rev}.",
  "why.chosenByAgent": "Elegido por el agente {who} para la revisión {rev}.",
  "why.role": "Su función: {role}",
  "why.noRole": "No tiene un rol escrito (Ajustes ▸ Para qué sirve cada bot).",
  "why.allowed": "Está en la lista de permitidos.",
  "why.notAllowed": "No está en la lista de permitidos ({list}): no se crea ninguna tarjeta para él.",
  "step.purpose": "Para qué sirve este paso",
  "step.result": "Debe dejar: {result}",
  "step.activity": "Actividad en vivo",
  "step.callNow": "{name} … (en curso)",
  "step.noLiveCalls": "Ningún worker llama a herramientas ahora (última ejecución: {status}).",
  "step.noRunYet": "La tarjeta existe; ningún worker la ha tomado aún.",
  "step.noCard": "Aún no hay tarjeta: este paso no se ha iniciado.",
  "step.openLive": "Abrir sesión en vivo",
  "step.openNoSession": "El tablero aún no indica una sesión de worker para este paso.",
  "step.instruct": "Enviar instrucción",
  "step.instructHint": "Escribir un comentario en la tarjeta de este paso; su worker lo lee",
  "step.instructNoCard": "No hay tarjeta donde escribir hasta que se inicie el paso.",
  "step.instructPlaceholder": "¿Qué debe hacer o saber el worker?",
  "step.instructEmpty": "Escribe primero la instrucción.",
  "step.instructAck": "Tu texto se añade como comentario a la tarjeta {task}, donde {agent} lo lee en su próximo turno; no detiene ni reinicia el paso.",
  "step.details": "Detalles técnicos",
  "inspector.noNode": "Ningún nodo seleccionado. Haz clic en un nodo del grafo para ver qué está haciendo.",
  "inspector.assignee": "Asignado",
  "inspector.status": "Estado",
  "inspector.lease": "Reserva",
  "inspector.dependencies": "Dependencias",
  "inspector.nextStep": "Siguiente paso",
  // ── board pane ──────────────────────────────────────────────────────────────
  "board.title": "Tablero Kanban (solo lectura)",
  "board.importPreview": "Vista previa de importación",
  "board.empty": "No hay ningún tablero Kanban legible en este host.",
  // ── agents pane ─────────────────────────────────────────────────────────────
  "agents.title": "Registro de agentes",
  "agents.count": "{count} agentes",
  "agents.empty": "Aún no hay ningún agente configurado para este orquestador.",
  // ── sessions ────────────────────────────────────────────────────────────────
  "sessions.live": "Sesiones en vivo — host session.active_list",
  "sessions.stored": "Sesiones guardadas — host session.list",
  "sessions.seen": "Sesiones vistas en nuestro propio registro",
  "sessions.rows": "{count} filas",
  "sessions.empty": "Aún no se ha observado ninguna sesión.",
  // ── attention ───────────────────────────────────────────────────────────────
  "attention.title": "Necesita atención",
  "attention.empty": "Ahora mismo nada necesita a una persona.",
  "attention.open": "Abiertos",
  "attention.resolved": "Resueltos",
  "attention.reply": "Responder",
  "attention.sendReply": "Enviar respuesta",
  "attention.limits": "Lo que esta lista no puede decir",
  // ── controls ────────────────────────────────────────────────────────────────
  "control.pause": "Pausar",
  "control.resume": "Reanudar",
  "control.paused": "en pausa",
  "control.running": "en ejecución",
  "control.ack": "He leído lo que hace esto",
  "control.cancel": "Cancelar",
  "control.noWorkflow": "Ningún flujo de trabajo seleccionado — la pausa es por flujo de trabajo.",
  // ── generic states ──────────────────────────────────────────────────────────
  "state.loading": "Cargando…",
  "state.empty": "Nada que mostrar.",
  "state.error": "Falló la lectura — {error}",
  "state.noSelection": "Nada seleccionado.",
  "state.retry": "Reintentar",
  // ── host state card ─────────────────────────────────────────────────────────
  "host.title": "Entorno",
  "host.viewport": "Ventana",
  "host.statusbar": "Barra de estado",
  // ── autonomy control ────────────────────────────────────────────────────────
  "policy.title": "Autonomía",
  "policy.current": "autonomía vigente (releída): {mode}",
  "policy.noWorkflow": "ningún flujo de trabajo seleccionado — la autonomía es por flujo de trabajo",
  "policy.noChange": "cambia primero el modo o un límite; enviar lo que ya está vigente solo escribiría una fila de auditoría",
  "policy.send": "Aplicar",
  "policy.ack": "Esto cambia lo que {plugin} puede hacer sin volver a preguntarte: de “{from}” a “{to}”. No puede conceder permisos que el propio Hermes niega, y nunca deja que un agente aumente su propia autonomía.",
  "policy.mode.manual": "Manual — preguntar antes de cada paso",
  "policy.mode.assisted": "Asistido — actuar y luego informar para que pueda vetar",
  "policy.mode.autonomous": "Autónomo — actuar dentro de los límites de arriba",
  "policy.mode.unattended": "Desatendido — solo el asesor programado, sin ediciones",
  "policy.mode.short.manual": "Manual",
  "policy.mode.short.assisted": "Asistido",
  "policy.mode.short.autonomous": "Autónomo",
  "policy.mode.short.unattended": "Desatendido",
  "limit.max_parallel_tasks.label": "Tarjetas a la vez",
  "limit.max_parallel_tasks.hint": "Cuántas tarjetas del plan pueden ejecutarse a la vez; un inicio no crea más",
  "limit.max_agents.label": "Bots a la vez",
  "limit.max_agents.hint": "Cuántos bots pueden trabajar en este plan a la vez",
  "limit.max_fan_out.label": "Ramas por división",
  "limit.max_fan_out.hint": "Cuántos pasos puede iniciar una división en paralelo",
  "limit.max_nodes.label": "Pasos en el plan",
  "limit.max_nodes.hint": "El plan más grande que puede tener este workflow",
  "limit.max_automatic_retries.label": "Reintentos automáticos por paso",
  "limit.max_automatic_retries.hint": "El tope para el permiso de un paso; 0 significa que nada se reintenta sin una persona",
  "limit.max_automatic_recoveries_per_workflow.label": "Recuperaciones automáticas por plan",
  "limit.max_automatic_recoveries_per_workflow.hint": "Después, cada problema adicional va a Necesita atención",
  "limit.blocked_attention_window_s.label": "Segundos bloqueada antes de un elemento",
  "limit.blocked_attention_window_s.hint": "Cuánto tiempo puede estar bloqueada una tarjeta antes de convertirse en un elemento de Necesita atención",
  "policy.limitInvalid": "Solo números enteros dentro de sus límites: {limits}",
  "policy.ackLimits": "También cambia: {limits}.",
  "head.mode": "Modo: {mode}",
  "head.attention": "{count} necesitan atención",
  "head.attentionOne": "1 necesita atención",
  "head.attentionHint": "Abrir Necesita atención de este plan",
  // ── create a workflow ───────────────────────────────────────────────────────
  "create.new": "Nuevo flujo de trabajo",
  "create.cancel": "Cancelar",
  "create.key": "Clave (única, sirve para volver a encontrar el flujo de trabajo)",
  "create.title": "Título (opcional)",
  "create.graph": "Plan como JSON — nodos y aristas",
  "create.noKey": "se necesita una clave: es como se vuelve a encontrar este flujo de trabajo",
  "create.send": "Guardar el plan",
  "create.ack": "Esto guarda un plan en la propia base de datos de este plugin. No crea ninguna tarea de Kanban, no inicia ningún agente y no toca ningún repositorio — crear las tareas es un paso aparte, confirmado por separado.",
  "create.invalid": "El plan no se envió: {error}",
  "create.none": "Aún no existe ningún flujo de trabajo en la propia base de datos de este plugin. Aquí no se finge nada: el grafo, el inspector y el informe de validación quedan vacíos hasta que se guarde una revisión.",
  "create.close": "Cerrar",
  // ── import a board ──────────────────────────────────────────────────────────
  "import.send": "Adoptar este tablero como plan",
  "import.ack": "Esto adopta el tablero que estás viendo como flujo de trabajo de este plugin. Lee ese tablero en solo lectura y escribe solo nuestras propias filas — no crea, edita ni reasigna ninguna tarea de Kanban, y no inicia nada.",
  "import.blocked": "la vista previa tiene errores del validador, así que importar guardaría un plan que no puede iniciarse: corrige el tablero o elige otro",
  // ── assign an agent ─────────────────────────────────────────────────────────
  "assign.title": "Asignar un bot",
  "assign.send": "Asignar",
  "assign.ack": "Esto registra “{agent}” como el agente del nodo “{node}”. Solo escribe nuestra propia fila — no se crea ninguna tarea de Kanban, no se inicia nada y no se concede ningún permiso.",
  "assign.pick": "elige un perfil de la lista de arriba: el backend cuenta esa elección como la elección del usuario, y sin ella no hay prueba de una elección",
  "assign.bound": "este nodo ya está vinculado a una tarea de Kanban; Hermes no tiene herramienta de reasignación, así que el asignado se fijó al crearla",
  "assign.same": "ese ya es el asignado de este nodo",
  "assign.noOptions": "no se ha leído ninguna opción de asignado: /agents aún no ha respondido, o este host no tiene perfiles",
  // ── projects ────────────────────────────────────────────────────────────────
  "project.title": "Proyectos",
  "project.none": "Aún no hay proyecto. Un proyecto es tu sistema de archivo: contiene planes, y eliminarlo no elimina ninguno de ellos.",
  "project.new": "Nuevo proyecto",
  "project.more": "Más …",
  "project.moreFor": "Más acciones para “{name}”",
  "project.export": "Exportar",
  "project.exportHint": "Guardar este proyecto como archivo: sus planes con todas las revisiones y su configuración — sin tarjetas de Kanban, sin autonomía",
  "project.exported": "Ofrecido como {file} — los planes con todas las revisiones; sin vínculos de Kanban, sin autonomía.",
  "project.exportFailed": "Falló la exportación: {error}",
  "project.duplicate": "Duplicar",
  "project.copyName": "{name} (copia)",
  "project.ack.duplicate": "Esto crea un proyecto nuevo “{to}” con copias de los {count} plan(es) de “{name}”; las copias empiezan como borradores en Manual, sin tarjetas de Kanban.",
  "project.import": "Importar",
  "project.importPick": "Importar un proyecto desde un archivo de exportación",
  "project.importPreview": "{plans} plan(es) con {revisions} revisión(es) de {file}",
  "project.importLeavesOut": "Nunca viajan en un archivo: tarjetas de Kanban (un plan importado empieza sin vincular), autonomía (todo plan empieza en Manual), eventos, elementos de Necesita atención y ejecuciones de planificación.",
  "project.importInvalid": "Este archivo no se puede importar: {reason}",
  "project.ack.import": "Esto crea el proyecto “{to}” con {plans} plan(es) de este archivo; empiezan como borradores en Manual, sin tarjetas de Kanban.",
  "project.importClose": "Cerrar",
  "project.search": "Buscar proyectos",
  "project.searchPlaceholder": "Buscar por nombre, objetivo o id",
  "project.searchCount": "{shown} de {total}",
  "project.searchNone": "Ningún proyecto coincide con “{query}”.",
  "project.name": "Nombre",
  "project.goal": "¿Qué debe construirse? (basta con una o dos frases; el planificador lo lee)",
  "project.ack.createAndPlan": "Esto abre un proyecto en la propia base de datos de este plugin y — porque “Planificar automáticamente” está activado en Configuración — inicia de inmediato una sesión de agente de Hermes que lo planifica con tu modelo configurado, lo que puede costar tokens.",
  "skew.backendBehind": "Actualizado, pero aún no activo: este panel es v{pane}, mientras el gateway sigue ejecutando el backend v{backend}. Reinicia el gateway (`hermes gateway restart`) y recarga esta pestaña; hasta entonces, todo lo más nuevo que v{backend} — configuración, planificación, progreso del proyecto — no está disponible o aparece como desconocido.",
  "skew.paneBehind": "Este panel (v{pane}) es más antiguo que el backend que ejecuta el gateway (v{backend}). Recarga esta pestaña para que la app cargue el panel instalado.",
  "scope.profile": "perfil: {profile}",
  "scope.profileHint": "El orquestador sigue al chat con el foco: todo lo que lee, escribe e inicia — proyectos, planes, agentes de planificación — pertenece a este perfil. Pon el foco en un chat de otro perfil para trabajar allí.",
  "badge.backend.notHere": "no configurado en este perfil",
  "notHere.title": "No configurado en el perfil “{profile}”",
  "notHere.body": "Este panel pertenece a Hermes Desktop y aparece en todos los perfiles, pero el orquestador en sí — sus datos, sus herramientas, su backend — se configura por perfil. El chat con el foco pertenece al perfil “{profile}”, y allí no responde ningún backend del orquestador: no está instalado en ese perfil, o no está activado. Por eso aquí no se lee nada, y nada puede escribirse por error en otro perfil.",
  "notHere.switch": "O bien pon el foco en un chat de un perfil donde esté configurado — el panel lo sigue al instante —",
  "notHere.install": "Para configurarlo en “{profile}”, ejecuta estas dos líneas en la carpeta del plugin y reinicia el gateway una vez:",
  "progress.unknown": "Progreso desconocido: el backend que se ejecuta en el gateway aún no lo informa (ver el aviso de arriba).",
  "control.pauseNoWorkflow": "pausa: ningún flujo de trabajo seleccionado",
  "control.statusReread": "estado del flujo de trabajo (releído): {status}",
  "control.alreadyPaused": "este flujo de trabajo ya está en pausa",
  "control.alreadyRunning": "este flujo de trabajo no está en pausa",
  "confirm.sending": "enviando…",
  "emergency.do.stop": "Detener todos los planes",
  "emergency.do.resume": "Reanudar los planes detenidos",
  "advisor.job.create": "Crear la comprobación programada",
  "project.importDo": "Importar proyecto",
  "project.createDo": "Crear proyecto",
  "project.createAndPlanDo": "Crear y planificar",
  "project.confirm.archive": "¿Archivar “{name}”?",
  "project.confirm.restore": "¿Volver a poner “{name}” en la lista?",
  "project.confirm.delete": "¿Eliminar el proyecto “{name}”?",
  "settings.resetDo": "Restablecer",
  "verdict.save": "Guardar veredicto",
  "task.createDo": "Crear tarjeta",
  "handoff.do.comment": "Publicar comentario",
  "handoff.do.link": "Vincular tarjetas",
  "handoff.do.review": "Enviar a revisión",
  "handoff.do.unblock": "Desbloquear",
  "pause.effect.pause": "El orquestador deja de crear o cambiar trabajo de Kanban para “{name}”. El despachador de Hermes NO se detiene: las tarjetas que ya están listas se siguen entregando a los trabajadores.",
  "pause.effect.resume": "El orquestador puede volver a crear y cambiar trabajo de Kanban para “{name}”. El estado vuelve a en ejecución (o validado si no hay revisión); no adivina cuál era el estado antes de la pausa — el tablero es la verdad sobre el trabajo.",
  "retry.do": "Reintentar",
  "attention.replyDo": "Enviar respuesta",
  "template.confirmDelete": "¿Eliminar la plantilla “{name}”?",
  "confirm.delete": "Eliminar",
  "template.saveDo": "Guardar plantilla",
  "confirm.title": "¿{action}?",
  "confirm.cancel": "Cancelar",
  "view.label": "Vista",
  "view.hint": "Simple muestra lo que necesitas para planificar y seguir el trabajo; Experto añade versiones, el registro de eventos, los hashes de revisión, la importación del tablero, las sesiones y el editor JSON.",
  "view.simple": "Simple",
  "view.expert": "Experto",
  "task.section": "Crear la tarjeta de este paso",
  "handoff.section": "Trabajar con la tarjeta",
  "log.pause": "Detener",
  "log.pauseHint": "Dejar de leer eventos nuevos hasta que vuelvas a ponerlo en vivo",
  "log.resume": "En vivo",
  "log.resumeHint": "Volver a leer eventos nuevos",
  "status.readFailed": "Falló la lectura del estado — {error}",
  "pane.intro": "Planifica y sigue el trabajo que varios agentes hacen juntos. Un proyecto contiene planes; un plan es un grafo de flujo de trabajo cuyos pasos se convierten en tarjetas de Kanban. Antes de escribir nada — un proyecto o una tarjeta, un traspaso, una respuesta, una pausa, una reanudación, finalizar un plan, un ajuste, un agente de planificación — una pequeña ventana dice lo que va a pasar y espera tu OK. Nada se despacha a tus espaldas: el propio despachador de Hermes decide cuándo se ejecuta una tarjeta. La vista Experto (arriba a la derecha) muestra de dónde lee cada vista.",
  "row.transport": "transporte",
  "row.policy": "política",
  "row.tasks": "tarea(s)",
  "row.kanban": "kanban",
  "row.contentHash": "hash del contenido",
  "row.board": "tablero",
  "row.bindings": "vínculos",
  "row.projectionRows": "filas de proyección",
  "row.id": "id",
  "row.type": "tipo",
  "row.assignee": "asignado",
  "row.retries": "reintentos",
  "row.prompt": "prompt",
  "row.boundTask": "tarea vinculada",
  "row.derivedState": "estado derivado",
  "row.kanbanStatus": "estado en kanban",
  "row.lease": "reserva",
  "row.basis": "base",
  "row.seenAt": "visto a las",
  "row.targetTask": "tarea destino",
  "row.focusedSession": "sesión con foco",
  "row.focusedProfile": "perfil con foco",
  "row.activeSession": "sesión activa",
  "row.gatewaySocket": "socket del gateway",
  "row.busy": "ocupado",
  "row.profile": "perfil",
  "row.model": "modelo",
  "row.cwd": "cwd",
  "row.viewport": "área visible",
  "row.workflow": "flujo de trabajo",
  "row.nodeTask": "nodo / tarea",
  "row.problem": "problema",
  "row.observedCause": "causa observada",
  "row.tried": "intentado",
  "row.options": "opciones",
  "row.recommendation": "recomendación",
  "row.waiting": "esperando",
  "row.afterAnswer": "tras tu respuesta",
  "value.noStepWaits": "no se nombra ningún paso del plan",
  "after.reply_resumes": "tu respuesta llega al worker como comentario en su tarjeta; puede continuar",
  "after.retry_or_change": "reintentar el paso, o cambiar el paso o su bot",
  "after.unblock_or_change": "la tarjeta espera en el tablero: desbloquéala allí o cambia el plan",
  "after.fix_plan": "no se ejecutó nada: guarda una revisión corregida del plan",
  "after.recreate": "vuelve a crear la tarjeta del paso o impórtala del tablero",
  "after.check_board": "revisa el tablero y luego concilia el plan",
  "after.decide": "decide una persona; nada sigue por sí solo",
  "row.modeContext": "contexto del modo",
  "row.created": "creado",
  "row.taskNow": "tarea ahora",
  "row.pauseMeans": "pausa significa",
  "row.replyDoor": "vía de respuesta",
  "col.node": "nodo",
  "col.rule": "regla",
  "col.finding": "hallazgo",
  "col.taskCreated": "tarea creada",
  "col.assignee": "asignado",
  "col.status": "estado",
  "col.type": "tipo",
  "col.nodeTask": "nodo / tarea",
  "col.source": "origen",
  "col.at": "a las",
  "col.agent": "agente",
  "col.profile": "perfil",
  "col.onBoard": "en el tablero",
  "col.gateway": "gateway",
  "col.model": "modelo",
  "col.skills": "skills",
  "col.task": "tarea",
  "col.lease": "reserva",
  "col.fails": "fallos",
  "col.session": "sesión",
  "col.messages": "msjs",
  "col.lastActive": "última actividad",
  "col.title": "título",
  "col.started": "iniciada",
  "col.host": "host",
  "col.events": "eventos",
  "col.last": "último",
  "value.yes": "sí",
  "value.no": "no",
  "value.unknown": "desconocido",
  "value.untitled": "(sin título)",
  "value.notBound": "— (sin vincular)",
  "value.policyDefault": "predeterminado de la política",
  "value.noBinding": "— (sin vínculo)",
  "value.neverObserved": "— (nunca observado)",
  "value.noneFocused": "— (ninguno con foco)",
  "value.freshDraft": "— (borrador nuevo)",
  "value.detached": "— (desacoplado)",
  "value.narrow": "estrecho",
  "value.nothingObserved": "— (no se registró nada observado)",
  "value.nothingRecorded": "— (nada registrado)",
  "value.noneOffered": "— (nada ofrecido)",
  "call.noReply": "No llegó respuesta, así que esta página no puede decir si se escribió algo. Abajo no se afirma nada; recarga y lee el estado en sí. Pulsar de nuevo es seguro — {handoff} y {create} responden a una repetición con “ya realizado” — pero esa es la garantía del backend, no una prueba de este panel.",
  "call.limitBreached": "límite superado: {limit}",
  "call.dismiss": "Descartar respuesta",
  "call.details": "Detalles",
  "call.lessDetails": "Menos detalles",
  "call.dismissNote": "solo oculta esta respuesta — no vuelve a enviar nada ni cambia lo que ocurrió",
  "graph.validationHead": "Validación de la revisión guardada",
  "graph.gapNoProjection": "no hay filas de proyección: el estado de estos nodos nunca se ha observado para este flujo de trabajo",
  "log.empty": "No hay eventos desde el cursor {cursor}. Este registro es nuestra propia tabla de solo anexado — una cola vacía significa que no pasó nada, no que el flujo esté roto.",
  "log.window": "Mostrando las últimas {shown} filas de una ventana de {window}. El cursor es una posición en el registro, no una marca de tiempo.",
  "agents.sources": "Los perfiles vienen de {source}; la presencia en el tablero, de los asignados vistos en las tareas. Modo distribuido: {distributed}.",
  "agents.default": "predeterminado",
  "agents.seenOnTasks": "visto en tareas",
  "agents.neverAssigned": "nunca asignado",
  "agents.gatewayRunning": "en ejecución",
  "agents.gatewayStopped": "detenido",
  "board.importPreviewTitle": "Vista previa de importación — en qué se convertirían estas tareas",
  "board.previewNodes": "{count} nodos",
  "board.previewFindings": "{errors} errores · {warnings} advertencias",
  "inspector.relatedEvents": "Eventos recientes que nombran este nodo",
  "inspector.nothingSelected": "Nada seleccionado. El inspector muestra solo lo que realmente contienen la revisión guardada y la proyección — un nodo sin vínculo ni fila de proyección lo dice en lugar de adivinar.",
  "task.notTaskNode": "{type} no es un nodo de tarea (task, review y recovery lo son), así que este nodo nunca se convierte en una tarea de Kanban.",
  "task.alreadyBound": "Este nodo ya está vinculado a la tarea {task}, así que no hay nada que crear.",
  "task.agentsLoading": "La lista de agentes aún no se ha cargado, así que no hay asignado que elegir. No se envía nada hasta que cargue — un nombre inventado sería rechazado.",
  "task.noAgents": "La lista de agentes no contiene perfiles ni asignados vistos en el tablero, así que no hay nadie real que elegir. Nunca se crea una tarea que no sea de nadie.",
  "task.pickAssignee": "Elige un perfil de la lista de arriba. Esa elección es la elección de la persona que pide la política; sin ella la tarea no se crea.",
  "task.createBlurb": "Crea una tarea de Kanban en el tablero al que está fijado este flujo de trabajo ({workflow}). Hermes no tiene herramienta de reasignación, así que el asignado que elijas aquí queda fijado al crearla.",
  "task.assigneeFromList": "Asignado (de la lista de agentes)",
  "task.assigneeLoading": "Asignado (la lista de agentes aún no se ha cargado)",
  "task.createAck": "Esto crea una tarea real de Kanban en el tablero para el nodo “{node}”, asignada a {assignee} — fijado al crearla, porque Hermes no puede reasignar. Es el despachador de Hermes, no este plugin, quien decide cuándo se ejecuta.",
  "handoff.kind.comment": "comentario",
  "handoff.kind.link": "vínculo",
  "handoff.kind.review": "revisión",
  "handoff.kind.unblock": "desbloquear",
  "handoff.blurb.comment": "Escribe un comentario en la tarea vinculada. El host decide qué trabajador lo ve; este plugin no despierta ninguna sesión.",
  "handoff.blurb.link": "Añade a posteriori una dependencia padre→hijo. Hace que el trabajo esté disponible en un orden; no inicia nada.",
  "handoff.blurb.review": "Mueve la tarea a revisión. Si nombras a un revisor, el host le reasigna la tarea — la reasignación propia del host, no la nuestra.",
  "handoff.blurb.unblock": "La única vía autorizada para salir de blocked. Cambia el estado de la tarea en el tablero; el despachador sigue decidiendo cuándo se ejecuta.",
  "handoff.controlNode": "{type} es un nodo de flujo de control; los traspasos escriben en una tarea de Kanban, y solo los nodos task, review y recovery tienen una.",
  "handoff.noTask": "Este nodo no tiene ninguna tarea de Kanban vinculada, así que no hay nada a lo que traspasar. Crea primero la tarea, o importa el tablero que ya la tiene.",
  "handoff.emptyComment": "Un comentario necesita texto — un comentario vacío se rechaza en lugar de publicarse en blanco.",
  "handoff.noSummary": "Una solicitud de revisión necesita un resumen de lo que se hizo; sin él no se envía nada.",
  "handoff.noParent": "Un vínculo necesita una tarea padre que pertenezca a este flujo de trabajo. Esta revisión no registra ninguna arista entrante desde un nodo vinculado a una tarea de Kanban, así que cualquier padre sería una suposición — no se ofrece nada.",
  "handoff.pickParent": "Elige bajo qué padre registrado debe vincularse este nodo; la lista contiene las aristas propias de la revisión, así que la elección es entre dependencias reales.",
  "handoff.bodyLabel": "Texto — se publica literalmente como comentario en la tarea",
  "handoff.summaryLabel": "Resumen — lo que se hizo (obligatorio para una solicitud de revisión)",
  "handoff.reviewerLabel": "Revisor (opcional, de la lista de agentes)",
  "handoff.parentLabel": "Tarea padre (aristas entrantes de este nodo en la revisión {revision})",
  "handoff.unboundParents": "Este nodo tiene aristas entrantes desde {nodes}, pero ninguno de esos nodos está vinculado a una tarea de Kanban de este flujo de trabajo, así que no hay nada con lo que vincular. Crea o importa primero ese padre.",
  "handoff.targetFallback": "la tarea vinculada a {node}",
  "handoff.ack.comment": "El texto de arriba se publica como comentario en la tarea de Kanban {target} — visible para quien lea esa tarea, y no se puede retirar desde aquí.",
  "handoff.ack.link": "Esto vincula la tarea de Kanban {parent} como PADRE de {target}, así que el tablero retiene {target} hasta que aquella esté hecha — una dependencia de la que ahora depende otro trabajo.",
  "handoff.ack.review": "Esto mueve la tarea de Kanban {target} a revisión, una escritura que otro perfil puede ver.",
  "handoff.ack.reviewTo": "Esto mueve la tarea de Kanban {target} a revisión y la reasigna a {reviewer}, una escritura que otro perfil puede ver.",
  "handoff.ack.unblock": "Esto desbloquea la tarea de Kanban {target} en el tablero, haciéndola elegible para el despachador de Hermes.",
  "sessions.focusedMark": "(con foco)",
  "sessions.thisMark": "(esta)",
  "sessions.ids": "{count} ids de sesión",
  "sessions.noIds": "Ningún evento de nuestro registro lleva aún un id de sesión. Un evento sin él no es prueba de una sesión, y este panel no la deduce.",
  "attention.replyLabel": "Respuesta al elemento #{id} — se publica como comentario en la tarea {task}",
  "attention.replyEmpty": "La respuesta está vacía — sería rechazada y el elemento seguiría abierto, así que no se ofrece nada.",
  "row.question": "Pregunta",
  "attention.questionsBadge": "{count} preguntando",
  "question.title": "Un worker pregunta · {step}",
  "question.onCard": "La pregunta está en la tarjeta {task}: su worker se ejecutó en un bot sin este plugin, así que solo la tarjeta tiene el texto.",
  "question.answerLabel": "Tu respuesta — va a la tarjeta {task}",
  "question.ack": "Tu respuesta se publica como comentario en la tarjeta {task} y la tarjeta continúa, para que {agent} la lea y siga.",
  "attention.replyAckContinue": "Tu respuesta se publica como comentario en la tarjeta {task} y la tarjeta continúa; hasta entonces espera a una persona (elemento #{id}).",
  "next.question": "{step} te pregunta algo: responde en Needs Attention",
  "notify.question": "Un worker te pregunta algo",
  "notify.questionOnCard": "la pregunta está en la tarjeta",
  "attention.replyAck": "El texto de arriba se publica como comentario en la tarea de Kanban {task} y el elemento de atención #{id} se marca como resuelto. El host — no este plugin — decide qué trabajador lee ese comentario, y aparece bajo la identidad del host.",
  "attention.filter.open": "abiertos",
  "attention.filter.resolved": "resueltos",
  "attention.filter.dismissed": "descartados",
  "attention.filter.all": "todos",
  "attention.workflowValue": "{title} · tablero {board} · estado {status}",
  "attention.taskNowValue": "estado {status} · sesión {session}",
  "attention.taskGone": "La tarea de Kanban a la que apuntaba este elemento ya no existe — {note}",
  "attention.noReplyBox": "Sin cuadro de respuesta: {note}",
  "attention.notOpen": "Este elemento está {state}, así que no se le ofrece respuesta — el filtro lo muestra como historial.",
  "project.namePlaceholder": "Notas de la versión",
  "project.goalPlaceholder": "Escribir las notas de la versión 0.5 a partir del changelog",
  "define.titlePlaceholder": "Bot de notas de la versión",
  "graphCanvas.empty": "Aún no existe ningún grafo — no se ha proyectado nada para este flujo de trabajo.",
  "graphCanvas.aria": "Grafo del flujo de trabajo, {count} nodos",
  "graphCanvas.lease": "reserva {lease}",
  "graphCanvas.type": "tipo {type}",
  "graphCanvas.state": "estado {state}",
  "node.state.planned": "planificada",
  "node.state.ready": "lista",
  "node.state.running": "en curso",
  "node.state.blocked": "bloqueada",
  "node.state.review": "en revisión",
  "node.state.done": "hecha",
  "node.state.failed": "fallida",
  "node.state.cancelled": "cancelada",
  "node.state.unknown": "desconocido",
  "node.state.not_started": "sin empezar",
  "node.toolcall": "llamada a herramienta: {tool}",
  "node.blocked.needs_input": "espera una respuesta",
  "node.blocked.dependency": "espera otro paso",
  "node.blocked.capability": "necesita otro bot o herramienta",
  "node.blocked.transient": "detenida por un problema pasajero",
  "node.blocked.stopped": "detenida tras intentos fallidos",
  "node.blocked.failed": "Hermes se rindió tras los fallos",
  "node.blocked.other": "bloqueada",
  "lifecycle.draft": "borrador",
  "lifecycle.validated": "validado",
  "lifecycle.running": "en curso",
  "lifecycle.waiting": "esperando",
  "lifecycle.blocked": "bloqueado",
  "lifecycle.paused": "en pausa",
  "lifecycle.reviewing": "pendiente de aceptación",
  "lifecycle.completed": "completado",
  "lifecycle.failed": "fallido",
  "lifecycle.abandoned": "abandonado",
  "canvas.root.subtitle": "Planificación y orquestación · {state}",
  "canvas.root.unknown": "orquestador",
  "graphCanvas.selected": "seleccionado",
  "studio.readyToComplete": "Todas las tareas están hechas, según informa el tablero. Finalizar cierra el flujo de trabajo — nada lo cierra por sí solo.",
  "studio.resizeLeft": "Redimensionar la columna del inspector — arrastra o ← →; doble clic o Intro restablece",
  "studio.resizeRight": "Redimensionar la columna del plan — arrastra o ← →; doble clic o Intro restablece",
  "notify.one": "El orquestador te necesita",
  "notify.many": "El orquestador te necesita ({count} elementos nuevos)",
  "zoom.group": "Tamaño del lienzo",
  "zoom.out": "Alejar",
  "zoom.in": "Acercar",
  "zoom.fit": "Ajustar",
  "zoom.fitHint": "Ajustar el plan a la columna — nunca más pequeño de lo legible; un plan más ancho se desplaza",
  "graphCanvas.agent": "agente {agent}",
  "worker.node.running": "en ejecución {for} · latido hace {beat}",
  "worker.node.runningStep": "en ejecución {for} · {step}",
  "worker.node.claimed": "tomada · el trabajador está arrancando",
  "worker.node.quiet": "sin latido desde hace {quiet}",
  "worker.node.ended": "{outcome} · hace {ago}",
  "dry.title": "¿Qué pasaría? — simulación",
  "dry.intro": "Muestra lo que haría iniciar este plan — qué tareas aparecen, en qué orden, para quién, qué resuelve tu clic, dónde se acumulará el trabajo y qué puede salir mal — sin crear nada y sin llamar a ningún modelo.",
  "dry.run": "Mostrar simulación",
  "dry.rerun": "Calcular de nuevo",
  "dry.loading": "Calculando…",
  "dry.failed": "No se pudo calcular la simulación: {error}",
  "dry.noWrites": "Una simulación no escribe nada, no crea ninguna tarea y no llama a ningún modelo.",
  "dry.possible": "un inicio funcionaría",
  "dry.blocked": "un inicio aún no funcionaría",
  "dry.blocker.paused": "el flujo de trabajo está en pausa",
  "dry.blocker.no_board": "no se pudo resolver ningún tablero Kanban",
  "dry.blocker.policy": "la política de autonomía rechaza incluso un clic confirmado",
  "dry.blocker.nothing_to_create": "cada tarea ya existe o no tiene a nadie que la haga",
  "dry.blocker.cards_at_once": "Se alcanzó Tarjetas a la vez: inicia más cuando termine una tarjeta",
  "dry.blocker.validator": "el plan no supera la comprobación {code}",
  "dry.summary": "Se crearían {create} tareas de Kanban ({skipped} omitidas por falta de asignado) · {steps} pasos uno tras otro · hasta {parallel} a la vez · como máximo {attempts} intentos, incluidos los reintentos automáticos",
  "dry.held": "{count} retenida(s) por Tarjetas a la vez ({cap}): {nodes}. Vuelve a iniciarlas cuando termine una tarjeta.",
  "dry.wavesHead": "Orden",
  "dry.waveCapped": " — {width} podrían ejecutarse juntas, la política permite {atOnce} a la vez",
  "dry.criticalPath": "Cadena más larga: {path}",
  "dry.agentsHead": "Quién haría el trabajo",
  "dry.col.tasks": "tareas",
  "dry.col.provider": "proveedor",
  "dry.col.known": "conocido por Hermes",
  "dry.noAgents": "Ninguna tarea tiene asignado todavía.",
  "dry.permissionsHead": "Permisos",
  "dry.you.click": "Tu clic confirmado basta para iniciarlo (modo {mode}).",
  "dry.you.owed": "Incluso tras tu clic todavía falta esto: {owed}",
  "dry.agent.may": "Un agente puede iniciar estas tareas por su cuenta (modo {mode}).",
  "dry.agent.mayNot": "Un agente no puede iniciar estas tareas por su cuenta (modo {mode}); las inicia una persona.",
  "dry.bottlenecksHead": "Dónde se acumulará el trabajo",
  "dry.bottleneck.join": "{nodes} espera a los {count} predecesores — decide el más lento",
  "dry.bottleneck.gate": "{count} de {of} tareas esperan a {nodes}",
  "dry.bottleneck.parallel_cap": "{nodes}: {count} podrían ejecutarse juntas, la política permite {of} a la vez",
  "dry.bottleneck.one_assignee": "{count} de {of} tareas van a {name}",
  "dry.noBottlenecks": "No se encontró ningún cuello de botella.",
  "dry.risksHead": "Qué puede salir mal",
  "dry.severity.error": "bloquea",
  "dry.severity.warning": "advertencia",
  "dry.severity.info": "nota",
  "dry.risk.unassigned": "Nadie está elegido ni previsto para {nodes}; estas tareas se omitirían.",
  "dry.risk.unknown_assignee": "El asignado de {nodes} no está en la lista de agentes que informa Hermes.",
  "dry.risk.paused": "El flujo de trabajo está en pausa; no se crea nada hasta que se reanude.",
  "dry.risk.no_board": "No se pudo resolver ningún tablero Kanban, así que un inicio no crearía nada.",
  "dry.risk.agent_may_start": "En el modo {mode} un agente puede iniciar estas tareas sin preguntarte.",
  "dry.risk.no_spend_cap": "No hay presupuesto de coste ni de tokens definido para este flujo de trabajo.",
  "dry.noRisks": "No se encontró nada que pudiera salir mal.",
  "dry.spend": "Coste: Hermes no da a un plugin ninguna previsión de tokens ni de coste, así que esta vista previa no estima ninguna. Cada tarea se ejecuta con el modelo configurado para su asignado.",
  "dry.budget": "Presupuesto declarado: {usd} USD.",
  "progress.none": "Aún no hay plan — usa “Planificar y construir”, o crea uno en la pestaña Grafo y vincúlalo aquí.",
  "progress.aria": "Progreso del proyecto {percent} %",
  "progress.line": "{done} de {planned} tareas hechas · {active} en ejecución · {waiting} en cola · {stuck} necesitan atención · {notStarted} sin iniciar",
  "agent.failed": "Agente de planificación: falló el traspaso — {detail}",
  "agent.working": "El agente de planificación está trabajando (sesión {session})",
  "agent.waiting": "El agente de planificación te está esperando (sesión {session})",
  "agent.idle": "El agente de planificación terminó su turno — lee lo que dijo (sesión {session})",
  "agent.closed": "La sesión de planificación {session} no está en vivo (cerrada, o el gateway se reinició); su conversación sigue guardada",
  "agent.open": "Abrir sesión",
  "agent.openFailed": "No se pudo abrir la sesión: {error}",
  "project.showPlan": "Mostrar plan: {title} ({done}/{planned})",
  "plan.button": "Planificar y construir",
  "plan.running": "Entregando las instrucciones a una nueva sesión de agente…",
  "plan.ack": "Esto abre una nueva sesión de agente de Hermes en este perfil y le envía las instrucciones para “{name}”. Se ejecuta con tu modelo configurado y puede costar tokens. El agente planifica con las herramientas del orquestador; si también puede iniciar tareas o reparar problemas por su cuenta lo decide la autonomía del proyecto (pestaña Configuración), y la política lo hace cumplir.",
  "plan.ok": "Las instrucciones fueron a la sesión {session}. El agente está planificando: su plan aparece bajo este proyecto y en la pestaña Grafo, y sus preguntas aparecen en esa sesión.",
  "plan.failed": "La planificación no se inició (paso: {stage}): {error}",
  "plan.needsGoal": "añade primero una descripción: el planificador necesita saber qué construir",
  "project.plans": "{count} planes",
  "project.archive": "Archivar",
  "project.rename": "Renombrar",
  "project.restore": "Restaurar",
  "project.delete": "Eliminar",
  "project.close": "Cerrar",
  "project.nameRequired": "un proyecto necesita un nombre",
  "project.ack.create": "Esto abre un proyecto en la propia base de datos de este plugin. Contiene planes; no crea ninguna tarea de Kanban y no toca ningún repositorio.",
  "project.ack.archive": "Esto solo oculta “{name}” de la lista. No se elimina nada — sus {count} planes se quedan exactamente donde están.",
  "project.ack.restore": "Esto vuelve a poner “{name}” en la lista.",
  "project.ack.delete": "El proyecto “{name}” se quita de la base de datos de este plugin, junto con sus ajustes propios del proyecto y sus registros de planificación. Sus planes NO se eliminan — se conservan y solo se desvinculan. No se toca ninguna tarea de Kanban, ningún archivo, ninguna sesión de Hermes ni ningún perfil de agente.",
  "project.ack.rename": "Esto cambia el nombre del proyecto “{name}” a “{to}”. Solo cambia su nombre; sus planes, sus revisiones y todas las tareas de Kanban se quedan exactamente como están.",
  "project.renameSame": "ese ya es el nombre del proyecto",
  "project.link": "Vincular plan",
  "project.unlink": "Desvincular",
  "project.pickWorkflow": "plan que vincular",
  "project.noWorkflows": "aún no existe ningún plan — crea uno primero en la pestaña Grafo y luego archívalo aquí",
  "project.ack.link": "Esto archiva “{plan}” bajo “{project}”. Cambia una fila de vínculo; el plan y todas las tareas de Kanban se quedan exactamente como están.",
  "project.ack.unlink": "Esto saca “{plan}” de “{project}”. El plan en sí no se toca — solo desaparece el vínculo.",
  // ── completing a workflow ───────────────────────────────────────────────────
  "complete.noWorkflow": "ningún flujo de trabajo seleccionado — finalizar es por flujo de trabajo",
  "complete.status": "estado (releído): {status}",
  "complete.alreadyDone": "este flujo de trabajo ya figura como completado",
  "complete.send": "Completar el plan",
  "verdict.title": "¿Es correcto el resultado?",
  "verdict.none": "Aún no hay veredicto. Nada aquí da el plan por revisado hasta que una persona lo diga.",
  "verdict.nowAccepted": "Aceptado por {who} para la revisión {rev} ({at}).",
  "verdict.nowChanges": "Se necesitan cambios, dijo {who} para la revisión {rev} ({at}): {note}",
  "verdict.accept": "Aceptar",
  "verdict.changes": "Se necesitan cambios",
  "verdict.note": "Qué debe cambiar",
  "verdict.notePlaceholder": "¿Qué falta o está mal en el resultado?",
  "verdict.needNote": "Indica primero qué debe cambiar.",
  "verdict.ackAccept": "Esto registra, como afirmación tuya, que el resultado de esta revisión es correcto. No ejecuta ninguna comprobación propia.",
  "verdict.ackChanges": "Esto registra, como afirmación tuya, que el resultado necesita los cambios que escribiste. No se reinicia nada.",
  "report.title": "Informe de cierre",
  "report.goal": "Objetivo: {goal}",
  "report.done": "{done}/{total} pasos hechos",
  "report.recoveries": "recuperaciones: {count}",
  "report.open": "elementos abiertos: {count}",
  "report.noVerdict": "aún sin veredicto",
  "report.accepted": "aceptado por una persona",
  "report.changes": "se necesitan cambios",
  "report.step": "Paso",
  "report.bot": "Bot",
  "report.state": "Estado",
  "report.took": "Duración",
  "report.card": "Tarjeta",
  "report.note": "Nota del veredicto: {note}",
  "report.basis": "Hecho con los registros de este plugin y una lectura del tablero; el trabajo de los workers está en sus tarjetas.",
  "complete.ack": "Esto marca “{name}” como completado en la propia columna de estado de este plugin. Kanban sigue siendo la verdad sobre el trabajo: cada tarjeta vinculada que la última lectura del tablero aún muestra sin terminar se informa como un hueco, no se oculta.",
  // ── read states, call outcomes, option labels ───────────────────────────────
  "read.reading": "{label}: leyendo…",
  "read.failed": "{label}: falló la lectura — {error}",
  "readState.workflowDetail": "Detalle del flujo de trabajo",
  "readState.agentRegistry": "Registro de agentes",
  "readState.board": "Tablero",
  "readState.inspector": "Inspector",
  "readState.attention": "Lista de atención",
  "gaps.title": "Lo que esta lectura no puede decir",
  "gaps.more": "… {count} más",
  "gaps.none": "Esta lectura no informa de ningún hueco.",
  "call.theRequest": "La solicitud",
  "call.sent": "{label}: enviado, esperando la respuesta…",
  "call.notSatisfied": "Esta llamada no cumplió:",
  "call.notCreated": "No creado:",
  "call.written": "escrito",
  "call.refused": "rechazado",
  "call.modePolicy": "{action} · el modo dice {verdict} — {reason}",
  "call.allowed": "permitido",
  "call.notAllowed": "no permitido",
  "agents.runElsewherePresent": "interfaz presente (comportamiento sin medir)",
  "badge.readAt": "leído {at}",
  "graph.selectHead": "Selecciona arriba un flujo de trabajo para leer su revisión actual.",
  "agents.noneRead": "No se pudo leer ningún agente. Los huecos de abajo son toda la respuesta.",
  "board.returned": "{returned} de {total}",
  "board.noTasks": "sin tareas",
  "board.noRows": "No hay filas de tareas en este tablero. Este plugin nunca lee los cuerpos ni los resultados de las tareas, así que no pueden aparecer aquí.",
  "board.readAt": "leído {at}",
  "board.reread": "Releer tablero",
  "graph.noBoundTasks": "sin tareas vinculadas",
  "graph.boardUnknown": "tablero desconocido (ver huecos)",
  "graph.boardMissing": "{missing} de {bound} tarjeta(s) no están en el tablero",
  "graph.boardCards": "tablero: {done} de {total} hechas · {running} en ejecución · {blocked} bloqueadas",
  "graph.notReadable": "Grafo no legible: {error}",
  "graph.noNodes": "Esta revisión no tiene nodos.",
  "inspector.selectWorkflow": "Selecciona un flujo de trabajo para inspeccionar sus nodos.",
  "option.current": "actual",
  "option.select": "seleccionar…",
  "option.noAssignee": "no hay ninguna opción de asignado disponible",
  "option.selectAssignee": "selecciona un asignado…",
  "option.noReviewer": "no hay ninguna opción de revisor disponible",
  "option.leaveOwner": "— dejar el propietario actual —",
  "option.noBoundParent": "no hay tarea padre vinculada en esta revisión",
  "option.selectParent": "selecciona un padre…",
  "host.callFailed": "La llamada al host no se completó (socket del gateway: {gateway}).",
  "host.noStoredSessions": "El host no devolvió sesiones guardadas.",
  "sessions.logFailed": "Falló la lectura del registro de sesiones — {error}",
  "sessions.noneLive": "No hay sesiones en vivo en este proceso del gateway (socket del gateway: {gateway}).",
  "sessions.notIdle": "{count} no inactivas",
  "sessions.push": "push: sessions.changed ×{count}",
  "sessions.rereadHost": "Releer sesiones del host",
  "sessions.rereadLog": "Releer registro",
  "inspector.reread": "Releer inspector",
  "graph.rereadRevision": "Releer revisión",
  "agents.rereadRegistry": "Releer registro",
  "attention.reread": "Releer",
  "attention.totals": "abiertos {open} · resueltos {resolved} · descartados {dismissed}",
  "attention.readUnknown": "hora de lectura del tablero desconocida",
  "attention.none": "No hay elementos de atención para {workflow} en esta lectura. Es la respuesta del backend, no un valor vacío por defecto: se consultó la tabla y nada coincidió.",
  "attention.noneFiltered": "No hay elementos de atención {filter} para {workflow} en esta lectura. Es la respuesta del backend, no un valor vacío por defecto: se consultó la tabla y nada coincidió.",
  "attention.anyWorkflow": "cualquier flujo de trabajo",
  // ── settings tab ────────────────────────────────────────────────────────────
  "tab.settings": "Configuración",
  "tab.projects": "Proyectos",
  "studio.root": "Orquestador",
  "studio.none": "Ningún flujo de trabajo seleccionado — elige uno en el panel Flujo de trabajo, o crea un proyecto y deja que se planifique.",
  "noPlan.noProject.title": "Aún no hay proyectos",
  "noPlan.noProject.body": "Crea un proyecto y describe qué hay que construir; su plan aparece luego aquí.",
  "noPlan.noPlan.title": "Aún no hay ningún proyecto con plan",
  "noPlan.noPlan.body": "Abre un proyecto en Proyectos y pulsa “Planificar y construir”; su plan aparece luego aquí.",
  "noPlan.withoutProject": "Planes sin proyecto: {count}. Se conservan, pero aquí no se muestran; la vista Experto los muestra, y en Proyectos se puede vincular un plan a un proyecto.",
  "studio.rev": "revisión {rev}",
  "studio.board": "tablero {board}",
  "studio.noBoard": "ningún tablero fijado",
  "metric.progress.label": "Progreso verificado",
  "metric.progress.basis": "solo tareas terminadas, según informa el tablero",
  "metric.progress.none": "aún no hay trabajo planificado",
  "metric.tasks.label": "Tareas",
  "metric.tasks.detail": "{active} en ejecución · {waiting} en espera · {stuck} atascadas",
  "metric.workers.label": "Agentes trabajando",
  "metric.workers.detail": "tarjetas en ejecución ahora mismo, leídas del tablero",
  "metric.eta.label": "Tiempo restante",
  "metric.eta.value": "desconocido",
  "metric.eta.detail": "Hermes no informa tiempos de ejecución, así que no se estima nada",
  "panel.plan.title": "Plan del proyecto",
  "panel.plan.empty": "El plan seleccionado aún no tiene nodos de tarea.",
  "panel.plan.count": "{done} de {planned} hechas",
  "panel.plan.revision": "Revisión {rev} · {done}/{total} pasos hechos",
  "panel.plan.unphased": "Otros pasos",
  "progress.title": "Cronología",
  "progress.span": "desde {from}",
  "progress.noTimes": "Aún no se ha ejecutado nada, así que no hay tiempos. No se dibuja ningún pronóstico.",
  "progress.open": "aún en curso — la barra termina ahora",
  "progress.closed": "terminado, según el tablero",
  "progress.now": "ahora",
  "progress.next": "Siguiente acción",
  "progress.toAttention": "Responder",
  "progress.toStep": "Mostrar",
  "next.answer": "Responder: {problem} ({step})",
  "next.accept": "Todos los pasos están hechos: revisa el resultado y acéptalo, o pide cambios.",
  "next.paused": "El plan está en pausa: nada nuevo empieza hasta que lo reanudes.",
  "next.start": "Puede empezar: {step} ({agent}) y {more} más",
  "next.running": "En curso: {step} ({agent}) y {more} más",
  "next.startOne": "Puede empezar: {step} ({agent})",
  "next.runningOne": "En curso: {step} ({agent})",
  "next.nothing": "Ahora mismo no hay nada que requiera tu atención.",
  "next.completed": "El plan está completado.",
  "next.abandoned": "El plan fue abandonado.",
  "panel.order.title": "Orden",
  "panel.order.note": "El orden que permiten las dependencias del plan — no es un eje temporal: Hermes no informa tiempos de ejecución.",
  "panel.order.wave": "Oleada {n}",
  "panel.activity": "Actividad",
  "activity.all": "Todo",
  "activity.selected": "Nodo seleccionado",
  "row.worker": "trabajador",
  "worker.trail.now": "ahora: {name}",
  "worker.trail.recent": "recientes: {list}",
  "worker.trail.none": "aún ninguna llamada a herramienta",
  "worker.trail.unreadable": "rastro en vivo no legible: {error}",
  "worker.trail.basis": "Solo nombres de herramientas — leídos cada 3 s, en solo lectura, del almacén de sesiones del propio perfil del trabajador mientras este nodo está seleccionado y su intento se ejecuta; nunca argumentos, resultados ni texto",
  "worker.badge.running": "en ejecución",
  "worker.badge.claimed": "en espera",
  "worker.badge.quiet": "en silencio",
  "worker.badge.ended": "terminado",
  "worker.running": "intento {attempt} en {profile} desde hace {for} · latido hace {beat}",
  "worker.claimed": "intento {attempt} tomado hace {for} · su sesión de trabajador aún no ha empezado",
  "worker.quiet": "intento {attempt} en {profile} · sin latido desde hace {quiet}",
  "worker.ended": "intento {attempt}: {outcome} · hace {ago}",
  "worker.open": "Abrir sesión",
  "worker.openHint": "Abrir la sesión del trabajador en el perfil “{profile}” (solo lectura hasta que escribas en ella)",
  "inspector.nodes": "{count} nodos",
  "inspector.node": "Paso",
  "scope.orchestrator": "orquestador: {profile}",
  "scope.orchestratorHint": "Cada lectura, escritura y sesión de planificación de esta pestaña va a este bot, sea cual sea el bot cuyo chat tenga el foco. Cámbialo en Configuración ▸ Plugins ▸ Orchestrator.",
  "scope.follows": "sigue al chat con el foco: {profile}",
  "choice.title": "Bot orquestador",
  "choice.intro": "Un bot es el orquestador: guarda los proyectos y planes, ejecuta la planificación y tiene los controles. La pestaña Orchestrator funciona desde el chat de cualquier bot y siempre habla con este. Todos los demás bots siguen siendo trabajadores en el tablero Kanban compartido de Hermes.",
  "choice.currentIs": "El orquestador es “{profile}”.",
  "choice.none": "Aún no se ha elegido orquestador: la pestaña sigue al bot cuyo chat tenga el foco.",
  "choice.checking": "comprobando…",
  "choice.ready": "listo · v{version}",
  "choice.missing": "no configurado",
  "choice.error": "inaccesible",
  "choice.use": "Usar como orquestador",
  "choice.installIn": "Para configurarlo en “{profile}”, ejecuta esto en la carpeta del plugin y luego reinicia el gateway una vez:",
  "choice.recheck": "Comprobar de nuevo",
  "choice.row": "Orquestador",
  "choice.placeholder": "Elige un bot…",
  "choice.noneReady": "Ningún bot tiene aún el orquestador; instálalo en uno abajo.",
  "choice.setupOther": "Instalarlo en otro bot",
  "choice.setupPick": "Bot que configurar",
  "choice.ask.title": "¿Usar “{profile}” como orquestador?",
  "choice.ask.body": "Los proyectos y planes de “{from}” se quedan allí. A partir de ahora la pestaña Orquestador muestra y cambia los de “{to}”.",
  "choice.clear": "Seguir en su lugar al chat con el foco",
  "choice.open": "Elegir el bot orquestador",
  "choice.noRoutes": "Este Hermes Desktop no puede listar sus bots para un plugin, así que la pestaña sigue al chat con el foco.",
  "notHere.chosenTitle": "El bot orquestador “{profile}” no está configurado",
  "notHere.chosenBody": "Elegiste “{profile}” como orquestador, pero allí no responde ningún backend del orquestador (no instalado, no activado o más antiguo que esta pestaña). En su lugar no se lee ni se escribe nada en ningún otro bot.",
  "notHere.chooseOther": "O elige otro bot como orquestador:",
  "notHere.choose": "O elige un bot como orquestador para todos — entonces esta pestaña funciona desde cualquier chat:",
  "studio.pickWorkflow": "Flujo de trabajo",
  "studio.noWorkflows": "aún no hay flujo de trabajo",
  "action.dryRun": "Simulación",
  "action.newWorkflow": "Nuevo flujo de trabajo",
  "action.needsWorkflow": "Crea o elige primero un flujo de trabajo",
  "action.policy": "Autonomía",
  "action.autonomy": "autonomía {mode}",
  "action.complete": "Finalizar",
  "action.pause": "Pausar",
  "action.resume": "Reanudar",
  "canvas.meta": "tablero {board} · {bindings} tarjeta(s) vinculada(s) · hash de la revisión {hash}…",
  "bucket.done": "hechas",
  "bucket.active": "en ejecución",
  "bucket.waiting": "en espera",
  "bucket.stuck": "atascadas",
  "bucket.not_started": "sin iniciar",
  "settings.title": "Configuración del orquestador",
  "settings.intro": "Esto decide lo que el orquestador puede hacer por su cuenta. Se aplica solo a los proyectos del orquestador — los chats normales de Hermes, tu configuración de Hermes y otros plugins no se tocan. El idioma de la interfaz sigue a Hermes Desktop.",
  "settings.scope.label": "Se aplica a",
  "settings.scope.global": "Todos los proyectos (valor global por defecto)",
  "settings.scope.project": "Proyecto: {name}",
  "settings.source.default": "valor integrado por defecto",
  "settings.source.global": "valor global",
  "settings.source.project": "solo este proyecto",
  "settings.on": "activado",
  "settings.off": "desactivado",
  "settings.empty": "(vacío)",
  "settings.change": "Cambiar",
  "settings.reset": "Restablecer a {fallback}",
  "settings.send": "Guardar",
  "settings.saved": "Guardado.",
  "settings.now": "Ahora: {value}",
  "settings.ask.title": "¿Cambiar «{label}»?",
  "settings.ask.resetTitle": "¿Restablecer «{label}»?",
  "settings.bots.title": "Los bots y para qué sirve cada uno",
  "settings.bots.summary": "Todos los bots que tiene Hermes, detectados automáticamente. El interruptor decide si el orquestador puede darle trabajo a un bot; la línea dice para qué sirve, y el planificador reparte el trabajo según ella. Si la línea queda vacía, el bot se usa igual, solo que sin rol.",
  "settings.bots.roleLabel": "Para qué sirve {name}",
  "settings.bots.rolePlaceholder": "¿Para qué sirve este bot? p. ej. revisa código",
  "settings.bots.isDefault": "(predeterminado)",
  "settings.bots.lastOn": "Al menos un bot debe poder recibir trabajo.",
  "settings.bots.ask.on": "¿Dar trabajo a “{name}”?",
  "settings.bots.ask.off": "¿Dejar de dar trabajo a “{name}”?",
  "settings.bots.ack.on": "Para {scope}, el orquestador puede dar trabajo a “{name}” a partir de ahora.",
  "settings.bots.ack.off": "Para {scope}, el orquestador no da trabajo nuevo a “{name}”: un plan que lo nombre se rechaza y ninguna tarjeta nueva va a él. Las tarjetas que ya tiene siguen en curso.",
  "settings.bots.ask.roles": "¿Guardar los roles?",
  "settings.bots.ack.roles": "Para {scope}: {changes}. El planificador reparte el trabajo según estos roles a partir del próximo plan.",
  "settings.bots.change.set": "{name} → “{role}”",
  "settings.bots.change.clear": "{name} → sin rol",
  "settings.bots.source": "“{label}”: {source}",
  "settings.unchanged": "ese ya es el valor vigente",
  "settings.tooLong": "limitado a {max} caracteres",
  "settings.ack.set": "Esto cambia “{label}” para {scope} de “{from}” a “{to}”. Cambia lo que el orquestador puede hacer sin volver a preguntarte, solo en los proyectos del orquestador.",
  "settings.ack.reset": "Esto quita el valor guardado de “{label}” para {scope}; después vuelve a {fallback}.",
  "settings.key.default_autonomy.label": "Autonomía para planes nuevos",
  "settings.key.default_autonomy.summary": "Manual: el agente dibuja el plan, iniciar tareas necesita tu clic. Asistido: puede iniciar tareas e informa para que puedas vetar. Autónomo: actúa dentro de los límites de la política.",
  "settings.key.auto_plan_on_create.label": "Planificar automáticamente al crear un proyecto",
  "settings.key.auto_plan_on_create.summary": "Inicia el agente de planificación en cuanto existe un proyecto con descripción. Desactivado por defecto, porque inicia una sesión de agente de Hermes con tu modelo configurado, lo que puede costar tokens.",
  "settings.key.agent_roles.label": "Para qué sirve cada bot",
  "settings.key.agent_roles.summary": "Una línea por bot, “bot: rol”. El planificador la lee y asigna el trabajo según ella, y pone una revisión en un bot distinto del que hizo el trabajo que revisa. Un bot sin línea puede usarse igualmente.",
  "settings.key.quiet_hours.label": "Horas de silencio para notificaciones de escritorio",
  "settings.key.quiet_hours.summary": "Una franja diaria como 22:00-07:00 (hora de tu equipo) sin notificaciones de escritorio del orquestador. Lo que surja mientras tanto se anuncia una vez, cuando termina. Vacío: ninguna. Necesita atención no se ve afectado.",
  "settings.key.planner_instructions.label": "Instrucciones adicionales para el planificador",
  "settings.key.planner_instructions.summary": "Se añaden a todas las instrucciones de planificación: convenciones, herramientas preferidas, qué evitar. Es una guía para el planificador, nunca anula las reglas de seguridad.",
  "settings.choice.manual": "Manual",
  "settings.choice.assisted": "Asistido",
  "settings.choice.autonomous": "Autónomo",
  // ── errors ──────────────────────────────────────────────────────────────────
  "error.noSession": "El host aún no ha abierto una sesión, así que esta lectura no puede ejecutarse.",
  "error.rpcMissing": "Esta versión del host no expone la llamada que necesita esta acción."
};

// src/locales/fr.ts
var fr = {
  // ── header ──────────────────────────────────────────────────────────────────
  "pane.title": "Hermes Visual Orchestrator",
  "pane.subtitle": "Workflows, état en direct et « À traiter » sur le tableau Hermes.",
  "pane.reload": "Recharger",
  "advisor.title": "Conseiller",
  "advisor.what": "Le conseiller relit le tableau, ouvre un élément À traiter pour chaque problème qu’il voit et — uniquement là où le plan autorise les nouvelles tentatives automatiques — relance une étape que Hermes a arrêtée après des échecs répétés. Il ne crée, ne modifie ni ne réattribue jamais de tâche, et n’a besoin d’aucun modèle.",
  "advisor.last": "Dernière vérification {time} ({trigger}) : {findings} constat(s), {opened} nouvel(s) élément(s), {performed} étape(s) relancée(s), {held} laissée(s) à votre décision.",
  "advisor.never": "Le conseiller n’a pas encore vérifié : rien ici n’indique que les plans sont en bon état.",
  "advisor.trigger.cron": "planifiée",
  "advisor.trigger.person": "par vous",
  "advisor.budget": "Récupérations automatiques dans ce plan : {used} sur {cap} · mode {mode}",
  "advisor.run": "Vérifier maintenant",
  "advisor.runHint": "Lancer le conseiller une fois, maintenant",
  "advisor.runAck": "Cela relit maintenant le tableau de ce plan, ouvre des éléments À traiter pour ce qui est trouvé et relance une étape arrêtée là où le plan autorise les nouvelles tentatives automatiques.",
  "advisor.runAckAll": "Cela relit maintenant le tableau de chaque plan, ouvre des éléments À traiter pour ce qui est trouvé et relance une étape arrêtée là où son plan autorise les nouvelles tentatives automatiques.",
  "advisor.recovered": "{node} : relancée — {reason}",
  "advisor.held": "{node} : laissée à votre décision — {reason}",
  "advisor.job.button": "Planifier",
  "advisor.job.hint": "Laisser Hermes exécuter cette vérification selon un calendrier",
  "advisor.job.what": "Hermes peut exécuter la même vérification selon un calendrier, sous la forme de la tâche {name} ({schedule}). Chaque exécution est un tour d’agent et utilise donc votre modèle. Elle reste désactivée tant que vous ne l’activez pas ; vous la supprimez dans Routines dans Hermes.",
  "advisor.job.unavailable": "Cette version de Hermes ne permet pas aux plugins de planifier une tâche : {detail}",
  "advisor.job.ack": "Cela crée la tâche planifiée {name} dans Hermes ({schedule}, un tour d’agent à chaque fois).",
  "action.pauseFinished": "Ce plan est {status} : il ne reste rien à mettre en pause",
  "direction.label": "Sens {arrow}",
  "direction.toRight": "Le plan s’écoule de haut en bas — l’afficher de gauche à droite",
  "direction.toDown": "Le plan s’écoule de gauche à droite — l’afficher de haut en bas",
  "retry.what": "Hermes a cessé d’essayer la carte {task} après des échecs répétés. Réessayer remet son compteur d’échecs à zéro, et le dispatcher lui accorde de nouvelles tentatives.",
  "retry.ack": "Cela débloque la carte {task} afin que l’étape {node} soit réessayée ; cela compte dans le budget de reprise de ce plan.",
  "replay.boardGap": "Les tentatives du tableau n’ont pas pu être lues ({gap}) ; seul le journal de ce plugin est affiché.",
  "view.col.started": "Début",
  "view.col.duration": "Durée",
  "view.stillRunning": "toujours en cours",
  "view.timesBasis": "Début et Durée viennent du tableau : de la première prise en charge de la carte à son achèvement, nouvelles tentatives comprises. Une étape sans carte n’en a pas.",
  "backup.button": "Sauvegarder maintenant",
  "backup.hint": "Copier maintenant la base de données du plugin dans son dossier de sauvegardes",
  "backup.ack": "Cela copie la base de données du plugin dans backups/ sous {dir} ; les cinq copies les plus récentes sont conservées. La restauration est une copie de fichier, gateway arrêté (README).",
  "view.group": "Afficher le plan en",
  "view.graph": "Graphe",
  "view.list": "Liste",
  "view.count": "{n} {state}",
  "view.noWork": "Aucune étape de travail dans ce plan.",
  "view.notStarted": "non démarrée",
  "view.unassigned": "non assignée",
  "view.col.step": "Étape",
  "view.col.kind": "Type",
  "view.col.bot": "Bot",
  "view.col.state": "État",
  "view.col.card": "Carte",
  "action.template": "Enregistrer comme modèle",
  "template.saveHint": "Conserver le graphe de ce plan comme modèle pour de nouveaux workflows",
  "template.saveWhat": "Conserve le graphe de la révision actuelle — sans cartes, sans autonomie, sans projet — dans un fichier du dossier de données du plugin.",
  "template.name": "Nom du modèle",
  "template.description": "À quoi il sert (facultatif)",
  "template.nameRequired": "Nommez d’abord le modèle",
  "template.ack.save": "Cela enregistre le graphe du plan comme modèle « {name} » (un fichier dans le dossier de données du plugin).",
  "template.pick": "Partir d’un modèle",
  "template.none": "— aucun : écrire le graphe soi-même —",
  "template.builtin": "{name} (intégré)",
  "template.noDescription": "Aucune description.",
  "template.delete": "Supprimer ce modèle",
  "template.ack.delete": "Le modèle « {name} » est supprimé définitivement. Les plans créés à partir de lui restent tels quels.",
  "first.title": "Premiers pas",
  "first.count": "{done} sur {of} en place",
  "first.intro": "Ce dont l’orchestrateur a besoin avant de pouvoir planifier et construire — lu depuis ce bot, rien à saisir deux fois. La flèche indique la suite.",
  "first.allDone": "Tout est en place. Choisissez un plan ci-dessus, ou créez un projet et laissez-le être planifié.",
  "first.kind.recommended": "recommandé",
  "first.kind.optional": "facultatif",
  "first.backend.title": "Le backend de l’orchestrateur répond",
  "first.backend.done": "Ce bot exécute le backend ; les lectures et écritures y sont envoyées.",
  "first.backend.open": "Inaccessible d’ici. Installez le plugin dans ce bot (README) et redémarrez son gateway une fois.",
  "first.backend.unknown": "—",
  "first.bot.title": "Un bot est l’orchestrateur",
  "first.bot.done": "Choisi : l’onglet parle à ce bot depuis chaque chat.",
  "first.bot.open": "Non choisi : l’onglet suit le bot dont le chat a le focus. Choisissez-en un dans Paramètres.",
  "first.bot.unknown": "Évaluable dès que le backend répond.",
  "first.bot.go": "Choisir le bot",
  "first.board.title": "Un tableau Kanban existe",
  "first.board.done": "Hermes signale un tableau vers lequel le travail peut aller.",
  "first.board.open": "Pas encore de tableau : exécutez une fois hermes kanban init (ou hermes kanban boards create <name>).",
  "first.board.unknown": "Évaluable dès que le backend répond.",
  "first.agents.title": "Des bots capables de faire le travail",
  "first.agents.done": "Hermes signale des bots auxquels des tâches peuvent être assignées.",
  "first.agents.open": "Aucun bot signalé : créez-en un avec hermes profile create <name>.",
  "first.agents.unknown": "Évaluable dès que le backend répond.",
  "first.autonomy.title": "Ce qu’il peut faire seul",
  "first.autonomy.done": "Défini par vous dans Paramètres.",
  "first.autonomy.open": "Toujours le mode Manuel intégré : chaque démarrage nécessite votre clic. Modifiez-le dans Paramètres si vous voulez davantage.",
  "first.autonomy.unknown": "Évaluable dès que le backend répond.",
  "first.autonomy.go": "Ouvrir Paramètres",
  "first.project.title": "Votre premier projet",
  "first.project.done": "Un projet existe.",
  "first.project.open": "Nommez-le et décrivez ce qui doit être construit, en une ou deux phrases.",
  "first.project.unknown": "Évaluable dès que le backend répond.",
  "first.project.go": "Créer un projet",
  "first.plan.title": "Un plan pour lui",
  "first.plan.done": "Un plan existe — choisissez-le ci-dessus pour le voir et le démarrer.",
  "first.plan.open": "Appuyez sur Planifier et construire dans le projet, ou activez « Planifier automatiquement » dans Paramètres avant de le créer.",
  "first.plan.unknown": "Évaluable dès que le backend répond.",
  "first.plan.go": "Vers les projets",
  "replay.start": "Rejouer",
  "replay.stop": "Vue en direct",
  "replay.hint": "Parcourir les états des nœuds tels que le journal d’événements les a enregistrés — rien n’est réexécuté",
  "replay.loading": "Lecture du journal d’événements de ce plan …",
  "replay.failed": "Le journal d’événements n’a pas pu être lu : {error}",
  "replay.empty": "Rien n’a encore enregistré de changement d’étape dans ce plan — ni le journal de ce plugin, ni le tableau.",
  "replay.back": "Une étape en arrière",
  "replay.forward": "Une étape en avant",
  "replay.play": "Lire",
  "replay.pause": "Pause",
  "replay.scrubber": "Position dans l’historique du plan",
  "replay.step": "étape {n} sur {of} · {time} · {type} → {node} : {state}",
  "replay.note": "Un regard en arrière sur ce qui a été enregistré — le journal de ce plugin et chaque tentative conservée par le tableau (board.attempt.*) ; rien n’est réexécuté, et rien de non enregistré n’est complété.",
  "revisions.button": "rév. {n} ▾",
  "revisions.hint": "Les révisions du plan : pourquoi chacune a été enregistrée, ce qui a changé, quelles cartes existantes elle touche",
  "revisions.title": "Révisions de ce plan ({total})",
  "revisions.rev": "révision {n}",
  "revisions.nodes": "nœuds",
  "revisions.first": "La première révision : le plan tel qu’il a été enregistré la première fois.",
  "revisions.same": "Mêmes nœuds et arêtes que la révision précédente.",
  "revisions.added": "+{count} ({names})",
  "revisions.removed": "−{count} ({names})",
  "revisions.changed": "modifié : {name} ({fields})",
  "revisions.edges": "arêtes +{added} / −{removed}",
  "revisions.impact": "Touche des nœuds qui ont déjà une carte : {list}. Une révision ne modifie jamais une carte — elle reste telle qu’elle a été créée.",
  "zoom.fullscreen": "Plein écran",
  "zoom.fullscreenExit": "Quitter le plein écran",
  "zoom.fullscreenHint": "Afficher uniquement le plan, sur tout l’écran (Échap pour quitter)",
  "zoom.fullscreenExitHint": "Retour au studio (Échap fait de même)",
  "zoom.fullscreenUnavailable": "Cette fenêtre n’autorise pas le plein écran",
  "zoom.fullscreenFailed": "Le plein écran a été refusé : {error}",
  "minimap.label": "Vue d’ensemble du plan entier ; le cadre correspond à ce que vous voyez",
  "minimap.hint": "Cliquez pour afficher cette partie du plan",
  "settings.key.allowed_agents.label": "Agents autorisés",
  "settings.key.allowed_agents.summary": "Les bots de Hermes auxquels l’orchestrateur peut confier du travail. Aucun coché : tous les bots de Hermes. Vérifié sur le serveur partout où le travail reçoit un assigné — un plan enregistré, un choix d’agent, chaque nouvelle carte — et indiqué dans le brief du planificateur.",
  "settings.agents.all": "tous les bots",
  "settings.agents.one": "Autoriser {name}",
  "settings.agents.unknown": "ne fait pas partie des bots que Hermes signale actuellement",
  "settings.agents.noneRead": "Aucune liste de bots n’a pu être lue pour l’instant ; le choix actuel est conservé.",
  "diag.title": "Diagnostic",
  "diag.save": "Enregistrer le diagnostic",
  "diag.saveHint": "Enregistrer un fichier d’assistance : versions, tailles, sondes et derniers problèmes — aucun plan, prompt ni clé",
  "diag.loading": "Lecture du diagnostic …",
  "diag.what": "Ce dont un dossier d’assistance a besoin, lu depuis ce bot : versions, taille des données, chaque sonde de capacité et les derniers problèmes enregistrés par le journal d’événements.",
  "diag.versions": "{plugin} · schéma {schema} · Hermes {hermes}",
  "diag.size": "{mb} Mo dans {dir}",
  "diag.probes": "sondes : {ok} ok, {other} pas ok",
  "diag.noProblems": "Aucun problème dans les 2000 derniers événements.",
  "diag.noBackups": "Pas encore de sauvegarde — une est créée lorsqu’une mise à jour modifie la base de données, ou maintenant avec « Sauvegarder maintenant ».",
  "diag.backups": "{count} sauvegarde(s) conservée(s) (avant les migrations et sur demande), la plus récente : {newest} (dans backups/ à côté de la base de données).",
  "diag.problems": "{count} problème(s) dans les 2000 derniers événements — le plus récent :",
  "diag.saved": "Proposé sous le nom {file}.",
  "diag.note": "Absents du fichier : plans, prompts, corps de tâches, commentaires, payloads, tickets et clés ; votre dossier personnel est écrit ~. La raison d’un problème peut nommer un plan ou une carte par son titre — lisez-le avant de partager le fichier.",
  "emergency.button": "Arrêt d’urgence",
  "emergency.resumeButton": "Reprendre après l’arrêt",
  "emergency.hint": "Mettre en pause tous les plans ouverts d’un coup — uniquement nos prochaines étapes ; Hermes continue de dispatcher ce qui est prêt",
  "emergency.title": "Arrêt d’urgence",
  "emergency.scope": "Cela empêche l’orchestrateur de créer ou modifier du travail Kanban pour tous les plans ouverts d’un coup. Cela n’empêche pas le dispatcher de Hermes de démarrer des cartes déjà prêtes, et les workers en cours terminent leur tour actuel — pour en arrêter un tout de suite, ouvrez sa session depuis l’inspecteur de nœud et arrêtez-la là.",
  "emergency.ack.stop": "Cela met maintenant en pause les {count} plan(s) ouvert(s). Les cartes prêtes et les workers en cours ne sont pas arrêtés par cette action.",
  "emergency.ack.resume": "Cela reprend les {count} plan(s) mis en pause par l’arrêt d’urgence, chacun dans le statut qu’il avait ; les plans que vous avez vous-même mis en pause restent en pause.",
  // ── tabs ────────────────────────────────────────────────────────────────────
  "tab.graph": "Workflow",
  "tab.board": "Tableau et import",
  "tab.agents": "Agents",
  "tab.sessions": "Sessions",
  "tab.attention": "À traiter ({count})",
  // ── backend / channel badges ────────────────────────────────────────────────
  "badge.backend.ok": "backend accessible",
  "badge.backend.unreachable": "backend inaccessible",
  "badge.backend.mismatch": "versions panneau/backend incompatibles",
  "badge.live": "en direct",
  "badge.stale": "périmé",
  "badge.pending": "pas encore lu",
  "badge.plain": "lu",
  // ── graph pane ──────────────────────────────────────────────────────────────
  "graph.workflows": "Workflows",
  "graph.graph": "Graphe",
  "graph.events": "Journal d’événements en direct",
  "graph.noWorkflow": "Pas encore de workflow — un plan doit être créé avant qu’un graphe puisse être dessiné.",
  "graph.selectWorkflow": "Sélectionnez un workflow",
  // ── node inspector ──────────────────────────────────────────────────────────
  "inspector.title": "Inspecteur de nœud",
  "step.attempt": "tentative {n}",
  "step.assignment": "Attribution",
  "step.agent": "Bot : {agent}",
  "step.ranAs": "cette tentative a tourné en tant que {profile}",
  "step.why": "Pourquoi ce bot ?",
  "why.none": "Cette étape n’a encore été attribuée à personne.",
  "why.fromPlan": "Le plan désigne ce bot pour l’étape.",
  "why.chosenByPerson": "Choisi par {who} pour la révision {rev}.",
  "why.chosenByAgent": "Choisi par l’agent {who} pour la révision {rev}.",
  "why.role": "Son rôle : {role}",
  "why.noRole": "Aucun rôle n’est noté pour lui (Paramètres ▸ Rôle de chaque bot).",
  "why.allowed": "Il figure dans la liste autorisée.",
  "why.notAllowed": "Il ne figure pas dans la liste autorisée ({list}) : aucune carte n’est créée pour lui.",
  "step.purpose": "À quoi sert cette étape",
  "step.result": "Doit laisser : {result}",
  "step.activity": "Activité en direct",
  "step.callNow": "{name} … (en cours)",
  "step.noLiveCalls": "Aucun worker n’appelle d’outil en ce moment (dernière exécution : {status}).",
  "step.noRunYet": "La carte existe ; aucun worker ne l’a encore prise.",
  "step.noCard": "Pas encore de carte : cette étape n’a pas été lancée.",
  "step.openLive": "Ouvrir la session en direct",
  "step.openNoSession": "Le tableau n’indique encore aucune session de worker pour cette étape.",
  "step.instruct": "Envoyer une instruction",
  "step.instructHint": "Écrire un commentaire sur la carte de cette étape ; son worker le lit",
  "step.instructNoCard": "Il n’y a pas de carte où écrire tant que l’étape n’est pas lancée.",
  "step.instructPlaceholder": "Que doit faire ou savoir le worker ?",
  "step.instructEmpty": "Écrivez d’abord l’instruction.",
  "step.instructAck": "Votre texte est ajouté en commentaire à la carte {task}, où {agent} le lit à son prochain tour ; l’étape n’est ni arrêtée ni relancée.",
  "step.details": "Détails techniques",
  "inspector.noNode": "Aucun nœud sélectionné. Cliquez sur un nœud du graphe pour voir ce qu’il fait.",
  "inspector.assignee": "Assigné",
  "inspector.status": "Statut",
  "inspector.lease": "Bail",
  "inspector.dependencies": "Dépendances",
  "inspector.nextStep": "Étape suivante",
  // ── board pane ──────────────────────────────────────────────────────────────
  "board.title": "Tableau Kanban (lecture seule)",
  "board.importPreview": "Aperçu de l’import",
  "board.empty": "Aucun tableau Kanban n’est lisible sur cet hôte.",
  // ── agents pane ─────────────────────────────────────────────────────────────
  "agents.title": "Registre des agents",
  "agents.count": "{count} agents",
  "agents.empty": "Aucun agent n’est encore configuré pour cet orchestrateur.",
  // ── sessions ────────────────────────────────────────────────────────────────
  "sessions.live": "Sessions en direct — hôte session.active_list",
  "sessions.stored": "Sessions enregistrées — hôte session.list",
  "sessions.seen": "Sessions vues dans notre propre journal",
  "sessions.rows": "{count} lignes",
  "sessions.empty": "Aucune session n’a encore été observée.",
  // ── attention ───────────────────────────────────────────────────────────────
  "attention.title": "À traiter",
  "attention.empty": "Rien ne requiert une personne pour l’instant.",
  "attention.open": "Ouverts",
  "attention.resolved": "Résolus",
  "attention.reply": "Répondre",
  "attention.sendReply": "Envoyer la réponse",
  "attention.limits": "Ce que cette liste ne peut pas dire",
  // ── controls ────────────────────────────────────────────────────────────────
  "control.pause": "Pause",
  "control.resume": "Reprendre",
  "control.paused": "en pause",
  "control.running": "en cours",
  "control.ack": "J’ai lu ce que cela fait",
  "control.cancel": "Annuler",
  "control.noWorkflow": "Aucun workflow sélectionné — la pause se fait par workflow.",
  // ── generic states ──────────────────────────────────────────────────────────
  "state.loading": "Chargement…",
  "state.empty": "Rien à afficher.",
  "state.error": "Échec de la lecture — {error}",
  "state.noSelection": "Rien de sélectionné.",
  "state.retry": "Réessayer",
  // ── host state card ─────────────────────────────────────────────────────────
  "host.title": "Environnement",
  "host.viewport": "Fenêtre",
  "host.statusbar": "Barre d’état",
  // ── autonomy control ────────────────────────────────────────────────────────
  "policy.title": "Autonomie",
  "policy.current": "autonomie en vigueur (relue) : {mode}",
  "policy.noWorkflow": "aucun workflow sélectionné — l’autonomie se règle par workflow",
  "policy.noChange": "modifiez d’abord le mode ou une limite ; envoyer ce qui est déjà en vigueur n’écrirait qu’une ligne d’audit",
  "policy.send": "Appliquer",
  "policy.ack": "Cela modifie ce que {plugin} peut faire sans vous redemander : de « {from} » à « {to} ». Cela ne peut pas accorder des permissions que Hermes lui-même refuse, et ne permet jamais à un agent d’augmenter sa propre autonomie.",
  "policy.mode.manual": "Manuel — demander avant chaque étape",
  "policy.mode.assisted": "Assisté — agir, puis rendre compte pour que je puisse opposer un veto",
  "policy.mode.autonomous": "Autonome — agir dans les limites ci-dessus",
  "policy.mode.unattended": "Sans surveillance — uniquement le conseiller planifié, aucune modification",
  "policy.mode.short.manual": "Manuel",
  "policy.mode.short.assisted": "Assisté",
  "policy.mode.short.autonomous": "Autonome",
  "policy.mode.short.unattended": "Sans surveillance",
  "limit.max_parallel_tasks.label": "Cartes simultanées",
  "limit.max_parallel_tasks.hint": "Combien de cartes du plan peuvent s’exécuter en même temps ; un démarrage n’en crée pas davantage",
  "limit.max_agents.label": "Bots simultanés",
  "limit.max_agents.hint": "Combien de bots peuvent travailler sur ce plan en même temps",
  "limit.max_fan_out.label": "Branches par division",
  "limit.max_fan_out.hint": "Combien d’étapes une division peut lancer côte à côte",
  "limit.max_nodes.label": "Étapes dans le plan",
  "limit.max_nodes.hint": "Le plus grand plan que ce workflow peut contenir",
  "limit.max_automatic_retries.label": "Nouvelles tentatives auto par étape",
  "limit.max_automatic_retries.hint": "Le plafond de l’autorisation d’une étape ; 0 signifie que rien n’est relancé sans une personne",
  "limit.max_automatic_recoveries_per_workflow.label": "Récupérations auto par plan",
  "limit.max_automatic_recoveries_per_workflow.hint": "Au-delà, chaque problème suivant va dans À traiter",
  "limit.blocked_attention_window_s.label": "Secondes bloquées avant un élément",
  "limit.blocked_attention_window_s.hint": "Combien de temps une carte peut rester bloquée avant de devenir un élément À traiter",
  "policy.limitInvalid": "Nombres entiers dans leurs bornes uniquement : {limits}",
  "policy.ackLimits": "Cela modifie aussi : {limits}.",
  "head.mode": "Mode : {mode}",
  "head.attention": "{count} à traiter",
  "head.attentionOne": "1 à traiter",
  "head.attentionHint": "Ouvrir À traiter pour ce plan",
  // ── create a workflow ───────────────────────────────────────────────────────
  "create.new": "Nouveau workflow",
  "create.cancel": "Annuler",
  "create.key": "Clé (unique, sert à retrouver le workflow)",
  "create.title": "Titre (facultatif)",
  "create.graph": "Plan en JSON — nœuds et arêtes",
  "create.noKey": "une clé est requise : c’est ainsi que ce workflow est retrouvé",
  "create.send": "Enregistrer le plan",
  "create.ack": "Cela enregistre un plan dans la propre base de données de ce plugin. Cela ne crée aucune tâche Kanban, ne démarre aucun agent et ne touche à aucun dépôt — la création des tâches est une étape distincte, confirmée séparément.",
  "create.invalid": "Le plan n’a pas été envoyé : {error}",
  "create.none": "Aucun workflow n’existe encore dans la propre base de données de ce plugin. Rien n’est simulé ici : le graphe, l’inspecteur et le rapport de validation restent vides tant qu’aucune révision n’est enregistrée.",
  "create.close": "Fermer",
  // ── import a board ──────────────────────────────────────────────────────────
  "import.send": "Adopter ce tableau comme plan",
  "import.ack": "Cela adopte le tableau que vous regardez comme workflow de ce plugin. Ce tableau est lu en lecture seule et seules nos propres lignes sont écrites — aucune tâche Kanban n’est créée, modifiée ni réassignée, et rien n’est démarré.",
  "import.blocked": "l’aperçu contient des erreurs du validateur : importer enregistrerait un plan qui ne peut pas démarrer ; corrigez le tableau ou choisissez-en un autre",
  // ── assign an agent ─────────────────────────────────────────────────────────
  "assign.title": "Assigner un bot",
  "assign.send": "Assigner",
  "assign.ack": "Cela enregistre « {agent} » comme agent du nœud « {node} ». Seule notre propre ligne est écrite — aucune tâche Kanban n’est créée, rien n’est démarré et aucune permission n’est accordée.",
  "assign.pick": "choisissez un profil dans la liste ci-dessus : le backend compte ce choix comme celui de l’utilisateur, et sans lui il n’y a aucune preuve d’un choix",
  "assign.bound": "ce nœud est déjà lié à une tâche Kanban ; Hermes n’a pas d’outil de réassignation, l’assigné a donc été fixé à la création",
  "assign.same": "c’est déjà l’assigné de ce nœud",
  "assign.noOptions": "aucune option d’assigné n’a été lue : /agents n’a pas encore répondu, ou cet hôte n’a aucun profil",
  // ── projects ────────────────────────────────────────────────────────────────
  "project.title": "Projets",
  "project.none": "Pas encore de projet. Un projet est votre système de classement : il contient des plans, et le supprimer n’en supprime aucun.",
  "project.new": "Nouveau projet",
  "project.more": "Plus …",
  "project.moreFor": "Plus d’actions pour « {name} »",
  "project.export": "Exporter",
  "project.exportHint": "Enregistrer ce projet dans un fichier : ses plans avec chaque révision et ses paramètres — sans cartes Kanban, sans autonomie",
  "project.exported": "Proposé sous le nom {file} — les plans avec chaque révision ; sans liaisons Kanban, sans autonomie.",
  "project.exportFailed": "Échec de l’export : {error}",
  "project.duplicate": "Dupliquer",
  "project.copyName": "{name} (copie)",
  "project.ack.duplicate": "Cela crée un nouveau projet « {to} » avec des copies des {count} plan(s) de « {name} » ; les copies démarrent comme brouillons en mode Manuel, sans cartes Kanban.",
  "project.import": "Importer",
  "project.importPick": "Importer un projet depuis un fichier d’export",
  "project.importPreview": "{plans} plan(s) avec {revisions} révision(s) depuis {file}",
  "project.importLeavesOut": "Jamais transportés par un fichier : cartes Kanban (un plan importé démarre non lié), autonomie (chaque plan démarre en mode Manuel), événements, éléments « À traiter » et exécutions de planification.",
  "project.importInvalid": "Ce fichier ne peut pas être importé : {reason}",
  "project.ack.import": "Cela crée le projet « {to} » avec {plans} plan(s) issus de ce fichier ; ils démarrent comme brouillons en mode Manuel, sans cartes Kanban.",
  "project.importClose": "Fermer",
  "project.search": "Rechercher des projets",
  "project.searchPlaceholder": "Rechercher par nom, objectif ou id",
  "project.searchCount": "{shown} sur {total}",
  "project.searchNone": "Aucun projet ne correspond à « {query} ».",
  "project.name": "Nom",
  "project.goal": "Que faut-il construire ? (une ou deux phrases suffisent ; le planificateur les lit)",
  "project.ack.createAndPlan": "Cela ouvre un projet dans la propre base de données de ce plugin et — parce que « Planifier automatiquement » est activé dans Paramètres — démarre immédiatement une session d’agent Hermes qui le planifie avec votre modèle configuré, ce qui peut consommer des tokens.",
  "skew.backendBehind": "Mis à jour, mais pas encore actif : ce panneau est en v{pane}, alors que le gateway exécute encore le backend v{backend}. Redémarrez le gateway (`hermes gateway restart`) et rechargez cet onglet ; d’ici là, tout ce qui est plus récent que v{backend} — paramètres, planification, progression des projets — est indisponible ou affiché comme inconnu.",
  "skew.paneBehind": "Ce panneau (v{pane}) est plus ancien que le backend exécuté par le gateway (v{backend}). Rechargez cet onglet pour que l’application charge le panneau installé.",
  "scope.profile": "profil : {profile}",
  "scope.profileHint": "L’orchestrateur suit le chat qui a le focus : tout ce qu’il lit, écrit et démarre — projets, plans, agents de planification — appartient à ce profil. Mettez le focus sur un chat d’un autre profil pour y travailler.",
  "badge.backend.notHere": "non configuré dans ce profil",
  "notHere.title": "Non configuré dans le profil « {profile} »",
  "notHere.body": "Ce panneau appartient à Hermes Desktop et apparaît dans chaque profil, mais l’orchestrateur lui-même — ses données, ses outils, son backend — se configure par profil. Le chat qui a le focus appartient au profil « {profile} », et aucun backend d’orchestrateur n’y répond : il n’est pas installé dans ce profil, ou pas activé. Rien n’est donc lu ici, et rien ne peut être écrit par erreur dans un autre profil.",
  "notHere.switch": "Soit mettez le focus sur un chat d’un profil où il est configuré — le panneau le suit aussitôt —",
  "notHere.install": "Pour le configurer dans « {profile} », exécutez ces deux lignes dans le dossier du plugin et redémarrez le gateway une fois :",
  "progress.unknown": "Progression inconnue : le backend exécuté dans le gateway ne la signale pas encore (voir l’avis ci-dessus).",
  "control.pauseNoWorkflow": "pause : aucun workflow sélectionné",
  "control.statusReread": "statut du workflow (relu) : {status}",
  "control.alreadyPaused": "ce workflow est déjà en pause",
  "control.alreadyRunning": "ce workflow n’est pas en pause",
  "confirm.sending": "envoi…",
  "emergency.do.stop": "Arrêter tous les plans",
  "emergency.do.resume": "Reprendre les plans arrêtés",
  "advisor.job.create": "Créer la vérification planifiée",
  "project.importDo": "Importer le projet",
  "project.createDo": "Créer le projet",
  "project.createAndPlanDo": "Créer et planifier",
  "project.confirm.archive": "Archiver « {name} » ?",
  "project.confirm.restore": "Remettre « {name} » dans la liste ?",
  "project.confirm.delete": "Supprimer le projet « {name} » ?",
  "settings.resetDo": "Réinitialiser",
  "verdict.save": "Enregistrer le verdict",
  "task.createDo": "Créer la carte",
  "handoff.do.comment": "Publier le commentaire",
  "handoff.do.link": "Lier les cartes",
  "handoff.do.review": "Envoyer en revue",
  "handoff.do.unblock": "Débloquer",
  "pause.effect.pause": "L’orchestrateur cesse de créer ou de modifier du travail Kanban pour « {name} ». Le dispatcher de Hermes n’est PAS arrêté : les cartes déjà prêtes continuent d’être confiées aux workers.",
  "pause.effect.resume": "L’orchestrateur peut de nouveau créer et modifier du travail Kanban pour « {name} ». Le statut revient à « en cours » (ou « validé » s’il n’existe aucune révision) ; il ne devine pas quel était le statut avant la pause — le tableau fait foi sur le travail.",
  "retry.do": "Réessayer",
  "attention.replyDo": "Envoyer la réponse",
  "template.confirmDelete": "Supprimer le modèle « {name} » ?",
  "confirm.delete": "Supprimer",
  "template.saveDo": "Enregistrer le modèle",
  "confirm.title": "{action} ?",
  "confirm.cancel": "Annuler",
  "view.label": "Vue",
  "view.hint": "Simple affiche ce qu’il vous faut pour planifier et suivre le travail ; Expert ajoute les versions, le journal des événements, les hashs de révision, l’import de tableau, les sessions et l’éditeur JSON.",
  "view.simple": "Simple",
  "view.expert": "Expert",
  "task.section": "Créer la carte de cette étape",
  "handoff.section": "Travailler sur la carte",
  "log.pause": "Figer",
  "log.pauseHint": "Ne plus lire de nouveaux événements jusqu’à ce que vous repassiez en direct",
  "log.resume": "Passer en direct",
  "log.resumeHint": "Lire à nouveau les nouveaux événements",
  "status.readFailed": "Échec de la lecture du statut — {error}",
  "pane.intro": "Planifiez et suivez le travail que plusieurs agents font ensemble. Un projet contient des plans ; un plan est un graphe de workflow dont les étapes deviennent des cartes Kanban. Avant toute écriture — un projet ou une carte, une transmission, une réponse, une pause, une reprise, la clôture d’un plan, un paramètre, un agent de planification — une petite fenêtre indique ce qui va se passer et attend votre accord. Rien n’est dispatché dans votre dos : c’est le dispatcher de Hermes qui décide quand une carte s’exécute. La vue Expert (en haut à droite) indique d’où chaque vue lit.",
  "row.transport": "transport",
  "row.policy": "politique",
  "row.tasks": "tâche(s)",
  "row.kanban": "kanban",
  "row.contentHash": "hash du contenu",
  "row.board": "tableau",
  "row.bindings": "liaisons",
  "row.projectionRows": "lignes de projection",
  "row.id": "id",
  "row.type": "type",
  "row.assignee": "assigné",
  "row.retries": "nouvelles tentatives",
  "row.prompt": "prompt",
  "row.boundTask": "tâche liée",
  "row.derivedState": "état dérivé",
  "row.kanbanStatus": "statut kanban",
  "row.lease": "bail",
  "row.basis": "base",
  "row.seenAt": "vu à",
  "row.targetTask": "tâche cible",
  "row.focusedSession": "session au premier plan",
  "row.focusedProfile": "profil au premier plan",
  "row.activeSession": "session active",
  "row.gatewaySocket": "socket du gateway",
  "row.busy": "occupé",
  "row.profile": "profil",
  "row.model": "modèle",
  "row.cwd": "cwd",
  "row.viewport": "zone d’affichage",
  "row.workflow": "workflow",
  "row.nodeTask": "nœud / tâche",
  "row.problem": "problème",
  "row.observedCause": "cause observée",
  "row.tried": "essayé",
  "row.options": "options",
  "row.recommendation": "recommandation",
  "row.waiting": "en attente",
  "row.afterAnswer": "après votre réponse",
  "value.noStepWaits": "aucune étape du plan n’est nommée",
  "after.reply_resumes": "votre réponse est envoyée au worker en commentaire sur sa carte ; il peut continuer",
  "after.retry_or_change": "relancer l’étape, ou modifier l’étape ou son bot",
  "after.unblock_or_change": "la carte attend sur le tableau : débloquez-la là-bas, ou modifiez le plan",
  "after.fix_plan": "rien n’a tourné : enregistrez une révision corrigée du plan",
  "after.recreate": "recréez la carte de l’étape, ou importez-la depuis le tableau",
  "after.check_board": "consultez le tableau, puis réconciliez le plan",
  "after.decide": "une personne décide ; rien ne suit de lui-même",
  "row.modeContext": "contexte du mode",
  "row.created": "créé",
  "row.taskNow": "tâche actuellement",
  "row.pauseMeans": "la pause signifie",
  "row.replyDoor": "voie de réponse",
  "col.node": "nœud",
  "col.rule": "règle",
  "col.finding": "constat",
  "col.taskCreated": "tâche créée",
  "col.assignee": "assigné",
  "col.status": "statut",
  "col.type": "type",
  "col.nodeTask": "nœud / tâche",
  "col.source": "source",
  "col.at": "à",
  "col.agent": "agent",
  "col.profile": "profil",
  "col.onBoard": "sur le tableau",
  "col.gateway": "gateway",
  "col.model": "modèle",
  "col.skills": "skills",
  "col.task": "tâche",
  "col.lease": "bail",
  "col.fails": "échecs",
  "col.session": "session",
  "col.messages": "msgs",
  "col.lastActive": "dernière activité",
  "col.title": "titre",
  "col.started": "démarré",
  "col.host": "hôte",
  "col.events": "événements",
  "col.last": "dernier",
  "value.yes": "oui",
  "value.no": "non",
  "value.unknown": "inconnu",
  "value.untitled": "(sans titre)",
  "value.notBound": "— (non lié)",
  "value.policyDefault": "valeur par défaut de la politique",
  "value.noBinding": "— (aucune liaison)",
  "value.neverObserved": "— (jamais observé)",
  "value.noneFocused": "— (aucun au premier plan)",
  "value.freshDraft": "— (nouveau brouillon)",
  "value.detached": "— (détaché)",
  "value.narrow": "étroite",
  "value.nothingObserved": "— (aucune observation enregistrée)",
  "value.nothingRecorded": "— (rien d’enregistré)",
  "value.noneOffered": "— (aucun proposé)",
  "call.noReply": "Aucune réponse n’est arrivée : cette page ne peut donc pas dire si quelque chose a été écrit. Rien n’est affirmé ci-dessous ; rechargez et lisez l’état lui-même. Appuyer à nouveau est sans danger — {handoff} et {create} répondent à une répétition par « déjà effectué » — mais c’est la garantie du backend, pas une preuve venant de ce panneau.",
  "call.limitBreached": "limite dépassée : {limit}",
  "call.dismiss": "Masquer la réponse",
  "call.details": "Détails",
  "call.lessDetails": "Moins de détails",
  "call.dismissNote": "masque uniquement cette réponse — cela ne renvoie rien et ne change pas ce qui s’est passé",
  "graph.validationHead": "Validation de la révision enregistrée",
  "graph.gapNoProjection": "aucune ligne de projection : l’état de ces nœuds n’a jamais été observé pour ce workflow",
  "log.empty": "Aucun événement depuis le curseur {cursor}. Ce journal est notre propre table en ajout seul — une fin vide signifie que rien ne s’est passé, pas que le flux est cassé.",
  "log.window": "Affichage des {shown} dernières lignes d’une fenêtre de {window}. Le curseur est une position dans le journal, pas un horodatage.",
  "agents.sources": "Les profils viennent de {source} ; la présence sur le tableau, des assignés vus sur les tâches. Mode distribué : {distributed}.",
  "agents.default": "par défaut",
  "agents.seenOnTasks": "vu sur des tâches",
  "agents.neverAssigned": "jamais assigné",
  "agents.gatewayRunning": "en cours",
  "agents.gatewayStopped": "arrêté",
  "board.importPreviewTitle": "Aperçu de l’import — ce que deviendraient ces tâches",
  "board.previewNodes": "{count} nœuds",
  "board.previewFindings": "{errors} erreurs · {warnings} avertissements",
  "inspector.relatedEvents": "Événements récents mentionnant ce nœud",
  "inspector.nothingSelected": "Rien de sélectionné. L’inspecteur n’affiche que ce que la révision enregistrée et la projection contiennent réellement — un nœud sans liaison ni ligne de projection le dit au lieu de deviner.",
  "task.notTaskNode": "{type} n’est pas un nœud de tâche (task, review et recovery le sont) : ce nœud ne devient donc jamais une tâche Kanban.",
  "task.alreadyBound": "Ce nœud est déjà lié à la tâche {task} : il n’y a donc rien à créer.",
  "task.agentsLoading": "La liste des agents n’est pas encore chargée : il n’y a donc aucun assigné à choisir. Rien n’est envoyé avant son chargement — un nom inventé serait refusé.",
  "task.noAgents": "La liste des agents ne contient aucun profil ni aucun assigné vu sur le tableau : il n’y a donc personne de réel à choisir. Une tâche sans propriétaire n’est jamais créée.",
  "task.pickAssignee": "Choisissez un profil dans la liste ci-dessus. Ce choix est celui de la personne que la politique exige ; sans lui, la tâche n’est pas créée.",
  "task.createBlurb": "Crée une tâche Kanban sur le tableau auquel ce workflow est rattaché ({workflow}). Hermes n’a pas d’outil de réassignation : l’assigné choisi ici est fixé à la création.",
  "task.assigneeFromList": "Assigné (depuis la liste des agents)",
  "task.assigneeLoading": "Assigné (liste des agents pas encore chargée)",
  "task.createAck": "Cela crée une vraie tâche Kanban sur le tableau pour le nœud « {node} », assignée à {assignee} — fixé à la création, car Hermes ne peut pas réassigner. C’est le dispatcher de Hermes, et non ce plugin, qui décide quand elle s’exécute.",
  "handoff.kind.comment": "commentaire",
  "handoff.kind.link": "lien",
  "handoff.kind.review": "revue",
  "handoff.kind.unblock": "déblocage",
  "handoff.blurb.comment": "Écrit un commentaire sur la tâche liée. L’hôte décide quel worker le voit ; ce plugin ne réveille aucune session.",
  "handoff.blurb.link": "Ajoute après coup une dépendance parent→enfant. Cela rend le travail disponible dans un certain ordre ; cela ne démarre rien.",
  "handoff.blurb.review": "Passe la tâche en revue. Si vous nommez un relecteur, l’hôte lui réassigne la tâche — la réassignation propre à l’hôte, pas la nôtre.",
  "handoff.blurb.unblock": "La seule façon autorisée de sortir de blocked. Cela modifie l’état de la tâche sur le tableau ; le dispatcher décide toujours quand elle s’exécute.",
  "handoff.controlNode": "{type} est un nœud de flux de contrôle ; les transmissions écrivent dans une tâche Kanban, et seuls les nœuds task, review et recovery en ont une.",
  "handoff.noTask": "Ce nœud n’a aucune tâche Kanban liée : il n’y a donc rien à quoi transmettre. Créez d’abord la tâche, ou importez le tableau qui la contient déjà.",
  "handoff.emptyComment": "Un commentaire nécessite du texte — un commentaire vide est refusé plutôt que publié vide.",
  "handoff.noSummary": "Une demande de revue nécessite un résumé de ce qui a été fait ; sans lui, rien n’est envoyé.",
  "handoff.noParent": "Un lien nécessite une tâche parente appartenant à ce workflow. Cette révision n’enregistre aucune arête entrante depuis un nœud lié à une tâche Kanban : tout parent serait donc une supposition — rien n’est proposé.",
  "handoff.pickParent": "Choisissez sous quel parent enregistré ce nœud doit être lié ; la liste contient les propres arêtes de la révision, le choix se fait donc entre de vraies dépendances.",
  "handoff.bodyLabel": "Texte — publié tel quel comme commentaire sur la tâche",
  "handoff.summaryLabel": "Résumé — ce qui a été fait (requis pour une demande de revue)",
  "handoff.reviewerLabel": "Relecteur (facultatif, depuis la liste des agents)",
  "handoff.parentLabel": "Tâche parente (arêtes entrantes de ce nœud dans la révision {revision})",
  "handoff.unboundParents": "Ce nœud a des arêtes entrantes depuis {nodes}, mais aucun de ces nœuds n’est lié à une tâche Kanban de ce workflow : il n’y a donc rien à quoi le lier. Créez ou importez d’abord ce parent.",
  "handoff.targetFallback": "la tâche liée à {node}",
  "handoff.ack.comment": "Le texte ci-dessus est publié comme commentaire sur la tâche Kanban {target} — visible par quiconque lit cette tâche, et cela ne peut pas être annulé d’ici.",
  "handoff.ack.link": "Cela lie la tâche Kanban {parent} comme PARENT de {target} : le tableau retient donc {target} jusqu’à ce qu’elle soit terminée — une dépendance dont d’autres travaux dépendent désormais.",
  "handoff.ack.review": "Cela passe la tâche Kanban {target} en revue, une écriture visible par un autre profil.",
  "handoff.ack.reviewTo": "Cela passe la tâche Kanban {target} en revue et la réassigne à {reviewer}, une écriture visible par un autre profil.",
  "handoff.ack.unblock": "Cela débloque la tâche Kanban {target} sur le tableau, la rendant éligible pour le dispatcher de Hermes.",
  "sessions.focusedMark": "(au premier plan)",
  "sessions.thisMark": "(celle-ci)",
  "sessions.ids": "{count} ids de session",
  "sessions.noIds": "Aucun événement de notre journal ne porte encore d’id de session. Un événement sans id n’est pas la preuve d’une session, et ce panneau n’en déduit aucune.",
  "attention.replyLabel": "Réponse à l’élément n°{id} — publiée comme commentaire sur la tâche {task}",
  "attention.replyEmpty": "La réponse est vide — elle serait refusée et l’élément resterait ouvert : rien n’est donc proposé.",
  "row.question": "Question",
  "attention.questionsBadge": "{count} question(s) en attente",
  "question.title": "Un worker demande · {step}",
  "question.onCard": "La question est sur la carte {task} — son worker s’est exécuté dans un bot sans ce plugin, seule la carte en a le texte.",
  "question.answerLabel": "Votre réponse — va sur la carte {task}",
  "question.ack": "Votre réponse est publiée en commentaire sur la carte {task} et la carte reprend, pour que {agent} la lise et continue.",
  "attention.replyAckContinue": "Votre réponse est publiée en commentaire sur la carte {task} et la carte reprend — jusque-là elle attend une personne (élément #{id}).",
  "next.question": "{step} vous pose une question — répondez dans Needs Attention",
  "notify.question": "Un worker vous pose une question",
  "notify.questionOnCard": "la question est sur la carte",
  "attention.replyAck": "Le texte ci-dessus est publié comme commentaire sur la tâche Kanban {task} et l’élément à traiter n°{id} est marqué comme résolu. C’est l’hôte — et non ce plugin — qui décide quel worker lit ce commentaire, et il apparaît sous l’identité de l’hôte.",
  "attention.filter.open": "ouverts",
  "attention.filter.resolved": "résolus",
  "attention.filter.dismissed": "écartés",
  "attention.filter.all": "tous",
  "attention.workflowValue": "{title} · tableau {board} · statut {status}",
  "attention.taskNowValue": "statut {status} · session {session}",
  "attention.taskGone": "La tâche Kanban visée par cet élément n’existe plus — {note}",
  "attention.noReplyBox": "Pas de zone de réponse : {note}",
  "attention.notOpen": "Cet élément est {state} : aucune réponse n’est donc proposée — le filtre l’affiche pour l’historique.",
  "project.namePlaceholder": "Notes de version",
  "project.goalPlaceholder": "Rédiger les notes de version de la 0.5 à partir du changelog",
  "define.titlePlaceholder": "Bot des notes de version",
  "graphCanvas.empty": "Aucun graphe n’existe encore — rien n’a été projeté pour ce workflow.",
  "graphCanvas.aria": "Graphe du workflow, {count} nœuds",
  "graphCanvas.lease": "bail {lease}",
  "graphCanvas.type": "type {type}",
  "graphCanvas.state": "état {state}",
  "node.state.planned": "planifiée",
  "node.state.ready": "prête",
  "node.state.running": "en cours",
  "node.state.blocked": "bloquée",
  "node.state.review": "en revue",
  "node.state.done": "terminée",
  "node.state.failed": "échouée",
  "node.state.cancelled": "annulée",
  "node.state.unknown": "inconnu",
  "node.state.not_started": "pas commencée",
  "node.toolcall": "appel d’outil : {tool}",
  "node.blocked.needs_input": "attend une réponse",
  "node.blocked.dependency": "attend une autre étape",
  "node.blocked.capability": "nécessite un autre bot ou outil",
  "node.blocked.transient": "retenue par un problème passager",
  "node.blocked.stopped": "arrêtée après des échecs",
  "node.blocked.failed": "Hermes a abandonné après des échecs",
  "node.blocked.other": "bloquée",
  "lifecycle.draft": "brouillon",
  "lifecycle.validated": "validé",
  "lifecycle.running": "en cours",
  "lifecycle.waiting": "en attente",
  "lifecycle.blocked": "bloqué",
  "lifecycle.paused": "en pause",
  "lifecycle.reviewing": "en attente de validation",
  "lifecycle.completed": "terminé",
  "lifecycle.failed": "échoué",
  "lifecycle.abandoned": "abandonné",
  "canvas.root.subtitle": "Planification et orchestration · {state}",
  "canvas.root.unknown": "orchestrateur",
  "graphCanvas.selected": "sélectionné",
  "studio.readyToComplete": "Toutes les tâches sont terminées, selon le tableau. Terminer clôt le workflow — rien ne le clôt de lui-même.",
  "studio.resizeLeft": "Redimensionner la colonne de l’inspecteur — glisser ou ← → ; double-clic ou Entrée pour réinitialiser",
  "studio.resizeRight": "Redimensionner la colonne du plan — glisser ou ← → ; double-clic ou Entrée pour réinitialiser",
  "notify.one": "L’orchestrateur a besoin de vous",
  "notify.many": "L’orchestrateur a besoin de vous ({count} nouveaux éléments)",
  "zoom.group": "Taille du canevas",
  "zoom.out": "Zoom arrière",
  "zoom.in": "Zoom avant",
  "zoom.fit": "Ajuster",
  "zoom.fitHint": "Ajuster le plan à la colonne — jamais plus petit que lisible ; un plan plus large défile",
  "graphCanvas.agent": "agent {agent}",
  "worker.node.running": "en cours depuis {for} · battement il y a {beat}",
  "worker.node.runningStep": "en cours depuis {for} · {step}",
  "worker.node.claimed": "pris en charge · worker en démarrage",
  "worker.node.quiet": "aucun battement depuis {quiet}",
  "worker.node.ended": "{outcome} · il y a {ago}",
  "dry.title": "Que se passerait-il ? — simulation",
  "dry.intro": "Montre ce que ferait le démarrage de ce plan — quelles tâches apparaissent, dans quel ordre, pour qui, ce que votre clic règle, où le travail va s’accumuler et ce qui peut mal tourner — sans rien créer et sans appeler de modèle.",
  "dry.run": "Afficher la simulation",
  "dry.rerun": "Recalculer",
  "dry.loading": "Calcul…",
  "dry.failed": "La simulation n’a pas pu être calculée : {error}",
  "dry.noWrites": "Une simulation n’écrit rien, ne crée aucune tâche et n’appelle aucun modèle.",
  "dry.possible": "un démarrage fonctionnerait",
  "dry.blocked": "un démarrage ne fonctionnerait pas encore",
  "dry.blocker.paused": "le workflow est en pause",
  "dry.blocker.no_board": "aucun tableau Kanban n’a pu être déterminé",
  "dry.blocker.policy": "la politique d’autonomie refuse même un clic confirmé",
  "dry.blocker.nothing_to_create": "chaque tâche existe déjà ou n’a personne pour la faire",
  "dry.blocker.cards_at_once": "Cartes simultanées est atteint : lancez-en d’autres quand une carte est terminée",
  "dry.blocker.validator": "le plan échoue à la vérification {code}",
  "dry.summary": "{create} tâches Kanban seraient créées ({skipped} ignorées faute d’assigné) · {steps} étapes successives · jusqu’à {parallel} à la fois · au plus {attempts} tentatives, nouvelles tentatives automatiques comprises",
  "dry.held": "{count} retenue(s) par Cartes simultanées ({cap}) : {nodes}. Relancez-les quand une carte est terminée.",
  "dry.wavesHead": "Ordre",
  "dry.waveCapped": " — {width} pourraient s’exécuter ensemble, la politique en autorise {atOnce} à la fois",
  "dry.criticalPath": "Plus longue chaîne : {path}",
  "dry.agentsHead": "Qui ferait le travail",
  "dry.col.tasks": "tâches",
  "dry.col.provider": "fournisseur",
  "dry.col.known": "connu de Hermes",
  "dry.noAgents": "Aucune tâche n’a encore d’assigné.",
  "dry.permissionsHead": "Permissions",
  "dry.you.click": "Votre clic confirmé suffit à le démarrer (mode {mode}).",
  "dry.you.owed": "Même après votre clic, il manque encore : {owed}",
  "dry.agent.may": "Un agent peut démarrer ces tâches de lui-même (mode {mode}).",
  "dry.agent.mayNot": "Un agent ne peut pas démarrer ces tâches de lui-même (mode {mode}) ; c’est une personne qui les démarre.",
  "dry.bottlenecksHead": "Où le travail va s’accumuler",
  "dry.bottleneck.join": "{nodes} attend ses {count} prédécesseurs — le plus lent décide",
  "dry.bottleneck.gate": "{count} tâches sur {of} attendent {nodes}",
  "dry.bottleneck.parallel_cap": "{nodes} : {count} pourraient s’exécuter ensemble, la politique en autorise {of} à la fois",
  "dry.bottleneck.one_assignee": "{count} tâches sur {of} vont à {name}",
  "dry.noBottlenecks": "Aucun goulet d’étranglement trouvé.",
  "dry.risksHead": "Ce qui peut mal tourner",
  "dry.severity.error": "bloquant",
  "dry.severity.warning": "avertissement",
  "dry.severity.info": "remarque",
  "dry.risk.unassigned": "Personne n’est choisi ni prévu pour {nodes} ; ces tâches seraient ignorées.",
  "dry.risk.unknown_assignee": "L’assigné de {nodes} ne figure pas dans la liste des agents que signale Hermes.",
  "dry.risk.paused": "Le workflow est en pause ; rien n’est créé avant sa reprise.",
  "dry.risk.no_board": "Aucun tableau Kanban n’a pu être déterminé : un démarrage ne créerait donc rien.",
  "dry.risk.agent_may_start": "En mode {mode}, un agent peut démarrer ces tâches sans vous demander.",
  "dry.risk.no_spend_cap": "Aucun budget de coût ou de tokens n’est défini pour ce workflow.",
  "dry.noRisks": "Rien trouvé qui pourrait mal tourner.",
  "dry.spend": "Coût : Hermes ne fournit à un plugin aucune prévision de tokens ni de coût, cet aperçu n’en estime donc aucune. Chaque tâche s’exécute sur le modèle configuré pour son assigné.",
  "dry.budget": "Budget déclaré : {usd} USD.",
  "progress.none": "Pas encore de plan — utilisez « Planifier et construire », ou créez-en un dans l’onglet Graphe et liez-le ici.",
  "progress.aria": "Progression du projet {percent} %",
  "progress.line": "{done} tâches sur {planned} terminées · {active} en cours · {waiting} en file · {stuck} à traiter · {notStarted} non démarrées",
  "agent.failed": "Agent de planification : la transmission a échoué — {detail}",
  "agent.working": "L’agent de planification travaille (session {session})",
  "agent.waiting": "L’agent de planification vous attend (session {session})",
  "agent.idle": "L’agent de planification a terminé son tour — lisez ce qu’il a dit (session {session})",
  "agent.closed": "La session de planification {session} n’est pas active (fermée, ou le gateway a redémarré) ; sa conversation reste enregistrée",
  "agent.open": "Ouvrir la session",
  "agent.openFailed": "Impossible d’ouvrir la session : {error}",
  "project.showPlan": "Afficher le plan : {title} ({done}/{planned})",
  "plan.button": "Planifier et construire",
  "plan.running": "Transmission du brief à une nouvelle session d’agent…",
  "plan.ack": "Cela ouvre une nouvelle session d’agent Hermes dans ce profil et lui envoie le brief pour « {name} ». Elle s’exécute sur votre modèle configuré et peut consommer des tokens. L’agent planifie avec les outils de l’orchestrateur ; s’il peut aussi démarrer des tâches ou réparer des problèmes de lui-même dépend de l’autonomie du projet (onglet Paramètres), et la politique l’applique.",
  "plan.ok": "Le brief a été envoyé à la session {session}. L’agent planifie maintenant : son plan apparaît sous ce projet et dans l’onglet Graphe, et ses questions apparaissent dans cette session.",
  "plan.failed": "La planification n’a pas démarré (étape : {stage}) : {error}",
  "plan.needsGoal": "ajoutez d’abord une description : le planificateur doit savoir quoi construire",
  "project.plans": "{count} plans",
  "project.archive": "Archiver",
  "project.rename": "Renommer",
  "project.restore": "Restaurer",
  "project.delete": "Supprimer",
  "project.close": "Fermer",
  "project.nameRequired": "un projet a besoin d’un nom",
  "project.ack.create": "Cela ouvre un projet dans la propre base de données de ce plugin. Il contient des plans ; cela ne crée aucune tâche Kanban et ne touche à aucun dépôt.",
  "project.ack.archive": "Cela masque seulement « {name} » de la liste. Rien n’est supprimé — ses {count} plans restent exactement où ils sont.",
  "project.ack.restore": "Cela remet « {name} » dans la liste.",
  "project.ack.delete": "Le projet « {name} » est retiré de la base de données de ce plugin, avec ses paramètres propres au projet et ses enregistrements de planification. Ses plans ne sont PAS supprimés — ils sont conservés et simplement détachés. Aucune tâche Kanban, aucun fichier, aucune session Hermes et aucun profil d’agent n’est touché.",
  "project.ack.rename": "Cela renomme le projet « {name} » en « {to} ». Seul son nom change ; ses plans, leurs révisions et chaque tâche Kanban restent exactement tels quels.",
  "project.renameSame": "c’est déjà le nom du projet",
  "project.link": "Lier un plan",
  "project.unlink": "Détacher",
  "project.pickWorkflow": "plan à lier",
  "project.noWorkflows": "aucun plan n’existe encore — créez-en d’abord un dans l’onglet Graphe, puis classez-le ici",
  "project.ack.link": "Cela classe « {plan} » sous « {project} ». Cela modifie une ligne de liaison ; le plan et chaque tâche Kanban restent exactement tels quels.",
  "project.ack.unlink": "Cela retire « {plan} » de « {project} ». Le plan lui-même n’est pas touché — seule la liaison disparaît.",
  // ── completing a workflow ───────────────────────────────────────────────────
  "complete.noWorkflow": "aucun workflow sélectionné — la clôture se fait par workflow",
  "complete.status": "statut (relu) : {status}",
  "complete.alreadyDone": "ce workflow est déjà indiqué comme terminé",
  "complete.send": "Terminer le plan",
  "verdict.title": "Le résultat est-il bon ?",
  "verdict.none": "Pas encore de verdict. Rien ici ne considère le plan comme vérifié tant qu’une personne ne l’a pas dit.",
  "verdict.nowAccepted": "Validé par {who} pour la révision {rev} ({at}).",
  "verdict.nowChanges": "Modifications nécessaires, selon {who} pour la révision {rev} ({at}) : {note}",
  "verdict.accept": "Valider",
  "verdict.changes": "Modifications nécessaires",
  "verdict.note": "Ce qui doit changer",
  "verdict.notePlaceholder": "Qu’est-ce qui manque ou ne va pas dans le résultat ?",
  "verdict.needNote": "Indiquez d’abord ce qui doit changer.",
  "verdict.ackAccept": "Cela enregistre, comme votre déclaration, que le résultat de cette révision est correct. Aucune vérification propre n’est effectuée.",
  "verdict.ackChanges": "Cela enregistre, comme votre déclaration, que le résultat nécessite les modifications que vous avez indiquées. Rien n’est relancé.",
  "report.title": "Rapport de clôture",
  "report.goal": "Objectif : {goal}",
  "report.done": "{done}/{total} étapes terminées",
  "report.recoveries": "récupérations : {count}",
  "report.open": "éléments ouverts : {count}",
  "report.noVerdict": "pas encore de verdict",
  "report.accepted": "validé par une personne",
  "report.changes": "modifications nécessaires",
  "report.step": "Étape",
  "report.bot": "Bot",
  "report.state": "État",
  "report.took": "Durée",
  "report.card": "Carte",
  "report.note": "Note du verdict : {note}",
  "report.basis": "Établi à partir des enregistrements du plugin et d’une lecture du tableau ; le travail des workers se trouve sur leurs cartes.",
  "complete.ack": "Cela marque « {name} » comme terminé dans la propre colonne de statut de ce plugin. Kanban reste la référence sur le travail : chaque carte liée que la dernière lecture du tableau montre encore inachevée est signalée comme lacune, pas masquée.",
  // ── read states, call outcomes, option labels ───────────────────────────────
  "read.reading": "{label} : lecture…",
  "read.failed": "{label} : échec de la lecture — {error}",
  "readState.workflowDetail": "Détail du workflow",
  "readState.agentRegistry": "Registre des agents",
  "readState.board": "Tableau",
  "readState.inspector": "Inspecteur",
  "readState.attention": "Liste « À traiter »",
  "gaps.title": "Ce que cette lecture ne peut pas dire",
  "gaps.more": "… {count} de plus",
  "gaps.none": "Aucune lacune signalée par cette lecture.",
  "call.theRequest": "La requête",
  "call.sent": "{label} : envoyé, en attente de la réponse…",
  "call.notSatisfied": "Cet appel n’a pas satisfait :",
  "call.notCreated": "Non créé :",
  "call.written": "écrit",
  "call.refused": "refusé",
  "call.modePolicy": "{action} · le mode dit {verdict} — {reason}",
  "call.allowed": "autorisé",
  "call.notAllowed": "non autorisé",
  "agents.runElsewherePresent": "interface présente (comportement non mesuré)",
  "badge.readAt": "lu {at}",
  "graph.selectHead": "Sélectionnez un workflow ci-dessus pour lire sa révision de tête.",
  "agents.noneRead": "Aucun agent n’a pu être lu. Les lacunes ci-dessous constituent toute la réponse.",
  "board.returned": "{returned} sur {total}",
  "board.noTasks": "aucune tâche",
  "board.noRows": "Aucune ligne de tâche dans ce tableau. Les corps et résultats des tâches ne sont jamais lus par ce plugin : ils ne peuvent donc pas apparaître ici.",
  "board.readAt": "lu {at}",
  "board.reread": "Relire le tableau",
  "graph.noBoundTasks": "aucune tâche liée",
  "graph.boardUnknown": "tableau inconnu (voir les lacunes)",
  "graph.boardMissing": "{missing} carte(s) sur {bound} absente(s) du tableau",
  "graph.boardCards": "tableau : {done} sur {total} terminées · {running} en cours · {blocked} bloquées",
  "graph.notReadable": "Graphe illisible : {error}",
  "graph.noNodes": "Cette révision n’a aucun nœud.",
  "inspector.selectWorkflow": "Sélectionnez un workflow pour inspecter ses nœuds.",
  "option.current": "actuel",
  "option.select": "sélectionner…",
  "option.noAssignee": "aucune option d’assigné disponible",
  "option.selectAssignee": "sélectionner un assigné…",
  "option.noReviewer": "aucune option de relecteur disponible",
  "option.leaveOwner": "— conserver le propriétaire actuel —",
  "option.noBoundParent": "aucune tâche parente liée dans cette révision",
  "option.selectParent": "sélectionner un parent…",
  "host.callFailed": "L’appel à l’hôte n’a pas abouti (socket du gateway : {gateway}).",
  "host.noStoredSessions": "L’hôte n’a renvoyé aucune session enregistrée.",
  "sessions.logFailed": "Échec de la lecture du journal des sessions — {error}",
  "sessions.noneLive": "Aucune session en direct dans ce processus du gateway (socket du gateway : {gateway}).",
  "sessions.notIdle": "{count} non inactive(s)",
  "sessions.push": "push : sessions.changed ×{count}",
  "sessions.rereadHost": "Relire les sessions de l’hôte",
  "sessions.rereadLog": "Relire le journal",
  "inspector.reread": "Relire l’inspecteur",
  "graph.rereadRevision": "Relire la révision",
  "agents.rereadRegistry": "Relire le registre",
  "attention.reread": "Relire",
  "attention.totals": "ouverts {open} · résolus {resolved} · écartés {dismissed}",
  "attention.readUnknown": "heure de lecture du tableau inconnue",
  "attention.none": "Aucun élément à traiter pour {workflow} dans cette lecture. C’est la réponse du backend, pas une valeur vide par défaut : la table a été interrogée et rien ne correspondait.",
  "attention.noneFiltered": "Aucun élément à traiter {filter} pour {workflow} dans cette lecture. C’est la réponse du backend, pas une valeur vide par défaut : la table a été interrogée et rien ne correspondait.",
  "attention.anyWorkflow": "tout workflow",
  // ── settings tab ────────────────────────────────────────────────────────────
  "tab.settings": "Paramètres",
  "tab.projects": "Projets",
  "studio.root": "Orchestrateur",
  "studio.none": "Aucun workflow sélectionné — choisissez-en un dans le panneau Workflow, ou créez un projet et laissez-le être planifié.",
  "noPlan.noProject.title": "Aucun projet pour l’instant",
  "noPlan.noProject.body": "Créez un projet et décrivez ce qui doit être construit ; son plan s’affiche ensuite ici.",
  "noPlan.noPlan.title": "Aucun projet avec un plan pour l’instant",
  "noPlan.noPlan.body": "Ouvrez un projet sous Projets et appuyez sur « Planifier et construire » ; son plan s’affiche ensuite ici.",
  "noPlan.withoutProject": "Plans sans projet : {count}. Ils sont conservés mais pas affichés ici ; la vue Expert les montre, et sous Projets un plan peut être lié à un projet.",
  "studio.rev": "révision {rev}",
  "studio.board": "tableau {board}",
  "studio.noBoard": "aucun tableau rattaché",
  "metric.progress.label": "Progression vérifiée",
  "metric.progress.basis": "tâches terminées uniquement, selon le tableau",
  "metric.progress.none": "aucun travail prévu pour l’instant",
  "metric.tasks.label": "Tâches",
  "metric.tasks.detail": "{active} en cours · {waiting} en attente · {stuck} bloquées",
  "metric.workers.label": "Agents au travail",
  "metric.workers.detail": "cartes en cours en ce moment, lues depuis le tableau",
  "metric.eta.label": "Temps restant",
  "metric.eta.value": "inconnu",
  "metric.eta.detail": "Hermes ne signale aucune durée d’exécution : rien n’est donc estimé",
  "panel.plan.title": "Plan du projet",
  "panel.plan.empty": "Le plan sélectionné n’a pas encore de nœud de tâche.",
  "panel.plan.count": "{done} sur {planned} terminées",
  "panel.plan.revision": "Révision {rev} · {done}/{total} étapes terminées",
  "panel.plan.unphased": "Autres étapes",
  "progress.title": "Chronologie",
  "progress.span": "depuis {from}",
  "progress.noTimes": "Rien n’a encore tourné : aucun temps à afficher. Aucune prévision n’est tracée.",
  "progress.open": "encore en cours — la barre s’arrête maintenant",
  "progress.closed": "terminé, selon le tableau",
  "progress.now": "maintenant",
  "progress.next": "Prochaine action",
  "progress.toAttention": "Répondre",
  "progress.toStep": "Afficher",
  "next.answer": "Répondre : {problem} ({step})",
  "next.accept": "Toutes les étapes sont terminées : vérifiez le résultat et validez-le, ou demandez des modifications.",
  "next.paused": "Le plan est en pause : rien de nouveau ne démarre tant que vous ne le reprenez pas.",
  "next.start": "Peut démarrer : {step} ({agent}) et {more} autre(s)",
  "next.running": "En cours : {step} ({agent}) et {more} autre(s)",
  "next.startOne": "Peut démarrer : {step} ({agent})",
  "next.runningOne": "En cours : {step} ({agent})",
  "next.nothing": "Rien ne nécessite votre attention pour le moment.",
  "next.completed": "Le plan est terminé.",
  "next.abandoned": "Le plan a été abandonné.",
  "panel.order.title": "Ordre",
  "panel.order.note": "L’ordre que permettent les dépendances du plan — pas un axe temporel : Hermes ne signale aucune durée d’exécution.",
  "panel.order.wave": "Vague {n}",
  "panel.activity": "Activité",
  "activity.all": "Tout",
  "activity.selected": "Nœud sélectionné",
  "row.worker": "worker",
  "worker.trail.now": "maintenant : {name}",
  "worker.trail.recent": "récents : {list}",
  "worker.trail.none": "pas encore d’appel d’outil",
  "worker.trail.unreadable": "trace en direct illisible : {error}",
  "worker.trail.basis": "Noms d’outils uniquement — lus toutes les 3 s, en lecture seule, depuis le stockage de sessions propre au profil du worker tant que ce nœud est sélectionné et que sa tentative s’exécute ; jamais les arguments, résultats ou textes",
  "worker.badge.running": "en cours",
  "worker.badge.claimed": "en attente",
  "worker.badge.quiet": "silencieux",
  "worker.badge.ended": "terminé",
  "worker.running": "tentative {attempt} sur {profile} depuis {for} · battement il y a {beat}",
  "worker.claimed": "tentative {attempt} prise en charge il y a {for} · sa session de worker n’a pas encore démarré",
  "worker.quiet": "tentative {attempt} sur {profile} · aucun battement depuis {quiet}",
  "worker.ended": "tentative {attempt} : {outcome} · il y a {ago}",
  "worker.open": "Ouvrir la session",
  "worker.openHint": "Ouvrir la session du worker dans le profil « {profile} » (en lecture seule jusqu’à ce que vous y écriviez)",
  "inspector.nodes": "{count} nœuds",
  "inspector.node": "Étape",
  "scope.orchestrator": "orchestrateur : {profile}",
  "scope.orchestratorHint": "Chaque lecture, écriture et session de planification de cet onglet va à ce bot, quel que soit le bot dont le chat a le focus. Modifiez-le dans Paramètres ▸ Plugins ▸ Orchestrator.",
  "scope.follows": "suit le chat au premier plan : {profile}",
  "choice.title": "Bot orchestrateur",
  "choice.intro": "Un bot est l’orchestrateur : il conserve les projets et les plans, exécute la planification et détient les commandes. L’onglet Orchestrator fonctionne depuis le chat de chaque bot et parle toujours à celui-ci. Tous les autres bots restent des workers sur le tableau Kanban partagé de Hermes.",
  "choice.currentIs": "L’orchestrateur est « {profile} ».",
  "choice.none": "Aucun orchestrateur choisi pour l’instant : l’onglet suit le bot dont le chat a le focus.",
  "choice.checking": "vérification…",
  "choice.ready": "prêt · v{version}",
  "choice.missing": "non configuré",
  "choice.error": "inaccessible",
  "choice.use": "Utiliser comme orchestrateur",
  "choice.installIn": "Pour le configurer dans « {profile} », exécutez ceci dans le dossier du plugin, puis redémarrez le gateway une fois :",
  "choice.recheck": "Vérifier à nouveau",
  "choice.row": "Orchestrateur",
  "choice.placeholder": "Choisir un bot…",
  "choice.noneReady": "Aucun bot n’a encore l’orchestrateur ; installez-le dans l’un d’eux ci-dessous.",
  "choice.setupOther": "L’installer dans un autre bot",
  "choice.setupPick": "Bot à configurer",
  "choice.ask.title": "Utiliser « {profile} » comme orchestrateur ?",
  "choice.ask.body": "Les projets et plans de « {from} » y restent. À partir de maintenant, l’onglet Orchestrateur affiche et modifie ceux de « {to} ».",
  "choice.clear": "Suivre plutôt le chat au premier plan",
  "choice.open": "Choisir le bot orchestrateur",
  "choice.noRoutes": "Ce Hermes Desktop ne peut pas lister ses bots pour un plugin : l’onglet suit donc le chat qui a le focus.",
  "notHere.chosenTitle": "Le bot orchestrateur « {profile} » n’est pas configuré",
  "notHere.chosenBody": "Vous avez choisi « {profile} » comme orchestrateur, mais aucun backend d’orchestrateur n’y répond (non installé, non activé, ou plus ancien que cet onglet). Rien n’est lu ni écrit dans un autre bot à la place.",
  "notHere.chooseOther": "Ou choisissez un autre bot comme orchestrateur :",
  "notHere.choose": "Ou choisissez un bot comme orchestrateur pour tous — cet onglet fonctionne alors depuis chaque chat :",
  "studio.pickWorkflow": "Workflow",
  "studio.noWorkflows": "pas encore de workflow",
  "action.dryRun": "Simulation",
  "action.newWorkflow": "Nouveau workflow",
  "action.needsWorkflow": "Créez ou choisissez d’abord un workflow",
  "action.policy": "Autonomie",
  "action.autonomy": "autonomie {mode}",
  "action.complete": "Terminer",
  "action.pause": "Pause",
  "action.resume": "Reprendre",
  "canvas.meta": "tableau {board} · {bindings} carte(s) liée(s) · hash de révision {hash}…",
  "bucket.done": "terminées",
  "bucket.active": "en cours",
  "bucket.waiting": "en attente",
  "bucket.stuck": "bloquées",
  "bucket.not_started": "non démarrées",
  "settings.title": "Paramètres de l’orchestrateur",
  "settings.intro": "Ils déterminent ce que l’orchestrateur peut faire de lui-même. Ils s’appliquent uniquement aux projets de l’orchestrateur — les chats Hermes normaux, votre configuration Hermes et les autres plugins ne sont pas touchés. La langue de l’interface suit Hermes Desktop.",
  "settings.scope.label": "S’applique à",
  "settings.scope.global": "Tous les projets (valeur globale par défaut)",
  "settings.scope.project": "Projet : {name}",
  "settings.source.default": "valeur intégrée par défaut",
  "settings.source.global": "valeur globale",
  "settings.source.project": "ce projet uniquement",
  "settings.on": "activé",
  "settings.off": "désactivé",
  "settings.empty": "(vide)",
  "settings.change": "Modifier",
  "settings.reset": "Réinitialiser à {fallback}",
  "settings.send": "Enregistrer",
  "settings.saved": "Enregistré.",
  "settings.now": "Actuellement : {value}",
  "settings.ask.title": "Modifier « {label} » ?",
  "settings.ask.resetTitle": "Réinitialiser « {label} » ?",
  "settings.bots.title": "Les bots et leur rôle",
  "settings.bots.summary": "Tous les bots de Hermes, détectés automatiquement. L’interrupteur décide si l’orchestrateur peut confier du travail à un bot ; la ligne dit à quoi il sert, et le planificateur répartit le travail en conséquence. Ligne vide : le bot reste utilisé, simplement sans rôle.",
  "settings.bots.roleLabel": "Rôle de {name}",
  "settings.bots.rolePlaceholder": "À quoi sert ce bot ? p. ex. relit le code",
  "settings.bots.isDefault": "(par défaut)",
  "settings.bots.lastOn": "Au moins un bot doit pouvoir recevoir du travail.",
  "settings.bots.ask.on": "Confier du travail à « {name} » ?",
  "settings.bots.ask.off": "Ne plus confier de travail à « {name} » ?",
  "settings.bots.ack.on": "Pour {scope}, l’orchestrateur peut désormais confier du travail à « {name} ».",
  "settings.bots.ack.off": "Pour {scope}, l’orchestrateur ne confie plus de nouveau travail à « {name} » : un plan qui le nomme est refusé, et aucune nouvelle carte ne lui est attribuée. Les cartes qu’il a déjà continuent.",
  "settings.bots.ask.roles": "Enregistrer les rôles ?",
  "settings.bots.ack.roles": "Pour {scope} : {changes}. Le planificateur répartit le travail selon ces rôles à partir du prochain plan.",
  "settings.bots.change.set": "{name} → « {role} »",
  "settings.bots.change.clear": "{name} → aucun rôle",
  "settings.bots.source": "« {label} » : {source}",
  "settings.unchanged": "c’est déjà la valeur en vigueur",
  "settings.tooLong": "limité à {max} caractères",
  "settings.ack.set": "Cela modifie « {label} » pour {scope} de « {from} » à « {to} ». Cela modifie ce que l’orchestrateur peut faire sans vous redemander, uniquement dans les projets de l’orchestrateur.",
  "settings.ack.reset": "Cela supprime la valeur enregistrée de « {label} » pour {scope} ; elle revient alors à {fallback}.",
  "settings.key.default_autonomy.label": "Autonomie des nouveaux plans",
  "settings.key.default_autonomy.summary": "Manuel : l’agent dessine le plan, démarrer des tâches nécessite votre clic. Assisté : il peut démarrer des tâches et rend compte pour que vous puissiez opposer un veto. Autonome : il agit dans les limites de la politique.",
  "settings.key.auto_plan_on_create.label": "Planifier automatiquement à la création d’un projet",
  "settings.key.auto_plan_on_create.summary": "Démarre l’agent de planification dès qu’un projet avec une description existe. Désactivé par défaut, car cela démarre une session d’agent Hermes sur votre modèle configuré, ce qui peut consommer des tokens.",
  "settings.key.agent_roles.label": "Rôle de chaque bot",
  "settings.key.agent_roles.summary": "Une ligne par bot, « bot: rôle ». Le planificateur la lit, assigne le travail en conséquence et confie une revue à un autre bot que celui dont elle vérifie le travail. Un bot sans ligne peut quand même être utilisé.",
  "settings.key.quiet_hours.label": "Heures calmes pour les notifications du bureau",
  "settings.key.quiet_hours.summary": "Une plage quotidienne comme 22:00-07:00 (heure de votre ordinateur) sans notifications du bureau de la part de l’orchestrateur. Ce qui survient entre-temps est annoncé une fois, à la fin. Vide : aucune. « À traiter » n’est pas concerné.",
  "settings.key.planner_instructions.label": "Instructions supplémentaires pour le planificateur",
  "settings.key.planner_instructions.summary": "Ajoutées à chaque brief de planification : conventions, outils à privilégier, ce qu’il faut éviter. Ce sont des indications pour le planificateur, jamais une dérogation aux règles de sécurité.",
  "settings.choice.manual": "Manuel",
  "settings.choice.assisted": "Assisté",
  "settings.choice.autonomous": "Autonome",
  // ── errors ──────────────────────────────────────────────────────────────────
  "error.noSession": "L’hôte n’a pas encore ouvert de session : cette lecture ne peut donc pas s’exécuter.",
  "error.rpcMissing": "Cette version de l’hôte n’expose pas l’appel nécessaire à cette action."
};

// src/locales/ja.ts
var ja = {
  // ── header ──────────────────────────────────────────────────────────────────
  "pane.title": "Hermes Visual Orchestrator",
  "pane.subtitle": "Hermes ボード上のワークフロー、ライブ状態、要対応。",
  "pane.reload": "再読み込み",
  "advisor.title": "アドバイザー",
  "advisor.what": "アドバイザーはボードを再読み込みし、見つけた問題ごとに「要対応」の項目を開き、プランが自動再試行を許可している場合に限り、Hermes が繰り返しの失敗で停止したステップを再試行します。タスクを作成・編集・再割り当てすることはなく、モデルも使いません。",
  "advisor.last": "最終チェック {time}（{trigger}）：所見 {findings} 件、新しい項目 {opened} 件、再試行したステップ {performed} 件、あなたの判断に委ねたもの {held} 件。",
  "advisor.never": "アドバイザーはまだチェックしていないため、ここにはプランが健全であることを示すものはありません。",
  "advisor.trigger.cron": "スケジュール",
  "advisor.trigger.person": "あなた",
  "advisor.budget": "このプランの自動復旧：{cap} 回中 {used} 回 · モード {mode}",
  "advisor.run": "今すぐチェック",
  "advisor.runHint": "アドバイザーを今すぐ 1 回実行する",
  "advisor.runAck": "このプランのボードを今すぐ再読み込みし、見つかったものについて「要対応」の項目を開き、プランが自動再試行を許可している場合は停止したステップを再試行します。",
  "advisor.runAckAll": "すべてのプランのボードを今すぐ再読み込みし、見つかったものについて「要対応」の項目を開き、各プランが自動再試行を許可している場合は停止したステップを再試行します。",
  "advisor.recovered": "{node}：再試行しました — {reason}",
  "advisor.held": "{node}：あなたの判断に委ねます — {reason}",
  "advisor.job.button": "スケジュール実行",
  "advisor.job.hint": "このチェックを Hermes にスケジュール実行させる",
  "advisor.job.what": "Hermes は同じチェックをジョブ {name}（{schedule}）としてスケジュール実行できます。実行のたびにエージェントが 1 ターン動くため、あなたのモデルを使用します。オンにするまではオフのままで、Hermes の「ルーティン」から削除できます。",
  "advisor.job.unavailable": "この Hermes にはプラグインがジョブをスケジュールする方法がありません：{detail}",
  "advisor.job.ack": "Hermes にスケジュールジョブ {name}（{schedule}、毎回エージェント 1 ターン）を作成します。",
  "action.pauseFinished": "このプランは {status} です。一時停止できるものは残っていません",
  "direction.label": "流れ {arrow}",
  "direction.toRight": "プランは上から下に流れています — 左から右に表示",
  "direction.toDown": "プランは左から右に流れています — 上から下に表示",
  "retry.what": "Hermes は失敗が繰り返されたため、カード {task} の試行をやめました。再試行すると失敗カウンターがリセットされ、ディスパッチャーが新たに試行します。",
  "retry.ack": "カード {task} のブロックを解除し、ステップ {node} を再試行します。このプランの回復予算に計上されます。",
  "replay.boardGap": "ボードの試行記録を読み取れませんでした（{gap}）。このプラグインのログのみを表示しています。",
  "view.col.started": "開始",
  "view.col.duration": "所要時間",
  "view.stillRunning": "実行中",
  "view.timesBasis": "開始と所要時間はボードから取得しています：カードの最初の取得から完了まで（再試行を含む）。カードのないステップにはありません。",
  "backup.button": "今すぐバックアップ",
  "backup.hint": "プラグインのデータベースを今すぐ backups フォルダーにコピーします",
  "backup.ack": "プラグインのデータベースを {dir} 配下の backups/ にコピーします。最新の 5 つのコピーが保持されます。復元はゲートウェイを停止した状態でのファイルコピーです（README）。",
  "view.group": "プランの表示形式",
  "view.graph": "グラフ",
  "view.list": "リスト",
  "view.count": "{state} {n}",
  "view.noWork": "このプランには作業ステップがありません。",
  "view.notStarted": "未開始",
  "view.unassigned": "未割り当て",
  "view.col.step": "ステップ",
  "view.col.kind": "種類",
  "view.col.bot": "ボット",
  "view.col.state": "状態",
  "view.col.card": "カード",
  "action.template": "テンプレートとして保存",
  "template.saveHint": "このプランのグラフを新しいワークフロー用のテンプレートとして保存します",
  "template.saveWhat": "現在のリビジョンのグラフ（カード、自律性、プロジェクトは含まない）を、プラグインのデータフォルダーにファイルとして保存します。",
  "template.name": "テンプレート名",
  "template.description": "用途（任意）",
  "template.nameRequired": "先にテンプレートに名前を付けてください",
  "template.ack.save": "プランのグラフをテンプレート「{name}」（プラグインのデータフォルダー内のファイル）として保存します。",
  "template.pick": "テンプレートから開始",
  "template.none": "— なし：グラフを自分で書く —",
  "template.builtin": "{name}（組み込み）",
  "template.noDescription": "説明はありません。",
  "template.delete": "このテンプレートを削除",
  "template.ack.delete": "テンプレート「{name}」は完全に削除されます。このテンプレートから作成したプランはそのまま残ります。",
  "first.title": "最初のステップ",
  "first.count": "{of} 件中 {done} 件完了",
  "first.intro": "オーケストレーターが計画と構築を行う前に必要なもの — このボットから読み取るため、二度入力する必要はありません。矢印は次に行うことを示します。",
  "first.allDone": "すべて準備できています。上でプランを選ぶか、プロジェクトを作成して計画させてください。",
  "first.kind.recommended": "推奨",
  "first.kind.optional": "任意",
  "first.backend.title": "オーケストレーターのバックエンドが応答する",
  "first.backend.done": "このボットがバックエンドを実行しています。読み取りと書き込みはそこに送られます。",
  "first.backend.open": "ここからは到達できません。このボットにプラグインをインストールし（README）、ゲートウェイを一度再起動してください。",
  "first.backend.unknown": "—",
  "first.bot.title": "1 つのボットがオーケストレーター",
  "first.bot.done": "選択済み：タブはどのチャットからでもそのボットと通信します。",
  "first.bot.open": "未選択：タブはフォーカス中のチャットのボットに従います。設定で選択してください。",
  "first.bot.unknown": "バックエンドが応答すると判定できます。",
  "first.bot.go": "ボットを選択",
  "first.board.title": "Kanban ボードが存在する",
  "first.board.done": "Hermes は作業を送れるボードを報告しています。",
  "first.board.open": "ボードはまだありません：hermes kanban init（または hermes kanban boards create <name>）を一度実行してください。",
  "first.board.unknown": "バックエンドが応答すると判定できます。",
  "first.agents.title": "作業できるボット",
  "first.agents.done": "Hermes はタスクを割り当て可能なボットを報告しています。",
  "first.agents.open": "ボットが報告されていません：hermes profile create <name> で作成してください。",
  "first.agents.unknown": "バックエンドが応答すると判定できます。",
  "first.autonomy.title": "自律的にどこまで行えるか",
  "first.autonomy.done": "設定であなたが指定済みです。",
  "first.autonomy.open": "まだ組み込みの「手動」です：すべての開始にあなたのクリックが必要です。より多くを任せたい場合は設定で変更してください。",
  "first.autonomy.unknown": "バックエンドが応答すると判定できます。",
  "first.autonomy.go": "設定を開く",
  "first.project.title": "最初のプロジェクト",
  "first.project.done": "プロジェクトがあります。",
  "first.project.open": "名前を付け、何を構築するかを 1〜2 文で説明してください。",
  "first.project.unknown": "バックエンドが応答すると判定できます。",
  "first.project.go": "プロジェクトを作成",
  "first.plan.title": "そのためのプラン",
  "first.plan.done": "プランがあります — 上で選択すると表示・開始できます。",
  "first.plan.open": "プロジェクトで「計画して構築」を押すか、作成前に設定で「自動で計画」をオンにしてください。",
  "first.plan.unknown": "バックエンドが応答すると判定できます。",
  "first.plan.go": "プロジェクトへ",
  "replay.start": "リプレイ",
  "replay.stop": "ライブ表示",
  "replay.hint": "イベントログに記録されたとおりにノードの状態をたどります — 何も再実行されません",
  "replay.loading": "このプランのイベントログを読み取り中 …",
  "replay.failed": "イベントログを読み取れませんでした：{error}",
  "replay.empty": "このプランのステップの変化はまだ何も記録されていません — このプラグインのログにもボードにもありません。",
  "replay.back": "1 ステップ戻る",
  "replay.forward": "1 ステップ進む",
  "replay.play": "再生",
  "replay.pause": "一時停止",
  "replay.scrubber": "プラン履歴内の位置",
  "replay.step": "ステップ {n} / {of} · {time} · {type} → {node}: {state}",
  "replay.note": "記録された内容の振り返りです — このプラグインのログと、ボードが保持したすべての試行（board.attempt.*）。何も再実行されず、記録されていないものは補完されません。",
  "revisions.button": "rev {n} ▾",
  "revisions.hint": "プランのリビジョン：それぞれが保存された理由、変更点、影響する既存カード",
  "revisions.title": "このプランのリビジョン（{total}）",
  "revisions.rev": "リビジョン {n}",
  "revisions.nodes": "ノード",
  "revisions.first": "最初のリビジョン：最初に保存されたときのプラン。",
  "revisions.same": "前のリビジョンとノードもエッジも同じです。",
  "revisions.added": "+{count}（{names}）",
  "revisions.removed": "−{count}（{names}）",
  "revisions.changed": "変更：{name}（{fields}）",
  "revisions.edges": "エッジ +{added} / −{removed}",
  "revisions.impact": "既にカードのあるノードに影響します：{list}。リビジョンがカードを変更することはありません — カードは作成されたときのままです。",
  "zoom.fullscreen": "全画面",
  "zoom.fullscreenExit": "全画面を終了",
  "zoom.fullscreenHint": "プランだけを画面全体に表示します（Esc で終了）",
  "zoom.fullscreenExitHint": "スタジオに戻る（Esc でも同じ）",
  "zoom.fullscreenUnavailable": "このウィンドウは全画面表示を許可していません",
  "zoom.fullscreenFailed": "全画面表示が拒否されました：{error}",
  "minimap.label": "プラン全体の概観。枠は表示中の範囲です",
  "minimap.hint": "クリックするとプランのその部分を表示します",
  "settings.key.allowed_agents.label": "許可されたエージェント",
  "settings.key.allowed_agents.summary": "オーケストレーターが作業を任せてよい Hermes のボット。何もチェックしない場合：Hermes のすべてのボット。作業に担当者が付く箇所すべて — 保存されたプラン、エージェントの選択、新しいカードごと — でサーバー側で確認され、プランナーへの指示書にも記載されます。",
  "settings.agents.all": "すべてのボット",
  "settings.agents.one": "{name} を許可",
  "settings.agents.unknown": "Hermes が現在報告しているボットに含まれていません",
  "settings.agents.noneRead": "現在ボット一覧を読み取れません。現在の選択は維持されます。",
  "diag.title": "診断",
  "diag.save": "診断を保存",
  "diag.saveHint": "サポート用ファイルを保存します：バージョン、サイズ、プローブ、直近の問題 — プラン、プロンプト、キーは含みません",
  "diag.loading": "診断を読み取り中 …",
  "diag.what": "サポート対応に必要な情報をこのボットから読み取ります：バージョン、データ量、すべての機能プローブ、イベントログに記録された直近の問題。",
  "diag.versions": "{plugin} · スキーマ {schema} · Hermes {hermes}",
  "diag.size": "{dir} に {mb} MB",
  "diag.probes": "プローブ：正常 {ok}、異常 {other}",
  "diag.noProblems": "直近 2000 件のイベントに問題はありません。",
  "diag.noBackups": "バックアップはまだありません — 更新でデータベースが変わるとき、または「今すぐバックアップ」で作成されます。",
  "diag.backups": "{count} 件のバックアップを保持（移行前と要求時）。最新：{newest}（データベースの隣の backups/ 内）。",
  "diag.problems": "直近 2000 件のイベントに {count} 件の問題 — 最新：",
  "diag.saved": "{file} として提供しました。",
  "diag.note": "ファイルに含まれないもの：プラン、プロンプト、タスク本文、コメント、ペイロード、チケット、キー。ホームフォルダーは ~ と記載されます。問題の理由にはプランやカードのタイトルが含まれることがあります — 共有する前に確認してください。",
  "emergency.button": "緊急停止",
  "emergency.resumeButton": "停止後に再開",
  "emergency.hint": "開いているすべてのプランを一度に一時停止します — 止まるのは私たちの次のステップのみで、Hermes は準備済みのものをディスパッチし続けます",
  "emergency.title": "緊急停止",
  "emergency.scope": "これにより、オーケストレーターは開いているすべてのプランについて Kanban の作業を作成・変更しなくなります。既に準備済みのカードを Hermes のディスパッチャーが開始することは止められず、実行中のワーカーは現在のターンを終えます — 今すぐ止めるには、ノードインスペクターからそのセッションを開いてそこで停止してください。",
  "emergency.ack.stop": "開いている {count} 件のプランすべてを今すぐ一時停止します。準備済みのカードと実行中のワーカーはこれでは停止されません。",
  "emergency.ack.resume": "緊急停止で一時停止された {count} 件のプランを、それぞれ元のステータスで再開します。自分で一時停止したプランは一時停止のままです。",
  // ── tabs ────────────────────────────────────────────────────────────────────
  "tab.graph": "ワークフロー",
  "tab.board": "ボードとインポート",
  "tab.agents": "エージェント",
  "tab.sessions": "セッション",
  "tab.attention": "要対応（{count}）",
  // ── backend / channel badges ────────────────────────────────────────────────
  "badge.backend.ok": "バックエンド到達可能",
  "badge.backend.unreachable": "バックエンド到達不可",
  "badge.backend.mismatch": "ペイン/バックエンドのバージョン不一致",
  "badge.live": "ライブ",
  "badge.stale": "古い",
  "badge.pending": "未読み取り",
  "badge.plain": "読み取り済み",
  // ── graph pane ──────────────────────────────────────────────────────────────
  "graph.workflows": "ワークフロー",
  "graph.graph": "グラフ",
  "graph.events": "ライブイベントログ",
  "graph.noWorkflow": "ワークフローはまだありません — グラフを描くには先にプランを作成する必要があります。",
  "graph.selectWorkflow": "ワークフローを選択",
  // ── node inspector ──────────────────────────────────────────────────────────
  "inspector.title": "ノードインスペクター",
  "step.attempt": "{n} 回目",
  "step.assignment": "割り当て",
  "step.agent": "ボット：{agent}",
  "step.ranAs": "この試行は {profile} として実行",
  "step.why": "なぜこのボット？",
  "why.none": "このステップはまだ誰にも割り当てられていません。",
  "why.fromPlan": "プランがこのステップにこのボットを指定しています。",
  "why.chosenByPerson": "{who} がリビジョン {rev} 用に選択。",
  "why.chosenByAgent": "エージェント {who} がリビジョン {rev} 用に選択。",
  "why.role": "役割：{role}",
  "why.noRole": "役割が記録されていません（設定 ▸ 各ボットの役割）。",
  "why.allowed": "許可リストに含まれています。",
  "why.notAllowed": "許可リストにありません（{list}）：カードは作成されません。",
  "step.purpose": "このステップの目的",
  "step.result": "残すべき成果：{result}",
  "step.activity": "ライブアクティビティ",
  "step.callNow": "{name} …（実行中）",
  "step.noLiveCalls": "現在ツールを呼び出しているワーカーはいません（最終実行：{status}）。",
  "step.noRunYet": "カードはありますが、まだどのワーカーも着手していません。",
  "step.noCard": "カードはまだありません：このステップは未開始です。",
  "step.openLive": "ライブセッションを開く",
  "step.openNoSession": "ボードにはまだこのステップのワーカーセッションがありません。",
  "step.instruct": "指示を送る",
  "step.instructHint": "このステップのカードにコメントを書きます。ワーカーが読みます",
  "step.instructNoCard": "ステップが開始されるまで書き込むカードはありません。",
  "step.instructPlaceholder": "ワーカーに何をしてほしいか、何を伝えるか",
  "step.instructEmpty": "先に指示を書いてください。",
  "step.instructAck": "テキストはカード {task} にコメントとして追加され、{agent} が次のターンで読みます。ステップは停止も再開もされません。",
  "step.details": "技術的な詳細",
  "inspector.noNode": "ノードが選択されていません。グラフ内のノードをクリックすると、その動作が表示されます。",
  "inspector.assignee": "担当者",
  "inspector.status": "ステータス",
  "inspector.lease": "リース",
  "inspector.dependencies": "依存関係",
  "inspector.nextStep": "次のステップ",
  // ── board pane ──────────────────────────────────────────────────────────────
  "board.title": "Kanban ボード（読み取り専用）",
  "board.importPreview": "インポートのプレビュー",
  "board.empty": "このホストには読み取り可能な Kanban ボードがありません。",
  // ── agents pane ─────────────────────────────────────────────────────────────
  "agents.title": "エージェントレジストリ",
  "agents.count": "{count} エージェント",
  "agents.empty": "このオーケストレーターにはまだエージェントが設定されていません。",
  // ── sessions ────────────────────────────────────────────────────────────────
  "sessions.live": "ライブセッション — ホストの session.active_list",
  "sessions.stored": "保存済みセッション — ホストの session.list",
  "sessions.seen": "自身のログで確認されたセッション",
  "sessions.rows": "{count} 行",
  "sessions.empty": "まだセッションは確認されていません。",
  // ── attention ───────────────────────────────────────────────────────────────
  "attention.title": "要対応",
  "attention.empty": "現在、人の対応が必要なものはありません。",
  "attention.open": "未解決",
  "attention.resolved": "解決済み",
  "attention.reply": "返信",
  "attention.sendReply": "返信を送信",
  "attention.limits": "このリストからわからないこと",
  // ── controls ────────────────────────────────────────────────────────────────
  "control.pause": "一時停止",
  "control.resume": "再開",
  "control.paused": "一時停止中",
  "control.running": "実行中",
  "control.ack": "この操作の内容を読みました",
  "control.cancel": "キャンセル",
  "control.noWorkflow": "ワークフローが選択されていません — 一時停止はワークフローごとです。",
  // ── generic states ──────────────────────────────────────────────────────────
  "state.loading": "読み込み中…",
  "state.empty": "表示するものはありません。",
  "state.error": "読み取りに失敗しました — {error}",
  "state.noSelection": "何も選択されていません。",
  "state.retry": "再試行",
  // ── host state card ─────────────────────────────────────────────────────────
  "host.title": "環境",
  "host.viewport": "ウィンドウ",
  "host.statusbar": "ステータスバー",
  // ── autonomy control ────────────────────────────────────────────────────────
  "policy.title": "自律性",
  "policy.current": "有効な自律性（再読み取り）：{mode}",
  "policy.noWorkflow": "ワークフローが選択されていません — 自律性はワークフローごとです",
  "policy.noChange": "まずモードか上限を変更してください。現在の設定をそのまま送っても監査行が書かれるだけです",
  "policy.send": "適用",
  "policy.ack": "{plugin} が再確認なしに行えることを「{from}」から「{to}」に変更します。Hermes 自体が許可しない権限を与えることはできず、エージェントが自身の自律性を引き上げることも決してできません。",
  "policy.mode.manual": "手動 — すべてのステップの前に確認",
  "policy.mode.assisted": "支援 — 実行後に報告し、私が拒否できる",
  "policy.mode.autonomous": "自律 — 上記の制限内で実行",
  "policy.mode.unattended": "無人 — 定期アドバイザーのみ、編集なし",
  "policy.mode.short.manual": "手動",
  "policy.mode.short.assisted": "アシスト",
  "policy.mode.short.autonomous": "自律",
  "policy.mode.short.unattended": "無人",
  "limit.max_parallel_tasks.label": "同時カード数",
  "limit.max_parallel_tasks.hint": "プランのカードを同時にいくつ実行できるか。開始時にそれ以上は作成しません",
  "limit.max_agents.label": "同時ボット数",
  "limit.max_agents.hint": "このプランで同時に作業できるボット数",
  "limit.max_fan_out.label": "分岐あたりの枝数",
  "limit.max_fan_out.hint": "1 つの分岐で並行開始できるステップ数",
  "limit.max_nodes.label": "プランのステップ数",
  "limit.max_nodes.hint": "このワークフローが持てる最大のプラン",
  "limit.max_automatic_retries.label": "ステップあたりの自動再試行",
  "limit.max_automatic_retries.hint": "ステップ自身の許可の上限。0 なら人なしでは再試行しません",
  "limit.max_automatic_recoveries_per_workflow.label": "プランあたりの自動復旧",
  "limit.max_automatic_recoveries_per_workflow.hint": "これを超えると以降の問題はすべて「要対応」へ",
  "limit.blocked_attention_window_s.label": "項目作成までのブロック秒数",
  "limit.blocked_attention_window_s.hint": "カードが「要対応」項目になるまでブロックされていてよい時間",
  "policy.limitInvalid": "範囲内の整数のみ：{limits}",
  "policy.ackLimits": "次も変更します：{limits}。",
  "head.mode": "モード：{mode}",
  "head.attention": "要対応 {count} 件",
  "head.attentionOne": "要対応 1 件",
  "head.attentionHint": "このプランの「要対応」を開く",
  // ── create a workflow ───────────────────────────────────────────────────────
  "create.new": "新しいワークフロー",
  "create.cancel": "キャンセル",
  "create.key": "キー（一意。ワークフローを再度見つけるために使用）",
  "create.title": "タイトル（任意）",
  "create.graph": "JSON 形式のプラン — ノードとエッジ",
  "create.noKey": "キーが必要です：このワークフローを再度見つけるための手段です",
  "create.send": "プランを保存",
  "create.ack": "このプラグイン自身のデータベースにプランを保存します。Kanban タスクは作成されず、エージェントも開始されず、リポジトリにも触れません — タスクの作成は別途確認する別のステップです。",
  "create.invalid": "プランは送信されませんでした：{error}",
  "create.none": "このプラグイン自身のデータベースにはまだワークフローがありません。ここには何も偽装されていません：リビジョンが保存されるまで、グラフ、インスペクター、検証レポートは空のままです。",
  "create.close": "閉じる",
  // ── import a board ──────────────────────────────────────────────────────────
  "import.send": "このボードをプランとして取り込む",
  "import.ack": "表示中のボードをこのプラグインのワークフローとして取り込みます。そのボードは読み取り専用で読み取られ、書き込まれるのはこのプラグイン自身の行のみです — Kanban タスクの作成・編集・再割り当ては行われず、何も開始されません。",
  "import.blocked": "プレビューにバリデーターのエラーがあるため、インポートすると開始できないプランが保存されます：ボードを修正するか別のボードを選んでください",
  // ── assign an agent ─────────────────────────────────────────────────────────
  "assign.title": "ボットを割り当て",
  "assign.send": "割り当て",
  "assign.ack": "「{agent}」をノード「{node}」のエージェントとして記録します。書き込まれるのはこのプラグイン自身の行のみです — Kanban タスクは作成されず、何も開始されず、権限も付与されません。",
  "assign.pick": "上の一覧からプロファイルを選んでください：バックエンドはその選択をユーザーの選択として扱い、選択がなければ選択の証拠がありません",
  "assign.bound": "このノードは既に Kanban タスクに紐付いています。Hermes には再割り当てツールがないため、担当者は作成時に確定しています",
  "assign.same": "それは既にこのノードの担当者です",
  "assign.noOptions": "担当者の選択肢を読み取れていません：/agents がまだ応答していないか、このホストにプロファイルがありません",
  // ── projects ────────────────────────────────────────────────────────────────
  "project.title": "プロジェクト",
  "project.none": "プロジェクトはまだありません。プロジェクトは整理用の入れ物です：プランを保持し、削除してもプランは削除されません。",
  "project.new": "新しいプロジェクト",
  "project.more": "その他 …",
  "project.moreFor": "「{name}」のその他の操作",
  "project.export": "エクスポート",
  "project.exportHint": "このプロジェクトをファイルとして保存します：すべてのリビジョンを含むプランと設定 — Kanban カードと自律性は含みません",
  "project.exported": "{file} として提供しました — すべてのリビジョンを含むプラン。Kanban の紐付けと自律性は含みません。",
  "project.exportFailed": "エクスポートに失敗しました：{error}",
  "project.duplicate": "複製",
  "project.copyName": "{name}（コピー）",
  "project.ack.duplicate": "「{name}」の {count} 件のプランのコピーを含む新しいプロジェクト「{to}」を作成します。コピーは Kanban カードなしの、手動モードの下書きとして始まります。",
  "project.import": "インポート",
  "project.importPick": "エクスポートファイルからプロジェクトをインポート",
  "project.importPreview": "{file} から {plans} 件のプラン（{revisions} 件のリビジョン）",
  "project.importLeavesOut": "ファイルに決して含まれないもの：Kanban カード（インポートしたプランは紐付けなしで始まります）、自律性（すべてのプランは手動で始まります）、イベント、要対応の項目、計画の実行記録。",
  "project.importInvalid": "このファイルはインポートできません：{reason}",
  "project.ack.import": "このファイルの {plans} 件のプランを含むプロジェクト「{to}」を作成します。プランは Kanban カードなしの、手動モードの下書きとして始まります。",
  "project.importClose": "閉じる",
  "project.search": "プロジェクトを検索",
  "project.searchPlaceholder": "名前、目標、ID で検索",
  "project.searchCount": "{total} 件中 {shown} 件",
  "project.searchNone": "「{query}」に一致するプロジェクトはありません。",
  "project.name": "名前",
  "project.goal": "何を構築しますか？（1〜2 文で十分です。プランナーが読みます）",
  "project.ack.createAndPlan": "このプラグイン自身のデータベースにプロジェクトを作成し、— 設定で「自動で計画」がオンのため — 設定済みのモデルでそれを計画する Hermes エージェントセッションを直ちに開始します。トークンを消費する可能性があります。",
  "skew.backendBehind": "更新済みですが、まだ有効ではありません：このペインは v{pane} ですが、ゲートウェイはまだバックエンド v{backend} を実行しています。ゲートウェイを再起動し（`hermes gateway restart`）、このタブを再読み込みしてください。それまでは v{backend} より新しいもの — 設定、計画、プロジェクトの進捗 — は利用できないか、不明と表示されます。",
  "skew.paneBehind": "このペイン（v{pane}）はゲートウェイが実行しているバックエンド（v{backend}）より古いです。アプリがインストール済みのペインを読み込むよう、このタブを再読み込みしてください。",
  "scope.profile": "プロファイル：{profile}",
  "scope.profileHint": "オーケストレーターはフォーカス中のチャットに従います：読み取り・書き込み・開始するすべてのもの — プロジェクト、プラン、計画エージェント — はこのプロファイルに属します。別のプロファイルで作業するには、そのプロファイルのチャットにフォーカスしてください。",
  "badge.backend.notHere": "このプロファイルでは未設定",
  "notHere.title": "プロファイル「{profile}」では未設定です",
  "notHere.body": "このペインは Hermes Desktop の一部で、どのプロファイルにも表示されますが、オーケストレーター本体 — そのデータ、ツール、バックエンド — はプロファイルごとに設定されます。フォーカス中のチャットはプロファイル「{profile}」に属しており、そこではオーケストレーターのバックエンドが応答しません：そのプロファイルにインストールされていないか、有効になっていません。そのため、ここでは何も読み取られず、誤って別のプロファイルに書き込まれることもありません。",
  "notHere.switch": "設定済みのプロファイルのチャットにフォーカスするか — ペインはすぐに追従します —",
  "notHere.install": "「{profile}」で設定するには、プラグインのフォルダーで次の 2 行を実行し、ゲートウェイを一度再起動してください：",
  "progress.unknown": "進捗は不明です：ゲートウェイで実行中のバックエンドはまだ進捗を報告しません（上の通知を参照）。",
  "control.pauseNoWorkflow": "一時停止：ワークフローが選択されていません",
  "control.statusReread": "ワークフローのステータス（再読み取り）：{status}",
  "control.alreadyPaused": "このワークフローは既に一時停止中です",
  "control.alreadyRunning": "このワークフローは一時停止していません",
  "confirm.sending": "送信中…",
  "emergency.do.stop": "すべてのプランを停止",
  "emergency.do.resume": "停止したプランを再開",
  "advisor.job.create": "スケジュールチェックを作成",
  "project.importDo": "プロジェクトをインポート",
  "project.createDo": "プロジェクトを作成",
  "project.createAndPlanDo": "作成して計画",
  "project.confirm.archive": "「{name}」をアーカイブしますか？",
  "project.confirm.restore": "「{name}」を一覧に戻しますか？",
  "project.confirm.delete": "プロジェクト「{name}」を削除しますか？",
  "settings.resetDo": "リセット",
  "verdict.save": "判定を保存",
  "task.createDo": "カードを作成",
  "handoff.do.comment": "コメントを投稿",
  "handoff.do.link": "カードをリンク",
  "handoff.do.review": "レビューに回す",
  "handoff.do.unblock": "ブロックを解除",
  "pause.effect.pause": "オーケストレーターは「{name}」の Kanban 作業の作成・変更を停止します。Hermes のディスパッチャーは停止されません：すでに準備済みのカードは引き続きワーカーに渡されます。",
  "pause.effect.resume": "オーケストレーターは「{name}」の Kanban 作業を再び作成・変更できるようになります。ステータスは実行中（リビジョンがない場合は検証済み）に戻ります。一時停止前のステータスを推測することはありません — 作業についての真実はボードです。",
  "retry.do": "再試行",
  "attention.replyDo": "回答を送信",
  "template.confirmDelete": "テンプレート「{name}」を削除しますか？",
  "confirm.delete": "削除",
  "template.saveDo": "テンプレートを保存",
  "confirm.title": "{action}しますか？",
  "confirm.cancel": "キャンセル",
  "view.label": "表示",
  "view.hint": "シンプルでは作業の計画と追跡に必要なものを表示します。エキスパートではさらにバージョン、イベントログ、リビジョンハッシュ、ボードのインポート、セッション、JSON エディターを表示します。",
  "view.simple": "シンプル",
  "view.expert": "エキスパート",
  "task.section": "このステップのカードを作成",
  "handoff.section": "カードで作業する",
  "log.pause": "保留",
  "log.pauseHint": "ライブに戻るまで新しいイベントの読み取りを停止します",
  "log.resume": "ライブに戻る",
  "log.resumeHint": "新しいイベントの読み取りを再開します",
  "status.readFailed": "ステータスの読み取りに失敗しました — {error}",
  "pane.intro": "複数のエージェントが協力して行う作業を計画し、追跡します。プロジェクトはプランを保持し、プランはワークフローグラフで、そのステップが Kanban カードになります。何かを書き込む前に — プロジェクトやカード、引き継ぎ、回答、一時停止、再開、プランの完了、設定、計画エージェント — 小さなウィンドウが何が起こるかを示し、あなたの OK を待ちます。あなたの知らないところで何かがディスパッチされることはありません：カードをいつ実行するかは Hermes 自身のディスパッチャーが決めます。エキスパート表示（右上）では各ビューの読み取り元を確認できます。",
  "row.transport": "トランスポート",
  "row.policy": "ポリシー",
  "row.tasks": "タスク",
  "row.kanban": "kanban",
  "row.contentHash": "コンテンツハッシュ",
  "row.board": "ボード",
  "row.bindings": "紐付け",
  "row.projectionRows": "プロジェクション行",
  "row.id": "ID",
  "row.type": "種類",
  "row.assignee": "担当者",
  "row.retries": "再試行",
  "row.prompt": "プロンプト",
  "row.boundTask": "紐付いたタスク",
  "row.derivedState": "導出状態",
  "row.kanbanStatus": "kanban ステータス",
  "row.lease": "リース",
  "row.basis": "根拠",
  "row.seenAt": "確認時刻",
  "row.targetTask": "対象タスク",
  "row.focusedSession": "フォーカス中のセッション",
  "row.focusedProfile": "フォーカス中のプロファイル",
  "row.activeSession": "アクティブなセッション",
  "row.gatewaySocket": "ゲートウェイソケット",
  "row.busy": "ビジー",
  "row.profile": "プロファイル",
  "row.model": "モデル",
  "row.cwd": "cwd",
  "row.viewport": "ビューポート",
  "row.workflow": "ワークフロー",
  "row.nodeTask": "ノード / タスク",
  "row.problem": "問題",
  "row.observedCause": "観測された原因",
  "row.tried": "試したこと",
  "row.options": "選択肢",
  "row.recommendation": "推奨",
  "row.waiting": "待機中のステップ",
  "row.afterAnswer": "回答後",
  "value.noStepWaits": "プランのステップは指定されていません",
  "after.reply_resumes": "回答はカードへのコメントとしてワーカーに届き、作業を続けられます",
  "after.retry_or_change": "ステップを再試行するか、ステップまたはボットを変更",
  "after.unblock_or_change": "カードはボードで待機中：そこでブロックを解除するか、プランを変更",
  "after.fix_plan": "何も実行されていません：修正したプランのリビジョンを保存",
  "after.recreate": "ステップのカードを再作成するか、ボードからインポート",
  "after.check_board": "ボードを確認してからプランを照合",
  "after.decide": "人が判断します。自動では何も起こりません",
  "row.modeContext": "モードの状況",
  "row.created": "作成",
  "row.taskNow": "現在のタスク",
  "row.pauseMeans": "一時停止の意味",
  "row.replyDoor": "返信経路",
  "col.node": "ノード",
  "col.rule": "ルール",
  "col.finding": "検出内容",
  "col.taskCreated": "タスク作成",
  "col.assignee": "担当者",
  "col.status": "ステータス",
  "col.type": "種類",
  "col.nodeTask": "ノード / タスク",
  "col.source": "ソース",
  "col.at": "時刻",
  "col.agent": "エージェント",
  "col.profile": "プロファイル",
  "col.onBoard": "ボード上",
  "col.gateway": "ゲートウェイ",
  "col.model": "モデル",
  "col.skills": "スキル",
  "col.task": "タスク",
  "col.lease": "リース",
  "col.fails": "失敗",
  "col.session": "セッション",
  "col.messages": "メッセージ",
  "col.lastActive": "最終アクティブ",
  "col.title": "タイトル",
  "col.started": "開始",
  "col.host": "ホスト",
  "col.events": "イベント",
  "col.last": "最新",
  "value.yes": "はい",
  "value.no": "いいえ",
  "value.unknown": "不明",
  "value.untitled": "（無題）",
  "value.notBound": "—（未紐付け）",
  "value.policyDefault": "ポリシーの既定値",
  "value.noBinding": "—（紐付けなし）",
  "value.neverObserved": "—（未観測）",
  "value.noneFocused": "—（フォーカスなし）",
  "value.freshDraft": "—（新しい下書き）",
  "value.detached": "—（切り離し）",
  "value.narrow": "狭い",
  "value.nothingObserved": "—（観測されたものは記録されていません）",
  "value.nothingRecorded": "—（記録なし）",
  "value.noneOffered": "—（提示なし）",
  "call.noReply": "応答が届かなかったため、このページでは何かが書き込まれたかどうかわかりません。以下では何も主張しません。再読み込みして状態そのものを確認してください。もう一度押しても安全です — {handoff} と {create} は繰り返しに「already performed」と応答します — ただし、それはバックエンドの保証であり、このペインからの証拠ではありません。",
  "call.limitBreached": "制限超過：{limit}",
  "call.dismiss": "応答を閉じる",
  "call.details": "詳細",
  "call.lessDetails": "詳細を減らす",
  "call.dismissNote": "この応答を非表示にするだけです — 再送信したり、起きたことを変えたりはしません",
  "graph.validationHead": "保存済みリビジョンの検証",
  "graph.gapNoProjection": "プロジェクション行がありません：このワークフローではこれらのノードの状態は一度も観測されていません",
  "log.empty": "カーソル {cursor} 以降のイベントはありません。このログは私たち自身の追記専用テーブルです — 末尾が空なのは何も起きなかったという意味で、フィードが壊れているという意味ではありません。",
  "log.window": "{window} 行のウィンドウのうち直近 {shown} 行を表示しています。カーソルはログ内の位置であり、タイムスタンプではありません。",
  "agents.sources": "プロファイルは {source} から、ボード上の有無はタスクで確認された担当者から取得しています。分散モード：{distributed}。",
  "agents.default": "既定",
  "agents.seenOnTasks": "タスクで確認済み",
  "agents.neverAssigned": "未割り当て",
  "agents.gatewayRunning": "実行中",
  "agents.gatewayStopped": "停止",
  "board.importPreviewTitle": "インポートのプレビュー — これらのタスクが何になるか",
  "board.previewNodes": "{count} ノード",
  "board.previewFindings": "エラー {errors} · 警告 {warnings}",
  "inspector.relatedEvents": "このノードに言及する最近のイベント",
  "inspector.nothingSelected": "何も選択されていません。インスペクターは保存済みリビジョンとプロジェクションに実際に含まれるものだけを表示します — 紐付けもプロジェクション行もないノードは、推測せずにそう表示します。",
  "task.notTaskNode": "{type} はタスクノードではないため（タスクノードは task、review、recovery です）、このノードが Kanban タスクになることはありません。",
  "task.alreadyBound": "このノードは既にタスク {task} に紐付いているため、作成するものはありません。",
  "task.agentsLoading": "エージェント一覧がまだ読み込まれていないため、選べる担当者がいません。読み込まれるまで何も送信されません — 架空の名前は拒否されます。",
  "task.noAgents": "エージェント一覧にはプロファイルもボード上で確認された担当者もないため、選べる実在の担当者がいません。誰も担当しないタスクは決して作成されません。",
  "task.pickAssignee": "上の一覧からプロファイルを選んでください。その選択がポリシーの求める人による選択です。選択がなければタスクは作成されません。",
  "task.createBlurb": "このワークフローが固定されているボード（{workflow}）に Kanban タスクを 1 つ作成します。Hermes には再割り当てツールがないため、ここで選んだ担当者は作成時に確定します。",
  "task.assigneeFromList": "担当者（エージェント一覧から）",
  "task.assigneeLoading": "担当者（エージェント一覧は未読み込み）",
  "task.createAck": "ノード「{node}」のために実際の Kanban タスクをボード上に作成し、{assignee} に割り当てます — Hermes は再割り当てできないため、作成時に確定します。いつ実行するかを決めるのはこのプラグインではなく Hermes のディスパッチャーです。",
  "handoff.kind.comment": "コメント",
  "handoff.kind.link": "リンク",
  "handoff.kind.review": "レビュー",
  "handoff.kind.unblock": "ブロック解除",
  "handoff.blurb.comment": "紐付いたタスクにコメントを書き込みます。どのワーカーがそれを見るかはホストが決めます。このプラグインはセッションを起こしません。",
  "handoff.blurb.link": "後から親→子の依存関係を追加します。作業を順序立てて利用可能にしますが、何も開始しません。",
  "handoff.blurb.review": "タスクをレビューに移します。レビュアーを指定すると、ホストがタスクをその人に再割り当てします — 私たちではなく、ホスト自身の再割り当てです。",
  "handoff.blurb.unblock": "blocked から抜け出す唯一の正式な方法です。ボード上のタスクの状態を変えますが、いつ実行するかは引き続きディスパッチャーが決めます。",
  "handoff.controlNode": "{type} は制御フローノードです。引き継ぎは Kanban タスクに書き込みますが、タスクを持つのは task、review、recovery ノードだけです。",
  "handoff.noTask": "このノードには Kanban タスクが紐付いていないため、引き継ぐ先がありません。先にタスクを作成するか、既にタスクのあるボードをインポートしてください。",
  "handoff.emptyComment": "コメントには本文が必要です — 空のコメントは空のまま投稿されず、拒否されます。",
  "handoff.noSummary": "レビュー依頼には実施内容の要約が必要です。要約がなければ何も送信されません。",
  "handoff.noParent": "リンクにはこのワークフローが所有する親タスクが必要です。このリビジョンには Kanban タスクに紐付いたノードからの入力エッジが記録されていないため、どの親も推測になります — 何も提示しません。",
  "handoff.pickParent": "このノードをどの記録済みの親の下にリンクするかを選んでください。一覧はリビジョン自身のエッジなので、実際の依存関係から選ぶことになります。",
  "handoff.bodyLabel": "本文 — タスクへのコメントとしてそのまま投稿されます",
  "handoff.summaryLabel": "要約 — 実施した内容（レビュー依頼に必須）",
  "handoff.reviewerLabel": "レビュアー（任意、エージェント一覧から）",
  "handoff.parentLabel": "親タスク（リビジョン {revision} におけるこのノードの入力エッジ）",
  "handoff.unboundParents": "このノードには {nodes} からの入力エッジがありますが、そのいずれもこのワークフローの Kanban タスクに紐付いていないため、リンク先がありません。先にその親を作成またはインポートしてください。",
  "handoff.targetFallback": "{node} に紐付いたタスク",
  "handoff.ack.comment": "上の本文が Kanban タスク {target} にコメントとして投稿されます — そのタスクを読む人すべてに見え、ここからは取り消せません。",
  "handoff.ack.link": "Kanban タスク {parent} を {target} の「親」としてリンクします。親が完了するまでボードは {target} を保留します — 他の作業が待つことになる依存関係です。",
  "handoff.ack.review": "Kanban タスク {target} をレビューに移します。これは他のプロファイルからも見える書き込みです。",
  "handoff.ack.reviewTo": "Kanban タスク {target} をレビューに移し、{reviewer} に再割り当てします。これは他のプロファイルからも見える書き込みです。",
  "handoff.ack.unblock": "ボード上の Kanban タスク {target} のブロックを解除し、Hermes のディスパッチャーの対象にします。",
  "sessions.focusedMark": "（フォーカス中）",
  "sessions.thisMark": "（このセッション）",
  "sessions.ids": "{count} 件のセッション ID",
  "sessions.noIds": "私たちのログにはまだセッション ID を持つイベントがありません。ID のないイベントはセッションの証拠ではなく、このペインがセッションを推測することはありません。",
  "attention.replyLabel": "項目 #{id} への返信 — タスク {task} へのコメントとして投稿されます",
  "attention.replyEmpty": "返信が空です — 拒否されて項目は未解決のままになるため、何も提示しません。",
  "row.question": "質問",
  "attention.questionsBadge": "{count} 件の質問",
  "question.title": "worker からの質問 · {step}",
  "question.onCard": "質問はカード {task} にあります。その worker はこのプラグインのないボットで動いたため、文面はカードにだけあります。",
  "question.answerLabel": "あなたの回答 — カード {task} に送られます",
  "question.ack": "回答はカード {task} にコメントとして書き込まれ、カードが再開して {agent} が読んで続けます。",
  "attention.replyAckContinue": "返信はカード {task} にコメントとして書き込まれ、カードが再開します。それまではカードは人を待っています（項目 #{id}）。",
  "next.question": "{step} から質問があります — Needs Attention で回答してください",
  "notify.question": "worker から質問があります",
  "notify.questionOnCard": "質問はカードにあります",
  "attention.replyAck": "上の本文が Kanban タスク {task} にコメントとして投稿され、要対応項目 #{id} が解決済みになります。そのコメントをどのワーカーが読むかはこのプラグインではなくホストが決め、コメントはホストの名義で表示されます。",
  "attention.filter.open": "未解決",
  "attention.filter.resolved": "解決済み",
  "attention.filter.dismissed": "却下済み",
  "attention.filter.all": "すべて",
  "attention.workflowValue": "{title} · ボード {board} · ステータス {status}",
  "attention.taskNowValue": "ステータス {status} · セッション {session}",
  "attention.taskGone": "この項目が指していた Kanban タスクはなくなっています — {note}",
  "attention.noReplyBox": "返信欄なし：{note}",
  "attention.notOpen": "この項目は {state} のため、返信できません — フィルターは履歴として表示しています。",
  "project.namePlaceholder": "リリースノート",
  "project.goalPlaceholder": "changelog から 0.5 のリリースノートを書く",
  "define.titlePlaceholder": "リリースノートボット",
  "graphCanvas.empty": "グラフはまだありません — このワークフローではまだ何もプロジェクションされていません。",
  "graphCanvas.aria": "ワークフローグラフ、{count} ノード",
  "graphCanvas.lease": "リース {lease}",
  "graphCanvas.type": "種類 {type}",
  "graphCanvas.state": "状態 {state}",
  "node.state.planned": "計画済み",
  "node.state.ready": "準備完了",
  "node.state.running": "実行中",
  "node.state.blocked": "ブロック中",
  "node.state.review": "レビュー中",
  "node.state.done": "完了",
  "node.state.failed": "失敗",
  "node.state.cancelled": "取り消し",
  "node.state.unknown": "不明",
  "node.state.not_started": "未開始",
  "node.toolcall": "ツール呼び出し：{tool}",
  "node.blocked.needs_input": "回答待ち",
  "node.blocked.dependency": "別のステップ待ち",
  "node.blocked.capability": "別のボットかツールが必要",
  "node.blocked.transient": "一時的な問題で停止中",
  "node.blocked.stopped": "失敗後に停止",
  "node.blocked.failed": "Hermes は失敗後に断念",
  "node.blocked.other": "ブロック中",
  "lifecycle.draft": "下書き",
  "lifecycle.validated": "検証済み",
  "lifecycle.running": "実行中",
  "lifecycle.waiting": "待機中",
  "lifecycle.blocked": "ブロック中",
  "lifecycle.paused": "一時停止中",
  "lifecycle.reviewing": "承認待ち",
  "lifecycle.completed": "完了",
  "lifecycle.failed": "失敗",
  "lifecycle.abandoned": "中止",
  "canvas.root.subtitle": "計画とオーケストレーション · {state}",
  "canvas.root.unknown": "オーケストレーター",
  "graphCanvas.selected": "選択中",
  "studio.readyToComplete": "ボードの報告では、すべてのタスクが完了しています。「完了」でワークフローを閉じます — 自動的に閉じることはありません。",
  "studio.resizeLeft": "インスペクター列のサイズを変更 — ドラッグまたは ← →。ダブルクリックまたは Enter でリセット",
  "studio.resizeRight": "プラン列のサイズを変更 — ドラッグまたは ← →。ダブルクリックまたは Enter でリセット",
  "notify.one": "オーケストレーターがあなたの対応を必要としています",
  "notify.many": "オーケストレーターがあなたの対応を必要としています（新しい項目 {count} 件）",
  "zoom.group": "キャンバスのサイズ",
  "zoom.out": "縮小",
  "zoom.in": "拡大",
  "zoom.fit": "合わせる",
  "zoom.fitHint": "プランを列に合わせます — 読める大きさより小さくはなりません。幅の広いプランはスクロールします",
  "graphCanvas.agent": "エージェント {agent}",
  "worker.node.running": "実行中 {for} · ハートビート {beat} 前",
  "worker.node.runningStep": "実行中 {for} · {step}",
  "worker.node.claimed": "取得済み · ワーカー起動中",
  "worker.node.quiet": "{quiet} ハートビートなし",
  "worker.node.ended": "{outcome} · {ago} 前",
  "dry.title": "何が起きるか？ — ドライラン",
  "dry.intro": "このプランを開始すると何が起きるかを表示します — どのタスクが現れるか、どの順序で、誰のためにか、あなたのクリックで何が決まるか、どこで作業が滞るか、何が問題になりうるか — 何も作成せず、モデルも呼び出しません。",
  "dry.run": "ドライランを表示",
  "dry.rerun": "再計算",
  "dry.loading": "計算中…",
  "dry.failed": "ドライランを計算できませんでした：{error}",
  "dry.noWrites": "ドライランは何も書き込まず、タスクを作成せず、モデルも呼び出しません。",
  "dry.possible": "開始できます",
  "dry.blocked": "まだ開始できません",
  "dry.blocker.paused": "ワークフローが一時停止中です",
  "dry.blocker.no_board": "Kanban ボードを特定できませんでした",
  "dry.blocker.policy": "自律性ポリシーが確認済みのクリックさえ拒否します",
  "dry.blocker.nothing_to_create": "すべてのタスクが既に存在するか、担当者がいません",
  "dry.blocker.cards_at_once": "同時カード数に達しています。カードが完了したら追加で開始してください",
  "dry.blocker.validator": "プランがチェック {code} に失敗しています",
  "dry.summary": "{create} 件の Kanban タスクが作成されます（担当者がいないため {skipped} 件をスキップ）· 連続する {steps} ステップ · 同時に最大 {parallel} 件 · 自動再試行を含め最大 {attempts} 回の試行",
  "dry.held": "同時カード数（{cap}）により {count} 件を保留: {nodes}。カードが完了したら、もう一度開始してください。",
  "dry.wavesHead": "順序",
  "dry.waveCapped": " — {width} 件を同時に実行できますが、ポリシーが許可するのは同時に {atOnce} 件です",
  "dry.criticalPath": "最長の連鎖：{path}",
  "dry.agentsHead": "誰が作業するか",
  "dry.col.tasks": "タスク",
  "dry.col.provider": "プロバイダー",
  "dry.col.known": "Hermes が認識",
  "dry.noAgents": "担当者のいるタスクはまだありません。",
  "dry.permissionsHead": "権限",
  "dry.you.click": "あなたの確認済みクリックで開始できます（モード {mode}）。",
  "dry.you.owed": "あなたのクリック後もまだ不足しているもの：{owed}",
  "dry.agent.may": "エージェントはこれらのタスクを自ら開始できます（モード {mode}）。",
  "dry.agent.mayNot": "エージェントはこれらのタスクを自ら開始できません（モード {mode}）。人が開始します。",
  "dry.bottlenecksHead": "作業が滞る箇所",
  "dry.bottleneck.join": "{nodes} は {count} 件すべての先行ノードを待ちます — 最も遅いものが決め手です",
  "dry.bottleneck.gate": "{of} 件中 {count} 件のタスクが {nodes} を待ちます",
  "dry.bottleneck.parallel_cap": "{nodes}：{count} 件を同時に実行できますが、ポリシーが許可するのは同時に {of} 件です",
  "dry.bottleneck.one_assignee": "{of} 件中 {count} 件のタスクが {name} に割り当てられます",
  "dry.noBottlenecks": "ボトルネックは見つかりませんでした。",
  "dry.risksHead": "何が問題になりうるか",
  "dry.severity.error": "ブロック",
  "dry.severity.warning": "警告",
  "dry.severity.info": "注記",
  "dry.risk.unassigned": "{nodes} には担当者が選ばれても計画されてもいません。これらのタスクはスキップされます。",
  "dry.risk.unknown_assignee": "{nodes} の担当者は Hermes が報告するエージェント一覧にありません。",
  "dry.risk.paused": "ワークフローは一時停止中です。再開されるまで何も作成されません。",
  "dry.risk.no_board": "Kanban ボードを特定できなかったため、開始しても何も作成されません。",
  "dry.risk.agent_may_start": "モード {mode} では、エージェントがあなたに確認せずにこれらのタスクを開始できます。",
  "dry.risk.no_spend_cap": "このワークフローにはコストやトークンの予算が設定されていません。",
  "dry.noRisks": "問題になりそうなものは見つかりませんでした。",
  "dry.spend": "コスト：Hermes はプラグインにトークンやコストの予測を提供しないため、このプレビューは何も見積もりません。各タスクは担当者に設定されたモデルで実行されます。",
  "dry.budget": "宣言された予算：{usd} USD。",
  "progress.none": "プランはまだありません — 「計画して構築」を使うか、グラフタブで作成してここにリンクしてください。",
  "progress.aria": "プロジェクトの進捗 {percent} %",
  "progress.line": "{planned} 件中 {done} 件のタスクが完了 · 実行中 {active} · 待機中 {waiting} · 要対応 {stuck} · 未開始 {notStarted}",
  "agent.failed": "計画エージェント：引き継ぎに失敗しました — {detail}",
  "agent.working": "計画エージェントが作業中です（セッション {session}）",
  "agent.waiting": "計画エージェントがあなたを待っています（セッション {session}）",
  "agent.idle": "計画エージェントがターンを終えました — 内容を確認してください（セッション {session}）",
  "agent.closed": "計画セッション {session} はライブではありません（終了したか、ゲートウェイが再起動しました）。会話は保存されたままです",
  "agent.open": "セッションを開く",
  "agent.openFailed": "セッションを開けませんでした：{error}",
  "project.showPlan": "プランを表示：{title}（{done}/{planned}）",
  "plan.button": "計画して構築",
  "plan.running": "新しいエージェントセッションに指示書を渡しています…",
  "plan.ack": "このプロファイルで新しい Hermes エージェントセッションを開き、「{name}」の指示書を送信します。設定済みのモデルで実行され、トークンを消費する可能性があります。エージェントはオーケストレーターのツールで計画します。タスクの開始や問題の修復も自ら行えるかどうかはプロジェクトの自律性（設定タブ）で決まり、ポリシーがそれを強制します。",
  "plan.ok": "指示書はセッション {session} に送られました。エージェントが計画中です：プランはこのプロジェクトの下とグラフタブに表示され、質問はそのセッションに表示されます。",
  "plan.failed": "計画は開始されませんでした（ステップ：{stage}）：{error}",
  "plan.needsGoal": "先に説明を追加してください：プランナーは何を構築するかを知る必要があります",
  "project.plans": "{count} 件のプラン",
  "project.archive": "アーカイブ",
  "project.rename": "名前を変更",
  "project.restore": "復元",
  "project.delete": "削除",
  "project.close": "閉じる",
  "project.nameRequired": "プロジェクトには名前が必要です",
  "project.ack.create": "このプラグイン自身のデータベースにプロジェクトを作成します。プロジェクトはプランを保持するもので、Kanban タスクを作成せず、リポジトリにも触れません。",
  "project.ack.archive": "「{name}」を一覧から非表示にするだけです。何も削除されません — その {count} 件のプランはそのままの場所に残ります。",
  "project.ack.restore": "「{name}」を一覧に戻します。",
  "project.ack.delete": "プロジェクト「{name}」を、そのプロジェクト専用の設定と計画の記録とともに、このプラグインのデータベースから削除します。プランは削除されません — 保持され、リンクが外れるだけです。Kanban タスク、ファイル、Hermes セッション、エージェントプロファイルには一切触れません。",
  "project.ack.rename": "プロジェクト「{name}」の名前を「{to}」に変更します。変わるのは名前だけで、プラン、そのリビジョン、すべての Kanban タスクはそのままです。",
  "project.renameSame": "それは既にプロジェクトの名前です",
  "project.link": "プランをリンク",
  "project.unlink": "リンク解除",
  "project.pickWorkflow": "リンクするプラン",
  "project.noWorkflows": "プランはまだありません — 先にグラフタブで作成し、ここに登録してください",
  "project.ack.link": "「{plan}」を「{project}」の下に登録します。変わるのはリンク行 1 つだけで、プランとすべての Kanban タスクはそのままです。",
  "project.ack.unlink": "「{plan}」を「{project}」から外します。プラン自体には触れません — 外れるのはリンクだけです。",
  // ── completing a workflow ───────────────────────────────────────────────────
  "complete.noWorkflow": "ワークフローが選択されていません — 完了はワークフローごとです",
  "complete.status": "ステータス（再読み取り）：{status}",
  "complete.alreadyDone": "このワークフローは既に completed です",
  "complete.send": "プランを完了",
  "verdict.title": "結果は正しいですか？",
  "verdict.none": "まだ判定はありません。人が判断するまで、ここではプランを確認済みとはみなしません。",
  "verdict.nowAccepted": "{who} がリビジョン {rev} を承認（{at}）。",
  "verdict.nowChanges": "変更が必要と {who} がリビジョン {rev} について判断（{at}）：{note}",
  "verdict.accept": "承認",
  "verdict.changes": "変更が必要",
  "verdict.note": "変更すべき点",
  "verdict.notePlaceholder": "結果に何が足りない、または誤っていますか？",
  "verdict.needNote": "先に変更すべき点を書いてください。",
  "verdict.ackAccept": "このリビジョンの結果が正しいというあなたの判断として記録します。独自のチェックは行いません。",
  "verdict.ackChanges": "結果にあなたが書いた変更が必要だというあなたの判断として記録します。これにより何も再開されません。",
  "report.title": "完了レポート",
  "report.goal": "目標：{goal}",
  "report.done": "{done}/{total} ステップ完了",
  "report.recoveries": "復旧：{count}",
  "report.open": "未解決の項目：{count}",
  "report.noVerdict": "判定なし",
  "report.accepted": "人が承認",
  "report.changes": "変更が必要",
  "report.step": "ステップ",
  "report.bot": "ボット",
  "report.state": "状態",
  "report.took": "所要時間",
  "report.card": "カード",
  "report.note": "判定メモ：{note}",
  "report.basis": "このプラグインの記録とボードの 1 回の読み取りから作成。ワーカーの成果は各カードにあります。",
  "complete.ack": "「{name}」をこのプラグイン自身のステータス列で完了としてマークします。作業についての真実は引き続き Kanban です：直近のボード読み取りでまだ未完了と表示されている紐付いたカードはすべて、隠されずにギャップとして報告されます。",
  // ── read states, call outcomes, option labels ───────────────────────────────
  "read.reading": "{label}：読み取り中…",
  "read.failed": "{label}：読み取りに失敗しました — {error}",
  "readState.workflowDetail": "ワークフローの詳細",
  "readState.agentRegistry": "エージェントレジストリ",
  "readState.board": "ボード",
  "readState.inspector": "インスペクター",
  "readState.attention": "要対応リスト",
  "gaps.title": "この読み取りからわからないこと",
  "gaps.more": "… 他 {count} 件",
  "gaps.none": "この読み取りではギャップは報告されていません。",
  "call.theRequest": "リクエスト",
  "call.sent": "{label}：送信済み、応答を待っています…",
  "call.notSatisfied": "この呼び出しで満たされなかったもの：",
  "call.notCreated": "作成されなかったもの：",
  "call.written": "書き込み済み",
  "call.refused": "拒否",
  "call.modePolicy": "{action} · モードの判定は {verdict} — {reason}",
  "call.allowed": "許可",
  "call.notAllowed": "不許可",
  "agents.runElsewherePresent": "インターフェースあり（動作は未測定）",
  "badge.readAt": "{at} に読み取り",
  "graph.selectHead": "上でワークフローを選択すると、その最新リビジョンを読み取ります。",
  "agents.noneRead": "エージェントを読み取れませんでした。以下のギャップがすべての回答です。",
  "board.returned": "{total} 件中 {returned} 件",
  "board.noTasks": "タスクなし",
  "board.noRows": "このボードにはタスク行がありません。タスクの本文や結果はこのプラグインが読み取ることはないため、ここには表示されません。",
  "board.readAt": "{at} に読み取り",
  "board.reread": "ボードを再読み取り",
  "graph.noBoundTasks": "紐付いたタスクなし",
  "graph.boardUnknown": "ボード不明（ギャップを参照）",
  "graph.boardMissing": "{bound} 件中 {missing} 件のカードがボード上にありません",
  "graph.boardCards": "ボード：{total} 件中 {done} 件 done · {running} 件 running · {blocked} 件 blocked",
  "graph.notReadable": "グラフを読み取れません：{error}",
  "graph.noNodes": "このリビジョンにはノードがありません。",
  "inspector.selectWorkflow": "ノードを確認するにはワークフローを選択してください。",
  "option.current": "現在",
  "option.select": "選択…",
  "option.noAssignee": "担当者の選択肢がありません",
  "option.selectAssignee": "担当者を選択…",
  "option.noReviewer": "レビュアーの選択肢がありません",
  "option.leaveOwner": "— 現在の担当者のままにする —",
  "option.noBoundParent": "このリビジョンには紐付いた親タスクがありません",
  "option.selectParent": "親を選択…",
  "host.callFailed": "ホストの呼び出しが完了しませんでした（ゲートウェイソケット：{gateway}）。",
  "host.noStoredSessions": "ホストは保存済みセッションを返しませんでした。",
  "sessions.logFailed": "セッションログの読み取りに失敗しました — {error}",
  "sessions.noneLive": "このゲートウェイプロセスにはライブセッションがありません（ゲートウェイソケット：{gateway}）。",
  "sessions.notIdle": "{count} 件がアイドルではありません",
  "sessions.push": "プッシュ：sessions.changed ×{count}",
  "sessions.rereadHost": "ホストのセッションを再読み取り",
  "sessions.rereadLog": "ログを再読み取り",
  "inspector.reread": "インスペクターを再読み取り",
  "graph.rereadRevision": "リビジョンを再読み取り",
  "agents.rereadRegistry": "レジストリを再読み取り",
  "attention.reread": "再読み取り",
  "attention.totals": "未解決 {open} · 解決済み {resolved} · 却下済み {dismissed}",
  "attention.readUnknown": "ボードの読み取り時刻は不明",
  "attention.none": "この読み取りでは {workflow} の要対応項目はありません。これはバックエンドの回答であり、空の既定値ではありません：テーブルを照会し、一致するものがありませんでした。",
  "attention.noneFiltered": "この読み取りでは {workflow} の {filter} の要対応項目はありません。これはバックエンドの回答であり、空の既定値ではありません：テーブルを照会し、一致するものがありませんでした。",
  "attention.anyWorkflow": "すべてのワークフロー",
  // ── settings tab ────────────────────────────────────────────────────────────
  "tab.settings": "設定",
  "tab.projects": "プロジェクト",
  "studio.root": "Orchestrator",
  "studio.none": "ワークフローが選択されていません — ワークフローパネルで選ぶか、プロジェクトを作成して計画させてください。",
  "noPlan.noProject.title": "まだプロジェクトがありません",
  "noPlan.noProject.body": "プロジェクトを作成し、何を作るかを説明してください。そのプランがここに表示されます。",
  "noPlan.noPlan.title": "プランのあるプロジェクトがまだありません",
  "noPlan.noPlan.body": "「プロジェクト」でプロジェクトを開き、「計画して構築」を押してください。そのプランがここに表示されます。",
  "noPlan.withoutProject": "プロジェクトのないプラン: {count}。保持されていますが、ここには表示されません。エキスパート表示で確認でき、「プロジェクト」でプランをプロジェクトに関連付けられます。",
  "studio.rev": "リビジョン {rev}",
  "studio.board": "ボード {board}",
  "studio.noBoard": "固定されたボードなし",
  "metric.progress.label": "検証済みの進捗",
  "metric.progress.basis": "ボードが報告する完了済みタスクのみ",
  "metric.progress.none": "まだ作業が計画されていません",
  "metric.tasks.label": "タスク",
  "metric.tasks.detail": "実行中 {active} · 待機中 {waiting} · 停滞 {stuck}",
  "metric.workers.label": "作業中のエージェント",
  "metric.workers.detail": "現在実行中のカード（ボードから読み取り）",
  "metric.eta.label": "残り時間",
  "metric.eta.value": "不明",
  "metric.eta.detail": "Hermes は実行時間を報告しないため、何も見積もりません",
  "panel.plan.title": "プロジェクトプラン",
  "panel.plan.empty": "選択したプランにはまだタスクノードがありません。",
  "panel.plan.count": "{planned} 件中 {done} 件完了",
  "panel.plan.revision": "リビジョン {rev} · {done}/{total} ステップ完了",
  "panel.plan.unphased": "その他のステップ",
  "progress.title": "タイムライン",
  "progress.span": "{from} から",
  "progress.noTimes": "まだ何も実行されていないため、表示する時間はありません。予測は描きません。",
  "progress.open": "作業中 — バーは現在で終わります",
  "progress.closed": "ボードの記録どおり完了",
  "progress.now": "現在",
  "progress.next": "次のアクション",
  "progress.toAttention": "回答する",
  "progress.toStep": "表示",
  "next.answer": "回答：{problem}（{step}）",
  "next.accept": "すべてのステップが完了しました：結果を確認して承認するか、変更を依頼してください。",
  "next.paused": "プランは一時停止中です：再開するまで新しい作業は始まりません。",
  "next.start": "開始可能：{step}（{agent}）ほか {more} 件",
  "next.running": "実行中：{step}（{agent}）ほか {more} 件",
  "next.startOne": "開始可能：{step}（{agent}）",
  "next.runningOne": "実行中：{step}（{agent}）",
  "next.nothing": "今は対応が必要なものはありません。",
  "next.completed": "プランは完了しました。",
  "next.abandoned": "プランは中止されました。",
  "panel.order.title": "順序",
  "panel.order.note": "プランの依存関係が許す順序です — 時間軸ではありません：Hermes は実行時間を報告しません。",
  "panel.order.wave": "ウェーブ {n}",
  "panel.activity": "アクティビティ",
  "activity.all": "すべて",
  "activity.selected": "選択中のノード",
  "row.worker": "ワーカー",
  "worker.trail.now": "現在：{name}",
  "worker.trail.recent": "最近：{list}",
  "worker.trail.none": "まだツール呼び出しはありません",
  "worker.trail.unreadable": "ライブトレイルを読み取れません：{error}",
  "worker.trail.basis": "ツール名のみ — このノードが選択され、その試行が実行中の間、ワーカープロファイル自身のセッションストアから 3 秒ごとに読み取り専用で読み取ります。引数、結果、本文は決して読み取りません",
  "worker.badge.running": "実行中",
  "worker.badge.claimed": "待機中",
  "worker.badge.quiet": "無応答",
  "worker.badge.ended": "終了",
  "worker.running": "試行 {attempt}（{profile}）実行時間 {for} · ハートビート {beat} 前",
  "worker.claimed": "試行 {attempt} は {for} 前に取得 · ワーカーセッションはまだ開始していません",
  "worker.quiet": "試行 {attempt}（{profile}）· {quiet} ハートビートなし",
  "worker.ended": "試行 {attempt}：{outcome} · {ago} 前",
  "worker.open": "セッションを開く",
  "worker.openHint": "プロファイル「{profile}」でワーカーのセッションを開きます（書き込むまでは読み取りのみ）",
  "inspector.nodes": "{count} ノード",
  "inspector.node": "ステップ",
  "scope.orchestrator": "オーケストレーター：{profile}",
  "scope.orchestratorHint": "このタブのすべての読み取り、書き込み、計画セッションは、どのボットのチャットにフォーカスしていてもこのボットに送られます。設定 ▸ プラグイン ▸ Orchestrator で変更できます。",
  "scope.follows": "フォーカス中のチャットに従う：{profile}",
  "choice.title": "オーケストレーターボット",
  "choice.intro": "1 つのボットがオーケストレーターです：プロジェクトとプランを保持し、計画を実行し、操作を担います。Orchestrator タブはどのボットのチャットからでも動作し、常にこのボットと通信します。他のボットはすべて、Hermes の共有 Kanban ボード上のワーカーのままです。",
  "choice.currentIs": "オーケストレーターは「{profile}」です。",
  "choice.none": "オーケストレーターはまだ選択されていません：タブはフォーカス中のチャットのボットに従います。",
  "choice.checking": "確認中…",
  "choice.ready": "準備完了 · v{version}",
  "choice.missing": "未設定",
  "choice.error": "到達不可",
  "choice.use": "オーケストレーターとして使用",
  "choice.installIn": "「{profile}」で設定するには、プラグインのフォルダーで次を実行し、ゲートウェイを一度再起動してください：",
  "choice.recheck": "再確認",
  "choice.row": "オーケストレーター",
  "choice.placeholder": "ボットを選択…",
  "choice.noneReady": "まだどのボットにもオーケストレーターが設定されていません。下でいずれかに設定してください。",
  "choice.setupOther": "別のボットに設定する",
  "choice.setupPick": "設定するボット",
  "choice.ask.title": "「{profile}」をオーケストレーターにしますか？",
  "choice.ask.body": "「{from}」のプロジェクトとプランはそのまま残ります。今後、オーケストレータータブは「{to}」のものを表示・変更します。",
  "choice.clear": "代わりにフォーカス中のチャットに従う",
  "choice.open": "オーケストレーターボットを選択",
  "choice.noRoutes": "この Hermes Desktop はプラグインにボットの一覧を提供できないため、タブはフォーカス中のチャットに従います。",
  "notHere.chosenTitle": "オーケストレーターボット「{profile}」は設定されていません",
  "notHere.chosenBody": "「{profile}」をオーケストレーターとして選択しましたが、そこではオーケストレーターのバックエンドが応答しません（未インストール、未有効化、またはこのタブより古い）。代わりに他のボットから読み取ったり書き込んだりすることはありません。",
  "notHere.chooseOther": "または、別のボットをオーケストレーターとして選択してください：",
  "notHere.choose": "または、1 つのボットをすべてのオーケストレーターとして選択してください — そうすればこのタブはどのチャットからでも動作します：",
  "studio.pickWorkflow": "ワークフロー",
  "studio.noWorkflows": "ワークフローはまだありません",
  "action.dryRun": "ドライラン",
  "action.newWorkflow": "新しいワークフロー",
  "action.needsWorkflow": "先にワークフローを作成または選択してください",
  "action.policy": "自律性",
  "action.autonomy": "自律性 {mode}",
  "action.complete": "完了",
  "action.pause": "一時停止",
  "action.resume": "再開",
  "canvas.meta": "ボード {board} · 紐付いたカード {bindings} 件 · リビジョンハッシュ {hash}…",
  "bucket.done": "完了",
  "bucket.active": "実行中",
  "bucket.waiting": "待機中",
  "bucket.stuck": "停滞",
  "bucket.not_started": "未開始",
  "settings.title": "Orchestrator の設定",
  "settings.intro": "これらはオーケストレーターが自ら行えることを決めます。適用対象はオーケストレーターのプロジェクトのみです — 通常の Hermes チャット、Hermes の構成、他のプラグインには影響しません。表示言語は Hermes Desktop に従います。",
  "settings.scope.label": "適用先",
  "settings.scope.global": "すべてのプロジェクト（グローバル既定値）",
  "settings.scope.project": "プロジェクト：{name}",
  "settings.source.default": "組み込みの既定値",
  "settings.source.global": "グローバル値",
  "settings.source.project": "このプロジェクトのみ",
  "settings.on": "オン",
  "settings.off": "オフ",
  "settings.empty": "（空）",
  "settings.change": "変更",
  "settings.reset": "{fallback} にリセット",
  "settings.send": "保存",
  "settings.saved": "保存しました。",
  "settings.now": "現在: {value}",
  "settings.ask.title": "「{label}」を変更しますか？",
  "settings.ask.resetTitle": "「{label}」をリセットしますか？",
  "settings.bots.title": "ボットとそれぞれの役割",
  "settings.bots.summary": "Hermes のすべてのボットを自動で検出します。スイッチは、オーケストレーターがそのボットに作業を任せてよいかを決めます。行にはそのボットの役割を書き、プランナーはそれに従って作業を割り当てます。行が空でもボットは使われます（役割なし）。",
  "settings.bots.roleLabel": "{name} の役割",
  "settings.bots.rolePlaceholder": "このボットの役割は？ 例：コードをレビューする",
  "settings.bots.isDefault": "（既定）",
  "settings.bots.lastOn": "少なくとも 1 つのボットが作業を受け取れる必要があります。",
  "settings.bots.ask.on": "「{name}」に作業を任せますか？",
  "settings.bots.ask.off": "「{name}」に作業を任せるのをやめますか？",
  "settings.bots.ack.on": "{scope} では、今後オーケストレーターは「{name}」に作業を任せられます。",
  "settings.bots.ack.off": "{scope} では、オーケストレーターは「{name}」に新しい作業を任せません。このボットを指定したプランは拒否され、新しいカードも割り当てられません。すでに持っているカードは続行します。",
  "settings.bots.ask.roles": "役割を保存しますか？",
  "settings.bots.ack.roles": "{scope}：{changes}。次のプランから、プランナーはこれらの役割に従って作業を割り当てます。",
  "settings.bots.change.set": "{name} → 「{role}」",
  "settings.bots.change.clear": "{name} → 役割なし",
  "settings.bots.source": "「{label}」：{source}",
  "settings.unchanged": "それは既に有効な値です",
  "settings.tooLong": "{max} 文字まで",
  "settings.ack.set": "{scope} の「{label}」を「{from}」から「{to}」に変更します。これはオーケストレーターのプロジェクトにおいてのみ、オーケストレーターが再確認なしに行えることを変更します。",
  "settings.ack.reset": "{scope} の保存済みの「{label}」を削除します。その後は {fallback} に戻ります。",
  "settings.key.default_autonomy.label": "新しいプランの自律性",
  "settings.key.default_autonomy.summary": "手動：エージェントがプランを描き、タスクの開始にはあなたのクリックが必要です。支援：タスクを開始でき、あなたが拒否できるよう報告します。自律：ポリシーの制限内で実行します。",
  "settings.key.auto_plan_on_create.label": "プロジェクト作成時に自動で計画",
  "settings.key.auto_plan_on_create.summary": "説明付きのプロジェクトが作成されるとすぐに計画エージェントを開始します。設定済みのモデルで Hermes エージェントセッションを開始し、トークンを消費する可能性があるため、既定ではオフです。",
  "settings.key.agent_roles.label": "各ボットの役割",
  "settings.key.agent_roles.summary": "ボットごとに 1 行、「ボット: 役割」の形式。プランナーはこれを読んで作業を割り当て、レビューは確認対象の作業とは別のボットに割り当てます。行のないボットも使用できます。",
  "settings.key.quiet_hours.label": "デスクトップ通知のおやすみ時間",
  "settings.key.quiet_hours.summary": "22:00-07:00 のような毎日の時間帯（コンピューターの時刻）で、その間はオーケストレーターからのデスクトップ通知を出しません。その間に発生したことは、終了時に一度だけ通知されます。空欄：なし。要対応には影響しません。",
  "settings.key.planner_instructions.label": "プランナーへの追加指示",
  "settings.key.planner_instructions.summary": "すべての計画指示書に追記されます：規約、優先するツール、避けること。プランナーへの指針であり、安全ルールを上書きすることは決してありません。",
  "settings.choice.manual": "手動",
  "settings.choice.assisted": "支援",
  "settings.choice.autonomous": "自律",
  // ── errors ──────────────────────────────────────────────────────────────────
  "error.noSession": "ホストがまだセッションを開いていないため、この読み取りは実行できません。",
  "error.rpcMissing": "このホストのバージョンは、この操作に必要な呼び出しを公開していません。"
};

// src/locales/ru.ts
var ru = {
  // ── header ──────────────────────────────────────────────────────────────────
  "pane.title": "Hermes Visual Orchestrator",
  "pane.subtitle": "Рабочие процессы, текущее состояние и «Требует внимания» поверх доски Hermes.",
  "pane.reload": "Обновить",
  "advisor.title": "Советник",
  "advisor.what": "Советник заново читает доску, открывает элемент «Требует внимания» для каждой замеченной проблемы и — только там, где план разрешает автоматические повторы, — повторно запускает шаг, который Hermes остановил после повторяющихся сбоев. Он никогда не создаёт, не изменяет и не переназначает задачи и не использует модель.",
  "advisor.last": "Последняя проверка {time} ({trigger}): находок: {findings}, новых элементов: {opened}, повторено шагов: {performed}, оставлено вам: {held}.",
  "advisor.never": "Советник ещё не проверял, поэтому здесь ничто не говорит о том, что планы в порядке.",
  "advisor.trigger.cron": "по расписанию",
  "advisor.trigger.person": "вами",
  "advisor.budget": "Автоматических восстановлений в этом плане: {used} из {cap} · режим {mode}",
  "advisor.run": "Проверить сейчас",
  "advisor.runHint": "Запустить советника один раз, сейчас",
  "advisor.runAck": "Это сейчас заново читает доску этого плана, открывает элементы «Требует внимания» для найденного и повторно запускает остановленный шаг там, где план разрешает автоматические повторы.",
  "advisor.runAckAll": "Это сейчас заново читает доску каждого плана, открывает элементы «Требует внимания» для найденного и повторно запускает остановленный шаг там, где его план разрешает автоматические повторы.",
  "advisor.recovered": "{node}: запущен повторно — {reason}",
  "advisor.held": "{node}: оставлено вам — {reason}",
  "advisor.job.button": "По расписанию",
  "advisor.job.hint": "Пусть Hermes выполняет эту проверку по расписанию",
  "advisor.job.what": "Hermes может выполнять ту же проверку по расписанию — как задание {name} ({schedule}). Каждый запуск — это один ход агента, поэтому он использует вашу модель. Задание выключено, пока вы его не включите; удалить его можно в разделе «Рутины» в Hermes.",
  "advisor.job.unavailable": "Эта версия Hermes не позволяет плагинам планировать задания: {detail}",
  "advisor.job.ack": "Это создаёт в Hermes задание по расписанию {name} ({schedule}, каждый раз один ход агента).",
  "action.pauseFinished": "Этот план в состоянии {status}: в нём больше нечего приостанавливать",
  "direction.label": "Поток {arrow}",
  "direction.toRight": "План идёт сверху вниз — показать слева направо",
  "direction.toDown": "План идёт слева направо — показать сверху вниз",
  "retry.what": "Hermes перестал пытаться выполнить карточку {task} после повторных сбоев. Повторная попытка сбрасывает её счётчик сбоев, и диспетчер даёт ей новые попытки.",
  "retry.ack": "Это разблокирует карточку {task}, и шаг {node} будет выполнен снова; это расходует бюджет восстановления этого плана.",
  "replay.boardGap": "Попытки с доски прочитать не удалось ({gap}); здесь показан только журнал этого плагина.",
  "view.col.started": "Начало",
  "view.col.duration": "Длительность",
  "view.stillRunning": "ещё выполняется",
  "view.timesBasis": "Начало и длительность берутся с доски: от первого захвата карточки до её завершения, включая повторы. У шага без карточки их нет.",
  "backup.button": "Создать резервную копию",
  "backup.hint": "Скопировать базу данных плагина в её папку резервных копий сейчас",
  "backup.ack": "Это копирует базу данных плагина в backups/ в {dir}; хранятся пять последних копий. Восстановление — это копирование файла при остановленном шлюзе (README).",
  "view.group": "Показать план как",
  "view.graph": "Граф",
  "view.list": "Список",
  "view.count": "{n} {state}",
  "view.noWork": "В этом плане нет рабочих шагов.",
  "view.notStarted": "не начат",
  "view.unassigned": "не назначен",
  "view.col.step": "Шаг",
  "view.col.kind": "Вид",
  "view.col.bot": "Бот",
  "view.col.state": "Состояние",
  "view.col.card": "Карточка",
  "action.template": "Сохранить как шаблон",
  "template.saveHint": "Сохранить граф этого плана как шаблон для новых рабочих процессов",
  "template.saveWhat": "Сохраняет граф текущей ревизии — без карточек, без автономии, без проекта — как файл в папке данных плагина.",
  "template.name": "Название шаблона",
  "template.description": "Для чего он (необязательно)",
  "template.nameRequired": "Сначала дайте шаблону название",
  "template.ack.save": "Это сохраняет граф плана как шаблон «{name}» (файл в папке данных плагина).",
  "template.pick": "Начать с шаблона",
  "template.none": "— нет: написать граф самостоятельно —",
  "template.builtin": "{name} (встроенный)",
  "template.noDescription": "Нет описания.",
  "template.delete": "Удалить этот шаблон",
  "template.ack.delete": "Шаблон «{name}» будет удалён окончательно. Планы, созданные из него, останутся как есть.",
  "first.title": "Первые шаги",
  "first.count": "Готово: {done} из {of}",
  "first.intro": "Что нужно оркестратору, прежде чем он сможет планировать и строить, — прочитано из этого бота, ничего не нужно вводить дважды. Стрелка отмечает следующий шаг.",
  "first.allDone": "Всё готово. Выберите план выше или создайте проект и дайте его спланировать.",
  "first.kind.recommended": "рекомендуется",
  "first.kind.optional": "необязательно",
  "first.backend.title": "Бэкенд оркестратора отвечает",
  "first.backend.done": "Этот бот запускает бэкенд; чтение и запись идут туда.",
  "first.backend.open": "Отсюда недоступен. Установите плагин в этого бота (README) и один раз перезапустите его шлюз.",
  "first.backend.unknown": "—",
  "first.bot.title": "Один бот — оркестратор",
  "first.bot.done": "Выбран: вкладка обращается к этому боту из любого чата.",
  "first.bot.open": "Не выбран: вкладка следует за ботом, чей чат в фокусе. Выберите его в Настройках.",
  "first.bot.unknown": "Можно оценить, когда бэкенд ответит.",
  "first.bot.go": "Выбрать бота",
  "first.board.title": "Доска Kanban существует",
  "first.board.done": "Hermes сообщает о доске, на которую может пойти работа.",
  "first.board.open": "Доски пока нет: один раз выполните hermes kanban init (или hermes kanban boards create <name>).",
  "first.board.unknown": "Можно оценить, когда бэкенд ответит.",
  "first.agents.title": "Боты, которые могут выполнять работу",
  "first.agents.done": "Hermes сообщает о ботах, которым можно назначать задачи.",
  "first.agents.open": "Ни одного бота не найдено: создайте его командой hermes profile create <name>.",
  "first.agents.unknown": "Можно оценить, когда бэкенд ответит.",
  "first.autonomy.title": "Сколько он может делать сам",
  "first.autonomy.done": "Задано вами в Настройках.",
  "first.autonomy.open": "Всё ещё встроенный «Вручную»: каждый запуск требует вашего клика. Измените это в Настройках, если хотите большего.",
  "first.autonomy.unknown": "Можно оценить, когда бэкенд ответит.",
  "first.autonomy.go": "Открыть настройки",
  "first.project.title": "Ваш первый проект",
  "first.project.done": "Проект существует.",
  "first.project.open": "Назовите его и опишите в одном-двух предложениях, что нужно построить.",
  "first.project.unknown": "Можно оценить, когда бэкенд ответит.",
  "first.project.go": "Создать проект",
  "first.plan.title": "План для него",
  "first.plan.done": "План существует — выберите его выше, чтобы посмотреть и запустить.",
  "first.plan.open": "Нажмите «Спланировать и построить» в проекте или включите «Планировать автоматически» в Настройках до его создания.",
  "first.plan.unknown": "Можно оценить, когда бэкенд ответит.",
  "first.plan.go": "К проектам",
  "replay.start": "Воспроизведение",
  "replay.stop": "Живой вид",
  "replay.hint": "Пройти по состояниям узлов так, как их записал журнал событий, — ничего не выполняется заново",
  "replay.loading": "Чтение журнала событий этого плана …",
  "replay.failed": "Не удалось прочитать журнал событий: {error}",
  "replay.empty": "Пока ничто не зафиксировало изменения шагов этого плана — ни журнал этого плагина, ни доска.",
  "replay.back": "На шаг назад",
  "replay.forward": "На шаг вперёд",
  "replay.play": "Воспроизвести",
  "replay.pause": "Пауза",
  "replay.scrubber": "Позиция в истории плана",
  "replay.step": "шаг {n} из {of} · {time} · {type} → {node}: {state}",
  "replay.note": "Взгляд назад на то, что было записано, — журнал этого плагина и каждая попытка, сохранённая доской (board.attempt.*); ничего не выполняется заново, и ничего незаписанного не додумывается.",
  "revisions.button": "рев. {n} ▾",
  "revisions.hint": "Ревизии плана: почему каждая сохранена, что изменилось, каких существующих карточек она касается",
  "revisions.title": "Ревизии этого плана ({total})",
  "revisions.rev": "ревизия {n}",
  "revisions.nodes": "узлы",
  "revisions.first": "Первая ревизия: план в том виде, в каком он был сохранён впервые.",
  "revisions.same": "Те же узлы и рёбра, что и в предыдущей ревизии.",
  "revisions.added": "+{count} ({names})",
  "revisions.removed": "−{count} ({names})",
  "revisions.changed": "изменён: {name} ({fields})",
  "revisions.edges": "рёбра +{added} / −{removed}",
  "revisions.impact": "Затрагивает узлы, у которых уже есть карточка: {list}. Ревизия никогда не меняет карточку — она остаётся такой, какой была создана.",
  "zoom.fullscreen": "Полный экран",
  "zoom.fullscreenExit": "Выйти из полноэкранного режима",
  "zoom.fullscreenHint": "Показать только план на весь экран (Esc — выход)",
  "zoom.fullscreenExitHint": "Назад в студию (Esc делает то же самое)",
  "zoom.fullscreenUnavailable": "Это окно не позволяет полноэкранный режим",
  "zoom.fullscreenFailed": "Полноэкранный режим отклонён: {error}",
  "minimap.label": "Обзор всего плана; рамка — то, что вы видите",
  "minimap.hint": "Нажмите, чтобы показать эту часть плана",
  "settings.key.allowed_agents.label": "Разрешённые агенты",
  "settings.key.allowed_agents.summary": "Каким ботам Hermes оркестратор может давать работу. Ничего не отмечено: всем ботам Hermes. Проверяется на сервере везде, где работе назначается исполнитель, — сохранённый план, выбор агента, каждая новая карточка — и указывается в брифе планировщика.",
  "settings.agents.all": "все боты",
  "settings.agents.one": "Разрешить {name}",
  "settings.agents.unknown": "нет среди ботов, о которых сейчас сообщает Hermes",
  "settings.agents.noneRead": "Сейчас не удалось прочитать список ботов; текущий выбор сохранён.",
  "diag.title": "Диагностика",
  "diag.save": "Сохранить диагностику",
  "diag.saveHint": "Сохранить файл для поддержки: версии, размеры, проверки и последние проблемы — без планов, промптов и ключей",
  "diag.loading": "Чтение диагностики …",
  "diag.what": "Что нужно для обращения в поддержку, прочитано из этого бота: версии, объём данных, каждая проверка возможностей и последние проблемы, записанные в журнал событий.",
  "diag.versions": "{plugin} · схема {schema} · Hermes {hermes}",
  "diag.size": "{mb} МБ в {dir}",
  "diag.probes": "проверки: в порядке — {ok}, не в порядке — {other}",
  "diag.noProblems": "Нет проблем в последних 2000 событиях.",
  "diag.noBackups": "Резервных копий пока нет — копия создаётся, когда обновление меняет базу данных, или сейчас кнопкой «Создать резервную копию».",
  "diag.backups": "Хранится резервных копий: {count} (перед миграциями и по запросу), самая новая: {newest} (в backups/ рядом с базой данных).",
  "diag.problems": "Проблем в последних 2000 событиях: {count} — самая новая:",
  "diag.saved": "Предложено как {file}.",
  "diag.note": "Не входит в файл: планы, промпты, тексты задач, комментарии, полезные нагрузки, тикеты и ключи; ваша домашняя папка записана как ~. В причине проблемы может упоминаться план или карточка по названию — прочитайте файл, прежде чем делиться им.",
  "emergency.button": "Аварийная остановка",
  "emergency.resumeButton": "Возобновить после остановки",
  "emergency.hint": "Приостановить все открытые планы сразу — только наши следующие шаги; Hermes продолжает запускать то, что готово",
  "emergency.title": "Аварийная остановка",
  "emergency.scope": "Это запрещает оркестратору создавать или изменять работу в Kanban сразу для всех открытых планов. Это не мешает диспетчеру Hermes запускать уже готовые карточки, а работающие исполнители завершают свой текущий ход — чтобы остановить одного сейчас, откройте его сеанс из инспектора узла и остановите его там.",
  "emergency.ack.stop": "Это сейчас приостанавливает все открытые планы (всего: {count}). Готовые карточки и работающие исполнители этим не останавливаются.",
  "emergency.ack.resume": "Это возобновляет планы, приостановленные аварийной остановкой (всего: {count}), каждый — в прежнем статусе; планы, которые вы приостановили сами, остаются приостановленными.",
  // ── tabs ────────────────────────────────────────────────────────────────────
  "tab.graph": "Рабочий процесс",
  "tab.board": "Доска и импорт",
  "tab.agents": "Агенты",
  "tab.sessions": "Сеансы",
  "tab.attention": "Требует внимания ({count})",
  // ── backend / channel badges ────────────────────────────────────────────────
  "badge.backend.ok": "бэкенд доступен",
  "badge.backend.unreachable": "бэкенд недоступен",
  "badge.backend.mismatch": "версии панели и бэкенда не совпадают",
  "badge.live": "в реальном времени",
  "badge.stale": "устарело",
  "badge.pending": "ещё не прочитано",
  "badge.plain": "прочитано",
  // ── graph pane ──────────────────────────────────────────────────────────────
  "graph.workflows": "Рабочие процессы",
  "graph.graph": "Граф",
  "graph.events": "Журнал событий в реальном времени",
  "graph.noWorkflow": "Рабочих процессов пока нет — чтобы нарисовать граф, сначала нужно создать план.",
  "graph.selectWorkflow": "Выберите рабочий процесс",
  // ── node inspector ──────────────────────────────────────────────────────────
  "inspector.title": "Инспектор узла",
  "step.attempt": "попытка {n}",
  "step.assignment": "Назначение",
  "step.agent": "Бот: {agent}",
  "step.ranAs": "эта попытка выполнялась как {profile}",
  "step.why": "Почему этот бот?",
  "why.none": "Этот шаг ещё никому не назначен.",
  "why.fromPlan": "План назначает этого бота на шаг.",
  "why.chosenByPerson": "Выбран пользователем {who} для ревизии {rev}.",
  "why.chosenByAgent": "Выбран агентом {who} для ревизии {rev}.",
  "why.role": "Его роль: {role}",
  "why.noRole": "Для него не записана роль (Настройки ▸ Для чего каждый бот).",
  "why.allowed": "Он в списке разрешённых.",
  "why.notAllowed": "Его нет в списке разрешённых ({list}): карточка для него не создаётся.",
  "step.purpose": "Для чего этот шаг",
  "step.result": "Должен оставить: {result}",
  "step.activity": "Активность",
  "step.callNow": "{name} … (выполняется)",
  "step.noLiveCalls": "Сейчас ни один исполнитель не вызывает инструменты (последний запуск: {status}).",
  "step.noRunYet": "Карточка есть, но ни один исполнитель её ещё не взял.",
  "step.noCard": "Карточки пока нет: шаг не запущен.",
  "step.openLive": "Открыть сеанс",
  "step.openNoSession": "Доска пока не указывает сеанс исполнителя для этого шага.",
  "step.instruct": "Отправить указание",
  "step.instructHint": "Написать комментарий в карточку шага; исполнитель его прочтёт",
  "step.instructNoCard": "Пока шаг не запущен, писать некуда.",
  "step.instructPlaceholder": "Что исполнитель должен сделать или знать?",
  "step.instructEmpty": "Сначала напишите указание.",
  "step.instructAck": "Ваш текст будет добавлен комментарием к карточке {task}, где {agent} прочтёт его на следующем ходе; шаг не останавливается и не перезапускается.",
  "step.details": "Технические подробности",
  "inspector.noNode": "Узел не выбран. Нажмите на узел в графе, чтобы увидеть, что он делает.",
  "inspector.assignee": "Исполнитель",
  "inspector.status": "Статус",
  "inspector.lease": "Аренда",
  "inspector.dependencies": "Зависимости",
  "inspector.nextStep": "Следующий шаг",
  // ── board pane ──────────────────────────────────────────────────────────────
  "board.title": "Доска Kanban (только чтение)",
  "board.importPreview": "Предпросмотр импорта",
  "board.empty": "На этом хосте нет читаемой доски Kanban.",
  // ── agents pane ─────────────────────────────────────────────────────────────
  "agents.title": "Реестр агентов",
  "agents.count": "Агентов: {count}",
  "agents.empty": "Для этого оркестратора пока не настроен ни один агент.",
  // ── sessions ────────────────────────────────────────────────────────────────
  "sessions.live": "Активные сеансы — host session.active_list",
  "sessions.stored": "Сохранённые сеансы — host session.list",
  "sessions.seen": "Сеансы, замеченные в нашем журнале",
  "sessions.rows": "Строк: {count}",
  "sessions.empty": "Пока не замечено ни одного сеанса.",
  // ── attention ───────────────────────────────────────────────────────────────
  "attention.title": "Требует внимания",
  "attention.empty": "Сейчас ничто не требует участия человека.",
  "attention.open": "Открытые",
  "attention.resolved": "Решённые",
  "attention.reply": "Ответить",
  "attention.sendReply": "Отправить ответ",
  "attention.limits": "Чего этот список сказать не может",
  // ── controls ────────────────────────────────────────────────────────────────
  "control.pause": "Приостановить",
  "control.resume": "Возобновить",
  "control.paused": "приостановлен",
  "control.running": "выполняется",
  "control.ack": "Я прочитал, что это делает",
  "control.cancel": "Отмена",
  "control.noWorkflow": "Рабочий процесс не выбран — пауза задаётся для каждого рабочего процесса.",
  // ── generic states ──────────────────────────────────────────────────────────
  "state.loading": "Загрузка…",
  "state.empty": "Нечего показать.",
  "state.error": "Ошибка чтения — {error}",
  "state.noSelection": "Ничего не выбрано.",
  "state.retry": "Повторить",
  // ── host state card ─────────────────────────────────────────────────────────
  "host.title": "Окружение",
  "host.viewport": "Окно",
  "host.statusbar": "Строка состояния",
  // ── autonomy control ────────────────────────────────────────────────────────
  "policy.title": "Автономия",
  "policy.current": "действующая автономия (перечитано): {mode}",
  "policy.noWorkflow": "рабочий процесс не выбран — автономия задаётся для каждого рабочего процесса",
  "policy.noChange": "сначала измените режим или лимит; отправка уже действующих значений лишь добавит строку аудита",
  "policy.send": "Применить",
  "policy.ack": "Это меняет то, что {plugin} может делать, не спрашивая вас снова: с «{from}» на «{to}». Это не может дать разрешений, которые не даёт сам Hermes, и никогда не позволяет агенту повысить собственную автономию.",
  "policy.mode.manual": "Вручную — спрашивать перед каждым шагом",
  "policy.mode.assisted": "С помощью — действовать, затем сообщать, чтобы я мог наложить вето",
  "policy.mode.autonomous": "Автономно — действовать в пределах ограничений выше",
  "policy.mode.unattended": "Без присмотра — только плановый советник, без правок",
  "policy.mode.short.manual": "Вручную",
  "policy.mode.short.assisted": "С подтверждением",
  "policy.mode.short.autonomous": "Автономно",
  "policy.mode.short.unattended": "Без присмотра",
  "limit.max_parallel_tasks.label": "Карточек одновременно",
  "limit.max_parallel_tasks.hint": "Сколько карточек плана может выполняться одновременно; запуск не создаёт больше",
  "limit.max_agents.label": "Ботов одновременно",
  "limit.max_agents.hint": "Сколько ботов может работать над планом одновременно",
  "limit.max_fan_out.label": "Ветвей на разветвление",
  "limit.max_fan_out.hint": "Сколько шагов может запустить одно разветвление параллельно",
  "limit.max_nodes.label": "Шагов в плане",
  "limit.max_nodes.hint": "Наибольший план, который может содержать этот workflow",
  "limit.max_automatic_retries.label": "Автоповторов на шаг",
  "limit.max_automatic_retries.hint": "Предел для разрешения шага; 0 — без человека ничего не повторяется",
  "limit.max_automatic_recoveries_per_workflow.label": "Автовосстановлений на план",
  "limit.max_automatic_recoveries_per_workflow.hint": "После этого каждая следующая проблема уходит в «Требует внимания»",
  "limit.blocked_attention_window_s.label": "Секунд в блоке до элемента",
  "limit.blocked_attention_window_s.hint": "Сколько карточка может быть заблокирована, прежде чем станет элементом «Требует внимания»",
  "policy.limitInvalid": "Только целые числа в допустимых пределах: {limits}",
  "policy.ackLimits": "Также изменится: {limits}.",
  "head.mode": "Режим: {mode}",
  "head.attention": "Требуют внимания: {count}",
  "head.attentionOne": "Требует внимания: 1",
  "head.attentionHint": "Открыть «Требует внимания» для этого плана",
  // ── create a workflow ───────────────────────────────────────────────────────
  "create.new": "Новый рабочий процесс",
  "create.cancel": "Отмена",
  "create.key": "Ключ (уникальный, по нему рабочий процесс находится снова)",
  "create.title": "Название (необязательно)",
  "create.graph": "План в формате JSON — узлы и рёбра",
  "create.noKey": "нужен ключ: по нему этот рабочий процесс находится снова",
  "create.send": "Сохранить план",
  "create.ack": "Это сохраняет план в собственной базе данных этого плагина. Это не создаёт задачу Kanban, не запускает агента и не затрагивает репозиторий — создание задач является отдельным, отдельно подтверждаемым шагом.",
  "create.invalid": "План не отправлен: {error}",
  "create.none": "В собственной базе данных этого плагина пока нет рабочих процессов. Здесь ничего не подделано: граф, инспектор и отчёт проверки остаются пустыми, пока не сохранена ревизия.",
  "create.close": "Закрыть",
  // ── import a board ──────────────────────────────────────────────────────────
  "import.send": "Принять эту доску как план",
  "import.ack": "Это принимает доску, которую вы просматриваете, как рабочий процесс этого плагина. Доска читается только для чтения, а записываются только наши собственные строки — никакая задача Kanban не создаётся, не изменяется и не переназначается, и ничего не запускается.",
  "import.blocked": "в предпросмотре есть ошибки проверки, поэтому импорт сохранил бы план, который не может стартовать: исправьте доску или выберите другую",
  // ── assign an agent ─────────────────────────────────────────────────────────
  "assign.title": "Назначить бота",
  "assign.send": "Назначить",
  "assign.ack": "Это записывает «{agent}» как агента для узла «{node}». Записывается только наша собственная строка — задача Kanban не создаётся, ничего не запускается и никаких разрешений не выдаётся.",
  "assign.pick": "выберите профиль из списка выше: бэкенд считает этот выбор выбором пользователя, а без него нет подтверждения выбора",
  "assign.bound": "этот узел уже привязан к задаче Kanban; в Hermes нет инструмента переназначения, поэтому исполнитель был зафиксирован при создании",
  "assign.same": "это уже исполнитель этого узла",
  "assign.noOptions": "варианты исполнителя не прочитаны: /agents ещё не ответил или на этом хосте нет профилей",
  // ── projects ────────────────────────────────────────────────────────────────
  "project.title": "Проекты",
  "project.none": "Проектов пока нет. Проект — это ваша система хранения: он содержит планы, и его удаление не удаляет ни один из них.",
  "project.new": "Новый проект",
  "project.more": "Ещё …",
  "project.moreFor": "Другие действия для «{name}»",
  "project.export": "Экспорт",
  "project.exportHint": "Сохранить этот проект как файл: его планы со всеми ревизиями и его настройки — без карточек Kanban, без автономии",
  "project.exported": "Предложено как {file} — планы со всеми ревизиями; без привязок Kanban, без автономии.",
  "project.exportFailed": "Ошибка экспорта: {error}",
  "project.duplicate": "Дублировать",
  "project.copyName": "{name} (копия)",
  "project.ack.duplicate": "Это создаёт новый проект «{to}» с копиями планов проекта «{name}» (всего: {count}); копии начинают как черновики в режиме «Вручную», без карточек Kanban.",
  "project.import": "Импорт",
  "project.importPick": "Импортировать проект из файла экспорта",
  "project.importPreview": "Планов: {plans}, ревизий: {revisions} — из {file}",
  "project.importLeavesOut": "Файл никогда не переносит: карточки Kanban (импортированный план начинает без привязки), автономию (каждый план начинает в режиме «Вручную»), события, элементы «Требует внимания» и запуски планирования.",
  "project.importInvalid": "Этот файл нельзя импортировать: {reason}",
  "project.ack.import": "Это создаёт проект «{to}» с планами из этого файла (всего: {plans}); они начинают как черновики в режиме «Вручную», без карточек Kanban.",
  "project.importClose": "Закрыть",
  "project.search": "Поиск проектов",
  "project.searchPlaceholder": "Поиск по названию, цели или id",
  "project.searchCount": "{shown} из {total}",
  "project.searchNone": "Нет проектов, соответствующих «{query}».",
  "project.name": "Название",
  "project.goal": "Что нужно построить? (достаточно одного-двух предложений; планировщик это прочитает)",
  "project.ack.createAndPlan": "Это открывает проект в собственной базе данных этого плагина и — поскольку в Настройках включено «Планировать автоматически» — сразу запускает сеанс агента Hermes, который планирует его на вашей настроенной модели, что может расходовать токены.",
  "skew.backendBehind": "Обновлено, но ещё не активно: эта панель v{pane}, а шлюз всё ещё запускает бэкенд v{backend}. Перезапустите шлюз (`hermes gateway restart`) и обновите эту вкладку; до тех пор всё, что новее v{backend}, — настройки, планирование, прогресс проекта — недоступно или показано как неизвестное.",
  "skew.paneBehind": "Эта панель (v{pane}) старее бэкенда, который запускает шлюз (v{backend}). Обновите эту вкладку, чтобы приложение подхватило установленную панель.",
  "scope.profile": "профиль: {profile}",
  "scope.profileHint": "Оркестратор следует за чатом в фокусе: всё, что он читает, записывает и запускает, — проекты, планы, агенты планирования — принадлежит этому профилю. Переведите фокус на чат другого профиля, чтобы работать там.",
  "badge.backend.notHere": "не настроен в этом профиле",
  "notHere.title": "Не настроен в профиле «{profile}»",
  "notHere.body": "Эта панель принадлежит Hermes Desktop и видна в каждом профиле, но сам оркестратор — его данные, инструменты, бэкенд — настраивается для каждого профиля отдельно. Чат в фокусе принадлежит профилю «{profile}», и бэкенд оркестратора там не отвечает: он не установлен в этом профиле или не включён. Поэтому здесь ничего не читается и ничего не может быть по ошибке записано в другой профиль.",
  "notHere.switch": "Либо переведите фокус на чат профиля, где он настроен, — панель сразу последует за ним, —",
  "notHere.install": "Чтобы настроить его в «{profile}», выполните эти две строки в папке плагина и один раз перезапустите шлюз:",
  "progress.unknown": "Прогресс неизвестен: бэкенд, работающий в шлюзе, пока о нём не сообщает (см. уведомление выше).",
  "control.pauseNoWorkflow": "пауза: рабочий процесс не выбран",
  "control.statusReread": "статус рабочего процесса (перечитано): {status}",
  "control.alreadyPaused": "этот рабочий процесс уже приостановлен",
  "control.alreadyRunning": "этот рабочий процесс не приостановлен",
  "confirm.sending": "отправка…",
  "emergency.do.stop": "Остановить все планы",
  "emergency.do.resume": "Возобновить остановленные планы",
  "advisor.job.create": "Создать проверку по расписанию",
  "project.importDo": "Импортировать проект",
  "project.createDo": "Создать проект",
  "project.createAndPlanDo": "Создать и спланировать",
  "project.confirm.archive": "Архивировать «{name}»?",
  "project.confirm.restore": "Вернуть «{name}» в список?",
  "project.confirm.delete": "Удалить проект «{name}»?",
  "settings.resetDo": "Сбросить",
  "verdict.save": "Сохранить вердикт",
  "task.createDo": "Создать карточку",
  "handoff.do.comment": "Опубликовать комментарий",
  "handoff.do.link": "Связать карточки",
  "handoff.do.review": "Отправить на ревью",
  "handoff.do.unblock": "Разблокировать",
  "pause.effect.pause": "Оркестратор перестаёт создавать и изменять работу в Kanban для «{name}». Диспетчер Hermes НЕ останавливается: уже готовые карточки по-прежнему передаются исполнителям.",
  "pause.effect.resume": "Оркестратор снова может создавать и изменять работу в Kanban для «{name}». Статус возвращается к «выполняется» (или «проверен», если ревизии нет); он не угадывает, каким был статус до паузы, — источник правды о работе — доска.",
  "retry.do": "Повторить",
  "attention.replyDo": "Отправить ответ",
  "template.confirmDelete": "Удалить шаблон «{name}»?",
  "confirm.delete": "Удалить",
  "template.saveDo": "Сохранить шаблон",
  "confirm.title": "{action}?",
  "confirm.cancel": "Отмена",
  "view.label": "Вид",
  "view.hint": "Простой вид показывает то, что нужно для планирования и отслеживания работы; Экспертный добавляет версии, журнал событий, хеши ревизий, импорт доски, сеансы и редактор JSON.",
  "view.simple": "Простой",
  "view.expert": "Экспертный",
  "task.section": "Создать карточку для этого шага",
  "handoff.section": "Работа с карточкой",
  "log.pause": "Задержать",
  "log.pauseHint": "Не читать новые события, пока вы снова не включите реальное время",
  "log.resume": "В реальном времени",
  "log.resumeHint": "Снова читать новые события",
  "status.readFailed": "Не удалось прочитать статус — {error}",
  "pane.intro": "Планируйте и отслеживайте работу, которую несколько агентов выполняют вместе. Проект содержит планы; план — это граф рабочего процесса, шаги которого становятся карточками Kanban. Перед любой записью — проекта или карточки, передачи работы, ответа, паузы, возобновления, завершения плана, настройки, агента планирования — небольшое окно сообщает, что произойдёт, и ждёт вашего подтверждения. Ничего не запускается за вашей спиной: когда выполняется карточка, решает собственный диспетчер Hermes. Экспертный вид (вверху справа) показывает, откуда читает каждое представление.",
  "row.transport": "транспорт",
  "row.policy": "политика",
  "row.tasks": "задачи",
  "row.kanban": "kanban",
  "row.contentHash": "хеш содержимого",
  "row.board": "доска",
  "row.bindings": "привязки",
  "row.projectionRows": "строки проекции",
  "row.id": "id",
  "row.type": "тип",
  "row.assignee": "исполнитель",
  "row.retries": "повторы",
  "row.prompt": "промпт",
  "row.boundTask": "привязанная задача",
  "row.derivedState": "выведенное состояние",
  "row.kanbanStatus": "статус kanban",
  "row.lease": "аренда",
  "row.basis": "основание",
  "row.seenAt": "замечено",
  "row.targetTask": "целевая задача",
  "row.focusedSession": "сеанс в фокусе",
  "row.focusedProfile": "профиль в фокусе",
  "row.activeSession": "активный сеанс",
  "row.gatewaySocket": "сокет шлюза",
  "row.busy": "занят",
  "row.profile": "профиль",
  "row.model": "модель",
  "row.cwd": "cwd",
  "row.viewport": "область просмотра",
  "row.workflow": "рабочий процесс",
  "row.nodeTask": "узел / задача",
  "row.problem": "проблема",
  "row.observedCause": "наблюдаемая причина",
  "row.tried": "испробовано",
  "row.options": "варианты",
  "row.recommendation": "рекомендация",
  "row.waiting": "ждут этого",
  "row.afterAnswer": "после ответа",
  "value.noStepWaits": "шаг плана не указан",
  "after.reply_resumes": "ваш ответ уйдёт исполнителю комментарием к карточке; он сможет продолжить",
  "after.retry_or_change": "повторить шаг или изменить шаг либо его бота",
  "after.unblock_or_change": "карточка ждёт на доске: разблокируйте её там или измените план",
  "after.fix_plan": "ничего не запускалось: сохраните исправленную ревизию плана",
  "after.recreate": "создайте карточку шага заново или импортируйте её с доски",
  "after.check_board": "посмотрите на доску, затем сверьте план",
  "after.decide": "решает человек; само ничего не произойдёт",
  "row.modeContext": "контекст режима",
  "row.created": "создано",
  "row.taskNow": "задача сейчас",
  "row.pauseMeans": "пауза означает",
  "row.replyDoor": "канал ответа",
  "col.node": "узел",
  "col.rule": "правило",
  "col.finding": "находка",
  "col.taskCreated": "задача создана",
  "col.assignee": "исполнитель",
  "col.status": "статус",
  "col.type": "тип",
  "col.nodeTask": "узел / задача",
  "col.source": "источник",
  "col.at": "когда",
  "col.agent": "агент",
  "col.profile": "профиль",
  "col.onBoard": "на доске",
  "col.gateway": "шлюз",
  "col.model": "модель",
  "col.skills": "навыки",
  "col.task": "задача",
  "col.lease": "аренда",
  "col.fails": "сбои",
  "col.session": "сеанс",
  "col.messages": "сообщ.",
  "col.lastActive": "последняя активность",
  "col.title": "название",
  "col.started": "начат",
  "col.host": "хост",
  "col.events": "события",
  "col.last": "последнее",
  "value.yes": "да",
  "value.no": "нет",
  "value.unknown": "неизвестно",
  "value.untitled": "(без названия)",
  "value.notBound": "— (не привязано)",
  "value.policyDefault": "по умолчанию политики",
  "value.noBinding": "— (нет привязки)",
  "value.neverObserved": "— (ни разу не наблюдалось)",
  "value.noneFocused": "— (нет в фокусе)",
  "value.freshDraft": "— (новый черновик)",
  "value.detached": "— (отсоединено)",
  "value.narrow": "узкое",
  "value.nothingObserved": "— (ничего наблюдаемого не записано)",
  "value.nothingRecorded": "— (ничего не записано)",
  "value.noneOffered": "— (ничего не предложено)",
  "call.noReply": "Ответ не пришёл, поэтому эта страница не может сказать, было ли что-то записано. Ниже ничего не утверждается; обновите страницу и прочитайте само состояние. Повторное нажатие безопасно — {handoff} и {create} отвечают на повтор «уже выполнено», — но это гарантия бэкенда, а не подтверждение от этой панели.",
  "call.limitBreached": "превышен лимит: {limit}",
  "call.dismiss": "Скрыть ответ",
  "call.details": "Подробности",
  "call.lessDetails": "Меньше подробностей",
  "call.dismissNote": "скрывает только этот ответ — ничего не отправляет снова и не меняет того, что произошло",
  "graph.validationHead": "Проверка сохранённой ревизии",
  "graph.gapNoProjection": "нет строк проекции: состояние этих узлов ни разу не наблюдалось для этого рабочего процесса",
  "log.empty": "Нет событий после курсора {cursor}. Этот журнал — наша собственная таблица только для добавления: пустой хвост означает, что ничего не произошло, а не что поток сломан.",
  "log.window": "Показаны последние строки: {shown} из окна в {window}. Курсор — это позиция в журнале, а не метка времени.",
  "agents.sources": "Профили берутся из {source}; присутствие на доске — из исполнителей, замеченных в задачах. Распределённый режим: {distributed}.",
  "agents.default": "по умолчанию",
  "agents.seenOnTasks": "замечен в задачах",
  "agents.neverAssigned": "ни разу не назначен",
  "agents.gatewayRunning": "работает",
  "agents.gatewayStopped": "остановлен",
  "board.importPreviewTitle": "Предпросмотр импорта — чем станут эти задачи",
  "board.previewNodes": "Узлов: {count}",
  "board.previewFindings": "ошибок: {errors} · предупреждений: {warnings}",
  "inspector.relatedEvents": "Недавние события, упоминающие этот узел",
  "inspector.nothingSelected": "Ничего не выбрано. Инспектор показывает только то, что действительно содержат сохранённая ревизия и проекция, — узел без привязки и без строки проекции сообщает об этом, а не гадает.",
  "task.notTaskNode": "{type} не является узлом-задачей (такими являются task, review и recovery), поэтому этот узел никогда не становится задачей Kanban.",
  "task.alreadyBound": "Этот узел уже привязан к задаче {task}, поэтому создавать нечего.",
  "task.agentsLoading": "Список агентов ещё не загружен, поэтому выбрать исполнителя нельзя. Ничего не отправляется, пока он не загрузится, — выдуманное имя было бы отклонено.",
  "task.noAgents": "В списке агентов нет ни профилей, ни исполнителей, замеченных на доске, поэтому выбрать реального исполнителя некого. Задача без владельца никогда не создаётся.",
  "task.pickAssignee": "Выберите профиль из списка выше. Этот выбор и есть выбор человека, которого требует политика; без него задача не создаётся.",
  "task.createBlurb": "Создаёт одну задачу Kanban на доске, к которой закреплён этот рабочий процесс ({workflow}). В Hermes нет инструмента переназначения, поэтому выбранный здесь исполнитель фиксируется при создании.",
  "task.assigneeFromList": "Исполнитель (из списка агентов)",
  "task.assigneeLoading": "Исполнитель (список агентов ещё не загружен)",
  "task.createAck": "Это создаёт на доске реальную задачу Kanban для узла «{node}», назначенную {assignee}, — фиксированно при создании, поскольку Hermes не умеет переназначать. Когда она выполняется, решает диспетчер Hermes, а не этот плагин.",
  "handoff.kind.comment": "комментарий",
  "handoff.kind.link": "связь",
  "handoff.kind.review": "ревью",
  "handoff.kind.unblock": "разблокировка",
  "handoff.blurb.comment": "Пишет комментарий к привязанной задаче. Какой исполнитель его увидит, решает хост; этот плагин не будит сеанс.",
  "handoff.blurb.link": "Добавляет зависимость родитель→потомок задним числом. Она делает работу доступной в определённом порядке; ничего не запускает.",
  "handoff.blurb.review": "Переводит задачу на ревью. Если вы укажете ревьюера, хост переназначит задачу ему — это переназначение самого хоста, не наше.",
  "handoff.blurb.unblock": "Единственный разрешённый выход из blocked. Это меняет состояние задачи на доске; когда она выполняется, всё равно решает диспетчер.",
  "handoff.controlNode": "{type} — узел управления потоком; передачи пишут в задачу Kanban, а она есть только у узлов task, review и recovery.",
  "handoff.noTask": "К этому узлу не привязана задача Kanban, поэтому передавать некуда. Сначала создайте задачу или импортируйте доску, где она уже есть.",
  "handoff.emptyComment": "Комментарию нужен текст — пустой комментарий отклоняется, а не публикуется пустым.",
  "handoff.noSummary": "Запросу на ревью нужно описание сделанного; без него ничего не отправляется.",
  "handoff.noParent": "Для связи нужна родительская задача, принадлежащая этому рабочему процессу. В этой ревизии нет входящего ребра от узла, привязанного к задаче Kanban, поэтому любой родитель был бы догадкой — ничего не предлагается.",
  "handoff.pickParent": "Выберите, под каким записанным родителем связать этот узел; список содержит собственные рёбра ревизии, так что выбор идёт между реальными зависимостями.",
  "handoff.bodyLabel": "Текст — публикуется дословно как комментарий к задаче",
  "handoff.summaryLabel": "Описание — что было сделано (обязательно для запроса на ревью)",
  "handoff.reviewerLabel": "Ревьюер (необязательно, из списка агентов)",
  "handoff.parentLabel": "Родительская задача (входящие рёбра этого узла в ревизии {revision})",
  "handoff.unboundParents": "У этого узла есть входящие рёбра от {nodes}, но ни один из этих узлов не привязан к задаче Kanban этого рабочего процесса, поэтому связывать не с чем. Сначала создайте или импортируйте этого родителя.",
  "handoff.targetFallback": "задача, привязанная к {node}",
  "handoff.ack.comment": "Текст выше будет опубликован как комментарий к задаче Kanban {target} — его увидит любой, кто читает эту задачу, и отсюда его нельзя отозвать.",
  "handoff.ack.link": "Это связывает задачу Kanban {parent} как РОДИТЕЛЯ {target}, поэтому доска удерживает {target}, пока она не выполнена, — зависимость, которую теперь ждёт другая работа.",
  "handoff.ack.review": "Это переводит задачу Kanban {target} на ревью, а это запись, которую видит другой профиль.",
  "handoff.ack.reviewTo": "Это переводит задачу Kanban {target} на ревью и переназначает её {reviewer}, а это запись, которую видит другой профиль.",
  "handoff.ack.unblock": "Это разблокирует задачу Kanban {target} на доске, делая её доступной для диспетчера Hermes.",
  "sessions.focusedMark": "(в фокусе)",
  "sessions.thisMark": "(этот)",
  "sessions.ids": "id сеансов: {count}",
  "sessions.noIds": "Ни одно событие в нашем журнале пока не содержит id сеанса. Событие без него не является подтверждением сеанса, и эта панель его не додумывает.",
  "attention.replyLabel": "Ответ на элемент #{id} — публикуется как комментарий к задаче {task}",
  "attention.replyEmpty": "Ответ пуст — он был бы отклонён, а элемент остался бы открытым, поэтому ничего не предлагается.",
  "row.question": "Вопрос",
  "attention.questionsBadge": "вопросов: {count}",
  "question.title": "Worker спрашивает · {step}",
  "question.onCard": "Вопрос на карточке {task}: её worker работал в боте без этого плагина, поэтому текст есть только на карточке.",
  "question.answerLabel": "Ваш ответ — уйдёт на карточку {task}",
  "question.ack": "Ваш ответ будет опубликован комментарием на карточке {task}, и карточка продолжит работу, чтобы {agent} прочитал его и продолжил.",
  "attention.replyAckContinue": "Ваш ответ будет опубликован комментарием на карточке {task}, и карточка продолжит работу — до этого она ждёт человека (элемент #{id}).",
  "next.question": "{step} задаёт вам вопрос — ответьте в Needs Attention",
  "notify.question": "Worker задаёт вам вопрос",
  "notify.questionOnCard": "вопрос на карточке",
  "attention.replyAck": "Текст выше будет опубликован как комментарий к задаче Kanban {task}, а элемент внимания #{id} будет отмечен решённым. Какой исполнитель прочитает этот комментарий, решает хост, а не этот плагин, и комментарий появляется от имени хоста.",
  "attention.filter.open": "открытые",
  "attention.filter.resolved": "решённые",
  "attention.filter.dismissed": "отклонённые",
  "attention.filter.all": "все",
  "attention.workflowValue": "{title} · доска {board} · статус {status}",
  "attention.taskNowValue": "статус {status} · сеанс {session}",
  "attention.taskGone": "Задача Kanban, на которую указывал этот элемент, исчезла — {note}",
  "attention.noReplyBox": "Нет поля ответа: {note}",
  "attention.notOpen": "Этот элемент в состоянии {state}, поэтому ответ на него не предлагается — фильтр показывает его для истории.",
  "project.namePlaceholder": "Заметки о выпуске",
  "project.goalPlaceholder": "Написать заметки о выпуске 0.5 по журналу изменений",
  "define.titlePlaceholder": "Бот заметок о выпуске",
  "graphCanvas.empty": "Графа пока нет — для этого рабочего процесса ещё ничего не спроецировано.",
  "graphCanvas.aria": "Граф рабочего процесса, узлов: {count}",
  "graphCanvas.lease": "аренда {lease}",
  "graphCanvas.type": "тип {type}",
  "graphCanvas.state": "состояние {state}",
  "node.state.planned": "запланирована",
  "node.state.ready": "готова",
  "node.state.running": "выполняется",
  "node.state.blocked": "заблокирована",
  "node.state.review": "на проверке",
  "node.state.done": "выполнена",
  "node.state.failed": "сбой",
  "node.state.cancelled": "отменена",
  "node.state.unknown": "неизвестно",
  "node.state.not_started": "не начата",
  "node.toolcall": "вызов инструмента: {tool}",
  "node.blocked.needs_input": "ждёт ответа",
  "node.blocked.dependency": "ждёт другой шаг",
  "node.blocked.capability": "нужен другой бот или инструмент",
  "node.blocked.transient": "задержан временной проблемой",
  "node.blocked.stopped": "остановлен после неудачных попыток",
  "node.blocked.failed": "Hermes сдался после сбоев",
  "node.blocked.other": "заблокирован",
  "lifecycle.draft": "черновик",
  "lifecycle.validated": "проверен",
  "lifecycle.running": "выполняется",
  "lifecycle.waiting": "ожидает",
  "lifecycle.blocked": "заблокирован",
  "lifecycle.paused": "приостановлен",
  "lifecycle.reviewing": "ожидает приёмки",
  "lifecycle.completed": "завершён",
  "lifecycle.failed": "сбой",
  "lifecycle.abandoned": "заброшен",
  "canvas.root.subtitle": "Планирование и оркестрация · {state}",
  "canvas.root.unknown": "оркестратор",
  "graphCanvas.selected": "выбран",
  "studio.readyToComplete": "Все задачи выполнены, по данным доски. «Завершить» закрывает рабочий процесс — сам по себе он не закрывается.",
  "studio.resizeLeft": "Изменить ширину колонки инспектора — перетащите или ← →; двойной клик или Enter сбрасывает",
  "studio.resizeRight": "Изменить ширину колонки плана — перетащите или ← →; двойной клик или Enter сбрасывает",
  "notify.one": "Оркестратору нужны вы",
  "notify.many": "Оркестратору нужны вы (новых элементов: {count})",
  "zoom.group": "Размер холста",
  "zoom.out": "Уменьшить",
  "zoom.in": "Увеличить",
  "zoom.fit": "Вместить",
  "zoom.fitHint": "Вместить план в колонку — не мельче читаемого; более широкий план прокручивается",
  "graphCanvas.agent": "агент {agent}",
  "worker.node.running": "выполняется {for} · пульс {beat} назад",
  "worker.node.runningStep": "выполняется {for} · {step}",
  "worker.node.claimed": "захвачено · исполнитель запускается",
  "worker.node.quiet": "нет пульса {quiet}",
  "worker.node.ended": "{outcome} · {ago} назад",
  "dry.title": "Что произойдёт? — пробный прогон",
  "dry.intro": "Показывает, что сделал бы запуск этого плана, — какие задачи появятся, в каком порядке, для кого, что решает ваш клик, где будет копиться работа и что может пойти не так, — ничего не создавая и не вызывая модель.",
  "dry.run": "Показать пробный прогон",
  "dry.rerun": "Вычислить снова",
  "dry.loading": "Вычисление…",
  "dry.failed": "Не удалось вычислить пробный прогон: {error}",
  "dry.noWrites": "Пробный прогон ничего не записывает, не создаёт задач и не вызывает модель.",
  "dry.possible": "запуск сработал бы",
  "dry.blocked": "запуск пока не сработал бы",
  "dry.blocker.paused": "рабочий процесс приостановлен",
  "dry.blocker.no_board": "не удалось определить доску Kanban",
  "dry.blocker.policy": "политика автономии отклоняет даже подтверждённый клик",
  "dry.blocker.nothing_to_create": "каждая задача уже существует или её некому выполнять",
  "dry.blocker.cards_at_once": "Достигнут лимит «Карточек одновременно»: запускайте ещё, когда одна карточка завершится",
  "dry.blocker.validator": "план не проходит проверку {code}",
  "dry.summary": "Будет создано задач Kanban: {create} (пропущено из-за отсутствия исполнителя: {skipped}) · шагов друг за другом: {steps} · одновременно до {parallel} · попыток не более {attempts}, включая автоматические повторы",
  "dry.held": "Удержано лимитом «Карточек одновременно» ({cap}): {count} — {nodes}. Запустите их снова, когда одна карточка завершится.",
  "dry.wavesHead": "Порядок",
  "dry.waveCapped": " — вместе могли бы выполняться {width}, политика допускает {atOnce} одновременно",
  "dry.criticalPath": "Самая длинная цепочка: {path}",
  "dry.agentsHead": "Кто выполнял бы работу",
  "dry.col.tasks": "задачи",
  "dry.col.provider": "провайдер",
  "dry.col.known": "известен Hermes",
  "dry.noAgents": "Ни у одной задачи пока нет исполнителя.",
  "dry.permissionsHead": "Разрешения",
  "dry.you.click": "Вашего подтверждённого клика достаточно для запуска (режим {mode}).",
  "dry.you.owed": "Даже после вашего клика всё ещё не хватает: {owed}",
  "dry.agent.may": "Агент может запускать эти задачи сам (режим {mode}).",
  "dry.agent.mayNot": "Агент не может запускать эти задачи сам (режим {mode}); их запускает человек.",
  "dry.bottlenecksHead": "Где будет копиться работа",
  "dry.bottleneck.join": "{nodes} ждёт всех предшественников ({count}) — решает самый медленный",
  "dry.bottleneck.gate": "{count} из {of} задач ждут {nodes}",
  "dry.bottleneck.parallel_cap": "{nodes}: вместе могли бы выполняться {count}, политика допускает {of} одновременно",
  "dry.bottleneck.one_assignee": "{count} из {of} задач достаются {name}",
  "dry.noBottlenecks": "Узких мест не найдено.",
  "dry.risksHead": "Что может пойти не так",
  "dry.severity.error": "блокирует",
  "dry.severity.warning": "предупреждение",
  "dry.severity.info": "примечание",
  "dry.risk.unassigned": "Для {nodes} никто не выбран и не запланирован; эти задачи будут пропущены.",
  "dry.risk.unknown_assignee": "Исполнителя {nodes} нет в списке агентов, о котором сообщает Hermes.",
  "dry.risk.paused": "Рабочий процесс приостановлен; ничего не создаётся, пока он не возобновлён.",
  "dry.risk.no_board": "Не удалось определить доску Kanban, поэтому запуск ничего не создал бы.",
  "dry.risk.agent_may_start": "В режиме {mode} агент может запускать эти задачи, не спрашивая вас.",
  "dry.risk.no_spend_cap": "Для этого рабочего процесса не задан бюджет стоимости или токенов.",
  "dry.noRisks": "Ничего, что могло бы пойти не так, не найдено.",
  "dry.spend": "Стоимость: Hermes не даёт плагину прогноза токенов или стоимости, поэтому этот предпросмотр ничего не оценивает. Каждая задача выполняется на модели, настроенной для её исполнителя.",
  "dry.budget": "Заявленный бюджет: {usd} USD.",
  "progress.none": "Плана пока нет — используйте «Спланировать и построить» или создайте его на вкладке «Граф» и свяжите здесь.",
  "progress.aria": "Прогресс проекта {percent} %",
  "progress.line": "Задач выполнено: {done} из {planned} · выполняется: {active} · в очереди: {waiting} · требуют внимания: {stuck} · не начато: {notStarted}",
  "agent.failed": "Агент планирования: передача не удалась — {detail}",
  "agent.working": "Агент планирования работает (сеанс {session})",
  "agent.waiting": "Агент планирования ждёт вас (сеанс {session})",
  "agent.idle": "Агент планирования закончил свой ход — прочитайте, что он сказал (сеанс {session})",
  "agent.closed": "Сеанс планирования {session} не активен (закрыт или шлюз перезапущен); его разговор по-прежнему сохранён",
  "agent.open": "Открыть сеанс",
  "agent.openFailed": "Не удалось открыть сеанс: {error}",
  "project.showPlan": "Показать план: {title} ({done}/{planned})",
  "plan.button": "Спланировать и построить",
  "plan.running": "Передача брифа новому сеансу агента…",
  "plan.ack": "Это открывает новый сеанс агента Hermes в этом профиле и отправляет ему бриф для «{name}». Он работает на вашей настроенной модели и может расходовать токены. Агент планирует с помощью инструментов оркестратора; может ли он также сам запускать задачи или исправлять проблемы, решает автономия проекта (вкладка «Настройки»), и политика это обеспечивает.",
  "plan.ok": "Бриф ушёл в сеанс {session}. Агент сейчас планирует: его план появится под этим проектом и на вкладке «Граф», а его вопросы — в том сеансе.",
  "plan.failed": "Планирование не началось (этап: {stage}): {error}",
  "plan.needsGoal": "сначала добавьте описание: планировщику нужно знать, что строить",
  "project.plans": "Планов: {count}",
  "project.archive": "Архивировать",
  "project.rename": "Переименовать",
  "project.restore": "Восстановить",
  "project.delete": "Удалить",
  "project.close": "Закрыть",
  "project.nameRequired": "проекту нужно название",
  "project.ack.create": "Это открывает проект в собственной базе данных этого плагина. Он содержит планы; он не создаёт задач Kanban и не затрагивает репозиторий.",
  "project.ack.archive": "Это только скрывает «{name}» из списка. Ничего не удаляется — его планы (всего: {count}) остаются точно там, где они есть.",
  "project.ack.restore": "Это возвращает «{name}» в список.",
  "project.ack.delete": "Проект «{name}» будет удалён из базы данных этого плагина вместе с его собственными настройками проекта и записями планирования. Его планы НЕ удаляются — они сохраняются и лишь отвязываются. Никакая задача Kanban, файл, сеанс Hermes или профиль агента не затрагиваются.",
  "project.ack.rename": "Это переименовывает проект «{name}» в «{to}». Меняется только его название; его планы, их ревизии и все задачи Kanban остаются точно такими, как есть.",
  "project.renameSame": "это уже название проекта",
  "project.link": "Связать план",
  "project.unlink": "Отвязать",
  "project.pickWorkflow": "план для связи",
  "project.noWorkflows": "планов пока нет — сначала создайте план на вкладке «Граф», затем добавьте его сюда",
  "project.ack.link": "Это помещает «{plan}» в «{project}». Меняется одна строка связи; план и все задачи Kanban остаются точно такими, как есть.",
  "project.ack.unlink": "Это убирает «{plan}» из «{project}». Сам план не затрагивается — удаляется только связь.",
  // ── completing a workflow ───────────────────────────────────────────────────
  "complete.noWorkflow": "рабочий процесс не выбран — завершение выполняется для каждого рабочего процесса",
  "complete.status": "статус (перечитано): {status}",
  "complete.alreadyDone": "этот рабочий процесс уже значится завершённым",
  "complete.send": "Завершить план",
  "verdict.title": "Результат верный?",
  "verdict.none": "Вердикта пока нет. План не считается проверенным, пока это не скажет человек.",
  "verdict.nowAccepted": "Принято пользователем {who} для ревизии {rev} ({at}).",
  "verdict.nowChanges": "Нужны изменения — {who}, ревизия {rev} ({at}): {note}",
  "verdict.accept": "Принять",
  "verdict.changes": "Нужны изменения",
  "verdict.note": "Что нужно изменить",
  "verdict.notePlaceholder": "Чего не хватает или что не так в результате?",
  "verdict.needNote": "Сначала укажите, что нужно изменить.",
  "verdict.ackAccept": "Это фиксирует как ваше заявление, что результат этой ревизии верен. Собственной проверки не выполняется.",
  "verdict.ackChanges": "Это фиксирует как ваше заявление, что результату нужны описанные вами изменения. Ничего не перезапускается.",
  "report.title": "Итоговый отчёт",
  "report.goal": "Цель: {goal}",
  "report.done": "выполнено шагов: {done}/{total}",
  "report.recoveries": "восстановлений: {count}",
  "report.open": "открытых элементов: {count}",
  "report.noVerdict": "вердикта нет",
  "report.accepted": "принято человеком",
  "report.changes": "нужны изменения",
  "report.step": "Шаг",
  "report.bot": "Бот",
  "report.state": "Состояние",
  "report.took": "Длительность",
  "report.card": "Карточка",
  "report.note": "Комментарий к вердикту: {note}",
  "report.basis": "Составлено по записям плагина и одному чтению доски; результаты исполнителей — в их карточках.",
  "complete.ack": "Это отмечает «{name}» завершённым в собственной колонке статуса этого плагина. Источником правды о работе остаётся Kanban: каждая привязанная карточка, которая по последнему чтению доски ещё не завершена, указывается как пробел, а не скрывается.",
  // ── read states, call outcomes, option labels ───────────────────────────────
  "read.reading": "{label}: чтение…",
  "read.failed": "{label}: ошибка чтения — {error}",
  "readState.workflowDetail": "Сведения о рабочем процессе",
  "readState.agentRegistry": "Реестр агентов",
  "readState.board": "Доска",
  "readState.inspector": "Инспектор",
  "readState.attention": "Список внимания",
  "gaps.title": "Чего это чтение сказать не может",
  "gaps.more": "… ещё {count}",
  "gaps.none": "Это чтение не сообщило о пробелах.",
  "call.theRequest": "Запрос",
  "call.sent": "{label}: отправлено, ожидание ответа…",
  "call.notSatisfied": "Этот вызов не выполнил:",
  "call.notCreated": "Не создано:",
  "call.written": "записано",
  "call.refused": "отклонено",
  "call.modePolicy": "{action} · режим говорит {verdict} — {reason}",
  "call.allowed": "разрешено",
  "call.notAllowed": "не разрешено",
  "agents.runElsewherePresent": "интерфейс есть (поведение не измерено)",
  "badge.readAt": "прочитано {at}",
  "graph.selectHead": "Выберите рабочий процесс выше, чтобы прочитать его головную ревизию.",
  "agents.noneRead": "Не удалось прочитать ни одного агента. Пробелы ниже — это весь ответ.",
  "board.returned": "{returned} из {total}",
  "board.noTasks": "нет задач",
  "board.noRows": "На этой доске нет строк задач. Тексты и результаты задач этот плагин никогда не читает, поэтому они не могут здесь появиться.",
  "board.readAt": "прочитано {at}",
  "board.reread": "Перечитать доску",
  "graph.noBoundTasks": "нет привязанных задач",
  "graph.boardUnknown": "доска неизвестна (см. пробелы)",
  "graph.boardMissing": "Нет на доске: {missing} из {bound} карточек",
  "graph.boardCards": "доска: выполнено {done} из {total} · выполняется: {running} · заблокировано: {blocked}",
  "graph.notReadable": "Граф не читается: {error}",
  "graph.noNodes": "В этой ревизии нет узлов.",
  "inspector.selectWorkflow": "Выберите рабочий процесс, чтобы осмотреть его узлы.",
  "option.current": "текущий",
  "option.select": "выбрать…",
  "option.noAssignee": "нет доступных вариантов исполнителя",
  "option.selectAssignee": "выберите исполнителя…",
  "option.noReviewer": "нет доступных вариантов ревьюера",
  "option.leaveOwner": "— оставить текущего владельца —",
  "option.noBoundParent": "в этой ревизии нет привязанной родительской задачи",
  "option.selectParent": "выберите родителя…",
  "host.callFailed": "Вызов хоста не завершился (сокет шлюза: {gateway}).",
  "host.noStoredSessions": "Хост не вернул сохранённых сеансов.",
  "sessions.logFailed": "Не удалось прочитать журнал сеансов — {error}",
  "sessions.noneLive": "В этом процессе шлюза нет активных сеансов (сокет шлюза: {gateway}).",
  "sessions.notIdle": "Не простаивают: {count}",
  "sessions.push": "push: sessions.changed ×{count}",
  "sessions.rereadHost": "Перечитать сеансы хоста",
  "sessions.rereadLog": "Перечитать журнал",
  "inspector.reread": "Перечитать инспектор",
  "graph.rereadRevision": "Перечитать ревизию",
  "agents.rereadRegistry": "Перечитать реестр",
  "attention.reread": "Перечитать",
  "attention.totals": "открытых {open} · решённых {resolved} · отклонённых {dismissed}",
  "attention.readUnknown": "время чтения доски неизвестно",
  "attention.none": "В этом чтении нет элементов внимания для {workflow}. Это ответ бэкенда, а не пустое значение по умолчанию: таблица была запрошена, и ничего не совпало.",
  "attention.noneFiltered": "В этом чтении нет элементов внимания ({filter}) для {workflow}. Это ответ бэкенда, а не пустое значение по умолчанию: таблица была запрошена, и ничего не совпало.",
  "attention.anyWorkflow": "любой рабочий процесс",
  // ── settings tab ────────────────────────────────────────────────────────────
  "tab.settings": "Настройки",
  "tab.projects": "Проекты",
  "studio.root": "Оркестратор",
  "studio.none": "Рабочий процесс не выбран — выберите его на панели «Рабочий процесс» или создайте проект и дайте его спланировать.",
  "noPlan.noProject.title": "Проектов пока нет",
  "noPlan.noProject.body": "Создайте проект и опишите, что нужно построить; его план появится здесь.",
  "noPlan.noPlan.title": "Пока нет проекта с планом",
  "noPlan.noPlan.body": "Откройте проект на вкладке «Проекты» и нажмите «Спланировать и построить»; его план появится здесь.",
  "noPlan.withoutProject": "Планы без проекта: {count}. Они сохранены, но здесь не показываются; их показывает экспертный вид, а на вкладке «Проекты» план можно связать с проектом.",
  "studio.rev": "ревизия {rev}",
  "studio.board": "доска {board}",
  "studio.noBoard": "доска не закреплена",
  "metric.progress.label": "Подтверждённый прогресс",
  "metric.progress.basis": "только завершённые задачи, по данным доски",
  "metric.progress.none": "работа ещё не запланирована",
  "metric.tasks.label": "Задачи",
  "metric.tasks.detail": "выполняется: {active} · ожидает: {waiting} · застряло: {stuck}",
  "metric.workers.label": "Агенты за работой",
  "metric.workers.detail": "карточки, выполняющиеся прямо сейчас, по данным доски",
  "metric.eta.label": "Оставшееся время",
  "metric.eta.value": "неизвестно",
  "metric.eta.detail": "Hermes не сообщает время выполнения, поэтому ничего не оценивается",
  "panel.plan.title": "План проекта",
  "panel.plan.empty": "В выбранном плане пока нет узлов-задач.",
  "panel.plan.count": "Выполнено: {done} из {planned}",
  "panel.plan.revision": "Ревизия {rev} · выполнено шагов: {done}/{total}",
  "panel.plan.unphased": "Другие шаги",
  "progress.title": "Хронология",
  "progress.span": "с {from}",
  "progress.noTimes": "Ещё ничего не запускалось, поэтому времени нет. Прогноз не строится.",
  "progress.open": "ещё в работе — полоса заканчивается сейчас",
  "progress.closed": "завершено, по данным доски",
  "progress.now": "сейчас",
  "progress.next": "Следующее действие",
  "progress.toAttention": "Ответить",
  "progress.toStep": "Показать",
  "next.answer": "Ответить: {problem} ({step})",
  "next.accept": "Все шаги выполнены: проверьте результат и примите его или запросите изменения.",
  "next.paused": "План приостановлен: ничего нового не начнётся, пока вы его не возобновите.",
  "next.start": "Можно начать: {step} ({agent}) и ещё {more}",
  "next.running": "Выполняется: {step} ({agent}) и ещё {more}",
  "next.startOne": "Можно начать: {step} ({agent})",
  "next.runningOne": "Выполняется: {step} ({agent})",
  "next.nothing": "Сейчас ничего не требует вашего внимания.",
  "next.completed": "План завершён.",
  "next.abandoned": "План заброшен.",
  "panel.order.title": "Порядок",
  "panel.order.note": "Порядок, который допускают зависимости плана, — не ось времени: Hermes не сообщает время выполнения.",
  "panel.order.wave": "Волна {n}",
  "panel.activity": "Активность",
  "activity.all": "Все",
  "activity.selected": "Выбранный узел",
  "row.worker": "исполнитель",
  "worker.trail.now": "сейчас: {name}",
  "worker.trail.recent": "недавно: {list}",
  "worker.trail.none": "вызовов инструментов пока нет",
  "worker.trail.unreadable": "живой след не читается: {error}",
  "worker.trail.basis": "Только названия инструментов — читаются каждые 3 с, только для чтения, из собственного хранилища сеансов профиля исполнителя, пока этот узел выбран и его попытка выполняется; никогда не аргументы, результаты или текст",
  "worker.badge.running": "выполняется",
  "worker.badge.claimed": "ожидает",
  "worker.badge.quiet": "молчит",
  "worker.badge.ended": "завершено",
  "worker.running": "попытка {attempt} на {profile} уже {for} · пульс {beat} назад",
  "worker.claimed": "попытка {attempt} захвачена {for} назад · её сеанс исполнителя ещё не начался",
  "worker.quiet": "попытка {attempt} на {profile} · нет пульса {quiet}",
  "worker.ended": "попытка {attempt}: {outcome} · {ago} назад",
  "worker.open": "Открыть сеанс",
  "worker.openHint": "Открыть сеанс исполнителя в профиле «{profile}» (только чтение, пока вы в нём не напишете)",
  "inspector.nodes": "Узлов: {count}",
  "inspector.node": "Шаг",
  "scope.orchestrator": "оркестратор: {profile}",
  "scope.orchestratorHint": "Все чтения, записи и сеансы планирования этой вкладки идут к этому боту, чей бы чат ни был в фокусе. Изменить это можно в Настройки ▸ Плагины ▸ Orchestrator.",
  "scope.follows": "следует за чатом в фокусе: {profile}",
  "choice.title": "Бот-оркестратор",
  "choice.intro": "Один бот — оркестратор: он хранит проекты и планы, проводит планирование и держит управление. Вкладка «Оркестратор» работает из чата любого бота и всегда обращается к этому. Все остальные боты остаются исполнителями на общей доске Kanban в Hermes.",
  "choice.currentIs": "Оркестратор — «{profile}».",
  "choice.none": "Оркестратор пока не выбран: вкладка следует за ботом, чей чат в фокусе.",
  "choice.checking": "проверка…",
  "choice.ready": "готов · v{version}",
  "choice.missing": "не настроен",
  "choice.error": "недоступен",
  "choice.use": "Сделать оркестратором",
  "choice.installIn": "Чтобы настроить его в «{profile}», выполните это в папке плагина, затем один раз перезапустите шлюз:",
  "choice.recheck": "Проверить снова",
  "choice.row": "Оркестратор",
  "choice.placeholder": "Выберите бота…",
  "choice.noneReady": "Оркестратор ещё не установлен ни в одном боте; установите его в одном из них ниже.",
  "choice.setupOther": "Установить в другом боте",
  "choice.setupPick": "Бот для установки",
  "choice.ask.title": "Сделать «{profile}» оркестратором?",
  "choice.ask.body": "Проекты и планы в «{from}» остаются там. Теперь вкладка «Оркестратор» показывает и меняет проекты и планы в «{to}».",
  "choice.clear": "Вместо этого следовать за чатом в фокусе",
  "choice.open": "Выбрать бота-оркестратора",
  "choice.noRoutes": "Этот Hermes Desktop не может перечислить своих ботов для плагина, поэтому вкладка следует за чатом в фокусе.",
  "notHere.chosenTitle": "Бот-оркестратор «{profile}» не настроен",
  "notHere.chosenBody": "Вы выбрали «{profile}» оркестратором, но бэкенд оркестратора там не отвечает (не установлен, не включён или старее этой вкладки). Вместо него ничего не читается из других ботов и не записывается в них.",
  "notHere.chooseOther": "Или выберите оркестратором другого бота:",
  "notHere.choose": "Или выберите одного бота оркестратором для всех — тогда эта вкладка работает из любого чата:",
  "studio.pickWorkflow": "Рабочий процесс",
  "studio.noWorkflows": "рабочих процессов пока нет",
  "action.dryRun": "Пробный прогон",
  "action.newWorkflow": "Новый рабочий процесс",
  "action.needsWorkflow": "Сначала создайте или выберите рабочий процесс",
  "action.policy": "Автономия",
  "action.autonomy": "автономия {mode}",
  "action.complete": "Завершить",
  "action.pause": "Приостановить",
  "action.resume": "Возобновить",
  "canvas.meta": "доска {board} · привязано карточек: {bindings} · хеш ревизии {hash}…",
  "bucket.done": "выполнено",
  "bucket.active": "выполняется",
  "bucket.waiting": "ожидает",
  "bucket.stuck": "застряло",
  "bucket.not_started": "не начато",
  "settings.title": "Настройки оркестратора",
  "settings.intro": "Они определяют, что оркестратор может делать сам. Они применяются только к проектам оркестратора — обычные чаты Hermes, ваша конфигурация Hermes и другие плагины не затрагиваются. Язык интерфейса следует за Hermes Desktop.",
  "settings.scope.label": "Применяется к",
  "settings.scope.global": "Все проекты (глобальное значение по умолчанию)",
  "settings.scope.project": "Проект: {name}",
  "settings.source.default": "встроенное значение по умолчанию",
  "settings.source.global": "глобальное значение",
  "settings.source.project": "только этот проект",
  "settings.on": "вкл.",
  "settings.off": "выкл.",
  "settings.empty": "(пусто)",
  "settings.change": "Изменить",
  "settings.reset": "Сбросить на {fallback}",
  "settings.send": "Сохранить",
  "settings.saved": "Сохранено.",
  "settings.now": "Сейчас: {value}",
  "settings.ask.title": "Изменить «{label}»?",
  "settings.ask.resetTitle": "Сбросить «{label}»?",
  "settings.bots.title": "Боты и их роли",
  "settings.bots.summary": "Все боты Hermes, найденные автоматически. Переключатель решает, может ли оркестратор давать боту работу; строка говорит, для чего он нужен, и планировщик распределяет работу по ней. Пустая строка: бот всё равно используется, просто без роли.",
  "settings.bots.roleLabel": "Для чего нужен {name}",
  "settings.bots.rolePlaceholder": "Для чего этот бот? например, проверяет код",
  "settings.bots.isDefault": "(по умолчанию)",
  "settings.bots.lastOn": "Хотя бы один бот должен получать работу.",
  "settings.bots.ask.on": "Давать работу «{name}»?",
  "settings.bots.ask.off": "Больше не давать работу «{name}»?",
  "settings.bots.ack.on": "Для {scope} оркестратор теперь может давать работу «{name}».",
  "settings.bots.ack.off": "Для {scope} оркестратор больше не даёт новой работы «{name}»: план, который его называет, отклоняется, и новые карточки ему не назначаются. Карточки, которые у него уже есть, продолжают выполняться.",
  "settings.bots.ask.roles": "Сохранить роли?",
  "settings.bots.ack.roles": "Для {scope}: {changes}. Начиная со следующего плана планировщик распределяет работу по этим ролям.",
  "settings.bots.change.set": "{name} → «{role}»",
  "settings.bots.change.clear": "{name} → без роли",
  "settings.bots.source": "«{label}»: {source}",
  "settings.unchanged": "это уже действующее значение",
  "settings.tooLong": "не более {max} символов",
  "settings.ack.set": "Это меняет «{label}» для {scope} с «{from}» на «{to}». Это меняет то, что оркестратор может делать, не спрашивая вас снова, только в проектах оркестратора.",
  "settings.ack.reset": "Это удаляет сохранённое значение «{label}» для {scope}; после этого используется {fallback}.",
  "settings.key.default_autonomy.label": "Автономия для новых планов",
  "settings.key.default_autonomy.summary": "Вручную: агент составляет план, запуск задач требует вашего клика. С помощью: он может запускать задачи и сообщает, чтобы вы могли наложить вето. Автономно: он действует в пределах ограничений политики.",
  "settings.key.auto_plan_on_create.label": "Планировать автоматически при создании проекта",
  "settings.key.auto_plan_on_create.summary": "Запускает агента планирования, как только появляется проект с описанием. По умолчанию выключено, поскольку запускает сеанс агента Hermes на вашей настроенной модели, что может расходовать токены.",
  "settings.key.agent_roles.label": "Для чего каждый бот",
  "settings.key.agent_roles.summary": "Одна строка на бота: «бот: роль». Планировщик читает это, распределяет работу соответственно и назначает ревью другому боту, а не тому, чью работу оно проверяет. Бот без строки всё равно может использоваться.",
  "settings.key.quiet_hours.label": "Тихие часы для уведомлений на рабочем столе",
  "settings.key.quiet_hours.summary": "Ежедневный интервал, например 22:00-07:00 (по времени вашего компьютера), без уведомлений оркестратора на рабочем столе. То, что появится за это время, объявляется один раз, когда интервал закончится. Пусто: нет. На «Требует внимания» это не влияет.",
  "settings.key.planner_instructions.label": "Дополнительные инструкции для планировщика",
  "settings.key.planner_instructions.summary": "Добавляются к каждому брифу планирования: соглашения, предпочтительные инструменты, чего избегать. Это указания для планировщика, а не отмена правил безопасности.",
  "settings.choice.manual": "Вручную",
  "settings.choice.assisted": "С помощью",
  "settings.choice.autonomous": "Автономно",
  // ── errors ──────────────────────────────────────────────────────────────────
  "error.noSession": "Хост ещё не открыл сеанс, поэтому это чтение не может выполниться.",
  "error.rpcMissing": "Эта версия хоста не предоставляет вызов, который нужен этому действию."
};

// src/locales/zh.ts
var zh = {
  // ── header ──────────────────────────────────────────────────────────────────
  "pane.title": "Hermes 可视化编排器",
  "pane.subtitle": "基于 Hermes 看板的工作流、实时状态与“需要处理”。",
  "pane.reload": "重新加载",
  "advisor.title": "顾问",
  "advisor.what": "顾问会重新读取看板，为它发现的每个问题打开一个“需要处理”项，并且仅在计划允许自动重试的地方，重试 Hermes 因多次失败而停止的步骤。它从不创建、编辑或重新分配任务，也不需要任何模型。",
  "advisor.last": "上次检查 {time}（{trigger}）：{findings} 个发现，{opened} 个新项，重试了 {performed} 个步骤，{held} 个留给你决定。",
  "advisor.never": "顾问尚未检查，因此这里没有任何内容表明计划是健康的。",
  "advisor.trigger.cron": "定时",
  "advisor.trigger.person": "由你",
  "advisor.budget": "此计划的自动恢复：{used} / {cap} · 模式 {mode}",
  "advisor.run": "立即检查",
  "advisor.runHint": "立即运行一次顾问",
  "advisor.runAck": "这会立即重新读取此计划的看板，为发现的问题打开“需要处理”项，并在计划允许自动重试的地方重试已停止的步骤。",
  "advisor.runAckAll": "这会立即重新读取每个计划的看板，为发现的问题打开“需要处理”项，并在其计划允许自动重试的地方重试已停止的步骤。",
  "advisor.recovered": "{node}：已重试 — {reason}",
  "advisor.held": "{node}：留给你决定 — {reason}",
  "advisor.job.button": "定时运行",
  "advisor.job.hint": "让 Hermes 定时运行此检查",
  "advisor.job.what": "Hermes 可以将同样的检查作为任务 {name}（{schedule}）定时运行。每次运行都是一次智能体回合，因此会使用你的模型。在你开启之前它保持关闭；你可以在 Hermes 的“例行任务”中将其删除。",
  "advisor.job.unavailable": "此 Hermes 不为插件提供安排任务的方式：{detail}",
  "advisor.job.ack": "这会在 Hermes 中创建定时任务 {name}（{schedule}，每次一个智能体回合）。",
  "action.pauseFinished": "此计划已是 {status}：其中已没有可暂停的内容",
  "direction.label": "流向 {arrow}",
  "direction.toRight": "计划从上到下排列 — 改为从左到右显示",
  "direction.toDown": "计划从左到右排列 — 改为从上到下显示",
  "retry.what": "卡片 {task} 多次失败后，Hermes 已停止重试。再次尝试会重置其失败计数，调度器会重新给它尝试机会。",
  "retry.ack": "这会解除卡片 {task} 的阻塞，使步骤 {node} 再次被尝试；这会计入此计划的恢复预算。",
  "replay.boardGap": "无法读取看板的尝试记录（{gap}）；此处仅显示本插件的日志。",
  "view.col.started": "开始于",
  "view.col.duration": "耗时",
  "view.stillRunning": "仍在运行",
  "view.timesBasis": "“开始于”和“耗时”来自看板：从卡片首次被认领到完成，包括重试。没有卡片的步骤则没有这些数据。",
  "backup.button": "立即备份",
  "backup.hint": "立即将插件的数据库复制到其备份文件夹",
  "backup.ack": "这会将插件的数据库复制到 {dir} 下的 backups/ 中；保留最新的五份副本。恢复方法是在网关停止时复制文件（见 README）。",
  "view.group": "计划显示为",
  "view.graph": "图",
  "view.list": "列表",
  "view.count": "{n} 个{state}",
  "view.noWork": "此计划中没有工作步骤。",
  "view.notStarted": "未开始",
  "view.unassigned": "未分配",
  "view.col.step": "步骤",
  "view.col.kind": "类型",
  "view.col.bot": "机器人",
  "view.col.state": "状态",
  "view.col.card": "卡片",
  "action.template": "另存为模板",
  "template.saveHint": "将此计划的图保存为新工作流的模板",
  "template.saveWhat": "将当前修订版的图（不含卡片、自主度和项目）作为文件保存在插件的数据文件夹中。",
  "template.name": "模板名称",
  "template.description": "用途（可选）",
  "template.nameRequired": "请先为模板命名",
  "template.ack.save": "这会将计划的图保存为模板“{name}”（插件数据文件夹中的一个文件）。",
  "template.pick": "从模板开始",
  "template.none": "— 无：自己编写图 —",
  "template.builtin": "{name}（内置）",
  "template.noDescription": "无描述。",
  "template.delete": "删除此模板",
  "template.ack.delete": "模板“{name}”将被永久删除。基于它创建的计划保持不变。",
  "first.title": "入门步骤",
  "first.count": "已就绪 {done} / {of}",
  "first.intro": "编排器在规划和构建之前需要的条件 — 从此机器人读取，无需重复填写。箭头标出下一步。",
  "first.allDone": "一切就绪。在上方选择一个计划，或创建项目并让它被规划。",
  "first.kind.recommended": "推荐",
  "first.kind.optional": "可选",
  "first.backend.title": "编排器后端有响应",
  "first.backend.done": "此机器人运行后端；读写都发往这里。",
  "first.backend.open": "从此处无法访问。请将插件安装到此机器人（见 README），并重启其网关一次。",
  "first.backend.unknown": "—",
  "first.bot.title": "一个机器人担任编排器",
  "first.bot.done": "已选择：此标签页在每个对话中都与该机器人通信。",
  "first.bot.open": "未选择：此标签页跟随当前聚焦的对话所属的机器人。请在“设置”中选择一个。",
  "first.bot.unknown": "后端响应后即可判断。",
  "first.bot.go": "选择机器人",
  "first.board.title": "存在一个 Kanban 看板",
  "first.board.done": "Hermes 报告了一个可以承接工作的看板。",
  "first.board.open": "尚无看板：运行一次 hermes kanban init（或 hermes kanban boards create <name>）。",
  "first.board.unknown": "后端响应后即可判断。",
  "first.agents.title": "能完成工作的机器人",
  "first.agents.done": "Hermes 报告了可分配任务的机器人。",
  "first.agents.open": "未报告任何机器人：使用 hermes profile create <name> 创建一个。",
  "first.agents.unknown": "后端响应后即可判断。",
  "first.autonomy.title": "它可以自行做多少",
  "first.autonomy.done": "由你在“设置”中设定。",
  "first.autonomy.open": "仍是内置的“手动”：每次启动都需要你点击。如需更多，请在“设置”中更改。",
  "first.autonomy.unknown": "后端响应后即可判断。",
  "first.autonomy.go": "打开设置",
  "first.project.title": "你的第一个项目",
  "first.project.done": "已存在项目。",
  "first.project.open": "为它命名，并用一两句话描述要构建的内容。",
  "first.project.unknown": "后端响应后即可判断。",
  "first.project.go": "创建项目",
  "first.plan.title": "为它制定计划",
  "first.plan.done": "已存在计划 — 在上方选择它以查看并启动。",
  "first.plan.open": "在项目上点击“规划并构建”，或在创建项目之前于“设置”中开启“自动规划”。",
  "first.plan.unknown": "后端响应后即可判断。",
  "first.plan.go": "前往项目",
  "replay.start": "回放",
  "replay.stop": "实时视图",
  "replay.hint": "按事件日志的记录逐步查看节点状态 — 不会重新执行任何内容",
  "replay.loading": "正在读取此计划的事件日志 …",
  "replay.failed": "无法读取事件日志：{error}",
  "replay.empty": "尚无任何记录显示此计划的步骤发生变化 — 本插件的日志和看板中都没有。",
  "replay.back": "后退一步",
  "replay.forward": "前进一步",
  "replay.play": "播放",
  "replay.pause": "暂停",
  "replay.scrubber": "在计划历史中的位置",
  "replay.step": "第 {n} 步，共 {of} 步 · {time} · {type} → {node}：{state}",
  "replay.note": "回看已记录的内容 — 本插件的日志及看板保留的每次尝试（board.attempt.*）；不会重新执行任何内容，也不会补全未记录的内容。",
  "revisions.button": "修订 {n} ▾",
  "revisions.hint": "计划的修订版：每次保存的原因、改动内容，以及涉及哪些现有卡片",
  "revisions.title": "此计划的修订版（{total}）",
  "revisions.rev": "修订版 {n}",
  "revisions.nodes": "节点",
  "revisions.first": "第一个修订版：计划首次保存时的样子。",
  "revisions.same": "节点和边与上一个修订版相同。",
  "revisions.added": "+{count}（{names}）",
  "revisions.removed": "−{count}（{names}）",
  "revisions.changed": "已更改：{name}（{fields}）",
  "revisions.edges": "边 +{added} / −{removed}",
  "revisions.impact": "涉及已有卡片的节点：{list}。修订版从不更改卡片 — 卡片保持创建时的样子。",
  "zoom.fullscreen": "全屏",
  "zoom.fullscreenExit": "退出全屏",
  "zoom.fullscreenHint": "在整个屏幕上只显示计划（按 Esc 退出）",
  "zoom.fullscreenExitHint": "返回工作室（按 Esc 效果相同）",
  "zoom.fullscreenUnavailable": "此窗口不允许全屏",
  "zoom.fullscreenFailed": "全屏被拒绝：{error}",
  "minimap.label": "整个计划的概览；框内为当前可见部分",
  "minimap.hint": "点击以将计划的该部分移入视图",
  "settings.key.allowed_agents.label": "允许的智能体",
  "settings.key.allowed_agents.summary": "编排器可以把工作交给 Hermes 的哪些机器人。全部不勾选：Hermes 的所有机器人。凡是工作获得负责人之处 — 已保存的计划、智能体选择、每张新卡片 — 都会在服务器端检查，并写入规划者的简报。",
  "settings.agents.all": "所有机器人",
  "settings.agents.one": "允许 {name}",
  "settings.agents.unknown": "不在 Hermes 当前报告的机器人中",
  "settings.agents.noneRead": "当前无法读取机器人列表；保留现有选择。",
  "diag.title": "诊断",
  "diag.save": "保存诊断信息",
  "diag.saveHint": "保存支持文件：版本、大小、探测结果和最近的问题 — 不含计划、提示词或密钥",
  "diag.loading": "正在读取诊断信息 …",
  "diag.what": "支持案例所需的信息，从此机器人读取：版本、数据量、每项能力探测，以及事件日志记录的最近问题。",
  "diag.versions": "{plugin} · 架构 {schema} · Hermes {hermes}",
  "diag.size": "{mb} MB，位于 {dir}",
  "diag.probes": "探测：{ok} 项正常，{other} 项异常",
  "diag.noProblems": "最近 2000 条事件中没有问题。",
  "diag.noBackups": "尚无备份 — 更新更改数据库时会创建一份，也可以现在点击“立即备份”。",
  "diag.backups": "保留了 {count} 份备份（迁移前及按需创建），最新的：{newest}（位于数据库旁的 backups/ 中）。",
  "diag.problems": "最近 2000 条事件中有 {count} 个问题 — 最新的：",
  "diag.saved": "已提供为 {file}。",
  "diag.note": "文件中不包含：计划、提示词、任务正文、评论、负载、票据和密钥；你的主目录写作 ~。问题原因可能会以标题提及某个计划或卡片 — 分享文件前请先阅读。",
  "emergency.button": "紧急停止",
  "emergency.resumeButton": "停止后恢复",
  "emergency.hint": "一次暂停所有未结束的计划 — 仅限我们的后续步骤；Hermes 仍会调度已就绪的内容",
  "emergency.title": "紧急停止",
  "emergency.scope": "这会让编排器同时停止为所有未结束的计划创建或更改 Kanban 工作。它不会阻止 Hermes 的调度器启动已就绪的卡片，正在运行的 worker 会完成当前轮次 — 若要立即停止某个 worker，请从节点检查器打开其会话并在那里停止。",
  "emergency.ack.stop": "这会立即暂停全部 {count} 个未结束的计划。已就绪的卡片和正在运行的 worker 不会因此停止。",
  "emergency.ack.resume": "这会恢复被紧急停止暂停的 {count} 个计划，各自回到原来的状态；你自己暂停的计划保持暂停。",
  // ── tabs ────────────────────────────────────────────────────────────────────
  "tab.graph": "工作流",
  "tab.board": "看板与导入",
  "tab.agents": "智能体",
  "tab.sessions": "会话",
  "tab.attention": "需要处理（{count}）",
  // ── backend / channel badges ────────────────────────────────────────────────
  "badge.backend.ok": "后端可访问",
  "badge.backend.unreachable": "后端不可访问",
  "badge.backend.mismatch": "面板/后端版本不匹配",
  "badge.live": "实时",
  "badge.stale": "已过时",
  "badge.pending": "尚未读取",
  "badge.plain": "已读取",
  // ── graph pane ──────────────────────────────────────────────────────────────
  "graph.workflows": "工作流",
  "graph.graph": "图",
  "graph.events": "实时事件日志",
  "graph.noWorkflow": "尚无工作流 — 必须先创建计划才能绘制图。",
  "graph.selectWorkflow": "选择工作流",
  // ── node inspector ──────────────────────────────────────────────────────────
  "inspector.title": "节点检查器",
  "step.attempt": "第 {n} 次尝试",
  "step.assignment": "分配",
  "step.agent": "机器人：{agent}",
  "step.ranAs": "本次尝试以 {profile} 运行",
  "step.why": "为什么是这个机器人？",
  "why.none": "此步骤尚未分配给任何人。",
  "why.fromPlan": "计划为此步骤指定了这个机器人。",
  "why.chosenByPerson": "由 {who} 为修订 {rev} 选择。",
  "why.chosenByAgent": "由智能体 {who} 为修订 {rev} 选择。",
  "why.role": "其角色：{role}",
  "why.noRole": "未为其记录角色（设置 ▸ 每个机器人的用途）。",
  "why.allowed": "它在允许列表中。",
  "why.notAllowed": "它不在允许列表中（{list}）：不会为其创建卡片。",
  "step.purpose": "此步骤的用途",
  "step.result": "应产出：{result}",
  "step.activity": "实时活动",
  "step.callNow": "{name} …（运行中）",
  "step.noLiveCalls": "目前没有工作者在调用工具（上次运行：{status}）。",
  "step.noRunYet": "卡片已存在；尚无工作者接手。",
  "step.noCard": "尚无卡片：此步骤尚未开始。",
  "step.openLive": "打开实时会话",
  "step.openNoSession": "看板尚未列出此步骤的工作者会话。",
  "step.instruct": "发送指令",
  "step.instructHint": "在此步骤的卡片上写评论；其工作者会读取",
  "step.instructNoCard": "步骤开始前没有可写入的卡片。",
  "step.instructPlaceholder": "工作者应做什么或了解什么？",
  "step.instructEmpty": "请先写下指令。",
  "step.instructAck": "你的文字将作为评论添加到卡片 {task}，{agent} 会在下一轮读取；不会停止或重新启动该步骤。",
  "step.details": "技术细节",
  "inspector.noNode": "未选择节点。点击图中的节点以查看其正在做什么。",
  "inspector.assignee": "负责人",
  "inspector.status": "状态",
  "inspector.lease": "租约",
  "inspector.dependencies": "依赖",
  "inspector.nextStep": "下一步",
  // ── board pane ──────────────────────────────────────────────────────────────
  "board.title": "Kanban 看板（只读）",
  "board.importPreview": "导入预览",
  "board.empty": "此主机上没有可读取的 Kanban 看板。",
  // ── agents pane ─────────────────────────────────────────────────────────────
  "agents.title": "智能体注册表",
  "agents.count": "{count} 个智能体",
  "agents.empty": "尚未为此编排器配置任何智能体。",
  // ── sessions ────────────────────────────────────────────────────────────────
  "sessions.live": "实时会话 — 主机 session.active_list",
  "sessions.stored": "已存储的会话 — 主机 session.list",
  "sessions.seen": "在我们自己的日志中见到的会话",
  "sessions.rows": "{count} 行",
  "sessions.empty": "尚未观察到任何会话。",
  // ── attention ───────────────────────────────────────────────────────────────
  "attention.title": "需要处理",
  "attention.empty": "目前没有需要人工处理的事项。",
  "attention.open": "未处理",
  "attention.resolved": "已解决",
  "attention.reply": "回复",
  "attention.sendReply": "发送回复",
  "attention.limits": "此列表无法说明的内容",
  // ── controls ────────────────────────────────────────────────────────────────
  "control.pause": "暂停",
  "control.resume": "恢复",
  "control.paused": "已暂停",
  "control.running": "运行中",
  "control.ack": "我已阅读此操作的作用",
  "control.cancel": "取消",
  "control.noWorkflow": "未选择工作流 — 暂停按工作流进行。",
  // ── generic states ──────────────────────────────────────────────────────────
  "state.loading": "加载中…",
  "state.empty": "无内容可显示。",
  "state.error": "读取失败 — {error}",
  "state.noSelection": "未选择任何内容。",
  "state.retry": "重试",
  // ── host state card ─────────────────────────────────────────────────────────
  "host.title": "环境",
  "host.viewport": "窗口",
  "host.statusbar": "状态栏",
  // ── autonomy control ────────────────────────────────────────────────────────
  "policy.title": "自主度",
  "policy.current": "生效的自主度（重新读取）：{mode}",
  "policy.noWorkflow": "未选择工作流 — 自主度按工作流设置",
  "policy.noChange": "请先更改模式或某个限制；发送当前已生效的设置只会写入一条审计记录",
  "policy.send": "应用",
  "policy.ack": "这会更改 {plugin} 无需再次询问你即可执行的操作范围：从“{from}”改为“{to}”。它无法授予 Hermes 本身不给予的权限，也绝不允许智能体提升自己的自主度。",
  "policy.mode.manual": "手动 — 每一步前都询问",
  "policy.mode.assisted": "辅助 — 先执行，再报告以便我否决",
  "policy.mode.autonomous": "自主 — 在上述限制内执行",
  "policy.mode.unattended": "无人值守 — 仅定时顾问，不做编辑",
  "policy.mode.short.manual": "手动",
  "policy.mode.short.assisted": "辅助",
  "policy.mode.short.autonomous": "自主",
  "policy.mode.short.unattended": "无人值守",
  "limit.max_parallel_tasks.label": "同时卡片数",
  "limit.max_parallel_tasks.hint": "计划中可同时运行的卡片数；启动时不会创建更多",
  "limit.max_agents.label": "同时机器人数",
  "limit.max_agents.hint": "可同时处理此计划的机器人数",
  "limit.max_fan_out.label": "每次分支的数量",
  "limit.max_fan_out.hint": "一次分支可并行启动的步骤数",
  "limit.max_nodes.label": "计划中的步骤数",
  "limit.max_nodes.hint": "此工作流可容纳的最大计划",
  "limit.max_automatic_retries.label": "每步自动重试次数",
  "limit.max_automatic_retries.hint": "步骤自身许可的上限；0 表示无人确认不重试",
  "limit.max_automatic_recoveries_per_workflow.label": "每个计划的自动恢复次数",
  "limit.max_automatic_recoveries_per_workflow.hint": "超过后，后续问题都进入“需要处理”",
  "limit.blocked_attention_window_s.label": "阻塞多少秒后生成事项",
  "limit.blocked_attention_window_s.hint": "卡片阻塞多久后成为“需要处理”事项",
  "policy.limitInvalid": "仅限范围内的整数：{limits}",
  "policy.ackLimits": "同时更改：{limits}。",
  "head.mode": "模式：{mode}",
  "head.attention": "{count} 项需要处理",
  "head.attentionOne": "1 项需要处理",
  "head.attentionHint": "打开此计划的“需要处理”",
  // ── create a workflow ───────────────────────────────────────────────────────
  "create.new": "新建工作流",
  "create.cancel": "取消",
  "create.key": "键（唯一，用于再次找到此工作流）",
  "create.title": "标题（可选）",
  "create.graph": "以 JSON 表示的计划 — 节点和边",
  "create.noKey": "必须填写键：它是再次找到此工作流的方式",
  "create.send": "保存计划",
  "create.ack": "这会在本插件自己的数据库中保存一个计划。它不会创建 Kanban 任务、不会启动智能体，也不会触及任何仓库 — 创建任务是单独的、需单独确认的步骤。",
  "create.invalid": "计划未发送：{error}",
  "create.none": "本插件自己的数据库中尚无工作流。这里没有任何伪造内容：在保存修订版之前，图、检查器和验证报告都保持为空。",
  "create.close": "关闭",
  // ── import a board ──────────────────────────────────────────────────────────
  "import.send": "将此看板接管为计划",
  "import.ack": "这会将你正在查看的看板接管为本插件的一个工作流。它以只读方式读取该看板，只写入我们自己的记录 — 不会创建、编辑或重新分配任何 Kanban 任务，也不会启动任何内容。",
  "import.blocked": "预览中有验证器错误，导入会保存一个无法启动的计划：请修复看板或选择另一个",
  // ── assign an agent ─────────────────────────────────────────────────────────
  "assign.title": "分配机器人",
  "assign.send": "分配",
  "assign.ack": "这会将“{agent}”记录为节点“{node}”的智能体。它只写入我们自己的记录 — 不会创建 Kanban 任务、不会启动任何内容，也不会授予任何权限。",
  "assign.pick": "请从上方列表中选择一个配置档案：后端将该选择视为用户的选择，没有它就没有选择的证据",
  "assign.bound": "此节点已绑定到一个 Kanban 任务；Hermes 没有重新分配工具，因此负责人在创建时已固定",
  "assign.same": "这已经是此节点的负责人",
  "assign.noOptions": "尚未读取到负责人选项：/agents 尚未响应，或此主机没有配置档案",
  // ── projects ────────────────────────────────────────────────────────────────
  "project.title": "项目",
  "project.none": "尚无项目。项目是你的归档系统：它包含计划，删除项目不会删除其中任何计划。",
  "project.new": "新建项目",
  "project.more": "更多 …",
  "project.moreFor": "“{name}”的更多操作",
  "project.export": "导出",
  "project.exportHint": "将此项目保存为文件：包括其计划的每个修订版及其设置 — 不含 Kanban 卡片，不含自主度",
  "project.exported": "已提供为 {file} — 包含计划的每个修订版；不含 Kanban 绑定，不含自主度。",
  "project.exportFailed": "导出失败：{error}",
  "project.duplicate": "复制",
  "project.copyName": "{name}（副本）",
  "project.ack.duplicate": "这会创建一个新项目“{to}”，其中包含“{name}”的 {count} 个计划的副本；副本以“手动”模式下的草稿开始，没有 Kanban 卡片。",
  "project.import": "导入",
  "project.importPick": "从导出文件导入项目",
  "project.importPreview": "来自 {file} 的 {plans} 个计划，共 {revisions} 个修订版",
  "project.importLeavesOut": "文件从不携带：Kanban 卡片（导入的计划以未绑定状态开始）、自主度（每个计划都以“手动”开始）、事件、“需要处理”事项和规划运行。",
  "project.importInvalid": "此文件无法导入：{reason}",
  "project.ack.import": "这会根据此文件创建项目“{to}”，包含 {plans} 个计划；它们以“手动”模式下的草稿开始，没有 Kanban 卡片。",
  "project.importClose": "关闭",
  "project.search": "搜索项目",
  "project.searchPlaceholder": "按名称、目标或 ID 搜索",
  "project.searchCount": "{shown} / {total}",
  "project.searchNone": "没有项目匹配“{query}”。",
  "project.name": "名称",
  "project.goal": "要构建什么？（一两句话即可；规划者会阅读它）",
  "project.ack.createAndPlan": "这会在本插件自己的数据库中创建一个项目，并且 — 由于“设置”中开启了“自动规划” — 会立即启动一个 Hermes 智能体会话，使用你配置的模型对其进行规划，这可能会消耗 token。",
  "skew.backendBehind": "已更新，但尚未生效：此面板为 v{pane}，而网关仍在运行后端 v{backend}。请重启网关（`hermes gateway restart`）并重新加载此标签页；在此之前，任何比 v{backend} 更新的内容 — 设置、规划、项目进度 — 均不可用或显示为未知。",
  "skew.paneBehind": "此面板（v{pane}）比网关运行的后端（v{backend}）旧。请重新加载此标签页，让应用载入已安装的面板。",
  "scope.profile": "配置档案：{profile}",
  "scope.profileHint": "编排器跟随当前聚焦的对话：它读取、写入和启动的一切 — 项目、计划、规划智能体 — 都属于此配置档案。聚焦另一个配置档案的对话即可在那里工作。",
  "badge.backend.notHere": "未在此配置档案中设置",
  "notHere.title": "未在配置档案“{profile}”中设置",
  "notHere.body": "此面板属于 Hermes Desktop，会出现在每个配置档案中，但编排器本身 — 它的数据、工具和后端 — 是按配置档案设置的。当前聚焦的对话属于配置档案“{profile}”，那里没有编排器后端响应：它未安装在该配置档案中，或未启用。因此这里不读取任何内容，也不会误将任何内容写入其他配置档案。",
  "notHere.switch": "要么聚焦一个已设置它的配置档案的对话 — 面板会立即跟随 —",
  "notHere.install": "要在“{profile}”中设置它，请在插件文件夹中运行以下两行，然后重启网关一次：",
  "progress.unknown": "进度未知：网关中运行的后端尚不报告进度（见上方通知）。",
  "control.pauseNoWorkflow": "暂停：未选择工作流",
  "control.statusReread": "工作流状态（重新读取）：{status}",
  "control.alreadyPaused": "此工作流已暂停",
  "control.alreadyRunning": "此工作流未暂停",
  "confirm.sending": "发送中…",
  "emergency.do.stop": "停止所有计划",
  "emergency.do.resume": "恢复已停止的计划",
  "advisor.job.create": "创建定时检查",
  "project.importDo": "导入项目",
  "project.createDo": "创建项目",
  "project.createAndPlanDo": "创建并规划",
  "project.confirm.archive": "归档“{name}”？",
  "project.confirm.restore": "将“{name}”放回列表？",
  "project.confirm.delete": "删除项目“{name}”？",
  "settings.resetDo": "重置",
  "verdict.save": "保存评定",
  "task.createDo": "创建卡片",
  "handoff.do.comment": "发表评论",
  "handoff.do.link": "链接卡片",
  "handoff.do.review": "提交审阅",
  "handoff.do.unblock": "解除阻塞",
  "pause.effect.pause": "编排器将停止为“{name}”创建或更改 Kanban 工作。Hermes 的调度器不会停止：已就绪的卡片仍会继续交给 worker。",
  "pause.effect.resume": "编排器可以再次为“{name}”创建和更改 Kanban 工作。状态将回到“运行中”（如果没有修订版则为“已验证”）；它不会猜测暂停前的状态 — 看板才是工作的真实依据。",
  "retry.do": "重试",
  "attention.replyDo": "发送回答",
  "template.confirmDelete": "删除模板“{name}”？",
  "confirm.delete": "删除",
  "template.saveDo": "保存模板",
  "confirm.title": "{action}？",
  "confirm.cancel": "取消",
  "view.label": "视图",
  "view.hint": "简洁视图显示规划和跟进工作所需的内容；专家视图还会显示版本、事件日志、修订哈希、看板导入、会话和 JSON 编辑器。",
  "view.simple": "简洁",
  "view.expert": "专家",
  "task.section": "为此步骤创建卡片",
  "handoff.section": "处理卡片",
  "log.pause": "保持",
  "log.pauseHint": "停止读取新事件，直到你再次切换为实时",
  "log.resume": "切换为实时",
  "log.resumeHint": "重新读取新事件",
  "status.readFailed": "状态读取失败 — {error}",
  "pane.intro": "规划并跟进由多个智能体协作完成的工作。项目包含计划；计划是一张工作流图，其中的步骤会成为 Kanban 卡片。在写入任何内容之前 — 项目或卡片、移交、回答、暂停、恢复、完成计划、设置、规划智能体 — 都会弹出一个小窗口说明将发生什么，并等待你确认。不会在你背后调度任何内容：由 Hermes 自己的调度器决定卡片何时运行。专家视图（右上角）会显示每个视图从哪里读取数据。",
  "row.transport": "传输",
  "row.policy": "策略",
  "row.tasks": "任务",
  "row.kanban": "kanban",
  "row.contentHash": "内容哈希",
  "row.board": "看板",
  "row.bindings": "绑定",
  "row.projectionRows": "投影行",
  "row.id": "ID",
  "row.type": "类型",
  "row.assignee": "负责人",
  "row.retries": "重试次数",
  "row.prompt": "提示词",
  "row.boundTask": "绑定的任务",
  "row.derivedState": "推导状态",
  "row.kanbanStatus": "kanban 状态",
  "row.lease": "租约",
  "row.basis": "依据",
  "row.seenAt": "见到于",
  "row.targetTask": "目标任务",
  "row.focusedSession": "聚焦的会话",
  "row.focusedProfile": "聚焦的配置档案",
  "row.activeSession": "活动会话",
  "row.gatewaySocket": "网关套接字",
  "row.busy": "忙碌",
  "row.profile": "配置档案",
  "row.model": "模型",
  "row.cwd": "cwd",
  "row.viewport": "视口",
  "row.workflow": "工作流",
  "row.nodeTask": "节点 / 任务",
  "row.problem": "问题",
  "row.observedCause": "观察到的原因",
  "row.tried": "已尝试",
  "row.options": "选项",
  "row.recommendation": "建议",
  "row.waiting": "等待中的步骤",
  "row.afterAnswer": "你回答后",
  "value.noStepWaits": "未指明计划中的步骤",
  "after.reply_resumes": "你的回复会作为卡片评论发给工作者；它可以继续",
  "after.retry_or_change": "重试该步骤，或更改步骤或其机器人",
  "after.unblock_or_change": "卡片在看板上等待：在那里解除阻塞，或更改计划",
  "after.fix_plan": "没有任何运行：保存一个修正后的计划修订",
  "after.recreate": "重新创建该步骤的卡片，或从看板导入",
  "after.check_board": "查看看板，然后对齐计划",
  "after.decide": "由人决定；不会自动发生任何事",
  "row.modeContext": "模式上下文",
  "row.created": "创建于",
  "row.taskNow": "任务当前",
  "row.pauseMeans": "暂停的含义",
  "row.replyDoor": "回复途径",
  "col.node": "节点",
  "col.rule": "规则",
  "col.finding": "发现",
  "col.taskCreated": "已创建任务",
  "col.assignee": "负责人",
  "col.status": "状态",
  "col.type": "类型",
  "col.nodeTask": "节点 / 任务",
  "col.source": "来源",
  "col.at": "时间",
  "col.agent": "智能体",
  "col.profile": "配置档案",
  "col.onBoard": "在看板上",
  "col.gateway": "网关",
  "col.model": "模型",
  "col.skills": "技能",
  "col.task": "任务",
  "col.lease": "租约",
  "col.fails": "失败",
  "col.session": "会话",
  "col.messages": "消息",
  "col.lastActive": "最近活动",
  "col.title": "标题",
  "col.started": "开始于",
  "col.host": "主机",
  "col.events": "事件",
  "col.last": "最近",
  "value.yes": "是",
  "value.no": "否",
  "value.unknown": "未知",
  "value.untitled": "（无标题）",
  "value.notBound": "—（未绑定）",
  "value.policyDefault": "策略默认值",
  "value.noBinding": "—（无绑定）",
  "value.neverObserved": "—（从未观察到）",
  "value.noneFocused": "—（无聚焦）",
  "value.freshDraft": "—（新草稿）",
  "value.detached": "—（已分离）",
  "value.narrow": "窄",
  "value.nothingObserved": "—（没有记录到任何观察）",
  "value.nothingRecorded": "—（无记录）",
  "value.noneOffered": "—（未提供）",
  "call.noReply": "未收到回复，因此此页面无法判断是否已写入任何内容。下方不做任何断言；请重新加载并读取实际状态。再次点击是安全的 — {handoff} 和 {create} 会以“已执行”回应重复请求 — 但这是后端的保证，而不是此面板的证据。",
  "call.limitBreached": "超出限制：{limit}",
  "call.dismiss": "关闭回复",
  "call.details": "详情",
  "call.lessDetails": "收起详情",
  "call.dismissNote": "仅隐藏此回复 — 不会重新发送任何内容，也不会改变已发生的事情",
  "graph.validationHead": "已保存修订版的验证",
  "graph.gapNoProjection": "没有投影行：此工作流中这些节点的状态从未被观察到",
  "log.empty": "游标 {cursor} 之后没有事件。此日志是我们自己的仅追加表 — 末尾为空表示什么都没有发生，而不是数据源出了问题。",
  "log.window": "显示 {window} 行窗口中的最后 {shown} 行。游标是日志中的位置，而不是时间戳。",
  "agents.sources": "配置档案来自 {source}；看板上的存在情况来自任务上出现的负责人。分布式模式：{distributed}。",
  "agents.default": "默认",
  "agents.seenOnTasks": "在任务上出现过",
  "agents.neverAssigned": "从未分配",
  "agents.gatewayRunning": "运行中",
  "agents.gatewayStopped": "已停止",
  "board.importPreviewTitle": "导入预览 — 这些任务将变成什么",
  "board.previewNodes": "{count} 个节点",
  "board.previewFindings": "{errors} 个错误 · {warnings} 个警告",
  "inspector.relatedEvents": "提及此节点的最近事件",
  "inspector.nothingSelected": "未选择任何内容。检查器只显示已保存修订版和投影中实际包含的内容 — 没有绑定和投影行的节点会如实说明，而不是猜测。",
  "task.notTaskNode": "{type} 不是任务节点（task、review 和 recovery 才是），因此此节点永远不会成为 Kanban 任务。",
  "task.alreadyBound": "此节点已绑定到任务 {task}，因此没有需要创建的内容。",
  "task.agentsLoading": "智能体列表尚未加载，因此没有可选的负责人。加载完成前不会发送任何内容 — 编造的名称会被拒绝。",
  "task.noAgents": "智能体列表中没有配置档案，看板上也没有出现过负责人，因此没有真实的对象可选。绝不会创建无人负责的任务。",
  "task.pickAssignee": "请从上方列表中选择一个配置档案。该选择就是策略所要求的人工选择；没有它，任务不会被创建。",
  "task.createBlurb": "在此工作流固定的看板（{workflow}）上创建一个 Kanban 任务。Hermes 没有重新分配工具，因此你在此处选择的负责人在创建时即固定。",
  "task.assigneeFromList": "负责人（来自智能体列表）",
  "task.assigneeLoading": "负责人（智能体列表尚未加载）",
  "task.createAck": "这会在看板上为节点“{node}”创建一个真实的 Kanban 任务，分配给 {assignee} — 创建时即固定，因为 Hermes 无法重新分配。由 Hermes 的调度器而非本插件决定它何时运行。",
  "handoff.kind.comment": "评论",
  "handoff.kind.link": "链接",
  "handoff.kind.review": "审阅",
  "handoff.kind.unblock": "解除阻塞",
  "handoff.blurb.comment": "在绑定的任务上写一条评论。由主机决定哪个 worker 能看到它；本插件不会唤醒会话。",
  "handoff.blurb.link": "事后添加一个父→子依赖。它让工作按顺序变为可用；不会启动任何内容。",
  "handoff.blurb.review": "将任务移至审阅。如果你指定了审阅者，主机会将任务重新分配给对方 — 这是主机自己的重新分配，而不是我们的。",
  "handoff.blurb.unblock": "解除 blocked 状态的唯一正规方式。它会更改任务在看板上的状态；仍由调度器决定它何时运行。",
  "handoff.controlNode": "{type} 是控制流节点；移交会写入 Kanban 任务，而只有 task、review 和 recovery 节点才有任务。",
  "handoff.noTask": "此节点没有绑定 Kanban 任务，因此没有可移交的对象。请先创建任务，或导入已包含该任务的看板。",
  "handoff.emptyComment": "评论需要文本 — 空评论会被拒绝，而不是发布空白内容。",
  "handoff.noSummary": "审阅请求需要一份已完成内容的摘要；没有摘要则不会发送任何内容。",
  "handoff.noParent": "链接需要一个由此工作流拥有的父任务。此修订版没有记录来自已绑定 Kanban 任务的节点的入边，因此任何父任务都只是猜测 — 不提供任何选项。",
  "handoff.pickParent": "选择此节点应链接到哪个已记录的父任务下；列表包含修订版自己的边，因此是在真实依赖之间选择。",
  "handoff.bodyLabel": "文本 — 原样作为评论发布到任务上",
  "handoff.summaryLabel": "摘要 — 已完成的内容（审阅请求必填）",
  "handoff.reviewerLabel": "审阅者（可选，来自智能体列表）",
  "handoff.parentLabel": "父任务（修订版 {revision} 中此节点的入边）",
  "handoff.unboundParents": "此节点有来自 {nodes} 的入边，但这些节点都没有绑定到此工作流的 Kanban 任务，因此没有可链接的对象。请先创建或导入该父任务。",
  "handoff.targetFallback": "绑定到 {node} 的任务",
  "handoff.ack.comment": "上方文本将作为评论发布到 Kanban 任务 {target} 上 — 所有阅读该任务的人都能看到，且无法从这里撤回。",
  "handoff.ack.link": "这会将 Kanban 任务 {parent} 链接为 {target} 的父任务，因此看板会在它完成前一直挂起 {target} — 这是其他工作现在要等待的依赖。",
  "handoff.ack.review": "这会将 Kanban 任务 {target} 移至审阅，这是其他配置档案可见的写入。",
  "handoff.ack.reviewTo": "这会将 Kanban 任务 {target} 移至审阅并重新分配给 {reviewer}，这是其他配置档案可见的写入。",
  "handoff.ack.unblock": "这会在看板上解除 Kanban 任务 {target} 的阻塞，使其可被 Hermes 的调度器调度。",
  "sessions.focusedMark": "（聚焦）",
  "sessions.thisMark": "（本会话）",
  "sessions.ids": "{count} 个会话 ID",
  "sessions.noIds": "我们日志中的事件尚未携带会话 ID。没有会话 ID 的事件不能证明存在会话，此面板也不会推断。",
  "attention.replyLabel": "回复事项 #{id} — 作为评论发布到任务 {task} 上",
  "attention.replyEmpty": "回复为空 — 它会被拒绝，事项保持未处理，因此不提供发送。",
  "row.question": "问题",
  "attention.questionsBadge": "{count} 个提问",
  "question.title": "worker 在提问 · {step}",
  "question.onCard": "问题在卡片 {task} 上——它的 worker 在没有此插件的机器人中运行，因此只有卡片上有原文。",
  "question.answerLabel": "你的回答——发送到卡片 {task}",
  "question.ack": "你的回答将作为评论发布到卡片 {task}，卡片随后继续，以便 {agent} 读取后继续。",
  "attention.replyAckContinue": "你的回复将作为评论发布到卡片 {task}，卡片随后继续 — 在此之前它一直在等待人处理（条目 #{id}）。",
  "next.question": "{step} 在问你问题——请在 Needs Attention 中回答",
  "notify.question": "有 worker 在问你问题",
  "notify.questionOnCard": "问题在卡片上",
  "attention.replyAck": "上方文本将作为评论发布到 Kanban 任务 {task} 上，待处理事项 #{id} 将被标记为已解决。由主机而非本插件决定哪个 worker 阅读该评论，且它以主机的身份显示。",
  "attention.filter.open": "未处理",
  "attention.filter.resolved": "已解决",
  "attention.filter.dismissed": "已忽略",
  "attention.filter.all": "全部",
  "attention.workflowValue": "{title} · 看板 {board} · 状态 {status}",
  "attention.taskNowValue": "状态 {status} · 会话 {session}",
  "attention.taskGone": "此事项指向的 Kanban 任务已不存在 — {note}",
  "attention.noReplyBox": "无回复框：{note}",
  "attention.notOpen": "此事项为 {state}，因此不提供回复 — 筛选器显示它仅供查看历史。",
  "project.namePlaceholder": "发布说明",
  "project.goalPlaceholder": "根据更新日志编写 0.5 版的发布说明",
  "define.titlePlaceholder": "发布说明机器人",
  "graphCanvas.empty": "尚无图 — 此工作流尚未投影任何内容。",
  "graphCanvas.aria": "工作流图，{count} 个节点",
  "graphCanvas.lease": "租约 {lease}",
  "graphCanvas.type": "类型 {type}",
  "graphCanvas.state": "状态 {state}",
  "node.state.planned": "已计划",
  "node.state.ready": "就绪",
  "node.state.running": "运行中",
  "node.state.blocked": "已阻塞",
  "node.state.review": "审核中",
  "node.state.done": "已完成",
  "node.state.failed": "失败",
  "node.state.cancelled": "已取消",
  "node.state.unknown": "未知",
  "node.state.not_started": "未开始",
  "node.toolcall": "工具调用：{tool}",
  "node.blocked.needs_input": "等待答复",
  "node.blocked.dependency": "等待其他步骤",
  "node.blocked.capability": "需要其他机器人或工具",
  "node.blocked.transient": "因临时问题暂停",
  "node.blocked.stopped": "多次失败后停止",
  "node.blocked.failed": "Hermes 在失败后放弃",
  "node.blocked.other": "已阻塞",
  "lifecycle.draft": "草稿",
  "lifecycle.validated": "已验证",
  "lifecycle.running": "运行中",
  "lifecycle.waiting": "等待中",
  "lifecycle.blocked": "已阻塞",
  "lifecycle.paused": "已暂停",
  "lifecycle.reviewing": "等待验收",
  "lifecycle.completed": "已完成",
  "lifecycle.failed": "失败",
  "lifecycle.abandoned": "已放弃",
  "canvas.root.subtitle": "规划与编排 · {state}",
  "canvas.root.unknown": "编排器",
  "graphCanvas.selected": "已选择",
  "studio.readyToComplete": "根据看板的报告，每个任务都已完成。“完成”会关闭工作流 — 不会自动关闭。",
  "studio.resizeLeft": "调整检查器栏宽度 — 拖动或按 ← →；双击或按 Enter 重置",
  "studio.resizeRight": "调整计划栏宽度 — 拖动或按 ← →；双击或按 Enter 重置",
  "notify.one": "编排器需要你处理",
  "notify.many": "编排器需要你处理（{count} 个新事项）",
  "zoom.group": "画布大小",
  "zoom.out": "缩小",
  "zoom.in": "放大",
  "zoom.fit": "适应",
  "zoom.fitHint": "让计划适应栏宽 — 不会小到无法阅读；更宽的计划可滚动",
  "graphCanvas.agent": "智能体 {agent}",
  "worker.node.running": "已运行 {for} · 心跳于 {beat} 前",
  "worker.node.runningStep": "已运行 {for} · {step}",
  "worker.node.claimed": "已认领 · worker 启动中",
  "worker.node.quiet": "{quiet} 无心跳",
  "worker.node.ended": "{outcome} · {ago} 前",
  "dry.title": "会发生什么？— 试运行",
  "dry.intro": "显示启动此计划会做什么 — 会出现哪些任务、按什么顺序、分配给谁、你的点击决定了什么、工作会在哪里排队以及可能出什么问题 — 不创建任何内容，也不调用模型。",
  "dry.run": "显示试运行",
  "dry.rerun": "重新计算",
  "dry.loading": "计算中…",
  "dry.failed": "无法计算试运行：{error}",
  "dry.noWrites": "试运行不写入任何内容，不创建任务，也不调用模型。",
  "dry.possible": "可以启动",
  "dry.blocked": "暂时无法启动",
  "dry.blocker.paused": "工作流已暂停",
  "dry.blocker.no_board": "无法确定 Kanban 看板",
  "dry.blocker.policy": "自主度策略连已确认的点击也会拒绝",
  "dry.blocker.nothing_to_create": "每个任务都已存在或没有人可以执行",
  "dry.blocker.cards_at_once": "已达到同时卡片数：有卡片完成后再启动更多",
  "dry.blocker.validator": "计划未通过检查 {code}",
  "dry.summary": "将创建 {create} 个 Kanban 任务（{skipped} 个因缺少负责人而跳过）· 依次 {steps} 步 · 最多同时 {parallel} 个 · 包括自动重试在内最多 {attempts} 次尝试",
  "dry.held": "因同时卡片数（{cap}）暂缓 {count} 个：{nodes}。有卡片完成后请再次启动。",
  "dry.wavesHead": "顺序",
  "dry.waveCapped": " — {width} 个可以同时运行，策略允许同时 {atOnce} 个",
  "dry.criticalPath": "最长链：{path}",
  "dry.agentsHead": "谁会来做这些工作",
  "dry.col.tasks": "任务",
  "dry.col.provider": "提供方",
  "dry.col.known": "Hermes 已知",
  "dry.noAgents": "尚无任务有负责人。",
  "dry.permissionsHead": "权限",
  "dry.you.click": "你的确认点击足以启动它（模式 {mode}）。",
  "dry.you.owed": "即使你点击后，仍然缺少：{owed}",
  "dry.agent.may": "智能体可以自行启动这些任务（模式 {mode}）。",
  "dry.agent.mayNot": "智能体不能自行启动这些任务（模式 {mode}）；需由人启动。",
  "dry.bottlenecksHead": "工作会在哪里排队",
  "dry.bottleneck.join": "{nodes} 等待全部 {count} 个前置项 — 最慢的那个决定进度",
  "dry.bottleneck.gate": "{of} 个任务中有 {count} 个等待 {nodes}",
  "dry.bottleneck.parallel_cap": "{nodes}：{count} 个可以同时运行，策略允许同时 {of} 个",
  "dry.bottleneck.one_assignee": "{of} 个任务中有 {count} 个分配给 {name}",
  "dry.noBottlenecks": "未发现瓶颈。",
  "dry.risksHead": "可能出什么问题",
  "dry.severity.error": "阻断",
  "dry.severity.warning": "警告",
  "dry.severity.info": "提示",
  "dry.risk.unassigned": "{nodes} 没有选定或规划的负责人；这些任务会被跳过。",
  "dry.risk.unknown_assignee": "{nodes} 的负责人不在 Hermes 报告的智能体列表中。",
  "dry.risk.paused": "工作流已暂停；恢复之前不会创建任何内容。",
  "dry.risk.no_board": "无法确定 Kanban 看板，因此启动不会创建任何内容。",
  "dry.risk.agent_may_start": "在模式 {mode} 下，智能体可以不询问你就启动这些任务。",
  "dry.risk.no_spend_cap": "此工作流未设置费用或 token 预算。",
  "dry.noRisks": "未发现会出问题的地方。",
  "dry.spend": "费用：Hermes 不向插件提供 token 或费用预测，因此此预览不做任何估算。每个任务都在其负责人配置的模型上运行。",
  "dry.budget": "声明的预算：{usd} USD。",
  "progress.none": "尚无计划 — 使用“规划并构建”，或在“图”标签页中创建一个并链接到这里。",
  "progress.aria": "项目进度 {percent} %",
  "progress.line": "{planned} 个任务中已完成 {done} 个 · {active} 个运行中 · {waiting} 个排队中 · {stuck} 个需要处理 · {notStarted} 个未开始",
  "agent.failed": "规划智能体：移交失败 — {detail}",
  "agent.working": "规划智能体正在工作（会话 {session}）",
  "agent.waiting": "规划智能体正在等你（会话 {session}）",
  "agent.idle": "规划智能体已完成本轮 — 请阅读它的回复（会话 {session}）",
  "agent.closed": "规划会话 {session} 不在线（已关闭，或网关已重启）；其对话仍已保存",
  "agent.open": "打开会话",
  "agent.openFailed": "无法打开会话：{error}",
  "project.showPlan": "显示计划：{title}（{done}/{planned}）",
  "plan.button": "规划并构建",
  "plan.running": "正在将简报交给新的智能体会话…",
  "plan.ack": "这会在此配置档案中打开一个新的 Hermes 智能体会话，并向其发送“{name}”的简报。它在你配置的模型上运行，可能会消耗 token。智能体使用编排器工具进行规划；它是否还能自行启动任务或修复问题，由项目的自主度（“设置”标签页）决定，并由策略强制执行。",
  "plan.ok": "简报已发送到会话 {session}。智能体正在规划：其计划会显示在此项目下和“图”标签页中，其问题会显示在该会话中。",
  "plan.failed": "规划未启动（步骤：{stage}）：{error}",
  "plan.needsGoal": "请先添加描述：规划者需要知道要构建什么",
  "project.plans": "{count} 个计划",
  "project.archive": "归档",
  "project.rename": "重命名",
  "project.restore": "还原",
  "project.delete": "删除",
  "project.close": "关闭",
  "project.nameRequired": "项目需要名称",
  "project.ack.create": "这会在本插件自己的数据库中创建一个项目。它包含计划；不会创建 Kanban 任务，也不会触及任何仓库。",
  "project.ack.archive": "这只会将“{name}”从列表中隐藏。不会删除任何内容 — 它的 {count} 个计划保持原样。",
  "project.ack.restore": "这会将“{name}”放回列表中。",
  "project.ack.delete": "项目“{name}”将从本插件的数据库中移除，连同其仅属于该项目的设置和规划记录。其计划不会被删除 — 它们会被保留，只是解除链接。不会触及任何 Kanban 任务、文件、Hermes 会话或智能体配置档案。",
  "project.ack.rename": "这会将项目“{name}”重命名为“{to}”。只有名称会改变；其计划、计划的修订版以及每个 Kanban 任务都保持原样。",
  "project.renameSame": "这已经是项目的名称",
  "project.link": "链接计划",
  "project.unlink": "取消链接",
  "project.pickWorkflow": "要链接的计划",
  "project.noWorkflows": "尚无计划 — 请先在“图”标签页中创建一个，然后归档到这里",
  "project.ack.link": "这会将“{plan}”归档到“{project}”下。它只更改一条链接记录；计划和每个 Kanban 任务都保持原样。",
  "project.ack.unlink": "这会将“{plan}”从“{project}”中移出。计划本身不受影响 — 只移除链接。",
  // ── completing a workflow ───────────────────────────────────────────────────
  "complete.noWorkflow": "未选择工作流 — 完成按工作流进行",
  "complete.status": "状态（重新读取）：{status}",
  "complete.alreadyDone": "此工作流已显示为已完成",
  "complete.send": "完成计划",
  "verdict.title": "结果正确吗？",
  "verdict.none": "尚无结论。在有人确认之前，这里不会将计划视为已检查。",
  "verdict.nowAccepted": "{who} 已为修订 {rev} 验收（{at}）。",
  "verdict.nowChanges": "{who} 认为修订 {rev} 需要修改（{at}）：{note}",
  "verdict.accept": "验收",
  "verdict.changes": "需要修改",
  "verdict.note": "需要修改的内容",
  "verdict.notePlaceholder": "结果中缺少什么或有什么错误？",
  "verdict.needNote": "请先说明需要修改什么。",
  "verdict.ackAccept": "这会将“此修订的结果正确”作为你的陈述记录下来。它本身不执行任何检查。",
  "verdict.ackChanges": "这会将“结果需要你所写的修改”作为你的陈述记录下来。不会重新启动任何内容。",
  "report.title": "结项报告",
  "report.goal": "目标：{goal}",
  "report.done": "已完成 {done}/{total} 个步骤",
  "report.recoveries": "恢复：{count}",
  "report.open": "未处理事项：{count}",
  "report.noVerdict": "尚无结论",
  "report.accepted": "已由人验收",
  "report.changes": "需要修改",
  "report.step": "步骤",
  "report.bot": "机器人",
  "report.state": "状态",
  "report.took": "用时",
  "report.card": "卡片",
  "report.note": "结论备注：{note}",
  "report.basis": "根据本插件的记录和一次看板读取生成；工作者的产出在其卡片上。",
  "complete.ack": "这会在本插件自己的状态列中将“{name}”标记为已完成。Kanban 仍是工作的真实依据：上次读取看板时仍显示未完成的每张绑定卡片都会作为缺口报告，而不会被隐藏。",
  // ── read states, call outcomes, option labels ───────────────────────────────
  "read.reading": "{label}：读取中…",
  "read.failed": "{label}：读取失败 — {error}",
  "readState.workflowDetail": "工作流详情",
  "readState.agentRegistry": "智能体注册表",
  "readState.board": "看板",
  "readState.inspector": "检查器",
  "readState.attention": "待处理列表",
  "gaps.title": "此次读取无法说明的内容",
  "gaps.more": "… 还有 {count} 项",
  "gaps.none": "此次读取未报告缺口。",
  "call.theRequest": "请求",
  "call.sent": "{label}：已发送，等待回复…",
  "call.notSatisfied": "此调用未满足：",
  "call.notCreated": "未创建：",
  "call.written": "已写入",
  "call.refused": "已拒绝",
  "call.modePolicy": "{action} · 模式判定为 {verdict} — {reason}",
  "call.allowed": "允许",
  "call.notAllowed": "不允许",
  "agents.runElsewherePresent": "接口存在（行为未测量）",
  "badge.readAt": "读取于 {at}",
  "graph.selectHead": "在上方选择一个工作流以读取其最新修订版。",
  "agents.noneRead": "无法读取任何智能体。下方的缺口就是全部答案。",
  "board.returned": "{returned} / {total}",
  "board.noTasks": "无任务",
  "board.noRows": "此看板中没有任务行。本插件从不读取任务正文和结果，因此它们不会出现在这里。",
  "board.readAt": "读取于 {at}",
  "board.reread": "重新读取看板",
  "graph.noBoundTasks": "无绑定任务",
  "graph.boardUnknown": "看板未知（见缺口）",
  "graph.boardMissing": "{bound} 张卡片中有 {missing} 张不在看板上",
  "graph.boardCards": "看板：{total} 个中已完成 {done} 个 · {running} 个运行中 · {blocked} 个被阻塞",
  "graph.notReadable": "无法读取图：{error}",
  "graph.noNodes": "此修订版没有节点。",
  "inspector.selectWorkflow": "选择一个工作流以检查其节点。",
  "option.current": "当前",
  "option.select": "请选择…",
  "option.noAssignee": "没有可用的负责人选项",
  "option.selectAssignee": "选择负责人…",
  "option.noReviewer": "没有可用的审阅者选项",
  "option.leaveOwner": "— 保留当前负责人 —",
  "option.noBoundParent": "此修订版中没有已绑定的父任务",
  "option.selectParent": "选择父任务…",
  "host.callFailed": "主机调用未完成（网关套接字：{gateway}）。",
  "host.noStoredSessions": "主机未返回已存储的会话。",
  "sessions.logFailed": "会话日志读取失败 — {error}",
  "sessions.noneLive": "此网关进程中没有实时会话（网关套接字：{gateway}）。",
  "sessions.notIdle": "{count} 个非空闲",
  "sessions.push": "推送：sessions.changed ×{count}",
  "sessions.rereadHost": "重新读取主机会话",
  "sessions.rereadLog": "重新读取日志",
  "inspector.reread": "重新读取检查器",
  "graph.rereadRevision": "重新读取修订版",
  "agents.rereadRegistry": "重新读取注册表",
  "attention.reread": "重新读取",
  "attention.totals": "未处理 {open} · 已解决 {resolved} · 已忽略 {dismissed}",
  "attention.readUnknown": "看板读取时间未知",
  "attention.none": "此次读取中 {workflow} 没有待处理事项。这是后端的答复，而不是空的默认值：已查询该表，没有匹配项。",
  "attention.noneFiltered": "此次读取中 {workflow} 没有“{filter}”待处理事项。这是后端的答复，而不是空的默认值：已查询该表，没有匹配项。",
  "attention.anyWorkflow": "任意工作流",
  // ── settings tab ────────────────────────────────────────────────────────────
  "tab.settings": "设置",
  "tab.projects": "项目",
  "studio.root": "编排器",
  "studio.none": "未选择工作流 — 在“工作流”面板中选择一个，或创建项目并让它被规划。",
  "noPlan.noProject.title": "还没有项目",
  "noPlan.noProject.body": "创建一个项目并描述要构建的内容；它的计划随后会显示在这里。",
  "noPlan.noPlan.title": "还没有带计划的项目",
  "noPlan.noPlan.body": "在“项目”中打开一个项目并点击“规划并构建”；它的计划随后会显示在这里。",
  "noPlan.withoutProject": "没有项目的计划：{count}。它们被保留，但不在这里显示；专家视图会显示它们，在“项目”中可以把计划关联到项目。",
  "studio.rev": "修订版 {rev}",
  "studio.board": "看板 {board}",
  "studio.noBoard": "未固定看板",
  "metric.progress.label": "已验证进度",
  "metric.progress.basis": "仅计已完成的任务，以看板报告为准",
  "metric.progress.none": "尚未规划任何工作",
  "metric.tasks.label": "任务",
  "metric.tasks.detail": "{active} 个运行中 · {waiting} 个等待中 · {stuck} 个卡住",
  "metric.workers.label": "工作中的智能体",
  "metric.workers.detail": "当前正在运行的卡片，从看板读取",
  "metric.eta.label": "剩余时间",
  "metric.eta.value": "未知",
  "metric.eta.detail": "Hermes 不报告运行时间，因此不做任何估算",
  "panel.plan.title": "项目计划",
  "panel.plan.empty": "所选计划尚无任务节点。",
  "panel.plan.count": "{planned} 个中已完成 {done} 个",
  "panel.plan.revision": "修订 {rev} · 已完成 {done}/{total} 个步骤",
  "panel.plan.unphased": "其他步骤",
  "progress.title": "时间线",
  "progress.span": "自 {from} 起",
  "progress.noTimes": "尚未运行任何内容，因此没有时间可显示。不绘制预测。",
  "progress.open": "仍在进行 — 进度条止于现在",
  "progress.closed": "已完成，按看板记录",
  "progress.now": "现在",
  "progress.next": "下一步",
  "progress.toAttention": "回答",
  "progress.toStep": "查看",
  "next.answer": "回答：{problem}（{step}）",
  "next.accept": "所有步骤已完成：检查结果并验收，或要求修改。",
  "next.paused": "计划已暂停：在你恢复之前不会开始新工作。",
  "next.start": "可开始：{step}（{agent}）及另外 {more} 个",
  "next.running": "运行中：{step}（{agent}）及另外 {more} 个",
  "next.startOne": "可开始：{step}（{agent}）",
  "next.runningOne": "运行中：{step}（{agent}）",
  "next.nothing": "目前没有需要你处理的事项。",
  "next.completed": "计划已完成。",
  "next.abandoned": "计划已放弃。",
  "panel.order.title": "顺序",
  "panel.order.note": "计划依赖关系所允许的顺序 — 不是时间轴：Hermes 不报告运行时间。",
  "panel.order.wave": "第 {n} 波",
  "panel.activity": "活动",
  "activity.all": "全部",
  "activity.selected": "所选节点",
  "row.worker": "worker",
  "worker.trail.now": "当前：{name}",
  "worker.trail.recent": "最近：{list}",
  "worker.trail.none": "尚无工具调用",
  "worker.trail.unreadable": "无法读取实时轨迹：{error}",
  "worker.trail.basis": "仅工具名称 — 在选中此节点且其尝试正在运行时，每 3 秒以只读方式从 worker 配置档案自己的会话存储读取；从不读取参数、结果或文本",
  "worker.badge.running": "运行中",
  "worker.badge.claimed": "等待中",
  "worker.badge.quiet": "静默",
  "worker.badge.ended": "已结束",
  "worker.running": "第 {attempt} 次尝试，在 {profile} 上已运行 {for} · 心跳于 {beat} 前",
  "worker.claimed": "第 {attempt} 次尝试已于 {for} 前被认领 · 其 worker 会话尚未启动",
  "worker.quiet": "第 {attempt} 次尝试，在 {profile} 上 · {quiet} 无心跳",
  "worker.ended": "第 {attempt} 次尝试：{outcome} · {ago} 前",
  "worker.open": "打开会话",
  "worker.openHint": "在配置档案“{profile}”中打开 worker 的会话（在你写入之前为只读）",
  "inspector.nodes": "{count} 个节点",
  "inspector.node": "步骤",
  "scope.orchestrator": "编排器：{profile}",
  "scope.orchestratorHint": "无论聚焦的是哪个机器人的对话，此标签页的每次读取、写入和规划会话都发往此机器人。可在“设置 ▸ 插件 ▸ Orchestrator”中更改。",
  "scope.follows": "跟随聚焦的对话：{profile}",
  "choice.title": "编排器机器人",
  "choice.intro": "一个机器人担任编排器：它保存项目和计划、运行规划并掌握控制。“编排器”标签页可在每个机器人的对话中使用，并始终与这一个机器人通信。其他所有机器人仍作为 Hermes 共享 Kanban 看板上的 worker。",
  "choice.currentIs": "编排器是“{profile}”。",
  "choice.none": "尚未选择编排器：此标签页跟随当前聚焦的对话所属的机器人。",
  "choice.checking": "检查中…",
  "choice.ready": "就绪 · v{version}",
  "choice.missing": "未设置",
  "choice.error": "无法访问",
  "choice.use": "用作编排器",
  "choice.installIn": "要在“{profile}”中设置它，请在插件文件夹中运行以下命令，然后重启网关一次：",
  "choice.recheck": "再次检查",
  "choice.row": "编排器",
  "choice.placeholder": "选择机器人…",
  "choice.noneReady": "还没有任何机器人设置了编排器；请在下面为其中一个设置。",
  "choice.setupOther": "在另一个机器人中设置",
  "choice.setupPick": "要设置的机器人",
  "choice.ask.title": "将“{profile}”用作编排器？",
  "choice.ask.body": "“{from}”中的项目和计划保留在那里。从现在起，编排器标签页显示并更改“{to}”中的项目和计划。",
  "choice.clear": "改为跟随聚焦的对话",
  "choice.open": "选择编排器机器人",
  "choice.noRoutes": "此 Hermes Desktop 无法为插件列出其机器人，因此此标签页跟随当前聚焦的对话。",
  "notHere.chosenTitle": "编排器机器人“{profile}”未设置",
  "notHere.chosenBody": "你选择了“{profile}”作为编排器，但那里没有编排器后端响应（未安装、未启用，或版本比此标签页旧）。不会改为从其他任何机器人读取或向其写入。",
  "notHere.chooseOther": "或选择另一个机器人作为编排器：",
  "notHere.choose": "或选择一个机器人作为所有机器人的编排器 — 这样此标签页在每个对话中都能使用：",
  "studio.pickWorkflow": "工作流",
  "studio.noWorkflows": "尚无工作流",
  "action.dryRun": "试运行",
  "action.newWorkflow": "新建工作流",
  "action.needsWorkflow": "请先创建或选择一个工作流",
  "action.policy": "自主度",
  "action.autonomy": "自主度 {mode}",
  "action.complete": "完成",
  "action.pause": "暂停",
  "action.resume": "恢复",
  "canvas.meta": "看板 {board} · 已绑定 {bindings} 张卡片 · 修订版哈希 {hash}…",
  "bucket.done": "已完成",
  "bucket.active": "运行中",
  "bucket.waiting": "等待中",
  "bucket.stuck": "卡住",
  "bucket.not_started": "未开始",
  "settings.title": "编排器设置",
  "settings.intro": "这些设置决定编排器可以自行做什么。它们只适用于编排器项目 — 普通 Hermes 对话、你的 Hermes 配置和其他插件都不受影响。界面语言跟随 Hermes Desktop。",
  "settings.scope.label": "适用于",
  "settings.scope.global": "所有项目（全局默认）",
  "settings.scope.project": "项目：{name}",
  "settings.source.default": "内置默认值",
  "settings.source.global": "全局值",
  "settings.source.project": "仅此项目",
  "settings.on": "开",
  "settings.off": "关",
  "settings.empty": "（空）",
  "settings.change": "更改",
  "settings.reset": "重置为 {fallback}",
  "settings.send": "保存",
  "settings.saved": "已保存。",
  "settings.now": "当前：{value}",
  "settings.ask.title": "更改“{label}”？",
  "settings.ask.resetTitle": "重置“{label}”？",
  "settings.bots.title": "机器人及其用途",
  "settings.bots.summary": "Hermes 的所有机器人，自动发现。开关决定编排器是否可以把工作交给它；这一行说明它的用途，规划者据此分配工作。行为空时，该机器人仍会被使用，只是没有角色。",
  "settings.bots.roleLabel": "{name} 的用途",
  "settings.bots.rolePlaceholder": "这个机器人做什么？例如：审阅代码",
  "settings.bots.isDefault": "（默认）",
  "settings.bots.lastOn": "至少要有一个机器人可以接收工作。",
  "settings.bots.ask.on": "把工作交给“{name}”？",
  "settings.bots.ask.off": "不再把工作交给“{name}”？",
  "settings.bots.ack.on": "对于 {scope}，编排器从现在起可以把工作交给“{name}”。",
  "settings.bots.ack.off": "对于 {scope}，编排器不再把新工作交给“{name}”：指定它的计划会被拒绝，也不会有新卡片分给它。它已有的卡片会继续运行。",
  "settings.bots.ask.roles": "保存角色？",
  "settings.bots.ack.roles": "对于 {scope}：{changes}。从下一个计划起，规划者按这些角色分配工作。",
  "settings.bots.change.set": "{name} → “{role}”",
  "settings.bots.change.clear": "{name} → 无角色",
  "settings.bots.source": "“{label}”：{source}",
  "settings.unchanged": "这已经是当前生效的值",
  "settings.tooLong": "最多 {max} 个字符",
  "settings.ack.set": "这会将 {scope} 的“{label}”从“{from}”更改为“{to}”。它只更改编排器在编排器项目中无需再次询问你即可执行的操作。",
  "settings.ack.reset": "这会移除 {scope} 已保存的“{label}”；之后将回退为 {fallback}。",
  "settings.key.default_autonomy.label": "新计划的自主度",
  "settings.key.default_autonomy.summary": "手动：智能体绘制计划，启动任务需要你点击。辅助：它可以启动任务并报告，以便你否决。自主：它在策略限制内行动。",
  "settings.key.auto_plan_on_create.label": "创建项目时自动规划",
  "settings.key.auto_plan_on_create.summary": "一旦存在带描述的项目，就启动规划智能体。默认关闭，因为它会在你配置的模型上启动 Hermes 智能体会话，可能会消耗 token。",
  "settings.key.agent_roles.label": "每个机器人的用途",
  "settings.key.agent_roles.summary": "每个机器人一行，格式为“bot: role”。规划者会阅读它并据此分配工作，并把审阅安排给与被检查工作不同的机器人。没有对应行的机器人仍可使用。",
  "settings.key.quiet_hours.label": "桌面通知的免打扰时段",
  "settings.key.quiet_hours.summary": "每天的一个时段，例如 22:00-07:00（以你电脑的时间为准），期间编排器不发送桌面通知。期间出现的事项会在时段结束时统一通知一次。留空：无。“需要处理”不受影响。",
  "settings.key.planner_instructions.label": "给规划者的额外说明",
  "settings.key.planner_instructions.summary": "附加到每份规划简报：约定、优先使用的工具、需要避免的事项。它是给规划者的指导，绝不会覆盖安全规则。",
  "settings.choice.manual": "手动",
  "settings.choice.assisted": "辅助",
  "settings.choice.autonomous": "自主",
  // ── errors ──────────────────────────────────────────────────────────────────
  "error.noSession": "主机尚未打开会话，因此无法执行此读取。",
  "error.rpcMissing": "此主机版本未提供此操作所需的调用。"
};

// src/locales/zh-hant.ts
var zhHant = {
  // ── header ──────────────────────────────────────────────────────────────────
  "pane.title": "Hermes 視覺化協調器",
  "pane.subtitle": "在 Hermes 看板之上呈現工作流程、即時狀態與「需要處理」。",
  "pane.reload": "重新載入",
  "advisor.title": "顧問",
  "advisor.what": "顧問會重新讀取看板，為它發現的每個問題開啟一個「需要處理」項目，並且僅在計畫允許自動重試的地方，重試 Hermes 因多次失敗而停止的步驟。它從不建立、編輯或重新指派任務，也不需要任何模型。",
  "advisor.last": "上次檢查 {time}（{trigger}）：{findings} 項發現，{opened} 個新項目，重試了 {performed} 個步驟，{held} 個留給你決定。",
  "advisor.never": "顧問尚未檢查，因此這裡沒有任何內容表示計畫是健康的。",
  "advisor.trigger.cron": "排程",
  "advisor.trigger.person": "由你",
  "advisor.budget": "此計畫的自動復原：{used} / {cap} · 模式 {mode}",
  "advisor.run": "立即檢查",
  "advisor.runHint": "立即執行一次顧問",
  "advisor.runAck": "這會立即重新讀取此計畫的看板，為發現的問題開啟「需要處理」項目，並在計畫允許自動重試的地方重試已停止的步驟。",
  "advisor.runAckAll": "這會立即重新讀取每個計畫的看板，為發現的問題開啟「需要處理」項目，並在其計畫允許自動重試的地方重試已停止的步驟。",
  "advisor.recovered": "{node}：已重試 — {reason}",
  "advisor.held": "{node}：留給你決定 — {reason}",
  "advisor.job.button": "排程執行",
  "advisor.job.hint": "讓 Hermes 依排程執行此檢查",
  "advisor.job.what": "Hermes 可以將同樣的檢查作為工作 {name}（{schedule}）依排程執行。每次執行都是一次代理回合，因此會使用你的模型。在你開啟之前它保持關閉；你可以在 Hermes 的「例行工作」中將其移除。",
  "advisor.job.unavailable": "此 Hermes 不提供外掛排程工作的方式：{detail}",
  "advisor.job.ack": "這會在 Hermes 中建立排程工作 {name}（{schedule}，每次一個代理回合）。",
  "action.pauseFinished": "此計畫的狀態為 {status}：其中已沒有可暫停的項目",
  "direction.label": "流向 {arrow}",
  "direction.toRight": "計畫目前由上而下排列——改為由左至右顯示",
  "direction.toDown": "計畫目前由左至右排列——改為由上而下顯示",
  "retry.what": "Hermes 在多次失敗後已停止嘗試卡片 {task}。再試一次會重設其失敗計數，讓調度器給它新的嘗試次數。",
  "retry.ack": "這會解除卡片 {task} 的封鎖，讓步驟 {node} 再試一次；這會計入此計畫的復原額度。",
  "replay.boardGap": "無法讀取看板的嘗試紀錄（{gap}）；此處僅顯示本外掛的日誌。",
  "view.col.started": "開始",
  "view.col.duration": "耗時",
  "view.stillRunning": "仍在執行",
  "view.timesBasis": "「開始」與「耗時」取自看板：從卡片首次被認領到完成，包含重試。沒有卡片的步驟則無此資料。",
  "backup.button": "立即備份",
  "backup.hint": "立即將外掛的資料庫複製到其備份資料夾",
  "backup.ack": "這會將外掛的資料庫複製到 {dir} 下的 backups/；保留最新的五份。還原方式是在閘道停止時複製檔案（見 README）。",
  "view.group": "計畫顯示方式",
  "view.graph": "圖形",
  "view.list": "清單",
  "view.count": "{n} {state}",
  "view.noWork": "此計畫沒有工作步驟。",
  "view.notStarted": "尚未開始",
  "view.unassigned": "未指派",
  "view.col.step": "步驟",
  "view.col.kind": "類型",
  "view.col.bot": "機器人",
  "view.col.state": "狀態",
  "view.col.card": "卡片",
  "action.template": "另存為範本",
  "template.saveHint": "將此計畫的圖形保留為新工作流程的範本",
  "template.saveWhat": "保留目前修訂版的圖形——不含卡片、自主權與專案——以檔案形式存放在外掛的資料資料夾中。",
  "template.name": "範本名稱",
  "template.description": "用途（選填）",
  "template.nameRequired": "請先為範本命名",
  "template.ack.save": "這會將計畫的圖形儲存為範本「{name}」（外掛資料資料夾中的一個檔案）。",
  "template.pick": "從範本開始",
  "template.none": "— 無：自行撰寫圖形 —",
  "template.builtin": "{name}（內建）",
  "template.noDescription": "沒有說明。",
  "template.delete": "刪除此範本",
  "template.ack.delete": "範本「{name}」將被永久刪除。以它建立的計畫維持原狀。",
  "first.title": "入門步驟",
  "first.count": "已完成 {done} / {of}",
  "first.intro": "協調器在能規劃與建置之前所需的項目——從此機器人讀取，無需重複填寫。箭頭標示下一步。",
  "first.allDone": "一切就緒。請在上方選擇計畫，或建立專案並讓它被規劃。",
  "first.kind.recommended": "建議",
  "first.kind.optional": "選用",
  "first.backend.title": "協調器後端有回應",
  "first.backend.done": "此機器人執行後端；讀取與寫入都送往這裡。",
  "first.backend.open": "從這裡無法連線。請將外掛安裝到此機器人（見 README），並重新啟動其閘道一次。",
  "first.backend.unknown": "—",
  "first.bot.title": "由一個機器人擔任協調器",
  "first.bot.done": "已選擇：此分頁從每個對話都與該機器人通訊。",
  "first.bot.open": "未選擇：此分頁跟隨目前焦點所在的機器人對話。請在「設定」中選擇一個。",
  "first.bot.unknown": "待後端回應後即可判斷。",
  "first.bot.go": "選擇機器人",
  "first.board.title": "已有 Kanban 看板",
  "first.board.done": "Hermes 回報有可接收工作的看板。",
  "first.board.open": "尚無看板：請執行一次 hermes kanban init（或 hermes kanban boards create <name>）。",
  "first.board.unknown": "待後端回應後即可判斷。",
  "first.agents.title": "可執行工作的機器人",
  "first.agents.done": "Hermes 回報有可指派任務的機器人。",
  "first.agents.open": "未回報任何機器人：請以 hermes profile create <name> 建立一個。",
  "first.agents.unknown": "待後端回應後即可判斷。",
  "first.autonomy.title": "它可自主執行的範圍",
  "first.autonomy.done": "已由你在「設定」中設定。",
  "first.autonomy.open": "仍為內建的「手動」：每次啟動都需要你點擊。若想放寬，請在「設定」中變更。",
  "first.autonomy.unknown": "待後端回應後即可判斷。",
  "first.autonomy.go": "開啟設定",
  "first.project.title": "你的第一個專案",
  "first.project.done": "已有專案。",
  "first.project.open": "為它命名，並用一兩句話描述要建置的內容。",
  "first.project.unknown": "待後端回應後即可判斷。",
  "first.project.go": "建立專案",
  "first.plan.title": "為它建立計畫",
  "first.plan.done": "已有計畫——在上方選擇它即可檢視並啟動。",
  "first.plan.open": "在專案上按「規劃並建置」，或在建立專案前於「設定」中開啟「自動規劃」。",
  "first.plan.unknown": "待後端回應後即可判斷。",
  "first.plan.go": "前往專案",
  "replay.start": "重播",
  "replay.stop": "即時檢視",
  "replay.hint": "依事件日誌的紀錄逐步檢視節點狀態——不會重新執行任何內容",
  "replay.loading": "正在讀取此計畫的事件日誌 …",
  "replay.failed": "無法讀取事件日誌：{error}",
  "replay.empty": "目前尚無任何紀錄顯示此計畫的步驟有所變化——本外掛的日誌與看板皆無。",
  "replay.back": "上一步",
  "replay.forward": "下一步",
  "replay.play": "播放",
  "replay.pause": "暫停",
  "replay.scrubber": "在計畫歷程中的位置",
  "replay.step": "第 {n} / {of} 步 · {time} · {type} → {node}：{state}",
  "replay.note": "回顧已記錄的內容——本外掛的日誌，以及看板保留的每次嘗試（board.attempt.*）；不會重新執行任何內容，也不會補上未記錄的內容。",
  "revisions.button": "修訂 {n} ▾",
  "revisions.hint": "計畫的修訂版：每次儲存的原因、變更內容，以及影響到哪些既有卡片",
  "revisions.title": "此計畫的修訂版（{total}）",
  "revisions.rev": "修訂版 {n}",
  "revisions.nodes": "節點",
  "revisions.first": "第一個修訂版：計畫最初儲存時的樣子。",
  "revisions.same": "節點與連線與前一個修訂版相同。",
  "revisions.added": "+{count}（{names}）",
  "revisions.removed": "−{count}（{names}）",
  "revisions.changed": "已變更：{name}（{fields}）",
  "revisions.edges": "連線 +{added} / −{removed}",
  "revisions.impact": "影響到已有卡片的節點：{list}。修訂版絕不會變更卡片——卡片維持建立時的樣子。",
  "zoom.fullscreen": "全螢幕",
  "zoom.fullscreenExit": "結束全螢幕",
  "zoom.fullscreenHint": "只在整個螢幕上顯示計畫（按 Esc 離開）",
  "zoom.fullscreenExitHint": "返回工作室（按 Esc 效果相同）",
  "zoom.fullscreenUnavailable": "此視窗不允許全螢幕",
  "zoom.fullscreenFailed": "全螢幕遭拒：{error}",
  "minimap.label": "整個計畫的概覽；框線為你目前看到的範圍",
  "minimap.hint": "點擊以將計畫的該部分帶入視野",
  "settings.key.allowed_agents.label": "允許的代理",
  "settings.key.allowed_agents.summary": "協調器可將工作交給 Hermes 的哪些機器人。未勾選任何項目：Hermes 的所有機器人。凡是工作取得負責人之處——已儲存的計畫、代理選擇、每張新卡片——都會在伺服器端檢查，並寫入規劃者的簡報中。",
  "settings.agents.all": "所有機器人",
  "settings.agents.one": "允許 {name}",
  "settings.agents.unknown": "不在 Hermes 目前回報的機器人之中",
  "settings.agents.noneRead": "目前無法讀取機器人清單；保留目前的選擇。",
  "diag.title": "診斷",
  "diag.save": "儲存診斷資訊",
  "diag.saveHint": "儲存支援檔案：版本、大小、探測結果與最近的問題——不含計畫、提示詞或金鑰",
  "diag.loading": "正在讀取診斷資訊 …",
  "diag.what": "支援案件所需的資訊，從此機器人讀取：版本、資料大小、每項功能探測，以及事件日誌記錄的最近問題。",
  "diag.versions": "{plugin} · 結構描述 {schema} · Hermes {hermes}",
  "diag.size": "{dir} 中共 {mb} MB",
  "diag.probes": "探測：{ok} 項正常，{other} 項異常",
  "diag.noProblems": "最近 2000 個事件中沒有問題。",
  "diag.noBackups": "尚無備份——更新變更資料庫時會建立一份，或立即以「立即備份」建立。",
  "diag.backups": "保留了 {count} 份備份（移轉前與手動要求時），最新的一份：{newest}（位於資料庫旁的 backups/ 中）。",
  "diag.problems": "最近 2000 個事件中有 {count} 個問題——最新的：",
  "diag.saved": "已提供為 {file}。",
  "diag.note": "檔案中不包含：計畫、提示詞、任務內容、留言、酬載、票證與金鑰；你的家目錄會寫成 ~。問題的原因可能以標題指出某個計畫或卡片——分享檔案前請先閱讀。",
  "emergency.button": "緊急停止",
  "emergency.resumeButton": "停止後恢復",
  "emergency.hint": "立即暫停所有開啟中的計畫——僅限我們的下一步；Hermes 仍會繼續調度已就緒的項目",
  "emergency.title": "緊急停止",
  "emergency.scope": "這會立即讓協調器停止為所有開啟中的計畫建立或變更 Kanban 工作。它不會阻止 Hermes 的調度器啟動已就緒的卡片，正在執行的工作者也會完成目前這一輪——若要立即停止某一個，請從節點檢查器開啟其工作階段並在那裡停止。",
  "emergency.ack.stop": "這會立即暫停全部 {count} 個開啟中的計畫。已就緒的卡片與正在執行的工作者不會因此停止。",
  "emergency.ack.resume": "這會恢復被緊急停止暫停的 {count} 個計畫，各自回到原本的狀態；你自己暫停的計畫維持暫停。",
  // ── tabs ────────────────────────────────────────────────────────────────────
  "tab.graph": "工作流程",
  "tab.board": "看板與匯入",
  "tab.agents": "代理",
  "tab.sessions": "工作階段",
  "tab.attention": "需要處理（{count}）",
  // ── backend / channel badges ────────────────────────────────────────────────
  "badge.backend.ok": "後端可連線",
  "badge.backend.unreachable": "後端無法連線",
  "badge.backend.mismatch": "面板與後端版本不符",
  "badge.live": "即時",
  "badge.stale": "已過時",
  "badge.pending": "尚未讀取",
  "badge.plain": "已讀取",
  // ── graph pane ──────────────────────────────────────────────────────────────
  "graph.workflows": "工作流程",
  "graph.graph": "圖形",
  "graph.events": "即時事件日誌",
  "graph.noWorkflow": "尚無工作流程——必須先建立計畫才能繪製圖形。",
  "graph.selectWorkflow": "選擇工作流程",
  // ── node inspector ──────────────────────────────────────────────────────────
  "inspector.title": "節點檢查器",
  "step.attempt": "第 {n} 次嘗試",
  "step.assignment": "指派",
  "step.agent": "機器人：{agent}",
  "step.ranAs": "本次嘗試以 {profile} 執行",
  "step.why": "為什麼是這個機器人？",
  "why.none": "此步驟尚未指派給任何人。",
  "why.fromPlan": "計畫為此步驟指定了這個機器人。",
  "why.chosenByPerson": "由 {who} 為修訂 {rev} 選擇。",
  "why.chosenByAgent": "由代理 {who} 為修訂 {rev} 選擇。",
  "why.role": "其角色：{role}",
  "why.noRole": "未為其記錄角色（設定 ▸ 每個機器人的用途）。",
  "why.allowed": "它在允許清單中。",
  "why.notAllowed": "它不在允許清單中（{list}）：不會為其建立卡片。",
  "step.purpose": "此步驟的用途",
  "step.result": "應產出：{result}",
  "step.activity": "即時活動",
  "step.callNow": "{name} …（執行中）",
  "step.noLiveCalls": "目前沒有工作者在呼叫工具（上次執行：{status}）。",
  "step.noRunYet": "卡片已存在；尚無工作者接手。",
  "step.noCard": "尚無卡片：此步驟尚未開始。",
  "step.openLive": "開啟即時工作階段",
  "step.openNoSession": "看板尚未列出此步驟的工作者工作階段。",
  "step.instruct": "傳送指示",
  "step.instructHint": "在此步驟的卡片上寫留言；其工作者會讀取",
  "step.instructNoCard": "步驟開始前沒有可寫入的卡片。",
  "step.instructPlaceholder": "工作者應做什麼或了解什麼？",
  "step.instructEmpty": "請先寫下指示。",
  "step.instructAck": "你的文字會作為留言加到卡片 {task}，{agent} 會在下一輪讀取；不會停止或重新啟動該步驟。",
  "step.details": "技術細節",
  "inspector.noNode": "未選擇節點。點擊圖形中的節點即可查看它正在做什麼。",
  "inspector.assignee": "負責人",
  "inspector.status": "狀態",
  "inspector.lease": "租約",
  "inspector.dependencies": "相依項目",
  "inspector.nextStep": "下一步",
  // ── board pane ──────────────────────────────────────────────────────────────
  "board.title": "Kanban 看板（唯讀）",
  "board.importPreview": "匯入預覽",
  "board.empty": "此主機上沒有可讀取的 Kanban 看板。",
  // ── agents pane ─────────────────────────────────────────────────────────────
  "agents.title": "代理登錄",
  "agents.count": "{count} 個代理",
  "agents.empty": "此協調器尚未設定任何代理。",
  // ── sessions ────────────────────────────────────────────────────────────────
  "sessions.live": "即時工作階段——主機 session.active_list",
  "sessions.stored": "已儲存的工作階段——主機 session.list",
  "sessions.seen": "我們自己的日誌中出現過的工作階段",
  "sessions.rows": "{count} 列",
  "sessions.empty": "尚未觀察到任何工作階段。",
  // ── attention ───────────────────────────────────────────────────────────────
  "attention.title": "需要處理",
  "attention.empty": "目前沒有需要人處理的事項。",
  "attention.open": "待處理",
  "attention.resolved": "已解決",
  "attention.reply": "回覆",
  "attention.sendReply": "送出回覆",
  "attention.limits": "此清單無法說明的事項",
  // ── controls ────────────────────────────────────────────────────────────────
  "control.pause": "暫停",
  "control.resume": "恢復",
  "control.paused": "已暫停",
  "control.running": "執行中",
  "control.ack": "我已閱讀此操作的作用",
  "control.cancel": "取消",
  "control.noWorkflow": "未選擇工作流程——暫停是以工作流程為單位。",
  // ── generic states ──────────────────────────────────────────────────────────
  "state.loading": "載入中…",
  "state.empty": "沒有可顯示的內容。",
  "state.error": "讀取失敗——{error}",
  "state.noSelection": "未選擇任何項目。",
  "state.retry": "再試一次",
  // ── host state card ─────────────────────────────────────────────────────────
  "host.title": "環境",
  "host.viewport": "視窗",
  "host.statusbar": "狀態列",
  // ── autonomy control ────────────────────────────────────────────────────────
  "policy.title": "自主權",
  "policy.current": "目前生效的自主權（重新讀取）：{mode}",
  "policy.noWorkflow": "未選擇工作流程——自主權是以工作流程為單位",
  "policy.noChange": "請先變更模式或某個限制；傳送目前已生效的設定只會寫入一筆稽核記錄",
  "policy.send": "套用",
  "policy.ack": "這會變更 {plugin} 無需再次詢問你即可執行的範圍：從「{from}」改為「{to}」。它無法授予 Hermes 本身不給的權限，也絕不允許代理提高自己的自主權。",
  "policy.mode.manual": "手動——每一步之前都先詢問",
  "policy.mode.assisted": "輔助——先執行，再回報讓我否決",
  "policy.mode.autonomous": "自主——在上述限制內執行",
  "policy.mode.unattended": "無人值守——只有排程顧問，不做任何編輯",
  "policy.mode.short.manual": "手動",
  "policy.mode.short.assisted": "輔助",
  "policy.mode.short.autonomous": "自主",
  "policy.mode.short.unattended": "無人值守",
  "limit.max_parallel_tasks.label": "同時卡片數",
  "limit.max_parallel_tasks.hint": "計畫中可同時執行的卡片數；啟動時不會建立更多",
  "limit.max_agents.label": "同時機器人數",
  "limit.max_agents.hint": "可同時處理此計畫的機器人數",
  "limit.max_fan_out.label": "每次分支的數量",
  "limit.max_fan_out.hint": "一次分支可並行啟動的步驟數",
  "limit.max_nodes.label": "計畫中的步驟數",
  "limit.max_nodes.hint": "此工作流程可容納的最大計畫",
  "limit.max_automatic_retries.label": "每步自動重試次數",
  "limit.max_automatic_retries.hint": "步驟自身許可的上限；0 表示無人確認不重試",
  "limit.max_automatic_recoveries_per_workflow.label": "每個計畫的自動復原次數",
  "limit.max_automatic_recoveries_per_workflow.hint": "超過後，後續問題都進入「需要處理」",
  "limit.blocked_attention_window_s.label": "封鎖多少秒後產生事項",
  "limit.blocked_attention_window_s.hint": "卡片封鎖多久後成為「需要處理」事項",
  "policy.limitInvalid": "僅限範圍內的整數：{limits}",
  "policy.ackLimits": "同時變更：{limits}。",
  "head.mode": "模式：{mode}",
  "head.attention": "{count} 項需要處理",
  "head.attentionOne": "1 項需要處理",
  "head.attentionHint": "開啟此計畫的「需要處理」",
  // ── create a workflow ───────────────────────────────────────────────────────
  "create.new": "新增工作流程",
  "create.cancel": "取消",
  "create.key": "鍵值（唯一，用於再次找到此工作流程）",
  "create.title": "標題（選填）",
  "create.graph": "以 JSON 表示的計畫——節點與連線",
  "create.noKey": "必須提供鍵值：這是再次找到此工作流程的方式",
  "create.send": "儲存計畫",
  "create.ack": "這會將計畫儲存在本外掛自己的資料庫中。它不會建立 Kanban 任務、不會啟動代理，也不會動到任何儲存庫——建立任務是另一個需另行確認的步驟。",
  "create.invalid": "計畫未送出：{error}",
  "create.none": "本外掛自己的資料庫中尚無工作流程。這裡沒有任何偽造內容：在儲存修訂版之前，圖形、檢查器與驗證報告都會保持空白。",
  "create.close": "關閉",
  // ── import a board ──────────────────────────────────────────────────────────
  "import.send": "將此看板採用為計畫",
  "import.ack": "這會將你正在檢視的看板採用為本外掛的工作流程。它以唯讀方式讀取該看板，只寫入我們自己的資料列——不會建立、編輯或重新指派任何 Kanban 任務，也不會啟動任何項目。",
  "import.blocked": "預覽中有驗證錯誤，匯入會儲存一個無法啟動的計畫：請修正看板或選擇其他看板",
  // ── assign an agent ─────────────────────────────────────────────────────────
  "assign.title": "指派機器人",
  "assign.send": "指派",
  "assign.ack": "這會將「{agent}」記錄為節點「{node}」的代理。它只寫入我們自己的資料列——不建立 Kanban 任務、不啟動任何項目，也不授予任何權限。",
  "assign.pick": "請從上方清單選擇設定檔：後端將該選擇視為使用者的選擇，沒有它就沒有做出選擇的證據",
  "assign.bound": "此節點已繫結到 Kanban 任務；Hermes 沒有重新指派工具，因此負責人在建立時就已固定",
  "assign.same": "這已經是此節點的負責人",
  "assign.noOptions": "尚未讀取到任何負責人選項：/agents 尚未回應，或此主機沒有設定檔",
  // ── projects ────────────────────────────────────────────────────────────────
  "project.title": "專案",
  "project.none": "尚無專案。專案是你的歸檔系統：它存放計畫，刪除專案不會刪除其中任何計畫。",
  "project.new": "新增專案",
  "project.more": "更多 …",
  "project.moreFor": "「{name}」的更多動作",
  "project.export": "匯出",
  "project.exportHint": "將此專案儲存為檔案：包含其計畫的每個修訂版與其設定——不含 Kanban 卡片與自主權",
  "project.exported": "已提供為 {file}——含每個修訂版的計畫；不含 Kanban 繫結與自主權。",
  "project.exportFailed": "匯出失敗：{error}",
  "project.duplicate": "複製",
  "project.copyName": "{name}（副本）",
  "project.ack.duplicate": "這會建立新專案「{to}」，其中含有「{name}」的 {count} 個計畫的副本；副本以「手動」模式的草稿開始，不含 Kanban 卡片。",
  "project.import": "匯入",
  "project.importPick": "從匯出檔案匯入專案",
  "project.importPreview": "來自 {file} 的 {plans} 個計畫，共 {revisions} 個修訂版",
  "project.importLeavesOut": "檔案絕不會攜帶：Kanban 卡片（匯入的計畫一開始未繫結）、自主權（每個計畫都以「手動」開始）、事件、「需要處理」項目與規劃執行紀錄。",
  "project.importInvalid": "無法匯入此檔案：{reason}",
  "project.ack.import": "這會以此檔案中的 {plans} 個計畫建立專案「{to}」；它們以「手動」模式的草稿開始，不含 Kanban 卡片。",
  "project.importClose": "關閉",
  "project.search": "搜尋專案",
  "project.searchPlaceholder": "依名稱、目標或 ID 搜尋",
  "project.searchCount": "{shown} / {total}",
  "project.searchNone": "沒有符合「{query}」的專案。",
  "project.name": "名稱",
  "project.goal": "要建置什麼？（一兩句話就夠了；規劃者會閱讀它）",
  "project.ack.createAndPlan": "這會在本外掛自己的資料庫中開啟一個專案，並且——因為「設定」中已開啟「自動規劃」——立即啟動一個 Hermes 代理工作階段，以你設定的模型為它進行規劃，這可能會耗用 token。",
  "skew.backendBehind": "已更新，但尚未生效：此面板為 v{pane}，而閘道仍在執行後端 v{backend}。請重新啟動閘道（`hermes gateway restart`）並重新載入此分頁；在此之前，任何比 v{backend} 新的功能——設定、規劃、專案進度——都無法使用或顯示為未知。",
  "skew.paneBehind": "此面板（v{pane}）比閘道執行的後端（v{backend}）舊。請重新載入此分頁，讓應用程式載入已安裝的面板。",
  "scope.profile": "設定檔：{profile}",
  "scope.profileHint": "協調器跟隨目前焦點所在的對話：它讀取、寫入與啟動的一切——專案、計畫、規劃代理——都屬於此設定檔。若要在其他設定檔中工作，請將焦點移至該設定檔的對話。",
  "badge.backend.notHere": "此設定檔中尚未設定",
  "notHere.title": "設定檔「{profile}」中尚未設定",
  "notHere.body": "此面板屬於 Hermes Desktop，會出現在每個設定檔中，但協調器本身——其資料、工具與後端——是依設定檔分別設定的。目前焦點所在的對話屬於設定檔「{profile}」，而那裡沒有協調器後端回應：它未安裝在該設定檔中，或未啟用。因此這裡不會讀取任何內容，也不會誤寫入其他設定檔。",
  "notHere.switch": "你可以將焦點移至已設定協調器之設定檔的對話——面板會立即跟隨——",
  "notHere.install": "若要在「{profile}」中設定，請在外掛的資料夾中執行以下兩行，並重新啟動閘道一次：",
  "progress.unknown": "進度未知：閘道中執行的後端尚未回報進度（見上方通知）。",
  "control.pauseNoWorkflow": "暫停：未選擇工作流程",
  "control.statusReread": "工作流程狀態（重新讀取）：{status}",
  "control.alreadyPaused": "此工作流程已暫停",
  "control.alreadyRunning": "此工作流程未暫停",
  "confirm.sending": "傳送中…",
  "emergency.do.stop": "停止所有計畫",
  "emergency.do.resume": "恢復已停止的計畫",
  "advisor.job.create": "建立排程檢查",
  "project.importDo": "匯入專案",
  "project.createDo": "建立專案",
  "project.createAndPlanDo": "建立並規劃",
  "project.confirm.archive": "封存「{name}」？",
  "project.confirm.restore": "將「{name}」放回清單？",
  "project.confirm.delete": "刪除專案「{name}」？",
  "settings.resetDo": "重設",
  "verdict.save": "儲存判定",
  "task.createDo": "建立卡片",
  "handoff.do.comment": "發布留言",
  "handoff.do.link": "連結卡片",
  "handoff.do.review": "送交審查",
  "handoff.do.unblock": "解除封鎖",
  "pause.effect.pause": "協調器會停止為「{name}」建立或變更 Kanban 工作。Hermes 的調度器「不會」停止：已就緒的卡片仍會繼續交給工作者。",
  "pause.effect.resume": "協調器可再次為「{name}」建立及變更 Kanban 工作。狀態會回到執行中（若沒有修訂版則回到已驗證）；它不會猜測暫停前的狀態——看板才是工作的真實依據。",
  "retry.do": "再試一次",
  "attention.replyDo": "送出回答",
  "template.confirmDelete": "刪除範本「{name}」？",
  "confirm.delete": "刪除",
  "template.saveDo": "儲存範本",
  "confirm.title": "{action}？",
  "confirm.cancel": "取消",
  "view.label": "檢視",
  "view.hint": "「簡易」顯示規劃與追蹤工作所需的內容；「專家」另外顯示版本、事件記錄、修訂雜湊、看板匯入、工作階段與 JSON 編輯器。",
  "view.simple": "簡易",
  "view.expert": "專家",
  "task.section": "為此步驟建立卡片",
  "handoff.section": "處理卡片",
  "log.pause": "暫停讀取",
  "log.pauseHint": "在你重新切回即時之前，停止讀取新事件",
  "log.resume": "切回即時",
  "log.resumeHint": "重新讀取新事件",
  "status.readFailed": "狀態讀取失敗——{error}",
  "pane.intro": "規劃並追蹤由多個代理共同完成的工作。專案存放計畫；計畫是工作流程圖，其中的步驟會成為 Kanban 卡片。在寫入任何內容之前——專案或卡片、交接、回答、暫停、恢復、完成計畫、設定、規劃代理——都會有一個小視窗說明將發生什麼，並等待你確認。不會在你背後調度任何工作：由 Hermes 自己的調度器決定卡片何時執行。「專家」檢視（右上角）會顯示每個檢視的讀取來源。",
  "row.transport": "傳輸",
  "row.policy": "政策",
  "row.tasks": "任務",
  "row.kanban": "Kanban",
  "row.contentHash": "內容雜湊",
  "row.board": "看板",
  "row.bindings": "繫結",
  "row.projectionRows": "投影資料列",
  "row.id": "ID",
  "row.type": "類型",
  "row.assignee": "負責人",
  "row.retries": "重試次數",
  "row.prompt": "提示詞",
  "row.boundTask": "繫結的任務",
  "row.derivedState": "推導狀態",
  "row.kanbanStatus": "Kanban 狀態",
  "row.lease": "租約",
  "row.basis": "依據",
  "row.seenAt": "觀察時間",
  "row.targetTask": "目標任務",
  "row.focusedSession": "焦點工作階段",
  "row.focusedProfile": "焦點設定檔",
  "row.activeSession": "使用中的工作階段",
  "row.gatewaySocket": "閘道通訊端",
  "row.busy": "忙碌",
  "row.profile": "設定檔",
  "row.model": "模型",
  "row.cwd": "工作目錄",
  "row.viewport": "檢視區",
  "row.workflow": "工作流程",
  "row.nodeTask": "節點 / 任務",
  "row.problem": "問題",
  "row.observedCause": "觀察到的原因",
  "row.tried": "已嘗試",
  "row.options": "選項",
  "row.recommendation": "建議",
  "row.waiting": "等待中的步驟",
  "row.afterAnswer": "你回答後",
  "value.noStepWaits": "未指明計畫中的步驟",
  "after.reply_resumes": "你的回覆會作為卡片留言傳給工作者；它可以繼續",
  "after.retry_or_change": "重試該步驟，或變更步驟或其機器人",
  "after.unblock_or_change": "卡片在看板上等待：在那裡解除封鎖，或變更計畫",
  "after.fix_plan": "沒有任何執行：儲存一個修正後的計畫修訂",
  "after.recreate": "重新建立該步驟的卡片，或從看板匯入",
  "after.check_board": "查看看板，然後對齊計畫",
  "after.decide": "由人決定；不會自動發生任何事",
  "row.modeContext": "模式脈絡",
  "row.created": "建立時間",
  "row.taskNow": "任務現況",
  "row.pauseMeans": "暫停代表",
  "row.replyDoor": "回覆管道",
  "col.node": "節點",
  "col.rule": "規則",
  "col.finding": "發現",
  "col.taskCreated": "任務已建立",
  "col.assignee": "負責人",
  "col.status": "狀態",
  "col.type": "類型",
  "col.nodeTask": "節點 / 任務",
  "col.source": "來源",
  "col.at": "時間",
  "col.agent": "代理",
  "col.profile": "設定檔",
  "col.onBoard": "在看板上",
  "col.gateway": "閘道",
  "col.model": "模型",
  "col.skills": "技能",
  "col.task": "任務",
  "col.lease": "租約",
  "col.fails": "失敗",
  "col.session": "工作階段",
  "col.messages": "訊息",
  "col.lastActive": "最後活動",
  "col.title": "標題",
  "col.started": "開始",
  "col.host": "主機",
  "col.events": "事件",
  "col.last": "最後",
  "value.yes": "是",
  "value.no": "否",
  "value.unknown": "未知",
  "value.untitled": "（未命名）",
  "value.notBound": "—（未繫結）",
  "value.policyDefault": "政策預設值",
  "value.noBinding": "—（無繫結）",
  "value.neverObserved": "—（從未觀察到）",
  "value.noneFocused": "—（無焦點）",
  "value.freshDraft": "—（全新草稿）",
  "value.detached": "—（已分離）",
  "value.narrow": "窄",
  "value.nothingObserved": "—（沒有記錄任何觀察）",
  "value.nothingRecorded": "—（沒有紀錄）",
  "value.noneOffered": "—（未提供）",
  "call.noReply": "沒有收到回應，因此此頁面無法判斷是否已寫入任何內容。以下不做任何斷言；請重新載入並讀取實際狀態。再按一次是安全的——{handoff} 與 {create} 對重複請求會回應「已執行」——但那是後端的保證，而非此面板的證據。",
  "call.limitBreached": "超出限制：{limit}",
  "call.dismiss": "關閉回應",
  "call.details": "詳細資訊",
  "call.lessDetails": "較少詳細資訊",
  "call.dismissNote": "只會隱藏此回應——不會重新傳送任何內容，也不會改變已發生的事",
  "graph.validationHead": "已儲存修訂版的驗證",
  "graph.gapNoProjection": "沒有投影資料列：此工作流程從未觀察到這些節點的狀態",
  "log.empty": "自游標 {cursor} 起沒有事件。此日誌是我們自己的僅附加資料表——尾端為空代表什麼都沒發生，而非資料來源故障。",
  "log.window": "顯示 {window} 列視窗中的最後 {shown} 列。游標是日誌中的位置，而非時間戳記。",
  "agents.sources": "設定檔來自 {source}；看板上的存在依據任務上出現過的負責人。分散式模式：{distributed}。",
  "agents.default": "預設",
  "agents.seenOnTasks": "出現在任務上",
  "agents.neverAssigned": "從未被指派",
  "agents.gatewayRunning": "執行中",
  "agents.gatewayStopped": "已停止",
  "board.importPreviewTitle": "匯入預覽——這些任務會變成什麼",
  "board.previewNodes": "{count} 個節點",
  "board.previewFindings": "{errors} 個錯誤 · {warnings} 個警告",
  "inspector.relatedEvents": "提及此節點的最近事件",
  "inspector.nothingSelected": "未選擇任何項目。檢查器只顯示已儲存修訂版與投影實際包含的內容——沒有繫結也沒有投影資料列的節點會如實說明，而不是猜測。",
  "task.notTaskNode": "{type} 不是任務節點（任務、審查與復原節點才是），因此此節點永遠不會成為 Kanban 任務。",
  "task.alreadyBound": "此節點已繫結到任務 {task}，因此沒有可建立的項目。",
  "task.agentsLoading": "代理清單尚未載入，因此沒有可選擇的負責人。載入前不會送出任何內容——捏造的名稱會被拒絕。",
  "task.noAgents": "代理清單中沒有設定檔，也沒有在看板上出現過的負責人，因此沒有真實對象可選。沒有負責人的任務絕不會被建立。",
  "task.pickAssignee": "請從上方清單選擇設定檔。該選擇就是政策要求的「人的選擇」；沒有它就不會建立任務。",
  "task.createBlurb": "在此工作流程所固定的看板（{workflow}）上建立一個 Kanban 任務。Hermes 沒有重新指派工具，因此你在此選擇的負責人在建立時即固定。",
  "task.assigneeFromList": "負責人（來自代理清單）",
  "task.assigneeLoading": "負責人（代理清單尚未載入）",
  "task.createAck": "這會在看板上為節點「{node}」建立一個真實的 Kanban 任務，指派給 {assignee}——建立時即固定，因為 Hermes 無法重新指派。由 Hermes 的調度器而非本外掛決定它何時執行。",
  "handoff.kind.comment": "留言",
  "handoff.kind.link": "連結",
  "handoff.kind.review": "審查",
  "handoff.kind.unblock": "解除封鎖",
  "handoff.blurb.comment": "在繫結的任務上撰寫留言。由主機決定哪個工作者會看到它；本外掛不會喚醒工作階段。",
  "handoff.blurb.link": "事後新增父→子相依關係。它讓工作依順序可用；不會啟動任何項目。",
  "handoff.blurb.review": "將任務移至審查。若你指定審查者，主機會將任務重新指派給對方——這是主機自己的重新指派，不是我們的。",
  "handoff.blurb.unblock": "離開 blocked 狀態唯一被認可的方式。它會變更看板上任務的狀態；仍由調度器決定它何時執行。",
  "handoff.controlNode": "{type} 是控制流程節點；交接會寫入 Kanban 任務，而只有任務、審查與復原節點才有 Kanban 任務。",
  "handoff.noTask": "此節點沒有繫結的 Kanban 任務，因此沒有可交接的對象。請先建立任務，或匯入已有該任務的看板。",
  "handoff.emptyComment": "留言需要文字——空白留言會被拒絕，而不是以空白發布。",
  "handoff.noSummary": "審查請求需要已完成工作的摘要；沒有摘要就不會送出任何內容。",
  "handoff.noParent": "連結需要一個此工作流程擁有的父任務。此修訂版沒有記錄來自已繫結 Kanban 任務之節點的傳入連線，因此任何父任務都只是猜測——不提供任何選項。",
  "handoff.pickParent": "請選擇此節點應連結到哪一個已記錄的父項；清單列出修訂版自己的連線，因此是在真實的相依關係之間做選擇。",
  "handoff.bodyLabel": "文字——原封不動地作為留言發布到任務上",
  "handoff.summaryLabel": "摘要——已完成的工作（審查請求必填）",
  "handoff.reviewerLabel": "審查者（選填，來自代理清單）",
  "handoff.parentLabel": "父任務（此節點在修訂版 {revision} 中的傳入連線）",
  "handoff.unboundParents": "此節點有來自 {nodes} 的傳入連線，但這些節點都沒有繫結到此工作流程的 Kanban 任務，因此沒有可連結的對象。請先建立或匯入該父項。",
  "handoff.targetFallback": "繫結到 {node} 的任務",
  "handoff.ack.comment": "上方文字會作為留言發布到 Kanban 任務 {target}——任何閱讀該任務的人都看得到，且無法從這裡撤回。",
  "handoff.ack.link": "這會將 Kanban 任務 {parent} 連結為 {target} 的「父項」，因此看板會擱置 {target} 直到父項完成——這是其他工作現在要等待的相依關係。",
  "handoff.ack.review": "這會將 Kanban 任務 {target} 移至審查，這是其他設定檔看得到的寫入。",
  "handoff.ack.reviewTo": "這會將 Kanban 任務 {target} 移至審查並重新指派給 {reviewer}，這是其他設定檔看得到的寫入。",
  "handoff.ack.unblock": "這會解除看板上 Kanban 任務 {target} 的封鎖，使其可由 Hermes 的調度器調度。",
  "sessions.focusedMark": "（焦點）",
  "sessions.thisMark": "（此項）",
  "sessions.ids": "{count} 個工作階段 ID",
  "sessions.noIds": "我們的日誌中尚無任何事件帶有工作階段 ID。沒有 ID 的事件不足以證明有工作階段，此面板也不會自行推斷。",
  "attention.replyLabel": "回覆項目 #{id}——作為留言發布到任務 {task}",
  "attention.replyEmpty": "回覆是空的——它會被拒絕且項目仍維持待處理，因此不提供送出。",
  "row.question": "問題",
  "attention.questionsBadge": "{count} 個提問",
  "question.title": "worker 在提問 · {step}",
  "question.onCard": "問題在卡片 {task} 上——它的 worker 在沒有此外掛的機器人中執行，因此只有卡片上有原文。",
  "question.answerLabel": "你的回答——傳送到卡片 {task}",
  "question.ack": "你的回答會作為留言發布到卡片 {task}，卡片隨即繼續，{agent} 會讀取後繼續進行。",
  "attention.replyAckContinue": "你的回覆會作為留言發布到卡片 {task}，卡片隨即繼續——在此之前它會一直等待人員處理（項目 #{id}）。",
  "next.question": "{step} 在問你問題——請在 Needs Attention 中回答",
  "notify.question": "有 worker 在問你問題",
  "notify.questionOnCard": "問題在卡片上",
  "attention.replyAck": "上方文字會作為留言發布到 Kanban 任務 {task}，需要處理的項目 #{id} 會標記為已解決。由主機——而非本外掛——決定哪個工作者會讀到該留言，且它會以主機的身分顯示。",
  "attention.filter.open": "待處理",
  "attention.filter.resolved": "已解決",
  "attention.filter.dismissed": "已略過",
  "attention.filter.all": "全部",
  "attention.workflowValue": "{title} · 看板 {board} · 狀態 {status}",
  "attention.taskNowValue": "狀態 {status} · 工作階段 {session}",
  "attention.taskGone": "此項目指向的 Kanban 任務已不存在——{note}",
  "attention.noReplyBox": "沒有回覆欄：{note}",
  "attention.notOpen": "此項目的狀態為 {state}，因此不提供回覆——篩選器將它顯示為歷程紀錄。",
  "project.namePlaceholder": "版本說明",
  "project.goalPlaceholder": "根據變更記錄撰寫 0.5 版的版本說明",
  "define.titlePlaceholder": "版本說明機器人",
  "graphCanvas.empty": "尚無圖形——此工作流程尚未投影任何內容。",
  "graphCanvas.aria": "工作流程圖，{count} 個節點",
  "graphCanvas.lease": "租約 {lease}",
  "graphCanvas.type": "類型 {type}",
  "graphCanvas.state": "狀態 {state}",
  "node.state.planned": "已規劃",
  "node.state.ready": "就緒",
  "node.state.running": "執行中",
  "node.state.blocked": "已封鎖",
  "node.state.review": "審核中",
  "node.state.done": "已完成",
  "node.state.failed": "失敗",
  "node.state.cancelled": "已取消",
  "node.state.unknown": "未知",
  "node.state.not_started": "未開始",
  "node.toolcall": "工具呼叫：{tool}",
  "node.blocked.needs_input": "等待答覆",
  "node.blocked.dependency": "等待其他步驟",
  "node.blocked.capability": "需要其他機器人或工具",
  "node.blocked.transient": "因暫時性問題暫停",
  "node.blocked.stopped": "多次失敗後停止",
  "node.blocked.failed": "Hermes 在失敗後放棄",
  "node.blocked.other": "已封鎖",
  "lifecycle.draft": "草稿",
  "lifecycle.validated": "已驗證",
  "lifecycle.running": "執行中",
  "lifecycle.waiting": "等待中",
  "lifecycle.blocked": "已封鎖",
  "lifecycle.paused": "已暫停",
  "lifecycle.reviewing": "等待驗收",
  "lifecycle.completed": "已完成",
  "lifecycle.failed": "失敗",
  "lifecycle.abandoned": "已放棄",
  "canvas.root.subtitle": "規劃與編排 · {state}",
  "canvas.root.unknown": "編排器",
  "graphCanvas.selected": "已選取",
  "studio.readyToComplete": "依看板回報，所有任務皆已完成。「完成」會關閉此工作流程——它不會自行關閉。",
  "studio.resizeLeft": "調整檢查器欄寬——拖曳或按 ← →；按兩下或 Enter 重設",
  "studio.resizeRight": "調整計畫欄寬——拖曳或按 ← →；按兩下或 Enter 重設",
  "notify.one": "協調器需要你處理",
  "notify.many": "協調器需要你處理（{count} 個新項目）",
  "zoom.group": "畫布大小",
  "zoom.out": "縮小",
  "zoom.in": "放大",
  "zoom.fit": "符合大小",
  "zoom.fitHint": "讓計畫符合欄寬——不會小到無法閱讀；較寬的計畫可捲動",
  "graphCanvas.agent": "代理 {agent}",
  "worker.node.running": "已執行 {for} · {beat} 前有心跳",
  "worker.node.runningStep": "已執行 {for} · {step}",
  "worker.node.claimed": "已認領 · 工作者啟動中",
  "worker.node.quiet": "已 {quiet} 無心跳",
  "worker.node.ended": "{outcome} · {ago} 前",
  "dry.title": "會發生什麼事？——模擬執行",
  "dry.intro": "顯示啟動此計畫會做什麼——會出現哪些任務、順序為何、由誰執行、你的點擊決定了什麼、工作會在哪裡排隊、可能出什麼問題——而不建立任何內容，也不呼叫模型。",
  "dry.run": "顯示模擬執行",
  "dry.rerun": "重新計算",
  "dry.loading": "計算中…",
  "dry.failed": "無法計算模擬執行：{error}",
  "dry.noWrites": "模擬執行不會寫入任何內容、不會建立任務，也不會呼叫模型。",
  "dry.possible": "可以啟動",
  "dry.blocked": "目前還無法啟動",
  "dry.blocker.paused": "工作流程已暫停",
  "dry.blocker.no_board": "無法解析任何 Kanban 看板",
  "dry.blocker.policy": "自主權政策連經確認的點擊也拒絕",
  "dry.blocker.nothing_to_create": "每個任務都已存在或沒有人可執行",
  "dry.blocker.cards_at_once": "已達到同時卡片數：有卡片完成後再啟動更多",
  "dry.blocker.validator": "計畫未通過檢查 {code}",
  "dry.summary": "將建立 {create} 個 Kanban 任務（{skipped} 個因缺少負責人而略過）· {steps} 個依序步驟 · 最多同時 {parallel} 個 · 含自動重試最多 {attempts} 次嘗試",
  "dry.held": "因同時卡片數（{cap}）暫緩 {count} 個：{nodes}。有卡片完成後請再次啟動。",
  "dry.wavesHead": "順序",
  "dry.waveCapped": "——{width} 個可同時執行，政策允許同時 {atOnce} 個",
  "dry.criticalPath": "最長鏈：{path}",
  "dry.agentsHead": "誰會執行這些工作",
  "dry.col.tasks": "任務",
  "dry.col.provider": "提供方",
  "dry.col.known": "Hermes 已知",
  "dry.noAgents": "尚無任務有負責人。",
  "dry.permissionsHead": "權限",
  "dry.you.click": "你經確認的點擊足以啟動它（模式 {mode}）。",
  "dry.you.owed": "即使你點擊後仍缺少：{owed}",
  "dry.agent.may": "代理可以自行啟動這些任務（模式 {mode}）。",
  "dry.agent.mayNot": "代理不可自行啟動這些任務（模式 {mode}）；須由人啟動。",
  "dry.bottlenecksHead": "工作會在哪裡排隊",
  "dry.bottleneck.join": "{nodes} 要等待全部 {count} 個前置項目——由最慢的決定",
  "dry.bottleneck.gate": "{of} 個任務中有 {count} 個在等待 {nodes}",
  "dry.bottleneck.parallel_cap": "{nodes}：{count} 個可同時執行，政策允許同時 {of} 個",
  "dry.bottleneck.one_assignee": "{of} 個任務中有 {count} 個交給 {name}",
  "dry.noBottlenecks": "未發現瓶頸。",
  "dry.risksHead": "可能出什麼問題",
  "dry.severity.error": "阻擋",
  "dry.severity.warning": "警告",
  "dry.severity.info": "備註",
  "dry.risk.unassigned": "{nodes} 沒有選定或規劃的負責人；這些任務將被略過。",
  "dry.risk.unknown_assignee": "{nodes} 的負責人不在 Hermes 回報的代理清單中。",
  "dry.risk.paused": "工作流程已暫停；在恢復之前不會建立任何內容。",
  "dry.risk.no_board": "無法解析任何 Kanban 看板，因此啟動不會建立任何內容。",
  "dry.risk.agent_may_start": "在模式 {mode} 下，代理可以不經詢問你就啟動這些任務。",
  "dry.risk.no_spend_cap": "此工作流程未設定成本或 token 預算。",
  "dry.noRisks": "未發現會出問題的地方。",
  "dry.spend": "成本：Hermes 不提供外掛任何 token 或成本預測，因此此預覽不做估算。每個任務都以其負責人所設定的模型執行。",
  "dry.budget": "已宣告的預算：{usd} USD。",
  "progress.none": "尚無計畫——使用「規劃並建置」，或在「圖形」分頁中建立一個並連結到這裡。",
  "progress.aria": "專案進度 {percent} %",
  "progress.line": "{planned} 個任務中已完成 {done} 個 · {active} 個執行中 · {waiting} 個排隊中 · {stuck} 個需要處理 · {notStarted} 個尚未開始",
  "agent.failed": "規劃代理：交接失敗——{detail}",
  "agent.working": "規劃代理正在工作（工作階段 {session}）",
  "agent.waiting": "規劃代理正在等你（工作階段 {session}）",
  "agent.idle": "規劃代理已結束這一輪——請閱讀它的回覆（工作階段 {session}）",
  "agent.closed": "規劃工作階段 {session} 已非即時（已關閉，或閘道已重新啟動）；其對話仍有保存",
  "agent.open": "開啟工作階段",
  "agent.openFailed": "無法開啟工作階段：{error}",
  "project.showPlan": "顯示計畫：{title}（{done}/{planned}）",
  "plan.button": "規劃並建置",
  "plan.running": "正在將簡報交給新的代理工作階段…",
  "plan.ack": "這會在此設定檔中開啟一個新的 Hermes 代理工作階段，並傳送「{name}」的簡報給它。它以你設定的模型執行，可能會耗用 token。代理會使用協調器工具進行規劃；它是否也可以自行啟動任務或修復問題，由專案的自主權（「設定」分頁）決定，並由政策強制執行。",
  "plan.ok": "簡報已送至工作階段 {session}。代理正在規劃：其計畫會出現在此專案下與「圖形」分頁中，其提問則會出現在該工作階段中。",
  "plan.failed": "規劃未啟動（步驟：{stage}）：{error}",
  "plan.needsGoal": "請先加上描述：規劃者需要知道要建置什麼",
  "project.plans": "{count} 個計畫",
  "project.archive": "封存",
  "project.rename": "重新命名",
  "project.restore": "還原",
  "project.delete": "刪除",
  "project.close": "關閉",
  "project.nameRequired": "專案需要名稱",
  "project.ack.create": "這會在本外掛自己的資料庫中開啟一個專案。它存放計畫；不會建立 Kanban 任務，也不會動到任何儲存庫。",
  "project.ack.archive": "這只會將「{name}」從清單中隱藏。不會刪除任何內容——其 {count} 個計畫完全維持原處。",
  "project.ack.restore": "這會將「{name}」放回清單中。",
  "project.ack.delete": "專案「{name}」會連同其專案專屬設定與規劃紀錄，從本外掛的資料庫中移除。其計畫「不會」被刪除——它們會被保留，只是解除連結。不會動到任何 Kanban 任務、檔案、Hermes 工作階段或代理設定檔。",
  "project.ack.rename": "這會將專案「{name}」重新命名為「{to}」。只有名稱改變；其計畫、計畫的修訂版與每個 Kanban 任務都完全維持原狀。",
  "project.renameSame": "這已經是專案的名稱",
  "project.link": "連結計畫",
  "project.unlink": "解除連結",
  "project.pickWorkflow": "要連結的計畫",
  "project.noWorkflows": "尚無計畫——請先在「圖形」分頁中建立一個，再歸檔到這裡",
  "project.ack.link": "這會將「{plan}」歸檔到「{project}」下。它只變更一列連結資料；計畫與每個 Kanban 任務都完全維持原狀。",
  "project.ack.unlink": "這會將「{plan}」從「{project}」中移出。計畫本身不受影響——只移除連結。",
  // ── completing a workflow ───────────────────────────────────────────────────
  "complete.noWorkflow": "未選擇工作流程——完成是以工作流程為單位",
  "complete.status": "狀態（重新讀取）：{status}",
  "complete.alreadyDone": "此工作流程已顯示為已完成",
  "complete.send": "完成計畫",
  "verdict.title": "結果正確嗎？",
  "verdict.none": "尚無結論。在有人確認之前，這裡不會將計畫視為已檢查。",
  "verdict.nowAccepted": "{who} 已為修訂 {rev} 驗收（{at}）。",
  "verdict.nowChanges": "{who} 認為修訂 {rev} 需要修改（{at}）：{note}",
  "verdict.accept": "驗收",
  "verdict.changes": "需要修改",
  "verdict.note": "需要修改的內容",
  "verdict.notePlaceholder": "結果中缺少什麼或有什麼錯誤？",
  "verdict.needNote": "請先說明需要修改什麼。",
  "verdict.ackAccept": "這會將「此修訂的結果正確」作為你的陳述記錄下來。它本身不執行任何檢查。",
  "verdict.ackChanges": "這會將「結果需要你所寫的修改」作為你的陳述記錄下來。不會因此重新啟動任何內容。",
  "report.title": "結案報告",
  "report.goal": "目標：{goal}",
  "report.done": "已完成 {done}/{total} 個步驟",
  "report.recoveries": "復原：{count}",
  "report.open": "未處理事項：{count}",
  "report.noVerdict": "尚無結論",
  "report.accepted": "已由人驗收",
  "report.changes": "需要修改",
  "report.step": "步驟",
  "report.bot": "機器人",
  "report.state": "狀態",
  "report.took": "用時",
  "report.card": "卡片",
  "report.note": "結論備註：{note}",
  "report.basis": "根據本外掛的記錄和一次看板讀取產生；工作者的產出在其卡片上。",
  "complete.ack": "這會在本外掛自己的狀態欄中將「{name}」標記為已完成。Kanban 仍是工作的真實依據：上次讀取看板時仍顯示未完成的每張繫結卡片，都會回報為缺口，而不會被隱藏。",
  // ── read states, call outcomes, option labels ───────────────────────────────
  "read.reading": "{label}：讀取中…",
  "read.failed": "{label}：讀取失敗——{error}",
  "readState.workflowDetail": "工作流程詳細資訊",
  "readState.agentRegistry": "代理登錄",
  "readState.board": "看板",
  "readState.inspector": "檢查器",
  "readState.attention": "需要處理清單",
  "gaps.title": "此次讀取無法說明的事項",
  "gaps.more": "… 還有 {count} 項",
  "gaps.none": "此次讀取未回報任何缺口。",
  "call.theRequest": "請求內容",
  "call.sent": "{label}：已送出，等待回應…",
  "call.notSatisfied": "此呼叫未滿足：",
  "call.notCreated": "未建立：",
  "call.written": "已寫入",
  "call.refused": "已拒絕",
  "call.modePolicy": "{action} · 模式判定 {verdict}——{reason}",
  "call.allowed": "允許",
  "call.notAllowed": "不允許",
  "agents.runElsewherePresent": "介面存在（行為未經測量）",
  "badge.readAt": "讀取於 {at}",
  "graph.selectHead": "請在上方選擇工作流程以讀取其最新修訂版。",
  "agents.noneRead": "無法讀取任何代理。下方的缺口就是完整的答案。",
  "board.returned": "{returned} / {total}",
  "board.noTasks": "沒有任務",
  "board.noRows": "此看板中沒有任務資料列。本外掛從不讀取任務內容與結果，因此它們不會出現在這裡。",
  "board.readAt": "讀取於 {at}",
  "board.reread": "重新讀取看板",
  "graph.noBoundTasks": "沒有繫結的任務",
  "graph.boardUnknown": "看板未知（見缺口）",
  "graph.boardMissing": "{bound} 張卡片中有 {missing} 張不在看板上",
  "graph.boardCards": "看板：{total} 張中已完成 {done} 張 · {running} 張執行中 · {blocked} 張被封鎖",
  "graph.notReadable": "無法讀取圖形：{error}",
  "graph.noNodes": "此修訂版沒有節點。",
  "inspector.selectWorkflow": "選擇工作流程以檢查其節點。",
  "option.current": "目前",
  "option.select": "選擇…",
  "option.noAssignee": "沒有可用的負責人選項",
  "option.selectAssignee": "選擇負責人…",
  "option.noReviewer": "沒有可用的審查者選項",
  "option.leaveOwner": "— 保留目前的負責人 —",
  "option.noBoundParent": "此修訂版中沒有繫結的父任務",
  "option.selectParent": "選擇父項…",
  "host.callFailed": "主機呼叫未完成（閘道通訊端：{gateway}）。",
  "host.noStoredSessions": "主機未傳回任何已儲存的工作階段。",
  "sessions.logFailed": "工作階段日誌讀取失敗——{error}",
  "sessions.noneLive": "此閘道程序中沒有即時工作階段（閘道通訊端：{gateway}）。",
  "sessions.notIdle": "{count} 個非閒置",
  "sessions.push": "推送：sessions.changed ×{count}",
  "sessions.rereadHost": "重新讀取主機工作階段",
  "sessions.rereadLog": "重新讀取日誌",
  "inspector.reread": "重新讀取檢查器",
  "graph.rereadRevision": "重新讀取修訂版",
  "agents.rereadRegistry": "重新讀取登錄",
  "attention.reread": "重新讀取",
  "attention.totals": "待處理 {open} · 已解決 {resolved} · 已略過 {dismissed}",
  "attention.readUnknown": "看板讀取時間未知",
  "attention.none": "此次讀取中 {workflow} 沒有需要處理的項目。這是後端的回答，而非空白預設值：已查詢資料表且沒有符合的項目。",
  "attention.noneFiltered": "此次讀取中 {workflow} 沒有 {filter} 的需要處理項目。這是後端的回答，而非空白預設值：已查詢資料表且沒有符合的項目。",
  "attention.anyWorkflow": "任何工作流程",
  // ── settings tab ────────────────────────────────────────────────────────────
  "tab.settings": "設定",
  "tab.projects": "專案",
  "studio.root": "協調器",
  "studio.none": "未選擇工作流程——請在「工作流程」面板中選擇一個，或建立專案並讓它被規劃。",
  "noPlan.noProject.title": "還沒有專案",
  "noPlan.noProject.body": "建立一個專案並描述要建置的內容；它的計畫隨後會顯示在這裡。",
  "noPlan.noPlan.title": "還沒有附帶計畫的專案",
  "noPlan.noPlan.body": "在「專案」中開啟一個專案並按下「規劃並建置」；它的計畫隨後會顯示在這裡。",
  "noPlan.withoutProject": "沒有專案的計畫：{count}。它們會保留，但不在這裡顯示；專家檢視會顯示它們，在「專案」中可以把計畫連結到專案。",
  "studio.rev": "修訂版 {rev}",
  "studio.board": "看板 {board}",
  "studio.noBoard": "未固定看板",
  "metric.progress.label": "已驗證的進度",
  "metric.progress.basis": "僅計入已完成的任務，依看板回報",
  "metric.progress.none": "尚未規劃任何工作",
  "metric.tasks.label": "任務",
  "metric.tasks.detail": "{active} 個執行中 · {waiting} 個等待中 · {stuck} 個卡住",
  "metric.workers.label": "工作中的代理",
  "metric.workers.detail": "目前正在執行的卡片，讀取自看板",
  "metric.eta.label": "剩餘時間",
  "metric.eta.value": "未知",
  "metric.eta.detail": "Hermes 不回報執行時間，因此不做任何估算",
  "panel.plan.title": "專案計畫",
  "panel.plan.empty": "所選計畫尚無任務節點。",
  "panel.plan.count": "{planned} 個中已完成 {done} 個",
  "panel.plan.revision": "修訂 {rev} · 已完成 {done}/{total} 個步驟",
  "panel.plan.unphased": "其他步驟",
  "progress.title": "時間軸",
  "progress.span": "自 {from} 起",
  "progress.noTimes": "尚未執行任何內容，因此沒有時間可顯示。不繪製預測。",
  "progress.open": "仍在進行 — 進度條止於現在",
  "progress.closed": "已完成，依看板記錄",
  "progress.now": "現在",
  "progress.next": "下一步",
  "progress.toAttention": "回答",
  "progress.toStep": "查看",
  "next.answer": "回答：{problem}（{step}）",
  "next.accept": "所有步驟已完成：檢查結果並驗收，或要求修改。",
  "next.paused": "計畫已暫停：在你恢復之前不會開始新工作。",
  "next.start": "可開始：{step}（{agent}）及另外 {more} 個",
  "next.running": "執行中：{step}（{agent}）及另外 {more} 個",
  "next.startOne": "可開始：{step}（{agent}）",
  "next.runningOne": "執行中：{step}（{agent}）",
  "next.nothing": "目前沒有需要你處理的事項。",
  "next.completed": "計畫已完成。",
  "next.abandoned": "計畫已放棄。",
  "panel.order.title": "順序",
  "panel.order.note": "計畫的相依關係所允許的順序——不是時間軸：Hermes 不回報執行時間。",
  "panel.order.wave": "第 {n} 波",
  "panel.activity": "活動",
  "activity.all": "全部",
  "activity.selected": "所選節點",
  "row.worker": "工作者",
  "worker.trail.now": "目前：{name}",
  "worker.trail.recent": "最近：{list}",
  "worker.trail.none": "尚無工具呼叫",
  "worker.trail.unreadable": "無法讀取即時軌跡：{error}",
  "worker.trail.basis": "僅工具名稱——在此節點被選取且其嘗試執行期間，每 3 秒以唯讀方式從工作者設定檔自己的工作階段儲存區讀取；絕不包含參數、結果或文字",
  "worker.badge.running": "執行中",
  "worker.badge.claimed": "等待中",
  "worker.badge.quiet": "無動靜",
  "worker.badge.ended": "已結束",
  "worker.running": "第 {attempt} 次嘗試，於 {profile} 上已執行 {for} · {beat} 前有心跳",
  "worker.claimed": "第 {attempt} 次嘗試已於 {for} 前認領 · 其工作者工作階段尚未啟動",
  "worker.quiet": "第 {attempt} 次嘗試，於 {profile} 上 · 已 {quiet} 無心跳",
  "worker.ended": "第 {attempt} 次嘗試：{outcome} · {ago} 前",
  "worker.open": "開啟工作階段",
  "worker.openHint": "在設定檔「{profile}」中開啟工作者的工作階段（在你於其中寫入前皆為唯讀）",
  "inspector.nodes": "{count} 個節點",
  "inspector.node": "步驟",
  "scope.orchestrator": "協調器：{profile}",
  "scope.orchestratorHint": "此分頁的每次讀取、寫入與規劃工作階段都送往此機器人，無論焦點在哪個機器人的對話上。請在「設定 ▸ 外掛程式 ▸ Orchestrator」中變更。",
  "scope.follows": "跟隨焦點對話：{profile}",
  "choice.title": "協調器機器人",
  "choice.intro": "由一個機器人擔任協調器：它保存專案與計畫、執行規劃並掌握控制項。「協調器」分頁可在每個機器人的對話中使用，且一律與此機器人通訊。其他所有機器人仍是 Hermes 共用 Kanban 看板上的工作者。",
  "choice.currentIs": "協調器為「{profile}」。",
  "choice.none": "尚未選擇協調器：此分頁跟隨目前焦點所在的機器人對話。",
  "choice.checking": "檢查中…",
  "choice.ready": "就緒 · v{version}",
  "choice.missing": "尚未設定",
  "choice.error": "無法連線",
  "choice.use": "設為協調器",
  "choice.installIn": "若要在「{profile}」中設定，請在外掛的資料夾中執行以下指令，然後重新啟動閘道一次：",
  "choice.recheck": "再檢查一次",
  "choice.row": "協調器",
  "choice.placeholder": "選擇機器人…",
  "choice.noneReady": "還沒有任何機器人設定協調器；請在下方為其中一個設定。",
  "choice.setupOther": "在另一個機器人中設定",
  "choice.setupPick": "要設定的機器人",
  "choice.ask.title": "將「{profile}」用作協調器？",
  "choice.ask.body": "「{from}」中的專案與計畫會留在那裡。從現在起，協調器分頁會顯示並變更「{to}」中的專案與計畫。",
  "choice.clear": "改為跟隨焦點對話",
  "choice.open": "選擇協調器機器人",
  "choice.noRoutes": "此 Hermes Desktop 無法為外掛列出其機器人，因此此分頁跟隨目前焦點所在的對話。",
  "notHere.chosenTitle": "協調器機器人「{profile}」尚未設定",
  "notHere.chosenBody": "你已選擇「{profile}」作為協調器，但那裡沒有協調器後端回應（未安裝、未啟用，或版本比此分頁舊）。不會改為從任何其他機器人讀取或寫入。",
  "notHere.chooseOther": "或選擇另一個機器人作為協調器：",
  "notHere.choose": "或選擇一個機器人作為所有機器人的協調器——如此此分頁可在每個對話中使用：",
  "studio.pickWorkflow": "工作流程",
  "studio.noWorkflows": "尚無工作流程",
  "action.dryRun": "模擬執行",
  "action.newWorkflow": "新增工作流程",
  "action.needsWorkflow": "請先建立或選擇工作流程",
  "action.policy": "自主權",
  "action.autonomy": "自主權 {mode}",
  "action.complete": "完成",
  "action.pause": "暫停",
  "action.resume": "恢復",
  "canvas.meta": "看板 {board} · 已繫結 {bindings} 張卡片 · 修訂版雜湊 {hash}…",
  "bucket.done": "已完成",
  "bucket.active": "執行中",
  "bucket.waiting": "等待中",
  "bucket.stuck": "卡住",
  "bucket.not_started": "尚未開始",
  "settings.title": "協調器設定",
  "settings.intro": "這些設定決定協調器可以自行執行的範圍。它們只套用於協調器專案——一般 Hermes 對話、你的 Hermes 設定與其他外掛都不受影響。介面語言跟隨 Hermes Desktop。",
  "settings.scope.label": "套用範圍",
  "settings.scope.global": "所有專案（全域預設值）",
  "settings.scope.project": "專案：{name}",
  "settings.source.default": "內建預設值",
  "settings.source.global": "全域值",
  "settings.source.project": "僅限此專案",
  "settings.on": "開",
  "settings.off": "關",
  "settings.empty": "（空白）",
  "settings.change": "變更",
  "settings.reset": "重設為 {fallback}",
  "settings.send": "儲存",
  "settings.saved": "已儲存。",
  "settings.now": "目前：{value}",
  "settings.ask.title": "變更「{label}」？",
  "settings.ask.resetTitle": "重設「{label}」？",
  "settings.bots.title": "機器人及其用途",
  "settings.bots.summary": "Hermes 的所有機器人，自動偵測。開關決定協調器是否可以把工作交給它；這一行說明它的用途，規劃者據此指派工作。此行留空時，該機器人仍會被使用，只是沒有角色。",
  "settings.bots.roleLabel": "{name} 的用途",
  "settings.bots.rolePlaceholder": "這個機器人做什麼？例如：審查程式碼",
  "settings.bots.isDefault": "（預設）",
  "settings.bots.lastOn": "至少要有一個機器人可以接收工作。",
  "settings.bots.ask.on": "把工作交給「{name}」？",
  "settings.bots.ask.off": "不再把工作交給「{name}」？",
  "settings.bots.ack.on": "對於 {scope}，協調器從現在起可以把工作交給「{name}」。",
  "settings.bots.ack.off": "對於 {scope}，協調器不再把新工作交給「{name}」：指定它的計畫會被拒絕，也不會有新卡片指派給它。它已有的卡片會繼續執行。",
  "settings.bots.ask.roles": "儲存角色？",
  "settings.bots.ack.roles": "對於 {scope}：{changes}。從下一個計畫起，規劃者依這些角色指派工作。",
  "settings.bots.change.set": "{name} → 「{role}」",
  "settings.bots.change.clear": "{name} → 無角色",
  "settings.bots.source": "「{label}」：{source}",
  "settings.unchanged": "這已經是目前生效的值",
  "settings.tooLong": "上限為 {max} 個字元",
  "settings.ack.set": "這會將 {scope} 的「{label}」從「{from}」改為「{to}」。它會變更協調器在協調器專案中無需再次詢問你即可執行的範圍。",
  "settings.ack.reset": "這會移除 {scope} 已儲存的「{label}」；之後將改用 {fallback}。",
  "settings.key.default_autonomy.label": "新計畫的自主權",
  "settings.key.default_autonomy.summary": "手動：代理繪製計畫，啟動任務需要你點擊。輔助：它可以啟動任務並回報，讓你否決。自主：它在政策限制內行動。",
  "settings.key.auto_plan_on_create.label": "建立專案時自動規劃",
  "settings.key.auto_plan_on_create.summary": "一旦有附描述的專案，就立即啟動規劃代理。預設關閉，因為它會以你設定的模型啟動一個 Hermes 代理工作階段，可能會耗用 token。",
  "settings.key.agent_roles.label": "每個機器人的用途",
  "settings.key.agent_roles.summary": "每個機器人一行，格式為「機器人: 角色」。規劃者會閱讀它並據以指派工作，且會將審查交給與被檢查工作不同的機器人。沒有對應行的機器人仍可使用。",
  "settings.key.quiet_hours.label": "桌面通知的勿擾時段",
  "settings.key.quiet_hours.summary": "每日的時段，例如 22:00-07:00（依你電腦的時間），期間協調器不發送桌面通知。期間發生的事項會在時段結束時一次通知。空白：無。「需要處理」不受影響。",
  "settings.key.planner_instructions.label": "給規劃者的額外指示",
  "settings.key.planner_instructions.summary": "附加到每份規劃簡報：慣例、偏好的工具、應避免的事項。它是給規劃者的指引，絕不會凌駕安全規則。",
  "settings.choice.manual": "手動",
  "settings.choice.assisted": "輔助",
  "settings.choice.autonomous": "自主",
  // ── errors ──────────────────────────────────────────────────────────────────
  "error.noSession": "主機尚未開啟工作階段，因此無法執行此讀取。",
  "error.rpcMissing": "此主機版本未提供此動作所需的呼叫。"
};

// src/i18n.ts
var LOCALES = ["en", "zh", "zh-hant", "ja", "ar", "ru", "fr", "de", "es"];
var MESSAGES = { en, zh, "zh-hant": zhHant, ja, ar, ru, fr, de, es };
function nestMessages(messages) {
  const root = {};
  for (const [key2, value] of Object.entries(messages)) {
    const parts2 = key2.split(".");
    let node = root;
    for (const part of parts2.slice(0, -1)) {
      const next = node[part];
      if (next !== void 0 && typeof next === "object") {
        node = next;
      } else {
        const child = {};
        node[part] = child;
        node = child;
      }
    }
    const leaf = parts2[parts2.length - 1];
    if (leaf !== void 0) node[leaf] = value;
  }
  return root;
}
function pluginLocaleBundles() {
  return Object.fromEntries(LOCALES.map((locale) => [locale, nestMessages(MESSAGES[locale])]));
}
function interpolate(template, vars) {
  if (!vars) return template;
  return template.replace(
    /\{(\w+)\}/g,
    (match, name) => name in vars ? String(vars[name]) : match
  );
}
function translate(locale, key2, vars) {
  const table = MESSAGES[locale] ?? en;
  return interpolate(table[key2] ?? en[key2] ?? key2, vars);
}

// src/host-sessions.ts
var SESSIONS_CHANGED = "sessions.changed";
async function fetchStoredSessions(host9, limit = 25) {
  try {
    const result = await host9.request("session.list", { limit });
    const rows = Array.isArray(result?.sessions) ? result.sessions : [];
    return {
      ok: true,
      rows,
      gaps: [
        "session.list denies sub-agent and kanban sources (gateway-contract.generated.ts:7158), so worker sessions never appear here."
      ]
    };
  } catch (error) {
    return { ok: false, rows: [], gaps: [hostGap("session.list", error)] };
  }
}
async function fetchActiveSessions(host9) {
  try {
    const result = await host9.request("session.active_list", {});
    const rows = Array.isArray(result?.sessions) ? result.sessions : [];
    return { ok: true, rows, gaps: [] };
  } catch (error) {
    return { ok: false, rows: [], gaps: [hostGap("session.active_list", error)] };
  }
}
function hostGap(method, error) {
  const detail = error instanceof Error ? error.message : String(error);
  return `${method} failed: ${detail} — the gateway socket may not be open yet.`;
}
function createPulse() {
  let count = 0;
  let lastAt = null;
  const listeners = /* @__PURE__ */ new Set();
  return {
    notify: () => {
      count += 1;
      lastAt = Date.now();
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => count,
    lastAt: () => lastAt
  };
}
var sessionPulse = createPulse();

// src/api.ts
import { host } from "@hermes/plugin-sdk";

// src/payloads.ts
function setPolicyParams(input) {
  const params = {
    workflow_id: input.workflowId,
    mode: input.mode,
    confirmed: true
  };
  if (input.limits) params.limits = input.limits;
  return params;
}
function defineWorkflowParams(input) {
  const params = {
    key: input.key,
    graph: input.graph,
    confirmed: true
  };
  if (input.title) params.title = input.title;
  if (input.board) params.board = input.board;
  if (input.baseRevision !== void 0) params.base_revision = input.baseRevision;
  return params;
}
function importBoardParams(input) {
  const params = { confirmed: true };
  if (input.board) params.board = input.board;
  if (input.title) params.title = input.title;
  return params;
}
function assignAgentParams(input) {
  const params = {
    workflow_id: input.workflowId,
    node_id: input.nodeId,
    assignee: input.assignee,
    confirmed: true
  };
  if (input.reason) params.reason = input.reason;
  if (typeof input.expectedRevision === "number") params.expected_revision = input.expectedRevision;
  return params;
}
function createProjectParams(input) {
  const params = { name: input.name.trim(), confirmed: true };
  if (input.goal) params.goal = input.goal;
  if (input.description) params.description = input.description;
  if (input.repoPath) params.repo_path = input.repoPath;
  return params;
}
function renameProjectParams(input) {
  return { project_id: input.projectId, name: input.name.trim(), confirmed: true };
}
function retryStepParams(input) {
  return { workflow_id: input.workflowId, node_id: input.nodeId, confirmed: true };
}
function backupNowParams() {
  return { confirmed: true };
}
function recordVerdictParams(input) {
  const params = { workflow_id: input.workflowId, verdict: input.verdict, confirmed: true };
  if (input.note && input.note.trim()) params.note = input.note.trim();
  return params;
}
function advisorRunParams(input) {
  return input.workflowId ? { workflow_id: input.workflowId, confirmed: true } : { confirmed: true };
}
function advisorJobEnableParams() {
  return { action: "enable", confirmed: true };
}
function templateSaveParams(input) {
  const params = { workflow_id: input.workflowId, name: input.name.trim(), confirmed: true };
  if (input.description && input.description.trim()) params.description = input.description.trim();
  return params;
}
function templateDeleteParams(input) {
  return { template_id: input.templateId, confirmed: true };
}
function pauseAllParams(input) {
  return { paused: input.paused, confirmed: true };
}
function importProjectParams(input) {
  const params = { document: input.document, confirmed: true };
  if (input.name && input.name.trim()) params.name = input.name.trim();
  return params;
}
function duplicateProjectParams(input) {
  const params = { project_id: input.projectId, confirmed: true };
  if (input.name && input.name.trim()) params.name = input.name.trim();
  return params;
}
function archiveProjectParams(input) {
  const params = { project_id: input.projectId, confirmed: true };
  if (input.reason) params.reason = input.reason;
  return params;
}
function restoreProjectParams(input) {
  return { project_id: input.projectId, confirmed: true };
}
function deleteProjectParams(input) {
  return { project_id: input.projectId, intent: "delete", confirmed: true };
}
function projectLinkParams(input) {
  return { project_id: input.projectId, workflow_id: input.workflowId, confirmed: true };
}
function projectUnlinkParams(input) {
  return { project_id: input.projectId, workflow_id: input.workflowId, confirmed: true };
}
function completeWorkflowParams(input) {
  const params = { workflow_id: input.workflowId, confirmed: true };
  if (input.reason) params.reason = input.reason;
  return params;
}
function parseGraphText(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: `not valid JSON: ${error instanceof Error ? error.message : String(error)}` };
  }
  if (!parsed || typeof parsed !== "object") return { ok: false, error: "the plan must be a JSON object" };
  const candidate = parsed;
  if (!Array.isArray(candidate.nodes)) return { ok: false, error: 'the plan needs a "nodes" array' };
  if (candidate.edges !== void 0 && !Array.isArray(candidate.edges)) {
    return { ok: false, error: 'if given, "edges" must be an array' };
  }
  return {
    ok: true,
    graph: {
      nodes: candidate.nodes,
      edges: candidate.edges ?? []
    }
  };
}
function settingsSetParams(input) {
  const params = { key: input.key, confirmed: true };
  if (input.projectId) params.project_id = input.projectId;
  if (input.reset) params.reset = true;
  else params.value = input.value;
  return params;
}
function planStartParams(input) {
  return { project_id: input.projectId, confirmed: true };
}
function planRecordParams(input) {
  const params = { run_id: input.runId, state: input.state, confirmed: true };
  if (input.sessionId) params.session_id = input.sessionId;
  if (input.detail) params.detail = input.detail;
  return params;
}

// src/orchestrator.ts
var CHOICE_KEY = "orchestratorProfile";
function clean(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}
function makeChoiceStore(storage) {
  let memory = null;
  let current = clean(storage ? storage.get(CHOICE_KEY, null) : null);
  const listeners = /* @__PURE__ */ new Set();
  return {
    get: () => storage ? current : memory,
    set(profile) {
      const next = clean(profile);
      if (storage) {
        if (next === null) storage.remove(CHOICE_KEY);
        else storage.set(CHOICE_KEY, next);
        current = next;
      } else {
        memory = next;
      }
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}
function choiceLists(rows, chosen) {
  const key2 = (name) => name.trim().toLowerCase();
  const mine = chosen === null ? null : key2(chosen);
  const own = mine === null ? [] : [rows.find((r) => key2(r.profile) === mine) ?? { profile: chosen, probe: null }];
  const ready = [...own, ...rows.filter((r) => r.probe?.state === "ready" && key2(r.profile) !== mine)];
  const setup = rows.filter((r) => r.probe !== null && r.probe.state !== "ready");
  return { ready, setup, checking: rows.filter((r) => r.probe === null).length };
}
function isUnknownMethod(message2) {
  return /unknown method/i.test(message2) || /-32601/.test(message2) || /method not found/i.test(message2);
}
function isNotInstalledHere(error) {
  if (error === null) return false;
  return /\b404\b/.test(error) && /not found/i.test(error) || isUnknownMethod(error);
}
function probeFromAnswer(answer) {
  const body = answer ?? null;
  if (body && body.ok && typeof body.body?.plugin_version === "string") {
    return { state: "ready", version: body.body.plugin_version };
  }
  return { state: "error", detail: `unexpected answer (status ${body?.status ?? "—"})` };
}
function probeFromError(error) {
  const message2 = error instanceof Error ? error.message : String(error);
  return isUnknownMethod(message2) ? { state: "missing", detail: message2 } : { state: "error", detail: message2 };
}
function choosableProfiles(routes) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const route of [...routes].sort((a, b) => Number(b.mode === "local") - Number(a.mode === "local"))) {
    const name = route.profile.trim() || "default";
    const k = name.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(name);
  }
  return out;
}
var START_FLOW_KEY = "startFlow";
var START_FLOW_TTL_MS = 10 * 6e4;
function requestStartFlow(storage, profile, now = Date.now()) {
  storage?.set(START_FLOW_KEY, { flow: "new-project", profile: profile.trim().toLowerCase(), at: now });
}
function takeStartFlow(storage, profile, now = Date.now()) {
  if (!storage) return false;
  const raw = storage.get(START_FLOW_KEY, null);
  if (raw === null) return false;
  const flag = raw;
  const valid = typeof flag === "object" && flag.flow === "new-project" && typeof flag.profile === "string" && typeof flag.at === "number";
  if (!valid || now - flag.at > START_FLOW_TTL_MS) {
    storage.remove(START_FLOW_KEY);
    return false;
  }
  if (flag.profile !== profile.trim().toLowerCase()) return false;
  storage.remove(START_FLOW_KEY);
  return true;
}

// src/scope.ts
function key(profile) {
  const trimmed = (profile ?? "").trim().toLowerCase();
  return trimmed === "" ? "default" : trimmed;
}
function actingProfile(h) {
  const chosen = (h.chosen?.() ?? "").trim();
  if (chosen) {
    const connectionId2 = h.connectionId();
    return { profile: chosen, connectionId: connectionId2, viaGateway: key(chosen) === key(h.gatewayProfile()), chosen: true };
  }
  const owner = h.owner();
  const profile = (owner?.profile ?? "").trim() || h.focusedProfile().trim() || "default";
  const connectionId = owner?.connectionId ?? h.connectionId();
  const gatewayConnection = h.connectionId();
  const sameConnection = !connectionId || !gatewayConnection || connectionId === gatewayConnection;
  return { profile, connectionId, viaGateway: key(profile) === key(h.gatewayProfile()) && sameConnection, chosen: false };
}
async function routeFor(h, acting2) {
  if (h.profileRoutes) {
    const routes = await h.profileRoutes(acting2.connectionId ?? void 0).catch(() => []);
    const hit = routes.find((r) => key(r.profile) === key(acting2.profile) && (!acting2.connectionId || r.connectionId === acting2.connectionId));
    if (hit) return hit;
  }
  return acting2.profile;
}
function refuse(acting2, gateway) {
  throw new Error(`This Hermes Desktop cannot address profile "${acting2.profile}" from a plugin (no host.requestProfile), and its default door reaches profile "${gateway}" instead — nothing was sent, so nothing landed in the wrong profile. Focus a chat of profile "${gateway}" to use the orchestrator there.`);
}
async function scopedRequest(h, method, params, timeoutMs) {
  const acting2 = actingProfile(h);
  if (acting2.viaGateway) return h.request(method, params, timeoutMs);
  if (!h.requestProfile) refuse(acting2, h.gatewayProfile());
  const route = await routeFor(h, acting2);
  return h.requestProfile(route, method, params, timeoutMs);
}
async function scopedSequence(h, run) {
  const acting2 = actingProfile(h);
  if (acting2.viaGateway) return run(h.request);
  if (!h.requestProfile) refuse(acting2, h.gatewayProfile());
  const route = await routeFor(h, acting2);
  const requestProfile = h.requestProfile;
  const release = h.retainProfile ? await h.retainProfile(route) : null;
  try {
    return await run((method, params, timeoutMs) => requestProfile(route, method, params, timeoutMs));
  } finally {
    release?.();
  }
}

// src/api.ts
var choiceStore = makeChoiceStore(null);
var boundStorage = null;
var choiceListeners = /* @__PURE__ */ new Set();
function pluginStorage() {
  return boundStorage;
}
function bindChoiceStorage(storage) {
  boundStorage = storage ?? null;
  choiceStore = makeChoiceStore(storage ?? null);
  choiceListeners.forEach((listener) => listener());
}
var orchestratorChoice = {
  get: () => choiceStore.get(),
  set: (profile) => {
    choiceStore.set(profile);
    choiceListeners.forEach((listener) => listener());
  },
  subscribe: (listener) => {
    choiceListeners.add(listener);
    return () => {
      choiceListeners.delete(listener);
    };
  }
};
var hostScope = {
  owner: () => host.state.focusedSessionOwner?.get() ?? null,
  focusedProfile: () => host.state.profile.get() ?? "",
  // An older desktop without the atom also had `profile` = the gateway profile, so the two agree there.
  gatewayProfile: () => host.state.gatewayProfile?.get() ?? host.state.profile.get() ?? "",
  connectionId: () => host.state.connectionId.get(),
  chosen: () => orchestratorChoice.get(),
  request: (method, params, timeoutMs) => host.request(method, params, timeoutMs),
  ...typeof host.requestProfile === "function" ? { requestProfile: (route, method, params, timeoutMs) => host.requestProfile(route, method, params, timeoutMs) } : {},
  ...typeof host.profileRoutes === "function" ? { profileRoutes: (connectionId) => host.profileRoutes(connectionId) } : {},
  ...typeof host.retainProfile === "function" ? { retainProfile: (route) => host.retainProfile(route) } : {}
};
function acting() {
  return actingProfile(hostScope);
}
var scopedHost = {
  request: (method, params = {}, timeoutMs) => scopedRequest(hostScope, method, params, timeoutMs)
};
function inScopedSequence(run) {
  return scopedSequence(hostScope, run);
}
function restReachesActing() {
  const where = acting();
  if (!where.chosen) return true;
  const focused = host.state.focusedSessionOwner?.get()?.profile ?? host.state.profile.get() ?? "";
  const norm = (value) => value.trim().toLowerCase() || "default";
  return norm(focused) === norm(where.profile);
}
var PLUGIN_ID = "hermes-orchestrator";
var MutationTransportFailure = class extends Error {
  method;
  gaps;
  constructor(method, message2) {
    super(`${method}: ${message2}`);
    this.name = "MutationTransportFailure";
    this.method = method;
    this.gaps = ["the mutation never reached the gateway, so nothing was written"];
  }
};
var ReadFailure = class extends Error {
  status;
  gaps;
  constructor(message2, status, gaps) {
    super(message2);
    this.name = "ReadFailure";
    this.status = status;
    this.gaps = gaps;
  }
};
function qs(params) {
  const parts2 = [];
  for (const [key2, value] of Object.entries(params)) {
    if (value === void 0 || value === null || value === "") continue;
    parts2.push(`${encodeURIComponent(key2)}=${encodeURIComponent(String(value))}`);
  }
  return parts2.length ? `?${parts2.join("&")}` : "";
}
function gapsOf(body) {
  if (body && typeof body === "object") {
    const gaps = body.gaps;
    if (Array.isArray(gaps)) return gaps.filter((g) => typeof g === "string");
  }
  return [];
}
async function call(ctx, path, params = {}) {
  const target = `${path}${qs(params)}`;
  let answer;
  try {
    answer = await scopedRequest(hostScope, RPC.read, { path: target }, 8e3);
  } catch (error) {
    const message2 = error instanceof Error ? error.message : String(error);
    if (isUnknownMethod(message2) && restReachesActing()) {
      try {
        return await ctx.rest(target, { method: "GET", timeoutMs: 8e3 });
      } catch (restError) {
        const restMessage = restError instanceof Error ? restError.message : String(restError);
        throw new ReadFailure(`${path}: ${restMessage}`, 0, gapsOf(restError));
      }
    }
    if (isUnknownMethod(message2)) {
      throw new ReadFailure(`${path}: 404: {"detail":"Plugin not found"} — profile "${acting().profile}" has no orchestrator backend that answers the shared read (not installed, not enabled, or older than 0.5.5)`, 404, []);
    }
    throw new ReadFailure(`${path}: ${message2}`, 0, []);
  }
  if (answer && answer.ok && answer.status >= 200 && answer.status < 300) return answer.body;
  const status = Number(answer?.status ?? 0);
  const detail = answer?.body !== void 0 ? JSON.stringify(answer.body) : String(answer?.error ?? "no answer");
  throw new ReadFailure(`${path}: ${status}: ${detail}`, status, gapsOf(answer?.body));
}
function makeApi(ctx) {
  return {
    health: () => call(ctx, "/health"),
    status: () => call(ctx, "/status"),
    events: (input) => call(ctx, "/events", { after: input.after, workflow_id: input.workflowId, limit: input.limit }),
    detail: (workflowId) => call(ctx, `/workflows/${encodeURIComponent(workflowId)}`),
    validate: (workflowId) => call(ctx, `/workflows/${encodeURIComponent(workflowId)}/validate`),
    dryRun: (workflowId) => call(ctx, `/workflows/${encodeURIComponent(workflowId)}/dry-run`),
    agents: () => call(ctx, "/agents"),
    board: (input) => call(ctx, "/board", {
      board: input.board,
      status: input.status,
      assignee: input.assignee,
      limit: input.limit,
      preview: input.preview === false ? "0" : "1"
    }),
    preflight: () => call(ctx, "/preflight"),
    settings: (input = {}) => call(ctx, "/settings", input.projectId ? { project_id: input.projectId } : {}),
    projects: (input = {}) => call(ctx, "/projects", {
      include_archived: input.includeArchived ? "1" : "0"
    }),
    policy: () => call(ctx, "/policy"),
    attention: (input = {}) => call(ctx, "/attention", {
      workflow_id: input.workflowId,
      state: input.state,
      limit: input.limit
    }),
    workerTrail: (input) => call(ctx, "/worker-trail", { task_id: input.taskId, board: input.board ?? void 0 }),
    diagnostics: () => call(ctx, "/diagnostics"),
    report: (workflowId) => call(ctx, `/workflows/${encodeURIComponent(workflowId)}/report`),
    advisor: (input) => call(ctx, "/advisor", { workflow_id: input.workflowId ?? void 0 }),
    revisions: (workflowId) => call(ctx, `/workflows/${encodeURIComponent(workflowId)}/revisions`),
    templates: () => call(ctx, "/templates"),
    runs: (workflowId) => call(ctx, `/workflows/${encodeURIComponent(workflowId)}/runs`),
    projectExport: (projectId) => call(ctx, `/projects/${encodeURIComponent(projectId)}/export`),
    workerTrails: (input) => call(ctx, "/worker-trail", { task_ids: input.taskIds.join(","), board: input.board ?? void 0 }),
    mutate: mutations
  };
}
var RPC = {
  read: `plugin.${PLUGIN_ID}.read`,
  createTasks: `plugin.${PLUGIN_ID}.create_tasks`,
  handoff: `plugin.${PLUGIN_ID}.handoff`,
  attentionReply: `plugin.${PLUGIN_ID}.attention_reply`,
  pause: `plugin.${PLUGIN_ID}.pause`,
  setPolicy: `plugin.${PLUGIN_ID}.policy_set`,
  defineWorkflow: `plugin.${PLUGIN_ID}.define_workflow`,
  importBoard: `plugin.${PLUGIN_ID}.import_board`,
  assignAgent: `plugin.${PLUGIN_ID}.assign_agent`,
  projectCreate: `plugin.${PLUGIN_ID}.project_create`,
  projectRename: `plugin.${PLUGIN_ID}.project_rename`,
  projectImport: `plugin.${PLUGIN_ID}.project_import`,
  pauseAll: `plugin.${PLUGIN_ID}.pause_all`,
  templateSave: `plugin.${PLUGIN_ID}.template_save`,
  backupNow: `plugin.${PLUGIN_ID}.backup_now`,
  advisorRun: `plugin.${PLUGIN_ID}.advisor_run`,
  recordVerdict: `plugin.${PLUGIN_ID}.record_verdict`,
  advisorJob: `plugin.${PLUGIN_ID}.advisor_job`,
  retryStep: `plugin.${PLUGIN_ID}.retry_step`,
  templateDelete: `plugin.${PLUGIN_ID}.template_delete`,
  projectDuplicate: `plugin.${PLUGIN_ID}.project_duplicate`,
  projectArchive: `plugin.${PLUGIN_ID}.project_archive`,
  projectRestore: `plugin.${PLUGIN_ID}.project_restore`,
  projectDelete: `plugin.${PLUGIN_ID}.project_delete`,
  projectLink: `plugin.${PLUGIN_ID}.project_link`,
  projectUnlink: `plugin.${PLUGIN_ID}.project_unlink`,
  workflowComplete: `plugin.${PLUGIN_ID}.workflow_complete`,
  settingsSet: `plugin.${PLUGIN_ID}.settings_set`,
  projectPlanStart: `plugin.${PLUGIN_ID}.project_plan_start`,
  projectPlanRecord: `plugin.${PLUGIN_ID}.project_plan_record`
};
async function send(method, params) {
  let answer;
  try {
    answer = await scopedRequest(hostScope, method, params, 2e4);
  } catch (error) {
    throw new MutationTransportFailure(method, error instanceof Error ? error.message : String(error));
  }
  if (!answer || typeof answer !== "object" || typeof answer.action !== "string") {
    throw new MutationTransportFailure(method, `replied with ${JSON.stringify(answer)?.slice(0, 160) ?? "nothing"} instead of a mutation answer`);
  }
  return answer;
}
var mutations = {
  createTasks: (input) => send(RPC.createTasks, {
    workflow_id: input.workflowId,
    node_ids: input.nodeIds,
    assignees: input.assignees,
    confirmed: input.confirmed
  }),
  handoff: (input) => send(RPC.handoff, {
    workflow_id: input.workflowId,
    kind: input.kind,
    node_id: input.nodeId,
    task_id: input.taskId,
    parent_node_id: input.parentNodeId,
    parent_task_id: input.parentTaskId,
    child_node_id: input.childNodeId,
    child_task_id: input.childTaskId,
    body: input.body,
    summary: input.summary,
    reviewer: input.reviewer,
    confirmed: input.confirmed
  }),
  attentionReply: (input) => send(RPC.attentionReply, {
    attention_id: input.attentionId,
    confirmed: true,
    text: input.text,
    resolve: input.resolve ?? true
  }),
  /** Answer a worker's question (no item yet): the backend records it, posts the answer and lets the card continue. */
  answerQuestion: (input) => send(RPC.attentionReply, {
    workflow_id: input.workflowId,
    node_id: input.nodeId,
    confirmed: true,
    text: input.text,
    resolve: true
  }),
  setPause: (input) => send(RPC.pause, {
    workflow_id: input.workflowId,
    paused: input.paused,
    reason: input.reason,
    confirmed: input.confirmed
  }),
  /** Autonomy is the person's own decision; the payload builder guarantees the literal `true` the
   *  handler requires, and `limits` is omitted when the form did not change it (the backend then keeps
   *  what is stored rather than resetting it). */
  setPolicy: (input) => send(RPC.setPolicy, setPolicyParams(input)),
  /** Store a plan as a new revision. Writes our rows only — no Kanban task is created here. */
  defineWorkflow: (input) => send(RPC.defineWorkflow, defineWorkflowParams(input)),
  /** Adopt the board the preview is showing, as a workflow of our own. Confirmed click required. */
  importBoard: (input) => send(RPC.importBoard, importBoardParams(input)),
  /** Name the agent for one node. Refused for a node already bound to a task (Hermes has no re-assign). */
  assignAgent: (input) => send(RPC.assignAgent, assignAgentParams(input)),
  projectCreate: (input) => send(RPC.projectCreate, createProjectParams(input)),
  projectRename: (input) => send(RPC.projectRename, renameProjectParams(input)),
  pauseAll: (input) => send(RPC.pauseAll, pauseAllParams(input)),
  templateSave: (input) => send(RPC.templateSave, templateSaveParams(input)),
  backupNow: () => send(RPC.backupNow, backupNowParams()),
  advisorRun: (input) => send(RPC.advisorRun, advisorRunParams(input)),
  recordVerdict: (input) => send(RPC.recordVerdict, recordVerdictParams(input)),
  advisorJobEnable: () => send(RPC.advisorJob, advisorJobEnableParams()),
  retryStep: (input) => send(RPC.retryStep, retryStepParams(input)),
  templateDelete: (input) => send(RPC.templateDelete, templateDeleteParams(input)),
  projectImport: (input) => send(RPC.projectImport, importProjectParams(input)),
  projectDuplicate: (input) => send(RPC.projectDuplicate, duplicateProjectParams(input)),
  projectArchive: (input) => send(RPC.projectArchive, archiveProjectParams(input)),
  projectRestore: (input) => send(RPC.projectRestore, restoreProjectParams(input)),
  /** The one project verb that removes rows: its payload carries `intent: 'delete'` as a second lock. */
  projectDelete: (input) => send(RPC.projectDelete, deleteProjectParams(input)),
  /** Put a plan into a project. Both sides must exist; linking twice is not an error. */
  projectLink: (input) => send(RPC.projectLink, projectLinkParams(input)),
  projectUnlink: (input) => send(RPC.projectUnlink, projectUnlinkParams(input)),
  /** Finish a workflow. The answer names the bound cards that still look unfinished, as gaps. */
  completeWorkflow: (input) => send(RPC.workflowComplete, completeWorkflowParams(input)),
  /** Change or reset one setting. The backend validates the value against its declared spec. */
  setSetting: (input) => send(RPC.settingsSet, settingsSetParams(input)),
  /** Record a planning run and receive the brief (step 1 of `runPlanning`). */
  projectPlanStart: (input) => send(RPC.projectPlanStart, planStartParams(input)),
  /** Record which session received the brief, or why sending failed (step 4 of `runPlanning`). */
  projectPlanRecord: (input) => send(RPC.projectPlanRecord, planRecordParams(input))
};
function nextCursor(payload, current) {
  return payload.events.length ? payload.next_cursor : current;
}

// src/app/studio.tsx
import { Button as Button13, host as host8, pluginSettingsHref, SegmentedControl as SegmentedControl5, Tabs, TabsList, TabsTrigger, useValue as useValue2 } from "@hermes/plugin-sdk";
import { useEffect as useEffect9, useMemo as useMemo5, useRef as useRef6, useState as useState13, useSyncExternalStore as useSyncExternalStore4 } from "react";
import "react/jsx-runtime";

// src/graph.tsx
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

// src/theme.ts
var v = (name, fallback) => `var(${name}, ${fallback})`;
var C = {
  /** Text, strongest to faintest. */
  text: v("--ui-text-primary", "currentColor"),
  textSecondary: v("--ui-text-secondary", "currentColor"),
  textMuted: v("--ui-text-tertiary", "rgba(128,128,128,0.95)"),
  textFaint: v("--ui-text-quaternary", "rgba(128,128,128,0.75)"),
  /** Surfaces. */
  card: v("--ui-bg-card", "transparent"),
  /** The window's own background — opaque, for a panel shown fullscreen (the browser's backdrop is black). */
  window: v("--ui-bg-chrome", "Canvas"),
  elevated: v("--ui-bg-elevated", "transparent"),
  input: v("--ui-bg-input", "transparent"),
  subtle: v("--ui-bg-tertiary", "rgba(128,128,128,0.08)"),
  hover: v("--chrome-action-hover", "rgba(128,128,128,0.12)"),
  /** Lines, strongest to faintest. */
  stroke: v("--ui-stroke-secondary", "rgba(128,128,128,0.35)"),
  strokeFaint: v("--ui-stroke-tertiary", "rgba(128,128,128,0.2)"),
  strokeStrong: v("--ui-stroke-primary", "rgba(128,128,128,0.6)"),
  /** The theme's accent, and the app's semantic colours (re-tinted per theme; dark has its own set). */
  primary: v("--dt-primary", "#0053fd"),
  ring: v("--dt-ring", "rgba(0,83,253,0.5)"),
  destructive: v("--dt-destructive", "#cf2d56"),
  green: v("--ui-success", v("--ui-green", "#1f8a65")),
  yellow: v("--ui-yellow", "#c08532"),
  orange: v("--ui-orange", "#db704b"),
  red: v("--ui-red", "#cf2d56"),
  blue: v("--ui-blue", "#0053fd"),
  cyan: v("--ui-cyan", "#4c7f8c"),
  purple: v("--ui-purple", "#7c5cff")
};
var FONT = {
  sans: v("--dt-font-sans", "inherit"),
  mono: v("--dt-font-mono", "ui-monospace, SFMono-Regular, Menlo, monospace")
};
var RADIUS = {
  sm: v("--radius-sm", "4px"),
  md: v("--radius-md", "6px"),
  lg: v("--radius-lg", "8px")
};
function soft(color, percent = 12) {
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
}

// src/zoom.ts
var MIN_FIT = 0.8;
var MAX_FIT = 1.5;
var ZOOM_STEPS = [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2];
function canvasScale(zoom, boxWidth, contentWidth, boxHeight = 0, contentHeight = 0) {
  if (zoom !== "fit") return zoom;
  if (boxWidth <= 0 || contentWidth <= 0) return 1;
  const byHeight = boxHeight > 0 && contentHeight > 0 ? boxHeight / contentHeight : Infinity;
  return Math.min(MAX_FIT, Math.max(MIN_FIT, Math.min(boxWidth / contentWidth, byHeight)));
}
function zoomStep(current, direction) {
  const smallest = ZOOM_STEPS[0] ?? 1;
  const largest = ZOOM_STEPS[ZOOM_STEPS.length - 1] ?? 1;
  if (direction > 0) return ZOOM_STEPS.find((s) => s > current + 1e-6) ?? largest;
  return [...ZOOM_STEPS].reverse().find((s) => s < current - 1e-6) ?? smallest;
}
function minimap(view, box) {
  if (view.scrollWidth <= view.width + 1 && view.scrollHeight <= view.height + 1) return null;
  if (view.scrollWidth <= 0 || view.scrollHeight <= 0) return null;
  const scale = Math.min(box.width / view.scrollWidth, box.height / view.scrollHeight);
  const r = (n) => Math.round(n * 100) / 100;
  return {
    scale,
    width: r(view.scrollWidth * scale),
    height: r(view.scrollHeight * scale),
    frame: {
      x: r(view.left * scale),
      y: r(view.top * scale),
      width: r(Math.min(view.width, view.scrollWidth) * scale),
      height: r(Math.min(view.height, view.scrollHeight) * scale)
    }
  };
}
function minimapScroll(map, view, point) {
  const clamp = (n, max) => Math.max(0, Math.min(max, Math.round(n)));
  return {
    left: clamp(point.x / map.scale - view.width / 2, view.scrollWidth - view.width),
    top: clamp(point.y / map.scale - view.height / 2, view.scrollHeight - view.height)
  };
}

// src/graph.tsx
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
var ROOT_ID = "__orchestrator__";
var WORK_KINDS = /* @__PURE__ */ new Set(["task", "review", "recovery"]);
var NODE_W = 196;
var NODE_H = 92;
var COMPACT_W = 104;
var COMPACT_H = 26;
var ROOT_W = 236;
var ROOT_H = 56;
var COL_GAP = 56;
var ROW_GAP = 18;
var PAD = 16;
var LAYER_GAP = 44;
var SIDE_GAP = 24;
var TITLE_MAX = 30;
var CHIP_MAX = 16;
var LINE_MAX = 34;
var SUMMARY_LINE = 36;
var CONDITION_MAX = 22;
var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
var SMALL_FONT = 8.5;
var CHAR_W = 5.1;
var EDGE_STROKE = C.strokeStrong;
var NODE_FILL = C.card;
var NODE_FILL_SELECTED = soft(C.primary, 14);
var CHIP_FILL = C.subtle;
var CHIP_STROKE = C.stroke;
var LABEL_FILL = C.elevated;
var ACCENT = C.primary;
var TONE_COLORS = { live: C.green, stale: C.yellow, error: C.destructive, plain: C.textMuted };
var ARROW = 9;
var ARROW_INSET = 3;
var NEUTRAL = C.textFaint;
var STATE_COLORS = {
  done: C.green,
  completed: C.green,
  closed: C.green,
  merged: C.green,
  in_progress: C.blue,
  active: C.blue,
  running: C.blue,
  claimed: C.blue,
  in_review: C.purple,
  review: C.purple,
  needs_review: C.purple,
  blocked: C.red,
  failed: C.destructive,
  error: C.destructive,
  cancelled: C.orange,
  waiting: C.yellow,
  pending: C.yellow,
  queued: C.yellow,
  ready: C.cyan,
  todo: NEUTRAL,
  backlog: NEUTRAL,
  archived: NEUTRAL
};
var WRAP = {
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  // a flex child with min-width:auto would let a wide SVG push the pane sideways
  // A plan wider than the column at a readable scale scrolls here instead of shrinking past legibility.
  overflow: "auto"
};
var MINIMAP_BOX = { width: 168, height: 120 };
var MINIMAP_PAD = 4;
var EMPTY_TEXT = {
  fontSize: 12,
  lineHeight: 1.5,
  opacity: 0.75,
  padding: "0.35rem 0",
  maxWidth: "64ch"
};
var BADGE = {
  display: "inline-block",
  fontSize: 11,
  lineHeight: 1.4,
  padding: "0.1rem 0.45rem",
  borderRadius: 5,
  marginBottom: 6,
  color: C.orange,
  border: `1px solid ${soft(C.orange, 50)}`,
  background: soft(C.orange, 12)
};
function compareIds(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function clip(text, max) {
  return text.length <= max ? text : text.slice(0, max - 1) + "…";
}
function stateColor(state) {
  if (!state) return NEUTRAL;
  const key2 = state.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return STATE_COLORS[key2] ?? NEUTRAL;
}
function normalizeGraph(graph) {
  const rawNodes = Array.isArray(graph.nodes) ? graph.nodes : [];
  const rawEdges = Array.isArray(graph.edges) ? graph.edges : [];
  const byId = /* @__PURE__ */ new Map();
  for (const node of rawNodes) {
    if (!node || typeof node.id !== "string" || node.id.length === 0) continue;
    if (byId.has(node.id)) continue;
    byId.set(node.id, node);
  }
  const nodes = [...byId.values()].sort((a, b) => compareIds(a.id, b.id));
  let cyclic = false;
  const seen = /* @__PURE__ */ new Set();
  const edges = [];
  for (const edge of rawEdges) {
    if (!edge) continue;
    if (!byId.has(edge.source) || !byId.has(edge.target)) continue;
    if (edge.source === edge.target) {
      cyclic = true;
      continue;
    }
    const key2 = `${edge.source}\0${edge.target}`;
    if (seen.has(key2)) continue;
    seen.add(key2);
    edges.push({ source: edge.source, target: edge.target, condition: edge.condition ?? null });
  }
  edges.sort((a, b) => compareIds(a.source, b.source) || compareIds(a.target, b.target));
  return { nodes, edges, cyclic };
}
function heapPush(heap, value) {
  let i = heap.length;
  heap.push(value);
  while (i > 0) {
    const parent = i - 1 >> 1;
    const pv = heap[parent] ?? Infinity;
    if (pv <= value) break;
    heap[i] = pv;
    i = parent;
  }
  heap[i] = value;
}
function heapPop(heap) {
  const top = heap[0];
  if (top === void 0) return void 0;
  const last = heap.pop();
  const n = heap.length;
  if (last === void 0 || n === 0) return top;
  let i = 0;
  for (; ; ) {
    const left = i * 2 + 1;
    const right = left + 1;
    const lv = left < n ? heap[left] ?? Infinity : Infinity;
    const rv = right < n ? heap[right] ?? Infinity : Infinity;
    if (lv >= last && rv >= last) break;
    if (lv <= rv) {
      heap[i] = lv;
      i = left;
    } else {
      heap[i] = rv;
      i = right;
    }
  }
  heap[i] = last;
  return top;
}
function computeDepths(nodes, edges) {
  const n = nodes.length;
  const index = /* @__PURE__ */ new Map();
  for (let i = 0; i < n; i++) {
    const node = nodes[i];
    if (node) index.set(node.id, i);
  }
  const outgoing = [];
  for (let i = 0; i < n; i++) outgoing.push([]);
  const incoming = new Int32Array(n);
  for (const edge of edges) {
    const s = index.get(edge.source);
    const t = index.get(edge.target);
    if (s === void 0 || t === void 0) continue;
    outgoing[s]?.push(t);
    incoming[t] = (incoming[t] ?? 0) + 1;
  }
  const processed = new Uint8Array(n);
  const depths = new Int32Array(n);
  const ready = [];
  for (let i = 0; i < n; i++) {
    if ((incoming[i] ?? 0) === 0) heapPush(ready, i);
  }
  let done = 0;
  let cyclic = false;
  while (done < n) {
    let u;
    if (ready.length > 0) {
      u = heapPop(ready);
    } else {
      for (let i = 0; i < n; i++) {
        if ((processed[i] ?? 0) === 0) {
          u = i;
          break;
        }
      }
      cyclic = true;
    }
    if (u === void 0) break;
    processed[u] = 1;
    done += 1;
    const depthU = (depths[u] ?? 0) + 1;
    for (const v2 of outgoing[u] ?? []) {
      if ((processed[v2] ?? 0) === 1) continue;
      incoming[v2] = (incoming[v2] ?? 0) - 1;
      if (depthU > (depths[v2] ?? 0)) depths[v2] = depthU;
      if ((incoming[v2] ?? 0) === 0) heapPush(ready, v2);
    }
  }
  return { depths, cyclic };
}
function placeGraph(graph, direction = "down") {
  const { nodes, cyclic: normalizeCyclic } = graph;
  if (nodes.length === 0) return { x: 0, y: 0, width: 0, height: 0, cyclic: normalizeCyclic, nodes: [] };
  const { depths, cyclic } = computeDepths(nodes, graph.edges);
  const isCyclic = normalizeCyclic || cyclic;
  const columns = /* @__PURE__ */ new Map();
  let maxDepth = 0;
  const placed = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (!node) continue;
    const depth = depths[i] ?? 0;
    const spot = { ...node, x: 0, y: 0, depth };
    let column = columns.get(depth);
    if (!column) {
      column = [];
      columns.set(depth, column);
    }
    column.push(spot);
    if (depth > maxDepth) maxDepth = depth;
    placed.push(spot);
  }
  if (direction === "down") {
    const widest = Math.max(...[...columns.values()].map((c) => c.length)) * (NODE_W + SIDE_GAP) - SIDE_GAP;
    for (const [depth, row] of [...columns.entries()].sort((a, b) => a[0] - b[0])) {
      const rowWidth = row.length * (NODE_W + SIDE_GAP) - SIDE_GAP;
      const left = PAD + (widest - rowWidth) / 2;
      const y = PAD + depth * (NODE_H + LAYER_GAP) + NODE_H / 2;
      row.forEach((spot, i) => {
        spot.x = left + i * (NODE_W + SIDE_GAP) + NODE_W / 2;
        spot.y = y;
      });
    }
    return {
      x: 0,
      y: 0,
      width: PAD * 2 + widest,
      height: PAD * 2 + (maxDepth + 1) * NODE_H + maxDepth * LAYER_GAP,
      cyclic: isCyclic,
      nodes: placed
    };
  }
  const tallest = Math.max(...[...columns.values()].map((c) => c.length)) * (NODE_H + ROW_GAP) - ROW_GAP;
  for (const [depth, column] of [...columns.entries()].sort((a, b) => a[0] - b[0])) {
    const columnHeight = column.length * (NODE_H + ROW_GAP) - ROW_GAP;
    const top = PAD + (tallest - columnHeight) / 2;
    const x = PAD + depth * (NODE_W + COL_GAP) + NODE_W / 2;
    column.forEach((spot, i) => {
      spot.x = x;
      spot.y = top + i * (NODE_H + ROW_GAP) + NODE_H / 2;
    });
  }
  return {
    x: 0,
    y: 0,
    width: PAD * 2 + (maxDepth + 1) * NODE_W + maxDepth * COL_GAP,
    height: PAD * 2 + tallest,
    cyclic: isCyclic,
    nodes: placed
  };
}
function half(node) {
  if (node.id === ROOT_ID) return { w: ROOT_W / 2, h: ROOT_H / 2 };
  if (!WORK_KINDS.has(node.type)) return { w: COMPACT_W / 2, h: COMPACT_H / 2 };
  return { w: NODE_W / 2, h: NODE_H / 2 };
}
function borderToward(from, to, inset) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return { x: from.x, y: from.y };
  const size = from.id !== void 0 && from.type !== void 0 ? half({ id: from.id, type: from.type }) : { w: NODE_W / 2, h: NODE_H / 2 };
  const scale = Math.min(
    dx === 0 ? Infinity : size.w / Math.abs(dx),
    dy === 0 ? Infinity : size.h / Math.abs(dy)
  );
  const length = Math.hypot(dx, dy);
  return {
    x: from.x + dx * scale - dx / length * inset,
    y: from.y + dy * scale - dy / length * inset
  };
}
var CELL_W = 46;
var CELL_H = 12;
var TOLERANCE = 3;
function claimLabelSlot(occupied, cx, cy, text) {
  const halfW = Math.min(clip(text, CONDITION_MAX).length * CHAR_W, NODE_W - 12) / 2 + 3;
  const halfH = 5;
  const x0 = Math.floor((cx - halfW + TOLERANCE) / CELL_W);
  const x1 = Math.floor((cx + halfW - TOLERANCE) / CELL_W);
  const y0 = Math.floor((cy - halfH + TOLERANCE) / CELL_H);
  const y1 = Math.floor((cy + halfH - TOLERANCE) / CELL_H);
  for (let gy = y0; gy <= y1; gy++) {
    for (let gx = x0; gx <= x1; gx++) {
      if (occupied.has(`${gx}:${gy}`)) return false;
    }
  }
  for (let gy = y0; gy <= y1; gy++) {
    for (let gx = x0; gx <= x1; gx++) occupied.add(`${gx}:${gy}`);
  }
  return true;
}
function buildRenderEdges(nodes, edges, direction = "down") {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const occupied = /* @__PURE__ */ new Set();
  const out = [];
  for (const edge of edges) {
    const a = byId.get(edge.source);
    const b = byId.get(edge.target);
    if (!a || !b) continue;
    const ha = half(a);
    const hb = half(b);
    let d;
    let cx;
    let cy;
    if (direction === "down" && b.y > a.y) {
      const sy = a.y + ha.h;
      const ey = b.y - hb.h - ARROW_INSET;
      const my = (sy + ey) / 2;
      d = `M${a.x},${sy} V${my} H${b.x} V${ey}`;
      cx = (a.x + b.x) / 2;
      cy = my;
    } else if (direction === "right" && b.x > a.x) {
      const sx = a.x + ha.w;
      const ex = b.x - hb.w - ARROW_INSET;
      const mx = (sx + ex) / 2;
      d = `M${sx},${a.y} H${mx} V${b.y} H${ex}`;
      cx = mx;
      cy = (a.y + b.y) / 2;
    } else {
      const start = borderToward(a, b, 0);
      const end = borderToward(b, a, ARROW_INSET);
      d = `M${start.x},${start.y} L${end.x},${end.y}`;
      cx = (start.x + end.x) / 2;
      cy = (start.y + end.y) / 2;
    }
    const condition = typeof edge.condition === "string" ? edge.condition.trim() : "";
    let label = null;
    let lx = 0;
    let ly = 0;
    if (condition.length > 0 && claimLabelSlot(occupied, cx, cy, condition)) {
      label = clip(condition, CONDITION_MAX);
      lx = cx;
      ly = cy;
    }
    out.push({
      key: `${edge.source}\0${edge.target}`,
      d,
      recovery: b.type === "recovery",
      source: a.id,
      target: b.id,
      label,
      lx,
      ly
    });
  }
  return out;
}
function wrapTwo(text, width) {
  const words = text.trim().split(/\s+/);
  let first = "";
  let i = 0;
  while (i < words.length && (first + (first ? " " : "") + words[i]).length <= width) {
    first += (first ? " " : "") + words[i];
    i += 1;
  }
  if (!first) return [clip(text.trim(), width), ""];
  return [first, clip(words.slice(i).join(" "), width)];
}
function projectionByNode(rows) {
  const map = /* @__PURE__ */ new Map();
  if (!Array.isArray(rows)) return map;
  for (const row of rows) {
    if (!row || typeof row.node_id !== "string" || row.node_id.length === 0) continue;
    const previous = map.get(row.node_id);
    if (!previous) {
      map.set(row.node_id, row);
      continue;
    }
    const nextSeen = row.seen_at ?? "";
    const bestSeen = previous.seen_at ?? "";
    if (nextSeen >= bestSeen) map.set(row.node_id, row);
  }
  return map;
}
function GraphCanvas(props) {
  const {
    graph,
    projection,
    selectedId,
    onSelectNode,
    emptyReason,
    activity,
    zoom = "fit",
    onScale,
    t,
    fill = false,
    direction = "down",
    root = null
  } = props;
  const layout = useMemo(() => {
    if (!graph) return null;
    const plain = normalizeGraph(graph);
    if (plain.nodes.length === 0) return null;
    let normalized = plain;
    if (root) {
      const targets = new Set(plain.edges.map((e) => e.target));
      const starts = plain.nodes.filter((n) => !targets.has(n.id));
      normalized = {
        ...plain,
        nodes: [{ id: ROOT_ID, type: "orchestrator", title: root.title }, ...plain.nodes],
        edges: [...starts.map((n) => ({ source: ROOT_ID, target: n.id, condition: null })), ...plain.edges]
      };
    }
    const result2 = placeGraph(normalized, direction);
    if (result2.nodes.length === 0) return null;
    return { normalized, result: result2 };
  }, [graph, direction, root?.title]);
  const projectionRows = useMemo(() => projectionByNode(projection), [projection]);
  const reached = useMemo(() => {
    const out = /* @__PURE__ */ new Set();
    if (!layout) return out;
    const nodes = new Map(layout.normalized.nodes.map((n) => [n.id, n]));
    const into = /* @__PURE__ */ new Map();
    for (const e of layout.normalized.edges) into.set(e.target, [...into.get(e.target) ?? [], e.source]);
    const visit = (id, seen) => {
      if (out.has(id)) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      const node = nodes.get(id);
      if (!node || id === ROOT_ID) return false;
      const state = projectionRows.get(id)?.derived_state;
      const ok = WORK_KINDS.has(node.type) ? !!state : (into.get(id) ?? []).some((p) => {
        const parent = nodes.get(p);
        if (!parent || p === ROOT_ID) return false;
        return WORK_KINDS.has(parent.type) ? projectionRows.get(p)?.derived_state === "done" : visit(p, seen);
      });
      if (ok) out.add(id);
      return ok;
    };
    for (const id of nodes.keys()) visit(id, /* @__PURE__ */ new Set());
    return out;
  }, [layout, projectionRows]);
  const edges = useMemo(
    () => layout ? buildRenderEdges(layout.result.nodes, layout.normalized.edges, direction) : [],
    [layout, direction]
  );
  const [focusedId, setFocusedId] = useState(null);
  const box = useRef(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const [boxHeight, setBoxHeight] = useState(0);
  const [view, setView] = useState(null);
  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    setView({
      left: el.scrollLeft,
      top: el.scrollTop,
      width: el.clientWidth,
      height: el.clientHeight,
      scrollWidth: el.scrollWidth,
      scrollHeight: el.scrollHeight
    });
  }, []);
  const drawn = layout !== null;
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return void 0;
    const observer = new ResizeObserver((entries) => {
      setBoxWidth(entries[0]?.contentRect.width ?? 0);
      setBoxHeight(entries[0]?.contentRect.height ?? 0);
      measure();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [drawn, measure]);
  const scale = layout ? canvasScale(zoom, boxWidth, layout.result.width, fill ? boxHeight : 0, layout.result.height) : 1;
  useEffect(() => {
    onScale?.(scale);
  }, [scale, onScale]);
  useEffect(() => {
    measure();
  }, [scale, layout, measure]);
  const markerId = `hermes-graph-arrow-${useId().replace(/[^A-Za-z0-9_-]/g, "")}`;
  if (!layout) {
    return /* @__PURE__ */ jsx("div", { style: WRAP, children: /* @__PURE__ */ jsx("div", { style: EMPTY_TEXT, children: emptyReason && emptyReason.trim().length > 0 ? emptyReason : t("graphCanvas.empty") }) });
  }
  const { result } = layout;
  const select = (id) => {
    onSelectNode?.(id);
  };
  const onKeyDown = (event, id) => {
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      select(id);
    }
  };
  const map = view ? minimap(view, MINIMAP_BOX) : null;
  return /* @__PURE__ */ jsxs("div", { style: fill ? { position: "relative", flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column" } : { position: "relative" }, children: [
    /* @__PURE__ */ jsxs(
      "div",
      {
        style: fill ? { ...WRAP, flex: "1 1 auto", minHeight: 0 } : WRAP,
        ref: box,
        "data-canvas-scale": scale.toFixed(2),
        onScroll: measure,
        children: [
          result.cyclic ? /* @__PURE__ */ jsx("div", { style: BADGE, children: "Cycle detected — one back edge is broken to place every node; this graph is not valid yet." }) : null,
          /* @__PURE__ */ jsxs(
            "svg",
            {
              viewBox: `0 0 ${result.width} ${result.height}`,
              preserveAspectRatio: "xMidYMin meet",
              role: "group",
              "aria-label": t("graphCanvas.aria", { count: result.nodes.length }),
              width: Math.round(result.width * scale),
              height: Math.round(result.height * scale),
              style: { display: "block", flex: "none", margin: "0 auto" },
              children: [
                /* @__PURE__ */ jsxs("defs", { children: [
                  /* @__PURE__ */ jsx("style", { children: `@keyframes hermes-graph-pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.25 } }
            .hermes-graph-live { animation: hermes-graph-pulse 1.6s ease-in-out infinite }
            @media (prefers-reduced-motion: reduce) { .hermes-graph-live { animation: none } }` }),
                  /* @__PURE__ */ jsx(
                    "marker",
                    {
                      id: markerId,
                      viewBox: `0 0 ${ARROW} 6`,
                      markerWidth: ARROW,
                      markerHeight: 6,
                      refX: ARROW,
                      refY: 3,
                      orient: "auto-start-reverse",
                      markerUnits: "userSpaceOnUse",
                      children: /* @__PURE__ */ jsx("path", { d: `M0,0 L${ARROW},3 L0,6 Z`, style: { fill: EDGE_STROKE } })
                    }
                  )
                ] }),
                /* @__PURE__ */ jsx("g", { children: edges.map((edge) => {
                  const pending = !reached.has(edge.target);
                  return /* @__PURE__ */ jsx(
                    "path",
                    {
                      d: edge.d,
                      fill: "none",
                      "data-edge": edge.recovery ? "recovery" : pending ? "pending" : "flow",
                      style: { stroke: edge.recovery ? C.orange : EDGE_STROKE },
                      strokeWidth: edge.recovery ? 1.5 : 1.2,
                      strokeDasharray: edge.recovery || pending ? "5 4" : void 0,
                      strokeLinejoin: "round",
                      markerEnd: `url(#${markerId})`
                    },
                    edge.key
                  );
                }) }),
                /* @__PURE__ */ jsx("g", { children: edges.map((edge) => {
                  if (edge.label === null) return null;
                  const width = edge.label.length * CHAR_W + 6;
                  return /* @__PURE__ */ jsxs("g", { children: [
                    /* @__PURE__ */ jsx(
                      "rect",
                      {
                        x: edge.lx - width / 2,
                        y: edge.ly - 6,
                        width,
                        height: 12,
                        rx: 3,
                        style: { fill: LABEL_FILL }
                      }
                    ),
                    /* @__PURE__ */ jsx(
                      "text",
                      {
                        x: edge.lx,
                        y: edge.ly + 3,
                        textAnchor: "middle",
                        fill: "currentColor",
                        style: { fontSize: SMALL_FONT, fontFamily: MONO, opacity: 0.85 },
                        children: edge.label
                      }
                    )
                  ] }, `label-${edge.key}`);
                }) }),
                /* @__PURE__ */ jsx("g", { children: result.nodes.map((node) => {
                  if (node.id === ROOT_ID && root) {
                    const left2 = node.x - ROOT_W / 2;
                    const top2 = node.y - ROOT_H / 2;
                    return /* @__PURE__ */ jsxs("g", { role: "img", "aria-label": `${root.title}, ${root.subtitle}`, "data-canvas-root": true, children: [
                      /* @__PURE__ */ jsx(
                        "rect",
                        {
                          x: left2,
                          y: top2,
                          width: ROOT_W,
                          height: ROOT_H,
                          rx: 8,
                          style: { fill: soft(C.yellow, 9), stroke: C.yellow },
                          strokeWidth: 1.5
                        }
                      ),
                      /* @__PURE__ */ jsx(
                        "text",
                        {
                          x: node.x,
                          y: top2 + 23,
                          textAnchor: "middle",
                          fill: "currentColor",
                          style: { fontSize: 13, fontWeight: 700, letterSpacing: 0.6 },
                          children: clip(root.title.toUpperCase(), 26)
                        }
                      ),
                      /* @__PURE__ */ jsx(
                        "circle",
                        {
                          cx: node.x - Math.min(ROOT_W / 2 - 14, clip(root.subtitle, 40).length * 2.9 + 10),
                          cy: top2 + 39,
                          r: 3.2,
                          style: { fill: TONE_COLORS[root.tone] },
                          className: root.live ? "hermes-graph-live" : void 0
                        }
                      ),
                      /* @__PURE__ */ jsx(
                        "text",
                        {
                          x: node.x + 4,
                          y: top2 + 42,
                          textAnchor: "middle",
                          fill: "currentColor",
                          style: { fontSize: SMALL_FONT + 1, opacity: 0.8 },
                          children: clip(root.subtitle, 40)
                        }
                      )
                    ] }, node.id);
                  }
                  const row = projectionRows.get(node.id);
                  const color = stateColor(row?.derived_state);
                  const doing = activity?.[node.id] ?? null;
                  const isSelected = selectedId != null && selectedId === node.id;
                  const isFocused = focusedId === node.id && !isSelected;
                  const work = WORK_KINDS.has(node.type);
                  const size = half(node);
                  const left = node.x - size.w;
                  const top = node.y - size.h;
                  const started = !!row?.derived_state;
                  const stateWord = row?.derived_state ? t(`node.state.${row.derived_state}`) : t("node.state.not_started");
                  const describe = [
                    node.title ?? node.id,
                    t("graphCanvas.type", { type: node.type }),
                    node.assignee ? t("graphCanvas.agent", { agent: node.assignee }) : null,
                    row?.derived_state ? t("graphCanvas.state", { state: row.derived_state }) : null,
                    row?.lease_state && !doing ? t("graphCanvas.lease", { lease: row.lease_state }) : null,
                    doing ? doing.text : null,
                    doing?.detail ?? null,
                    isSelected ? t("graphCanvas.selected") : null
                  ].filter((part) => typeof part === "string" && part.length > 0).join(", ");
                  const focusRing = isFocused ? /* @__PURE__ */ jsx(
                    "rect",
                    {
                      x: left - 4,
                      y: top - 4,
                      width: size.w * 2 + 8,
                      height: size.h * 2 + 8,
                      rx: 9,
                      fill: "none",
                      style: { stroke: ACCENT },
                      strokeWidth: 1.5,
                      strokeDasharray: "3 3",
                      opacity: 0.8
                    }
                  ) : null;
                  const shell = {
                    tabIndex: 0,
                    role: "button",
                    "aria-label": describe,
                    "aria-pressed": isSelected,
                    onClick: () => select(node.id),
                    onKeyDown: (event) => onKeyDown(event, node.id),
                    onFocus: () => setFocusedId(node.id),
                    onBlur: () => setFocusedId((current) => current === node.id ? null : current),
                    style: { cursor: "pointer", outline: "none" }
                  };
                  if (!work) {
                    const label = clip(node.title || node.type, 16);
                    return /* @__PURE__ */ jsxs("g", { ...shell, "data-node-kind": "control", children: [
                      focusRing,
                      /* @__PURE__ */ jsx(
                        "rect",
                        {
                          x: left,
                          y: top,
                          width: COMPACT_W,
                          height: COMPACT_H,
                          rx: COMPACT_H / 2,
                          style: { fill: isSelected ? NODE_FILL_SELECTED : CHIP_FILL, stroke: isSelected ? ACCENT : C.stroke },
                          strokeWidth: isSelected ? 2 : 1
                        }
                      ),
                      /* @__PURE__ */ jsx(
                        "text",
                        {
                          x: node.x,
                          y: node.y + 3.5,
                          textAnchor: "middle",
                          fill: "currentColor",
                          style: { fontSize: SMALL_FONT + 0.5, fontFamily: MONO, opacity: 0.8 },
                          children: label
                        }
                      )
                    ] }, node.id);
                  }
                  const title = clip(node.title ?? node.id, TITLE_MAX);
                  const agentText = node.assignee ? clip(`@${node.assignee}`, 16) : "";
                  const agentWidth = agentText ? agentText.length * CHAR_W + 12 : 0;
                  const typeText = node.type === "task" ? "" : clip(node.type, CHIP_MAX);
                  const typeWidth = typeText ? typeText.length * CHAR_W + 12 : 0;
                  const lineColor = doing && doing.tone !== "plain" ? TONE_COLORS[doing.tone] : color;
                  const summary = !doing && node.summary ? wrapTwo(node.summary, SUMMARY_LINE) : null;
                  return /* @__PURE__ */ jsxs("g", { ...shell, "data-node-kind": "work", "data-started": started ? "yes" : "no", children: [
                    focusRing,
                    /* @__PURE__ */ jsx(
                      "rect",
                      {
                        x: left,
                        y: top,
                        width: NODE_W,
                        height: NODE_H,
                        rx: 7,
                        style: { fill: isSelected ? NODE_FILL_SELECTED : NODE_FILL, stroke: isSelected ? ACCENT : started ? color : C.stroke },
                        strokeWidth: isSelected ? 2 : started ? 1.2 : 1,
                        strokeDasharray: started || isSelected ? void 0 : "5 4"
                      }
                    ),
                    /* @__PURE__ */ jsx(
                      "rect",
                      {
                        x: left + 1.5,
                        y: top + 7,
                        width: 3,
                        height: NODE_H - 14,
                        rx: 1.5,
                        style: { fill: started ? color : C.stroke }
                      }
                    ),
                    /* @__PURE__ */ jsx("text", { x: left + 13, y: top + 19, fill: "currentColor", style: { fontSize: 12, fontWeight: 600 }, children: title }),
                    agentWidth > 0 ? /* @__PURE__ */ jsxs("g", { children: [
                      /* @__PURE__ */ jsx(
                        "rect",
                        {
                          x: left + 13,
                          y: top + 26,
                          width: agentWidth,
                          height: 14,
                          rx: 7,
                          style: { fill: soft(C.primary, 10), stroke: soft(C.primary, 35) },
                          strokeWidth: 0.8
                        }
                      ),
                      /* @__PURE__ */ jsx(
                        "text",
                        {
                          x: left + 13 + agentWidth / 2,
                          y: top + 36,
                          textAnchor: "middle",
                          fill: "currentColor",
                          style: { fontSize: SMALL_FONT, fontFamily: MONO, opacity: 0.9 },
                          children: agentText
                        }
                      )
                    ] }) : null,
                    typeWidth > 0 ? /* @__PURE__ */ jsxs("g", { children: [
                      /* @__PURE__ */ jsx(
                        "rect",
                        {
                          x: left + 17 + agentWidth,
                          y: top + 26,
                          width: typeWidth,
                          height: 14,
                          rx: 4,
                          style: { fill: CHIP_FILL, stroke: CHIP_STROKE },
                          strokeWidth: 0.8
                        }
                      ),
                      /* @__PURE__ */ jsx(
                        "text",
                        {
                          x: left + 17 + agentWidth + typeWidth / 2,
                          y: top + 36,
                          textAnchor: "middle",
                          fill: "currentColor",
                          style: { fontSize: SMALL_FONT, fontFamily: MONO, opacity: 0.8 },
                          children: typeText
                        }
                      )
                    ] }) : null,
                    /* @__PURE__ */ jsx(
                      "text",
                      {
                        x: left + NODE_W - 10,
                        y: top + 36,
                        textAnchor: "end",
                        style: { fontSize: SMALL_FONT + 1, fontWeight: 600, fill: started ? color : NEUTRAL },
                        children: clip(stateWord, 14)
                      }
                    ),
                    doing || summary ? /* @__PURE__ */ jsxs("g", { "data-node-activity": true, children: [
                      /* @__PURE__ */ jsx(
                        "rect",
                        {
                          x: left + 10,
                          y: top + 46,
                          width: NODE_W - 20,
                          height: NODE_H - 54,
                          rx: 4,
                          style: { fill: CHIP_FILL }
                        }
                      ),
                      doing ? /* @__PURE__ */ jsxs(Fragment, { children: [
                        /* @__PURE__ */ jsx(
                          "circle",
                          {
                            cx: left + 19,
                            cy: top + 59,
                            r: 3.2,
                            style: { fill: lineColor },
                            className: doing.live ? "hermes-graph-live" : void 0
                          }
                        ),
                        /* @__PURE__ */ jsx(
                          "text",
                          {
                            x: left + 27,
                            y: top + 62,
                            fill: "currentColor",
                            style: { fontSize: SMALL_FONT + 0.5, fontFamily: MONO, opacity: 0.9 },
                            children: clip(doing.text, LINE_MAX)
                          }
                        ),
                        doing.detail ? /* @__PURE__ */ jsx(
                          "text",
                          {
                            x: left + 17,
                            y: top + 76,
                            fill: "currentColor",
                            style: { fontSize: SMALL_FONT, fontFamily: MONO, opacity: 0.6 },
                            children: clip(doing.detail, LINE_MAX + 2)
                          }
                        ) : null
                      ] }) : summary ? /* @__PURE__ */ jsxs(Fragment, { children: [
                        /* @__PURE__ */ jsx("text", { x: left + 17, y: top + 61, fill: "currentColor", style: { fontSize: SMALL_FONT + 0.5, opacity: 0.75 }, children: summary[0] }),
                        /* @__PURE__ */ jsx("text", { x: left + 17, y: top + 74, fill: "currentColor", style: { fontSize: SMALL_FONT + 0.5, opacity: 0.75 }, children: summary[1] })
                      ] }) : null
                    ] }) : null
                  ] }, node.id);
                }) })
              ]
            }
          )
        ]
      }
    ),
    map && // The whole plan small, with a frame around what is visible; a click there brings that part into view.
    /* @__PURE__ */ jsxs(
      "div",
      {
        "data-minimap": true,
        role: "img",
        "aria-label": t("minimap.label"),
        title: t("minimap.hint"),
        onPointerDown: (event) => {
          const el = box.current;
          if (!el || !view) return;
          const r = event.currentTarget.getBoundingClientRect();
          const to = minimapScroll(map, view, { x: event.clientX - r.left - MINIMAP_PAD, y: event.clientY - r.top - MINIMAP_PAD });
          el.scrollTo({ left: to.left, top: to.top });
        },
        style: {
          position: "absolute",
          right: 10,
          bottom: 10,
          padding: MINIMAP_PAD,
          cursor: "pointer",
          width: map.width,
          height: map.height,
          boxSizing: "content-box",
          background: C.elevated,
          border: `1px solid ${C.stroke}`,
          borderRadius: 6,
          opacity: 0.95
        },
        children: [
          /* @__PURE__ */ jsx(
            "svg",
            {
              width: map.width,
              height: map.height,
              viewBox: `0 0 ${result.width} ${result.height}`,
              preserveAspectRatio: "none",
              style: { display: "block" },
              children: result.nodes.map((node) => {
                const size = half(node);
                return /* @__PURE__ */ jsx(
                  "rect",
                  {
                    x: node.x - size.w,
                    y: node.y - size.h,
                    width: size.w * 2,
                    height: size.h * 2,
                    rx: 10,
                    style: { fill: node.id === ROOT_ID ? C.yellow : stateColor(projectionRows.get(node.id)?.derived_state), opacity: 0.55 }
                  },
                  node.id
                );
              })
            }
          ),
          /* @__PURE__ */ jsx("div", { style: {
            position: "absolute",
            left: MINIMAP_PAD + map.frame.x,
            top: MINIMAP_PAD + map.frame.y,
            width: map.frame.width,
            height: map.frame.height,
            boxSizing: "border-box",
            border: `1.5px solid ${ACCENT}`,
            borderRadius: 3,
            pointerEvents: "none"
          } })
        ]
      }
    )
  ] });
}

// src/versionSkew.ts
function parts(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(version.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
function versionSkew(pane, backend) {
  if (!backend || backend === pane) return null;
  const a = parts(pane);
  const b = parts(backend);
  if (a === null || b === null) return { pane, backend, behind: "backend" };
  for (let i = 0; i < 3; i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return { pane, backend, behind: x > y ? "backend" : "pane" };
  }
  return null;
}

// src/studio.ts
var WORK_TYPES = /* @__PURE__ */ new Set(["task", "review", "recovery"]);
var ACTIVE = /* @__PURE__ */ new Set(["claimed", "running"]);
var WAITING = /* @__PURE__ */ new Set(["pending", "ready"]);
var STUCK = /* @__PURE__ */ new Set(["blocked", "failed", "stale"]);
function bucket(state) {
  const s = (state ?? "").trim();
  if (s === "done") return "done";
  if (ACTIVE.has(s)) return "active";
  if (WAITING.has(s)) return "waiting";
  if (STUCK.has(s)) return "stuck";
  return "not_started";
}
function stateMap(projection) {
  return new Map(projection.map((p) => [p.node_id, String(p.derived_state ?? "")]));
}
function metrics(graph, projection) {
  const states = stateMap(projection);
  const out = { planned: 0, done: 0, active: 0, waiting: 0, stuck: 0, notStarted: 0, percent: null };
  for (const node of graph?.nodes ?? []) {
    if (!WORK_TYPES.has(node.type)) continue;
    out.planned += 1;
    const b = bucket(states.get(node.id));
    if (b === "done") out.done += 1;
    else if (b === "active") out.active += 1;
    else if (b === "waiting") out.waiting += 1;
    else if (b === "stuck") out.stuck += 1;
    else out.notStarted += 1;
  }
  out.percent = out.planned ? Math.floor(out.done * 100 / out.planned) : null;
  return out;
}
function waves(graph) {
  const nodes = graph?.nodes ?? [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const incoming = /* @__PURE__ */ new Map();
  for (const e of graph?.edges ?? []) {
    if (!byId.has(e.source) || !byId.has(e.target)) continue;
    incoming.set(e.target, [...incoming.get(e.target) ?? [], e.source]);
  }
  const depth = /* @__PURE__ */ new Map();
  const visiting = /* @__PURE__ */ new Set();
  const level = (id) => {
    const known = depth.get(id);
    if (known !== void 0) return known;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    let best = 0;
    for (const parent of incoming.get(id) ?? []) {
      const p = byId.get(parent);
      const add = p && WORK_TYPES.has(p.type) ? 1 : 0;
      best = Math.max(best, level(parent) + add);
    }
    visiting.delete(id);
    depth.set(id, best);
    return best;
  };
  const grouped = /* @__PURE__ */ new Map();
  for (const node of nodes) {
    if (!WORK_TYPES.has(node.type)) continue;
    const d = level(node.id);
    grouped.set(d, [...grouped.get(d) ?? [], node]);
  }
  return [...grouped.keys()].sort((a, b) => a - b).map((k) => grouped.get(k) ?? []);
}
function planRows(graph, projection) {
  const states = stateMap(projection);
  return waves(graph).flatMap((wave, i) => wave.map((node) => {
    const raw = states.get(node.id);
    const b = bucket(raw);
    return {
      id: node.id,
      title: (node.title ?? "").trim() || node.id,
      type: node.type,
      assignee: (node.assignee ?? "").trim() || null,
      wave: i + 1,
      state: b === "not_started" ? "not_started" : String(raw),
      bucket: b
    };
  }));
}
function boardCounts(boundTaskIds, cards, readFailed) {
  const ids = [...new Set(boundTaskIds.filter((id) => typeof id === "string" && id.length > 0))];
  const counts = {};
  let found = 0;
  for (const id of ids) {
    const card = cards?.[id];
    if (!card) continue;
    found += 1;
    const status = card.status ?? "unknown";
    counts[status] = (counts[status] ?? 0) + 1;
  }
  return { bound: ids.length, found, missing: ids.length - found, unread: readFailed && found === 0 && ids.length > 0, counts };
}
function studioColumns(width) {
  if (width >= 1180) return "three";
  if (width >= 760) return "canvas-first";
  return "stacked";
}
var SIDE_BOUNDS = { left: [240, 560], right: [220, 520], canvasMin: 420, gaps: 30 };
var within = (value, [low, high]) => Math.min(high, Math.max(low, value));
function clampSides(total, wanted) {
  let left = within(wanted.left, SIDE_BOUNDS.left);
  let right = within(wanted.right, SIDE_BOUNDS.right);
  const room = total - SIDE_BOUNDS.canvasMin - SIDE_BOUNDS.gaps;
  if (total > 0 && left + right > room) {
    const over = left + right - room;
    const shrinkLeft = Math.min(left - SIDE_BOUNDS.left[0], over * (left / (left + right)));
    left -= shrinkLeft;
    right = Math.max(SIDE_BOUNDS.right[0], right - (over - shrinkLeft));
  }
  return { left: Math.round(left), right: Math.round(right) };
}
function readSides(value) {
  if (!value || typeof value !== "object") return null;
  const { left, right } = value;
  return typeof left === "number" && Number.isFinite(left) && typeof right === "number" && Number.isFinite(right) ? { left, right } : null;
}
function matchesProject(project, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = [project.name, project.goal ?? "", project.description ?? "", project.project_id].join("\n").toLowerCase();
  return words.every((w) => text.includes(w));
}
function shownWorkflows(all, expert) {
  const withProject = all.filter((w) => w.project != null);
  return { shown: expert ? [...all] : withProject, withoutProject: all.length - withProject.length };
}
function sameSetting(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);
  }
  return a === b;
}

// src/components/kit.tsx
import {
  Badge as HostBadge,
  Button,
  ConfirmDialog,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea
} from "@hermes/plugin-sdk";
import { createContext, useContext, useRef as useRef3, useState as useState3 } from "react";
import "react/jsx-runtime";

// src/constants.ts
import "@hermes/plugin-sdk";

// src/version.ts
var VERSION = "1.0.8";

// src/constants.ts
var bare = (method) => method.replace(`plugin.${PLUGIN_ID}.`, "");
var VERB = {
  createTasks: bare(RPC.createTasks),
  handoff: bare(RPC.handoff),
  attentionReply: bare(RPC.attentionReply),
  pause: bare(RPC.pause),
  setPolicy: bare(RPC.setPolicy),
  defineWorkflow: bare(RPC.defineWorkflow),
  importBoard: bare(RPC.importBoard),
  assignAgent: bare(RPC.assignAgent),
  projectCreate: bare(RPC.projectCreate),
  projectRename: bare(RPC.projectRename),
  projectImport: bare(RPC.projectImport),
  pauseAll: bare(RPC.pauseAll),
  templateSave: bare(RPC.templateSave),
  backupNow: bare(RPC.backupNow),
  advisorRun: bare(RPC.advisorRun),
  recordVerdict: bare(RPC.recordVerdict),
  advisorJob: bare(RPC.advisorJob),
  retryStep: bare(RPC.retryStep),
  templateDelete: bare(RPC.templateDelete),
  projectDuplicate: bare(RPC.projectDuplicate),
  projectArchive: bare(RPC.projectArchive),
  projectRestore: bare(RPC.projectRestore),
  projectDelete: bare(RPC.projectDelete),
  projectLink: bare(RPC.projectLink),
  projectUnlink: bare(RPC.projectUnlink),
  workflowComplete: bare(RPC.workflowComplete),
  settingsSet: bare(RPC.settingsSet)
};
var POLICY_MODES = ["manual", "assisted", "autonomous", "unattended"];
var HANDOFF_KINDS = ["comment", "link", "review", "unblock"];
var TASK_NODE_TYPES = ["task", "review", "recovery"];
var PAUSE_SCOPE_FALLBACK = "Paused means this plugin will not create or change Kanban work for this workflow. It does not stop Hermes' dispatcher from dispatching tasks that are already ready — that engine is the host's, and taking it over would be a second scheduler (ARCHITECTURE.md § 9).";
var LOCAL_PLUGIN_ID = PLUGIN_ID;
var LOCAL_PLUGIN_VERSION = VERSION;
var PAGE_PATH = "/hermes-orchestrator";
var SIDES_KEY = "studioSides";
var VIEW_KEY = "view";
var DIRECTION_KEY = "graphDirection";
var POLL_MS = 5e3;
var LOG_WINDOW = 200;
var TRAIL_POLL_MS = 3e3;
var REPLAY_MAX = 5e3;
var BOARD_POLL_MS = 2e4;

// src/hooks/pane.tsx
import { usePluginI18n } from "@hermes/plugin-sdk";
import { useCallback as useCallback2, useEffect as useEffect2, useMemo as useMemo2, useRef as useRef2, useState as useState2 } from "react";

// src/hooks/latest.ts
function latestOnly() {
  let current = 0;
  return {
    begin: () => {
      current += 1;
      return current;
    },
    isCurrent: (ticket) => ticket === current,
    invalidate: () => {
      current += 1;
    }
  };
}
var EMPTY_RESOURCE = { data: null, loading: false, error: null, gaps: [], at: null, scope: null };
function resourceStart(state, scope) {
  if (state.scope === scope) return { ...state, loading: true, error: null };
  return { data: null, loading: true, error: null, gaps: [], at: null, scope };
}
function scopeKey(parts2) {
  return parts2.map((p) => p === null ? "\0null" : p === void 0 ? "\0undef" : String(p)).join("");
}

// src/worker.ts
var HEARTBEAT_OVERDUE_S = 300;
function span(seconds) {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  return `${Math.floor(s / 3600)} h`;
}
function workerLine(run) {
  if (!run) return null;
  const now = run.read_at_epoch;
  const attempt = run.attempt;
  if (run.status === "running") {
    if (!run.session_id) {
      return { tone: "stale", key: "worker.claimed", vars: { attempt, for: span(now - (run.started_at ?? now)) } };
    }
    const beat = run.last_heartbeat_at ?? run.started_at ?? now;
    const quiet = now - beat;
    if (quiet > HEARTBEAT_OVERDUE_S) {
      return { tone: "stale", key: "worker.quiet", vars: { attempt, quiet: span(quiet), profile: run.profile ?? "—" } };
    }
    return {
      tone: "live",
      key: "worker.running",
      vars: { attempt, for: span(now - (run.started_at ?? now)), beat: span(quiet), profile: run.profile ?? "—" }
    };
  }
  const ago = run.ended_at !== null ? span(now - run.ended_at) : "—";
  const outcome = run.outcome ?? run.status;
  const failed = ["crashed", "timed_out", "failed", "spawn_failed", "gave_up"].includes(outcome);
  return {
    tone: failed ? "error" : outcome === "blocked" ? "stale" : "plain",
    key: "worker.ended",
    vars: { attempt, outcome, ago }
  };
}
function cardStep(steps) {
  const running = [...steps].reverse().find((s) => s.running);
  return running ?? steps[steps.length - 1] ?? null;
}
function stepLabel(step) {
  return `${step.name}${step.running ? "" : " ✓"}`;
}

// src/hooks/pane.tsx
function useWorkerTrail(api, run, taskId, board) {
  const live = !!run && run.status === "running" && !!taskId;
  const key2 = live ? `${board ?? ""}\0${taskId}\0${run?.run_id ?? ""}` : null;
  const [steps, setSteps] = useState2([]);
  const [error, setError] = useState2(null);
  useEffect2(() => {
    setSteps([]);
    setError(null);
    if (!key2 || !taskId) return void 0;
    let stopped = false;
    let timer = null;
    const tick = async () => {
      try {
        const answer = await api.workerTrail({ taskId, board });
        if (stopped) return;
        setSteps(answer.steps);
        setError(answer.steps.length === 0 && answer.gaps.length > 0 ? answer.gaps[0] : null);
        if (!answer.running) return;
      } catch (failure) {
        if (!stopped) setError(failure instanceof Error ? failure.message : String(failure));
        return;
      }
      if (!stopped) timer = setTimeout(() => {
        void tick();
      }, TRAIL_POLL_MS);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer !== null) clearTimeout(timer);
    };
  }, [key2]);
  return { steps, error, live };
}
function useT() {
  const hostT = usePluginI18n(PLUGIN_ID);
  return useMemo2(
    () => typeof hostT === "function" ? (key2, vars) => interpolate(hostT(key2), vars) : (key2, vars) => translate("en", key2, vars),
    [hostT]
  );
}
function useResource(load, deps, scope = []) {
  const [state, setState] = useState2(EMPTY_RESOURCE);
  const gate = useRef2(latestOnly());
  const scopeNow = scopeKey(scope);
  useEffect2(() => () => gate.current.invalidate(), []);
  const run = useCallback2(() => {
    const ticket = gate.current.begin();
    setState((s) => resourceStart(s, scopeNow));
    load().then(
      (data) => {
        if (!gate.current.isCurrent(ticket)) return;
        const gaps = data?.gaps;
        const honest = data?.honesty?.gaps;
        setState({
          data,
          loading: false,
          error: null,
          gaps: [...Array.isArray(gaps) ? gaps : [], ...Array.isArray(honest) ? honest : []].map(String),
          at: (/* @__PURE__ */ new Date()).toLocaleTimeString(),
          scope: scopeNow
        });
      },
      (error) => {
        if (!gate.current.isCurrent(ticket)) return;
        const message2 = error instanceof Error ? error.message : String(error);
        setState({
          data: null,
          loading: false,
          error: message2,
          gaps: error instanceof ReadFailure ? error.gaps : [],
          at: null,
          scope: scopeNow
        });
      }
    );
  }, [...deps, scopeNow]);
  useEffect2(() => {
    run();
  }, [run]);
  return [state, run];
}
var IDLE_MUTATION = { phase: "idle", label: null, result: null, transportError: null };
function useMutation() {
  const [outcome, setOutcome] = useState2(IDLE_MUTATION);
  const inFlight = useRef2(false);
  const run = useCallback2(async (fn, label) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setOutcome({ phase: "running", label, result: null, transportError: null });
    let settled;
    try {
      settled = { phase: "settled", label, result: await fn(), transportError: null };
    } catch (error) {
      settled = {
        phase: "settled",
        label,
        result: null,
        transportError: error instanceof Error ? error.message : String(error)
      };
    } finally {
      inFlight.current = false;
    }
    setOutcome(settled);
  }, []);
  const reset = useCallback2(() => {
    if (inFlight.current) return;
    setOutcome(IDLE_MUTATION);
  }, []);
  return { outcome, run, reset };
}
function useEventLog(api, workflowId) {
  const [events, setEvents] = useState2([]);
  const [cursor, setCursor] = useState2(0);
  const [tone, setTone] = useState2("plain");
  const [detail, setDetail] = useState2("starting");
  const [paused, setPaused] = useState2(false);
  const inflight = useRef2(0);
  const timer = useRef2(null);
  const gate = useRef2(latestOnly());
  const alive = useRef2(true);
  useEffect2(() => {
    alive.current = true;
    gate.current.invalidate();
    inflight.current = 0;
    setEvents([]);
    setCursor(0);
    return () => {
      alive.current = false;
      gate.current.invalidate();
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [workflowId]);
  useEffect2(() => {
    if (paused) {
      setTone("stale");
      setDetail("paused by you");
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
      return;
    }
    const tick = async () => {
      if (!alive.current || inflight.current !== 0) return;
      const ticket = gate.current.begin();
      inflight.current = ticket;
      try {
        const page = await api.events({ after: cursor, workflowId: workflowId ?? void 0, limit: 50 });
        if (!alive.current || !gate.current.isCurrent(ticket)) return;
        if (page.events.length > 0) {
          setEvents((prev) => {
            const merged = [...prev, ...page.events.filter((e) => !prev.some((p) => p.id === e.id))];
            return merged.slice(-LOG_WINDOW);
          });
          setCursor(nextCursor(page, cursor));
        }
        setTone("live");
        setDetail(`poll ${Math.round(POLL_MS / 1e3)}s · cursor ${page.next_cursor}`);
      } catch (error) {
        if (!alive.current || !gate.current.isCurrent(ticket)) return;
        setTone("error");
        setDetail(error instanceof Error ? error.message : String(error));
      } finally {
        if (inflight.current === ticket) inflight.current = 0;
        if (alive.current && gate.current.isCurrent(ticket)) timer.current = setTimeout(() => void tick(), POLL_MS);
      }
    };
    void tick();
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [api, workflowId, cursor, paused]);
  return { events, cursor, tone, detail, paused, setPaused };
}
function nodeActivity(items, t, steps = {}) {
  const out = {};
  for (const item of items) {
    const line = workerLine(item.run ?? null);
    const blocked = item.board_status === "blocked";
    if (!line && !blocked) continue;
    let worker = null;
    let detail;
    if (line) {
      const kind = line.key.slice("worker.".length);
      const step = kind === "running" ? steps[item.node_id] ?? null : null;
      const own = t(`worker.node.${kind}`, line.vars);
      const text = step ? t("node.toolcall", { tool: stepLabel(step) }) : own;
      if (step) detail = own;
      worker = {
        text: item.run && item.run.attempt > 1 ? `#${item.run.attempt} ${text}` : text,
        tone: line.tone,
        live: line.tone === "live"
      };
    }
    if (blocked) {
      const why = item.derived_state === "failed" ? "failed" : item.block_kind ? item.block_kind : "stopped";
      const known = ["failed", "stopped", "needs_input", "dependency", "capability", "transient"].includes(why);
      out[item.node_id] = {
        text: t(`node.blocked.${known ? why : "other"}`),
        tone: why === "failed" ? "error" : "stale",
        live: false,
        ...worker ? { detail: worker.text } : {}
      };
      continue;
    }
    if (worker) out[item.node_id] = { ...worker, ...detail ? { detail } : {} };
  }
  return out;
}
function useRunningSteps(api, items, board) {
  const running = items.filter((i) => i.run?.status === "running" && i.kanban_task_id);
  const key2 = running.map((i) => `${i.node_id}=${i.kanban_task_id}`).sort().join(",");
  const [steps, setSteps] = useState2({});
  useEffect2(() => {
    setSteps({});
    if (!key2) return void 0;
    const byTask = new Map(running.map((i) => [String(i.kanban_task_id), i.node_id]));
    let stopped = false;
    let timer = null;
    const tick = async () => {
      try {
        const answer = await api.workerTrails({ taskIds: [...byTask.keys()], board });
        if (stopped) return;
        const next = {};
        for (const [taskId, trail] of Object.entries(answer.trails)) {
          const nodeId = byTask.get(taskId);
          if (nodeId) next[nodeId] = cardStep(trail.steps);
        }
        setSteps(next);
      } catch {
      }
      if (!stopped) timer = setTimeout(() => {
        void tick();
      }, TRAIL_POLL_MS);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer !== null) clearTimeout(timer);
    };
  }, [key2, board]);
  return steps;
}
function toCanvasGraph(graph) {
  if (graph === null) return null;
  return {
    nodes: graph.nodes.map((n) => ({
      id: n.id,
      type: n.type,
      ...n.title !== null && n.title !== void 0 ? { title: n.title } : {},
      ...n.assignee !== null && n.assignee !== void 0 ? { assignee: n.assignee } : {},
      ...n.summary ? { summary: n.summary } : {}
    })),
    edges: graph.edges.map((e) => ({
      source: e.source,
      target: e.target,
      ...e.condition !== null && e.condition !== void 0 ? { condition: e.condition } : {}
    }))
  };
}
function toCanvasProjection(rows) {
  return rows.map((r) => ({
    node_id: r.node_id,
    ...r.kanban_task_id !== null ? { kanban_task_id: r.kanban_task_id } : {},
    ...r.kanban_status !== null ? { kanban_status: r.kanban_status } : {},
    ...r.lease_state !== null ? { lease_state: r.lease_state } : {},
    ...r.derived_state !== null ? { derived_state: r.derived_state } : {},
    ...r.basis !== null ? { basis: r.basis } : {},
    ...r.seen_at !== null ? { seen_at: r.seen_at } : {}
  }));
}
function useElementWidth() {
  const [width, setWidth] = useState2(0);
  const observer = useRef2(null);
  const ref = useCallback2((el) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el) return;
    setWidth(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (typeof w === "number") setWidth(w);
    });
    watch.observe(el);
    observer.current = watch;
  }, []);
  useEffect2(() => () => observer.current?.disconnect(), []);
  return [ref, width];
}
function useRoomBelow(minimum, reserve) {
  const [room, setRoom] = useState2(0);
  const node = useRef2(null);
  const measure = useCallback2(() => {
    const el = node.current;
    if (!el) return;
    let area = el.parentElement;
    while (area && area !== document.body) {
      const overflow = getComputedStyle(area).overflowY;
      if ((overflow === "auto" || overflow === "scroll" || overflow === "overlay") && area.clientHeight > 0) break;
      area = area.parentElement;
    }
    const bottom = area && area !== document.body ? area.getBoundingClientRect().top + area.clientHeight : window.innerHeight;
    const top = el.getBoundingClientRect().top + (area && area !== document.body ? area.scrollTop : window.scrollY);
    setRoom(Math.max(minimum, Math.floor(bottom - top - reserve)));
  }, [minimum, reserve]);
  const ref = useCallback2((el) => {
    node.current = el;
    measure();
  }, [measure]);
  useEffect2(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);
  useEffect2(() => {
    measure();
  });
  return [ref, room];
}

// src/components/kit.tsx
import { Fragment as Fragment2, jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
var LINE = `1px solid ${C.strokeFaint}`;
var S = {
  page: { padding: "1rem 1.25rem 2rem", fontSize: 13, lineHeight: 1.5, color: C.text },
  head: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.6rem" },
  title: { fontSize: 17, fontWeight: 600, color: C.text },
  version: { fontFamily: FONT.mono, fontSize: 12, color: C.textMuted },
  note: { margin: "0.6rem 0 1rem", color: C.textSecondary, maxWidth: "78ch" },
  cols: { display: "grid", gridTemplateColumns: "minmax(280px, 1fr) minmax(260px, 340px)", gap: "1rem", alignItems: "start" },
  colsNarrow: { gridTemplateColumns: "1fr" },
  card: {
    border: `1px solid ${C.stroke}`,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    marginBottom: "0.9rem",
    background: C.card
  },
  cardHead: {
    display: "flex",
    justifyContent: "space-between",
    gap: "0.5rem",
    alignItems: "center",
    padding: "0.4rem 0.65rem",
    borderBottom: LINE,
    color: C.textMuted,
    fontSize: 11,
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.06em"
  },
  cardBody: { padding: "0.5rem 0.65rem" },
  rows: { display: "grid" },
  row: { display: "grid", gridTemplateColumns: "minmax(110px, 34%) 1fr", gap: "0.6rem", padding: "0.28rem 0.65rem" },
  rowAlt: { borderTop: LINE },
  label: { color: C.textMuted },
  mono: { fontFamily: FONT.mono, wordBreak: "break-word" },
  pick: {
    // Longhands, not the `font` shorthand: pickOn changes the weight, and React warns when a longhand is added to or
    // removed from beside a shorthand on rerender (seen when the plan's selection moved).
    display: "block",
    width: "100%",
    textAlign: "left",
    fontFamily: "inherit",
    fontSize: "inherit",
    fontWeight: "inherit",
    lineHeight: "inherit",
    cursor: "pointer",
    color: C.text,
    padding: "0.35rem 0.65rem",
    border: "none",
    background: "transparent"
  },
  pickOn: { fontWeight: 600, background: C.subtle, boxShadow: `inset 2px 0 0 ${C.primary}` },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12 },
  th: { textAlign: "left", fontWeight: 600, color: C.textMuted, padding: "0.25rem 0.4rem", fontSize: 11 },
  td: { padding: "0.25rem 0.4rem", borderTop: LINE, verticalAlign: "top" },
  gaps: { margin: 0, paddingLeft: "1.1rem", color: C.textSecondary },
  empty: { padding: "0.6rem", color: C.textMuted },
  subhead: {
    fontSize: 11,
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    color: C.textMuted
  },
  chip: {
    display: "inline-block",
    fontFamily: FONT.mono,
    fontSize: 11,
    padding: "0 0.3rem",
    background: C.subtle,
    border: `1px solid ${C.stroke}`,
    borderRadius: RADIUS.sm,
    marginRight: "0.25rem"
  }
};
var BADGE_VARIANT = { live: "success", stale: "warn", error: "destructive", plain: "muted", accent: "default" };
function Badge({ tone, title, children }) {
  return /* @__PURE__ */ jsx2(HostBadge, { variant: BADGE_VARIANT[tone], title, children });
}
function Row({ label, value, alt }) {
  return /* @__PURE__ */ jsxs2("div", { style: { ...S.row, ...alt ? S.rowAlt : void 0 }, children: [
    /* @__PURE__ */ jsx2("span", { style: S.label, children: label }),
    /* @__PURE__ */ jsx2("span", { style: S.mono, children: value })
  ] });
}
var ExpertView = createContext(false);
function useExpert() {
  return useContext(ExpertView);
}
var FillSlot = createContext(false);
function Card({ title, right, children, flexBody = false }) {
  const fill = useContext(FillSlot);
  if (!fill) {
    return /* @__PURE__ */ jsxs2("div", { style: S.card, children: [
      /* @__PURE__ */ jsxs2("div", { style: S.cardHead, children: [
        /* @__PURE__ */ jsx2("span", { children: title }),
        right
      ] }),
      children
    ] });
  }
  return /* @__PURE__ */ jsxs2("div", { style: { ...S.card, marginBottom: 0, display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }, children: [
    /* @__PURE__ */ jsxs2("div", { style: S.cardHead, children: [
      /* @__PURE__ */ jsx2("span", { children: title }),
      right
    ] }),
    /* @__PURE__ */ jsx2("div", { style: { flex: "1 1 auto", minHeight: 0, overflowY: "auto", ...flexBody ? { display: "flex", flexDirection: "column" } : {} }, children: /* @__PURE__ */ jsx2(FillSlot.Provider, { value: false, children }) })
  ] });
}
function Slot({ grow, children }) {
  return /* @__PURE__ */ jsx2("div", { style: { flex: `${grow} 1 0`, minHeight: 0, display: "flex", flexDirection: "column" }, children: /* @__PURE__ */ jsx2(FillSlot.Provider, { value: true, children }) });
}
function ReadState({ read, label }) {
  const t = useT();
  if (read.loading && read.data === null) return /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("read.reading", { label }) });
  if (read.error !== null && read.data === null) {
    return /* @__PURE__ */ jsxs2("div", { style: S.empty, children: [
      /* @__PURE__ */ jsx2("div", { children: t("read.failed", { label, error: read.error }) }),
      read.gaps.length > 0 && /* @__PURE__ */ jsx2("ul", { style: S.gaps, children: read.gaps.map((g, i) => /* @__PURE__ */ jsx2("li", { children: g }, i)) })
    ] });
  }
  return null;
}
function boardBadge(read, loaded, t) {
  if (read.bound === 0) return { tone: "plain", text: t("graph.noBoundTasks") };
  if (!loaded || read.unread) return { tone: "plain", text: t("graph.boardUnknown") };
  if (read.missing > 0) return { tone: "stale", text: t("graph.boardMissing", { missing: read.missing, bound: read.bound }) };
  const c = read.counts;
  const done = c.done ?? 0;
  const risky = (c.blocked ?? 0) + (c.failed ?? 0);
  return {
    tone: risky > 0 ? "stale" : done === read.found ? "live" : "plain",
    text: t("graph.boardCards", { done, total: read.found, running: c.running ?? 0, blocked: risky })
  };
}
function Gaps({ gaps, cap = 6 }) {
  const t = useT();
  if (gaps.length === 0) return null;
  const shown = gaps.slice(0, cap);
  return /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
    /* @__PURE__ */ jsx2("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("gaps.title") }),
    /* @__PURE__ */ jsxs2("ul", { style: S.gaps, children: [
      shown.map((g, i) => /* @__PURE__ */ jsx2("li", { children: g }, i)),
      gaps.length > shown.length && /* @__PURE__ */ jsx2("li", { children: t("gaps.more", { count: gaps.length - shown.length }) })
    ] })
  ] });
}
function Findings({ findings }) {
  const t = useT();
  if (findings.length === 0) return null;
  return /* @__PURE__ */ jsxs2("table", { style: S.table, children: [
    /* @__PURE__ */ jsx2("thead", { children: /* @__PURE__ */ jsxs2("tr", { children: [
      /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.rule") }),
      /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.node") }),
      /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.finding") })
    ] }) }),
    /* @__PURE__ */ jsx2("tbody", { children: findings.map((f, i) => /* @__PURE__ */ jsxs2("tr", { children: [
      /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: f.rule }),
      /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: f.node_id ?? "—" }),
      /* @__PURE__ */ jsx2("td", { style: S.td, children: f.message })
    ] }, i)) })
  ] });
}
function cellText(value) {
  if (value === null || value === void 0 || value === "") return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}
function effectTaskIds(effect) {
  if (!effect) return [];
  const out = /* @__PURE__ */ new Set();
  const single = ["target_task", "task_id"];
  for (const key2 of single) {
    const v2 = effect[key2];
    if (typeof v2 === "string" && v2 !== "") out.add(v2);
  }
  const created = effect.created;
  if (Array.isArray(created)) {
    for (const row of created) {
      if (row && typeof row === "object") {
        const t = row.task_id;
        if (typeof t === "string" && t !== "") out.add(t);
      }
    }
  }
  return [...out];
}
function MutationOutcomeView({
  outcome,
  onDismiss
}) {
  const t = useT();
  const [open, setOpen] = useState3(false);
  if (outcome.phase === "idle") return null;
  if (outcome.phase === "running") {
    return /* @__PURE__ */ jsx2("div", { style: S.empty, children: t("call.sent", { label: outcome.label ?? t("call.theRequest") }) });
  }
  if (outcome.transportError !== null) {
    return /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
      /* @__PURE__ */ jsx2(Row, { label: t("row.transport"), value: outcome.transportError }),
      /* @__PURE__ */ jsx2("div", { style: { ...S.empty, padding: "0.3rem 0 0" }, children: t("call.noReply", { handoff: VERB.handoff, create: VERB.createTasks }) })
    ] });
  }
  const r = outcome.result;
  if (r === null) return null;
  const ids = effectTaskIds(r.effect);
  const requires = r.policy?.requires ?? [];
  const breached = r.policy?.limits_breached ?? [];
  const dismissButton = onDismiss && /* @__PURE__ */ jsx2(Button, { variant: "outline", size: "sm", type: "button", onClick: onDismiss, children: t("call.dismiss") });
  if (r.ok && !open) {
    return /* @__PURE__ */ jsxs2("div", { style: { borderTop: LINE }, "data-outcome": "folded", children: [
      /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, display: "flex", alignItems: "flex-start", gap: "0.5rem" }, children: [
        /* @__PURE__ */ jsx2(Badge, { tone: "live", children: t("call.written") }),
        /* @__PURE__ */ jsx2("span", { title: r.reason, style: {
          flex: 1,
          minWidth: 0,
          overflow: "hidden",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          lineHeight: 1.4
        }, children: r.reason })
      ] }),
      /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, paddingTop: 0, display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }, children: [
        ids.length > 0 && /* @__PURE__ */ jsx2("span", { style: { ...S.mono, color: C.textMuted }, children: ids.join(", ") }),
        /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "sm", type: "button", "aria-expanded": false, onClick: () => setOpen(true), children: t("call.details") }),
        dismissButton
      ] })
    ] });
  }
  return /* @__PURE__ */ jsxs2("div", { style: { borderTop: LINE }, "data-outcome": "open", children: [
    /* @__PURE__ */ jsx2(Row, { label: r.ok ? t("call.written") : t("call.refused"), value: r.reason }),
    r.policy && /* @__PURE__ */ jsx2(
      Row,
      {
        label: t("row.policy"),
        alt: true,
        value: t("call.modePolicy", {
          action: r.policy.action,
          verdict: r.policy.allowed ? t("call.allowed") : t("call.notAllowed"),
          reason: r.policy.reason
        })
      }
    ),
    requires.length > 0 && /* @__PURE__ */ jsxs2(Fragment2, { children: [
      /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, paddingBottom: 0 }, children: t("call.notSatisfied") }),
      /* @__PURE__ */ jsx2("ul", { style: { ...S.gaps, ...S.cardBody, paddingTop: 0 }, children: requires.map((req, i) => /* @__PURE__ */ jsx2("li", { style: S.mono, children: req }, i)) })
    ] }),
    breached.length > 0 && /* @__PURE__ */ jsx2("ul", { style: { ...S.gaps, ...S.cardBody }, children: breached.map((b, i) => /* @__PURE__ */ jsx2("li", { style: S.mono, children: t("call.limitBreached", { limit: b }) }, i)) }),
    ids.length > 0 && /* @__PURE__ */ jsx2(Row, { label: t("row.tasks"), alt: true, value: ids.join(", ") }),
    r.effect?.kanban_writes !== void 0 && /* @__PURE__ */ jsx2(Row, { label: t("row.kanban"), alt: true, value: String(r.effect.kanban_writes) }),
    Array.isArray(r.created) && r.created.length > 0 && /* @__PURE__ */ jsxs2("table", { style: { ...S.table, marginTop: "0.3rem" }, children: [
      /* @__PURE__ */ jsx2("thead", { children: /* @__PURE__ */ jsxs2("tr", { children: [
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.node") }),
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.taskCreated") }),
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.assignee") }),
        /* @__PURE__ */ jsx2("th", { style: S.th, children: t("col.status") })
      ] }) }),
      /* @__PURE__ */ jsx2("tbody", { children: r.created.map((c, i) => /* @__PURE__ */ jsxs2("tr", { children: [
        /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: cellText(c.node_id) }),
        /* @__PURE__ */ jsx2("td", { style: { ...S.td, ...S.mono }, children: cellText(c.task_id) }),
        /* @__PURE__ */ jsx2("td", { style: S.td, children: cellText(c.assignee) }),
        /* @__PURE__ */ jsx2("td", { style: S.td, children: cellText(c.status) })
      ] }, i)) })
    ] }),
    Array.isArray(r.skipped) && r.skipped.length > 0 && /* @__PURE__ */ jsxs2(Fragment2, { children: [
      /* @__PURE__ */ jsx2("div", { style: { ...S.cardBody, paddingBottom: 0 }, children: t("call.notCreated") }),
      /* @__PURE__ */ jsx2("ul", { style: { ...S.gaps, ...S.cardBody, paddingTop: 0 }, children: r.skipped.map((s, i) => /* @__PURE__ */ jsxs2("li", { children: [
        /* @__PURE__ */ jsx2("span", { style: S.mono, children: cellText(s.node_id) }),
        " — ",
        cellText(s.reason)
      ] }, i)) })
    ] }),
    /* @__PURE__ */ jsx2(Gaps, { gaps: r.gaps }),
    (onDismiss || r.ok) && /* @__PURE__ */ jsxs2("div", { style: { ...S.cardBody, display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }, children: [
      r.ok && /* @__PURE__ */ jsx2(Button, { variant: "ghost", size: "sm", type: "button", "aria-expanded": true, onClick: () => setOpen(false), children: t("call.lessDetails") }),
      dismissButton,
      onDismiss && /* @__PURE__ */ jsx2("span", { style: { color: C.textMuted, fontSize: 12 }, children: t("call.dismissNote") })
    ] })
  ] });
}
function ConfirmControl({
  disabled,
  busy,
  buttonLabel,
  onClick,
  children,
  title,
  destructive = false,
  openNow = false,
  onCancel
}) {
  const t = useT();
  const [open, setOpen] = useState3(openNow && disabled === null);
  const blocked = disabled !== null;
  return /* @__PURE__ */ jsxs2("div", { "data-confirm-control": true, style: { ...S.cardBody, borderTop: LINE }, children: [
    blocked && /* @__PURE__ */ jsx2("div", { style: { ...S.empty, padding: "0 0 0.4rem" }, children: disabled }),
    /* @__PURE__ */ jsx2(
      Button,
      {
        type: "button",
        variant: destructive ? "outline" : "default",
        size: "sm",
        "aria-haspopup": "dialog",
        disabled: blocked || busy,
        onClick: () => setOpen(true),
        children: busy ? t("confirm.sending") : buttonLabel
      }
    ),
    /* @__PURE__ */ jsx2(
      ConfirmWindow,
      {
        open,
        onClose: () => setOpen(false),
        onCancel,
        onConfirm: onClick,
        destructive,
        title,
        confirmLabel: buttonLabel,
        children
      }
    )
  ] });
}
function ConfirmWindow({
  open,
  onClose,
  onConfirm,
  onCancel,
  confirmLabel,
  title,
  destructive = false,
  children
}) {
  const t = useT();
  const confirmedRef = useRef3(false);
  const sentence = typeof children === "string";
  return /* @__PURE__ */ jsx2(
    ConfirmDialog,
    {
      open,
      onClose: () => {
        onClose();
        if (!confirmedRef.current) onCancel?.();
        confirmedRef.current = false;
      },
      onConfirm: () => {
        confirmedRef.current = true;
        onConfirm();
      },
      dismissOnConfirm: true,
      destructive,
      title: title ?? t("confirm.title", { action: confirmLabel }),
      description: sentence ? children : void 0,
      confirmLabel,
      cancelLabel: t("confirm.cancel"),
      children: sentence ? null : children
    }
  );
}
var NONE = "⁣none";
function Pick({
  label,
  value,
  options,
  onChange,
  disabled = false,
  placeholder,
  width,
  style
}) {
  const wire = (v2) => v2 === "" ? NONE : v2;
  const chosen = options.find((o) => o.value === value);
  return /* @__PURE__ */ jsxs2(
    Select,
    {
      value: chosen ? wire(value) : void 0,
      disabled,
      onValueChange: (next) => {
        const v2 = next === NONE ? "" : next;
        if (v2 !== value) onChange(v2);
      },
      children: [
        /* @__PURE__ */ jsx2(
          SelectTrigger,
          {
            size: "sm",
            "aria-label": label,
            title: chosen?.label,
            style: { width: width ?? "100%", maxWidth: "100%", ...style },
            children: /* @__PURE__ */ jsx2(SelectValue, { placeholder, children: chosen?.label })
          }
        ),
        /* @__PURE__ */ jsx2(SelectContent, { children: options.map((o) => /* @__PURE__ */ jsx2(SelectItem, { value: wire(o.value), disabled: o.disabled, hint: o.hint, children: o.label }, o.value)) })
      ]
    }
  );
}
function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline
}) {
  return /* @__PURE__ */ jsxs2("label", { style: { display: "grid", gap: "0.2rem", marginTop: "0.45rem" }, children: [
    /* @__PURE__ */ jsx2("span", { style: S.label, children: label }),
    multiline ? /* @__PURE__ */ jsx2(Textarea, { size: "sm", rows: 3, value, placeholder, onChange: (e) => onChange(e.target.value) }) : /* @__PURE__ */ jsx2(Input, { size: "sm", type: "text", value, placeholder, onChange: (e) => onChange(e.target.value) })
  ] });
}
function localTime(ts) {
  const at = new Date(ts);
  return Number.isNaN(at.getTime()) ? ts : at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

// src/features/agents.tsx
import { Button as Button2, host as host3, useValue } from "@hermes/plugin-sdk";
import { useState as useState4, useSyncExternalStore } from "react";
import "react/jsx-runtime";
import { Fragment as Fragment3, jsx as jsx3, jsxs as jsxs3 } from "react/jsx-runtime";
function WorkerRunRow({ api, run, taskId, board }) {
  const t = useT();
  const [openError, setOpenError] = useState4(null);
  const { steps, error: trailError, live } = useWorkerTrail(api, run, taskId, board);
  const line = workerLine(run);
  if (!line || !run) return null;
  const kind = line.key.slice("worker.".length);
  return /* @__PURE__ */ jsxs3("div", { style: { ...S.row, ...S.rowAlt, alignItems: "flex-start" }, children: [
    /* @__PURE__ */ jsx3("span", { style: S.label, children: t("row.worker") }),
    /* @__PURE__ */ jsxs3("div", { style: { display: "flex", flexDirection: "column", gap: "0.3rem", minWidth: 0, flex: 1 }, children: [
      /* @__PURE__ */ jsxs3("div", { style: { display: "flex", alignItems: "baseline", gap: "0.4rem", flexWrap: "wrap", minWidth: 0 }, children: [
        /* @__PURE__ */ jsx3(Badge, { tone: line.tone, children: t(`worker.badge.${kind}`) }),
        /* @__PURE__ */ jsx3("span", { style: { ...S.mono, whiteSpace: "normal", overflowWrap: "anywhere" }, children: t(line.key, line.vars) })
      ] }),
      run.session_id && /* @__PURE__ */ jsx3("div", { children: /* @__PURE__ */ jsx3(
        Button2,
        {
          variant: "outline",
          size: "xs",
          type: "button",
          title: t("worker.openHint", { profile: run.profile ?? "—" }),
          onClick: () => {
            setOpenError(null);
            host3.openSession(run.session_id, run.profile ? { profile: run.profile } : {}).catch((error) => setOpenError(error instanceof Error ? error.message : String(error)));
          },
          children: t("worker.open")
        }
      ) }),
      live && /* @__PURE__ */ jsx3(
        "div",
        {
          "data-worker-trail": true,
          style: { display: "flex", flexDirection: "column", gap: "0.15rem", fontSize: 12 },
          title: t("worker.trail.basis"),
          children: steps.length > 0 ? /* @__PURE__ */ jsxs3(Fragment3, { children: [
            steps.filter((s) => s.running).slice(-1).map((s, i) => /* @__PURE__ */ jsx3("span", { style: S.mono, children: t("worker.trail.now", { name: s.name }) }, `now-${i}`)),
            steps.some((s) => !s.running) && /* @__PURE__ */ jsx3("span", { style: { ...S.mono, color: C.textMuted, whiteSpace: "normal", overflowWrap: "anywhere" }, children: t("worker.trail.recent", { list: steps.filter((s) => !s.running).slice(-3).reverse().map((s) => `${s.name} ✓`).join(" · ") }) })
          ] }) : trailError !== null ? /* @__PURE__ */ jsx3("span", { style: { color: C.textMuted, whiteSpace: "normal" }, children: t("worker.trail.unreadable", { error: trailError }) }) : /* @__PURE__ */ jsx3("span", { style: { color: C.textMuted }, children: t("worker.trail.none") })
        }
      ),
      openError && /* @__PURE__ */ jsx3("span", { style: { ...S.mono, color: C.textMuted, whiteSpace: "normal" }, children: t("agent.openFailed", { error: openError }) })
    ] })
  ] });
}
function AgentsPane({ api }) {
  const t = useT();
  const [read, reload] = useResource(() => api.agents(), []);
  const data = read.data;
  return /* @__PURE__ */ jsxs3(Card, { title: t("agents.title"), right: /* @__PURE__ */ jsx3(Badge, { tone: data ? data.ok ? "live" : "stale" : "plain", children: data ? t("agents.count", { count: data.agents.length }) : t("badge.pending") }), children: [
    data === null && /* @__PURE__ */ jsx3(ReadState, { read, label: t("readState.agentRegistry") }),
    data !== null && /* @__PURE__ */ jsxs3(Fragment3, { children: [
      /* @__PURE__ */ jsxs3("div", { style: S.cardBody, children: [
        data.channel_note,
        " ",
        t("agents.sources", {
          source: data.profiles.source,
          distributed: data.run_elsewhere.run_elsewhere === "present" ? t("agents.runElsewherePresent") : data.run_elsewhere.fallback
        })
      ] }),
      data.agents.length === 0 ? /* @__PURE__ */ jsx3("div", { style: S.empty, children: t("agents.noneRead") }) : /* @__PURE__ */ jsxs3("table", { style: S.table, children: [
        /* @__PURE__ */ jsx3("thead", { children: /* @__PURE__ */ jsxs3("tr", { children: [
          /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.agent") }),
          /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.profile") }),
          /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.onBoard") }),
          /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.gateway") }),
          /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.model") }),
          /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.skills") })
        ] }) }),
        /* @__PURE__ */ jsx3("tbody", { children: data.agents.map((a) => /* @__PURE__ */ jsxs3("tr", { children: [
          /* @__PURE__ */ jsxs3("td", { style: S.td, children: [
            a.display_name ?? a.name,
            a.is_default === true && /* @__PURE__ */ jsx3("span", { style: { ...S.chip, marginLeft: "0.3rem" }, children: t("agents.default") })
          ] }),
          /* @__PURE__ */ jsx3("td", { style: S.td, children: a.known_profile ? t("value.yes") : t("value.no") }),
          /* @__PURE__ */ jsx3("td", { style: S.td, children: a.observed_on_board ? t("agents.seenOnTasks") : t("agents.neverAssigned") }),
          /* @__PURE__ */ jsx3("td", { style: S.td, children: a.gateway_running === null ? t("value.unknown") : a.gateway_running ? t("agents.gatewayRunning") : t("agents.gatewayStopped") }),
          /* @__PURE__ */ jsx3("td", { style: { ...S.td, ...S.mono }, children: a.model ?? "—" }),
          /* @__PURE__ */ jsx3("td", { style: S.td, children: a.skill_count ?? "—" })
        ] }, a.name)) })
      ] }),
      /* @__PURE__ */ jsx3(Gaps, { gaps: data.gaps }),
      /* @__PURE__ */ jsx3("div", { style: { ...S.cardBody, borderTop: LINE }, children: /* @__PURE__ */ jsx3(Button2, { variant: "outline", size: "sm", type: "button", onClick: reload, children: t("agents.rereadRegistry") }) })
    ] })
  ] });
}
function BoardPane({ api, reloadStatus }) {
  const t = useT();
  const mutation = useMutation();
  const [read, reload] = useResource(() => api.board({ limit: 50, preview: true }), []);
  const [board, setBoard] = useState4(null);
  const [scoped, setScoped] = useResource(() => api.board({ board: board ?? void 0, limit: 50, preview: true }), [board], [board]);
  const data = scoped.data ?? read.data;
  return /* @__PURE__ */ jsxs3(
    Card,
    {
      title: t("board.title"),
      right: /* @__PURE__ */ jsx3(Badge, { tone: data ? data.ok ? "live" : "stale" : "plain", children: data ? t("board.returned", { returned: data.returned, total: data.total }) : t("badge.pending") }),
      children: [
        data === null && /* @__PURE__ */ jsx3(ReadState, { read, label: t("readState.board") }),
        data !== null && /* @__PURE__ */ jsxs3(Fragment3, { children: [
          /* @__PURE__ */ jsxs3("div", { style: S.cardBody, children: [
            data.boards.length > 0 && /* @__PURE__ */ jsxs3("span", { style: { display: "inline-flex", alignItems: "center", gap: "0.4rem", marginRight: "0.75rem" }, children: [
              t("row.board"),
              /* @__PURE__ */ jsx3(
                Pick,
                {
                  label: t("row.board"),
                  value: board ?? "",
                  width: "14rem",
                  options: [{ value: "", label: t("option.current") }, ...data.boards.map((b) => ({ value: b, label: b }))],
                  onChange: (v2) => setBoard(v2 === "" ? null : v2)
                }
              )
            ] }),
            /* @__PURE__ */ jsx3(Button2, { variant: "outline", size: "sm", type: "button", onClick: () => {
              reload();
              setScoped();
            }, children: t("board.reread") }),
            " ",
            /* @__PURE__ */ jsxs3("span", { style: { opacity: 0.8 }, children: [
              Object.entries(data.status_counts).map(([k, v2]) => `${k} ${v2}`).join(" · ") || t("board.noTasks"),
              " · ",
              t("board.readAt", { at: data.read_at.replace("T", " ") })
            ] })
          ] }),
          data.tasks.length === 0 ? /* @__PURE__ */ jsx3("div", { style: S.empty, children: t("board.noRows") }) : /* @__PURE__ */ jsxs3("table", { style: S.table, children: [
            /* @__PURE__ */ jsx3("thead", { children: /* @__PURE__ */ jsxs3("tr", { children: [
              /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.task") }),
              /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.status") }),
              /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.assignee") }),
              /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.lease") }),
              /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.fails") })
            ] }) }),
            /* @__PURE__ */ jsx3("tbody", { children: data.tasks.map((task) => /* @__PURE__ */ jsxs3("tr", { children: [
              /* @__PURE__ */ jsxs3("td", { style: S.td, children: [
                /* @__PURE__ */ jsx3("div", { children: task.title ?? t("value.untitled") }),
                /* @__PURE__ */ jsx3("div", { style: { ...S.mono, color: C.textMuted }, children: task.id })
              ] }),
              /* @__PURE__ */ jsx3("td", { style: S.td, children: task.status ?? "—" }),
              /* @__PURE__ */ jsx3("td", { style: S.td, children: task.assignee ?? "—" }),
              /* @__PURE__ */ jsx3("td", { style: S.td, children: task.lease.state }),
              /* @__PURE__ */ jsx3("td", { style: S.td, children: task.consecutive_failures ?? 0 })
            ] }, task.id)) })
          ] }),
          data.import_preview && /* @__PURE__ */ jsxs3("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx3("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("board.importPreviewTitle") }),
            /* @__PURE__ */ jsx3("div", { style: { margin: "0.3rem 0" }, children: data.import_preview.note }),
            /* @__PURE__ */ jsxs3("div", { style: { marginBottom: "0.4rem" }, children: [
              /* @__PURE__ */ jsx3(Badge, { tone: "plain", children: t("board.previewNodes", { count: data.import_preview.nodes.length }) }),
              " ",
              /* @__PURE__ */ jsx3(Badge, { tone: data.import_preview.validation.errors.length > 0 ? "stale" : "live", children: t("board.previewFindings", {
                errors: data.import_preview.validation.errors.length,
                warnings: data.import_preview.validation.warnings.length
              }) })
            ] }),
            /* @__PURE__ */ jsx3(Findings, { findings: data.import_preview.validation.errors })
          ] }),
          data.import_preview && /* @__PURE__ */ jsx3("div", { style: { ...S.cardBody, borderTop: LINE }, children: mutation.outcome.phase === "settled" ? /* @__PURE__ */ jsx3(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }) : /* @__PURE__ */ jsx3(
            ConfirmControl,
            {
              disabled: data.import_preview.validation.errors.length > 0 ? t("import.blocked") : null,
              busy: mutation.outcome.phase === "running",
              buttonLabel: t("import.send"),
              onClick: () => {
                void mutation.run(
                  () => api.mutate.importBoard({ board: board ?? void 0 }),
                  `${VERB.importBoard} ${board ?? "current"}`
                ).then(() => {
                  reload();
                  setScoped();
                  reloadStatus();
                });
              },
              children: t("import.ack")
            }
          ) }),
          /* @__PURE__ */ jsx3(Gaps, { gaps: data.gaps }),
          /* @__PURE__ */ jsx3("div", { style: { ...S.cardBody, borderTop: LINE, opacity: 0.8 }, children: data.writes })
        ] })
      ]
    }
  );
}
function HostSessionsCards() {
  const t = useT();
  const pulse = useSyncExternalStore(sessionPulse.subscribe, sessionPulse.snapshot);
  const focusedSessionId = useValue(host3.state.focusedSessionId);
  const gateway = useValue(host3.state.gateway);
  const [live, reloadLive] = useResource(() => fetchActiveSessions(scopedHost), [pulse]);
  const [stored, reloadStored] = useResource(() => fetchStoredSessions(scopedHost), [pulse]);
  const refetch = () => {
    reloadLive();
    reloadStored();
  };
  const mark = (id) => id === focusedSessionId ? ` ${t("sessions.focusedMark")}` : "";
  const liveRows = live.data?.rows ?? [];
  const storedRows = stored.data?.rows ?? [];
  const notIdle = liveRows.filter((r) => r.status !== "idle" && r.status !== "starting");
  const gaps = live.gaps.concat(stored.gaps);
  const failed = [
    live.error === null ? null : `session.active_list: ${live.error}`,
    stored.error === null ? null : `session.list: ${stored.error}`
  ].filter(Boolean);
  return /* @__PURE__ */ jsxs3(Fragment3, { children: [
    /* @__PURE__ */ jsxs3(
      Card,
      {
        title: t("sessions.live"),
        right: /* @__PURE__ */ jsxs3("span", { children: [
          /* @__PURE__ */ jsx3(Badge, { tone: notIdle.length > 0 ? "live" : "plain", children: t("sessions.notIdle", { count: notIdle.length }) }),
          " ",
          /* @__PURE__ */ jsx3(Badge, { tone: pulse > 0 ? "live" : "plain", children: t("sessions.push", { count: pulse }) })
        ] }),
        children: [
          failed.length > 0 && /* @__PURE__ */ jsx3("div", { style: S.empty, children: failed.join(" ") }),
          live.data?.ok !== true && failed.length === 0 && /* @__PURE__ */ jsx3("div", { style: S.empty, children: t("host.callFailed", { gateway }) }),
          live.data?.ok === true && liveRows.length === 0 && /* @__PURE__ */ jsx3("div", { style: S.empty, children: t("sessions.noneLive", { gateway }) }),
          live.data?.ok === true && liveRows.length > 0 && /* @__PURE__ */ jsxs3("table", { style: S.table, children: [
            /* @__PURE__ */ jsx3("thead", { children: /* @__PURE__ */ jsxs3("tr", { children: [
              /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.session") }),
              /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.status") }),
              /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.model") }),
              /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.messages") }),
              /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.lastActive") })
            ] }) }),
            /* @__PURE__ */ jsx3("tbody", { children: liveRows.map((r) => /* @__PURE__ */ jsxs3("tr", { children: [
              /* @__PURE__ */ jsxs3("td", { style: { ...S.td, ...S.mono }, children: [
                r.id,
                r.current ? ` ${t("sessions.thisMark")}` : mark(r.id)
              ] }),
              /* @__PURE__ */ jsx3("td", { style: S.td, children: r.status }),
              /* @__PURE__ */ jsx3("td", { style: S.td, children: r.model ?? "—" }),
              /* @__PURE__ */ jsx3("td", { style: S.td, children: r.message_count ?? "—" }),
              /* @__PURE__ */ jsx3("td", { style: { ...S.td, ...S.mono }, children: String(r.last_active ?? "—") })
            ] }, r.session_key ?? r.id)) })
          ] })
        ]
      }
    ),
    /* @__PURE__ */ jsxs3(Card, { title: t("sessions.stored"), right: /* @__PURE__ */ jsx3(Badge, { tone: "plain", children: t("sessions.rows", { count: storedRows.length }) }), children: [
      stored.data?.ok !== true && failed.length === 0 && /* @__PURE__ */ jsx3("div", { style: S.empty, children: t("host.callFailed", { gateway }) }),
      stored.data?.ok === true && storedRows.length === 0 && /* @__PURE__ */ jsx3("div", { style: S.empty, children: t("host.noStoredSessions") }),
      stored.data?.ok === true && storedRows.length > 0 && /* @__PURE__ */ jsxs3("table", { style: S.table, children: [
        /* @__PURE__ */ jsx3("thead", { children: /* @__PURE__ */ jsxs3("tr", { children: [
          /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.title") }),
          /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.session") }),
          /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.source") }),
          /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.messages") }),
          /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.started") })
        ] }) }),
        /* @__PURE__ */ jsx3("tbody", { children: storedRows.map((r) => /* @__PURE__ */ jsxs3("tr", { children: [
          /* @__PURE__ */ jsx3("td", { style: S.td, children: r.title || t("value.untitled") }),
          /* @__PURE__ */ jsxs3("td", { style: { ...S.td, ...S.mono }, children: [
            r.id,
            mark(r.id)
          ] }),
          /* @__PURE__ */ jsx3("td", { style: S.td, children: r.source ?? "—" }),
          /* @__PURE__ */ jsx3("td", { style: S.td, children: r.message_count ?? "—" }),
          /* @__PURE__ */ jsx3("td", { style: { ...S.td, ...S.mono }, children: String(r.started_at ?? "—") })
        ] }, r.id)) })
      ] }),
      gaps.length > 0 && /* @__PURE__ */ jsx3("div", { style: { ...S.empty, borderTop: LINE }, children: gaps.join(" ") }),
      /* @__PURE__ */ jsx3("div", { style: { ...S.cardBody, borderTop: LINE }, children: /* @__PURE__ */ jsx3(Button2, { variant: "outline", size: "sm", type: "button", onClick: refetch, children: t("sessions.rereadHost") }) })
    ] })
  ] });
}
function SessionPane({ api, workflowId }) {
  const t = useT();
  const focusedSessionId = useValue(host3.state.focusedSessionId);
  const focusedSessionProfile = useValue(host3.state.focusedSessionProfile);
  const activeSessionId = useValue(host3.state.activeSessionId);
  const gateway = useValue(host3.state.gateway);
  const busy = useValue(host3.state.busy);
  const [read, reload] = useResource(
    () => workflowId ? api.events({ workflowId, limit: 50 }) : api.events({ limit: 50 }),
    [workflowId],
    [workflowId]
  );
  const rows = (read.data?.events ?? []).filter((e) => e.session_id !== null);
  const bySession = /* @__PURE__ */ new Map();
  for (const e of rows) {
    const key2 = e.session_id ?? "unknown";
    bySession.set(key2, [...bySession.get(key2) ?? [], e]);
  }
  return /* @__PURE__ */ jsxs3(Card, { title: t("sessions.seen"), right: /* @__PURE__ */ jsx3(Badge, { tone: "plain", children: t("sessions.ids", { count: bySession.size }) }), children: [
    /* @__PURE__ */ jsxs3("div", { style: S.rows, children: [
      /* @__PURE__ */ jsx3(Row, { label: t("row.focusedSession"), value: focusedSessionId ?? t("value.noneFocused") }),
      /* @__PURE__ */ jsx3(Row, { label: t("row.focusedProfile"), value: focusedSessionProfile || "—", alt: true }),
      /* @__PURE__ */ jsx3(Row, { label: t("row.activeSession"), value: activeSessionId ?? t("value.freshDraft"), alt: true }),
      /* @__PURE__ */ jsx3(Row, { label: t("row.gatewaySocket"), value: gateway, alt: true }),
      /* @__PURE__ */ jsx3(Row, { label: t("row.busy"), value: busy ? t("value.yes") : t("value.no"), alt: true })
    ] }),
    rows.length === 0 ? /* @__PURE__ */ jsx3("div", { style: S.empty, children: t("sessions.noIds") }) : /* @__PURE__ */ jsxs3("table", { style: S.table, children: [
      /* @__PURE__ */ jsx3("thead", { children: /* @__PURE__ */ jsxs3("tr", { children: [
        /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.session") }),
        /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.profile") }),
        /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.host") }),
        /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.events") }),
        /* @__PURE__ */ jsx3("th", { style: S.th, children: t("col.last") })
      ] }) }),
      /* @__PURE__ */ jsx3("tbody", { children: [...bySession.entries()].map(([session, list]) => /* @__PURE__ */ jsxs3("tr", { children: [
        /* @__PURE__ */ jsx3("td", { style: { ...S.td, ...S.mono }, children: session }),
        /* @__PURE__ */ jsx3("td", { style: S.td, children: list[list.length - 1]?.profile ?? "—" }),
        /* @__PURE__ */ jsx3("td", { style: S.td, children: list[list.length - 1]?.host ?? "—" }),
        /* @__PURE__ */ jsx3("td", { style: S.td, children: list.length }),
        /* @__PURE__ */ jsx3("td", { style: { ...S.td, ...S.mono }, children: list[list.length - 1]?.ts.replace("T", " ") })
      ] }, session)) })
    ] }),
    read.error !== null && /* @__PURE__ */ jsx3("div", { style: S.empty, children: t("sessions.logFailed", { error: read.error }) }),
    /* @__PURE__ */ jsx3("div", { style: { ...S.cardBody, borderTop: LINE }, children: /* @__PURE__ */ jsx3(Button2, { variant: "outline", size: "sm", type: "button", onClick: reload, children: t("sessions.rereadLog") }) })
  ] });
}
function HostStateCard({ viewport }) {
  const t = useT();
  const profile = useValue(host3.state.profile);
  const model = useValue(host3.state.model);
  const cwd = useValue(host3.state.cwd);
  return /* @__PURE__ */ jsx3(Card, { title: t("host.title"), children: /* @__PURE__ */ jsxs3("div", { style: S.rows, children: [
    /* @__PURE__ */ jsx3(Row, { label: t("row.profile"), value: profile || "—" }),
    /* @__PURE__ */ jsx3(Row, { label: t("row.model"), value: model || "—", alt: true }),
    /* @__PURE__ */ jsx3(Row, { label: t("row.cwd"), value: cwd || t("value.detached"), alt: true }),
    /* @__PURE__ */ jsx3(Row, { label: t("row.viewport"), value: `${viewport.width}×${viewport.height}${viewport.narrow ? ` · ${t("value.narrow")}` : ""}`, alt: true })
  ] }) });
}

// src/features/attention.tsx
import { Button as Button4, SegmentedControl } from "@hermes/plugin-sdk";
import { useEffect as useEffect3, useState as useState6 } from "react";
import "react/jsx-runtime";

// src/notify.ts
function decide(items, mark) {
  const ids = items.map((i) => i.id).filter((id) => Number.isFinite(id));
  const highest = ids.length > 0 ? Math.max(...ids) : 0;
  if (mark === null) return { fresh: [], mark: highest, baseline: true };
  const fresh = items.filter((i) => i.state === "open" && i.id > mark).sort((a, b) => a.id - b.id);
  return { fresh, mark: Math.max(mark, highest), baseline: false };
}
function nextDelaySeconds(consecutiveFailures) {
  if (consecutiveFailures <= 0) return 60;
  return Math.min(900, 120 * 2 ** (consecutiveFailures - 1));
}
function markKey(profile) {
  return `attentionMark:${(profile.trim() || "default").toLowerCase()}`;
}
function inQuietHours(window2, now) {
  const m = /^(\d\d):(\d\d)-(\d\d):(\d\d)$/.exec(window2.trim());
  if (!m) return false;
  const start = Number(m[1]) * 60 + Number(m[2]);
  const end = Number(m[3]) * 60 + Number(m[4]);
  if (start === end || start >= 1440 || end >= 1440) return false;
  const at = now.getHours() * 60 + now.getMinutes();
  return start < end ? at >= start && at < end : at >= start || at < end;
}
function deliver(decision, mark, quiet) {
  if (decision.baseline || mark === null) return { announce: [], mark: decision.mark };
  if (quiet && decision.fresh.length > 0) return { announce: [], mark };
  return { announce: decision.fresh, mark: decision.mark };
}

// src/features/advisor.tsx
import { Button as Button3 } from "@hermes/plugin-sdk";
import { useState as useState5 } from "react";
import { Fragment as Fragment4, jsx as jsx4, jsxs as jsxs4 } from "react/jsx-runtime";
function sweepRecoveries(result) {
  const list = result?.effect?.recoveries;
  return Array.isArray(list) ? list : [];
}
function AdvisorCard({ api, workflowId, onChecked }) {
  const t = useT();
  const [read, reload] = useResource(() => api.advisor({ workflowId }), [workflowId], [workflowId]);
  const [open, setOpen] = useState5(null);
  const run = useMutation();
  const job = useMutation();
  const data = read.data;
  const last = data?.last_sweep ?? null;
  const budget = workflowId ? data?.recovery_budget?.[workflowId] ?? null : null;
  const door = data?.cron_door ?? null;
  const toggle = (next) => {
    setOpen(open === next ? null : next);
    run.reset();
    job.reset();
  };
  const recoveries = run.outcome.phase === "settled" ? sweepRecoveries(run.outcome.result) : [];
  return /* @__PURE__ */ jsx4(Card, { title: t("advisor.title"), right: /* @__PURE__ */ jsxs4("span", { style: { display: "inline-flex", gap: "0.4rem" }, children: [
    /* @__PURE__ */ jsx4(Button3, { variant: "ghost", size: "sm", type: "button", onClick: reload, children: t("pane.reload") }),
    /* @__PURE__ */ jsx4(
      Button3,
      {
        variant: open === "run" ? "secondary" : "outline",
        size: "sm",
        type: "button",
        title: t("advisor.runHint"),
        onClick: () => toggle("run"),
        children: t("advisor.run")
      }
    ),
    /* @__PURE__ */ jsx4(
      Button3,
      {
        variant: open === "job" ? "secondary" : "ghost",
        size: "sm",
        type: "button",
        title: t("advisor.job.hint"),
        onClick: () => toggle("job"),
        children: t("advisor.job.button")
      }
    )
  ] }), children: data === null ? /* @__PURE__ */ jsx4(ReadState, { read, label: t("advisor.title") }) : /* @__PURE__ */ jsxs4("div", { "data-advisor": true, style: S.cardBody, children: [
    /* @__PURE__ */ jsx4("div", { style: { color: C.textMuted }, children: t("advisor.what") }),
    /* @__PURE__ */ jsx4("div", { style: { marginTop: "0.35rem" }, "data-advisor-last": true, children: last === null ? t("advisor.never") : t("advisor.last", {
      time: String(last.ts ?? "").slice(0, 19).replace("T", " "),
      trigger: t(last.trigger === "cron" ? "advisor.trigger.cron" : "advisor.trigger.person"),
      findings: last.summary?.findings ?? 0,
      opened: last.summary?.items_opened ?? 0,
      performed: last.summary?.recoveries_performed ?? 0,
      held: last.summary?.recoveries_held ?? 0
    }) }),
    budget && /* @__PURE__ */ jsx4("div", { style: { marginTop: "0.35rem" }, children: /* @__PURE__ */ jsx4(Badge, { tone: budget.used >= budget.workflow_cap ? "stale" : "plain", children: t("advisor.budget", { used: budget.used, cap: budget.workflow_cap, mode: budget.mode ?? "—" }) }) }),
    open === "run" && /* @__PURE__ */ jsx4("div", { "data-advisor-run": true, style: { marginTop: "0.5rem", paddingTop: "0.5rem", borderTop: LINE }, children: run.outcome.phase === "settled" ? /* @__PURE__ */ jsxs4(Fragment4, { children: [
      /* @__PURE__ */ jsx4(MutationOutcomeView, { outcome: run.outcome, onDismiss: () => toggle("run") }),
      recoveries.map((r) => /* @__PURE__ */ jsx4(
        "div",
        {
          "data-advisor-recovery": r.performed ? "performed" : "held",
          style: { ...S.mono, fontSize: 12, marginTop: "0.2rem", whiteSpace: "normal", overflowWrap: "anywhere" },
          children: t(r.performed ? "advisor.recovered" : "advisor.held", { node: r.node_id, reason: r.reason })
        },
        `${r.workflow_id}:${r.node_id}`
      ))
    ] }) : /* @__PURE__ */ jsx4(
      ConfirmControl,
      {
        disabled: null,
        busy: run.outcome.phase === "running",
        openNow: true,
        onCancel: () => setOpen(null),
        buttonLabel: t("advisor.run"),
        onClick: () => {
          void run.run(() => api.mutate.advisorRun({ workflowId }), VERB.advisorRun).then(() => {
            reload();
            onChecked?.();
          });
        },
        children: t(workflowId ? "advisor.runAck" : "advisor.runAckAll")
      }
    ) }),
    open === "job" && /* @__PURE__ */ jsxs4("div", { "data-advisor-job": true, style: { marginTop: "0.5rem", paddingTop: "0.5rem", borderTop: LINE }, children: [
      /* @__PURE__ */ jsx4("div", { style: { color: C.textMuted, marginBottom: "0.35rem" }, children: t("advisor.job.what", { name: data.job?.name ?? "—", schedule: data.job?.schedule ?? "—" }) }),
      job.outcome.phase === "settled" ? /* @__PURE__ */ jsx4(MutationOutcomeView, { outcome: job.outcome, onDismiss: () => toggle("job") }) : /* @__PURE__ */ jsx4(
        ConfirmControl,
        {
          busy: job.outcome.phase === "running",
          disabled: door && door.available === false ? t("advisor.job.unavailable", { detail: door.detail || "—" }) : null,
          buttonLabel: t("advisor.job.create"),
          onClick: () => {
            void job.run(() => api.mutate.advisorJobEnable(), VERB.advisorJob).then(() => {
              reload();
            });
          },
          children: t("advisor.job.ack", { name: data.job?.name ?? "—", schedule: data.job?.schedule ?? "—" })
        }
      )
    ] })
  ] }) });
}

// src/features/attention.tsx
import { Fragment as Fragment5, jsx as jsx5, jsxs as jsxs5 } from "react/jsx-runtime";
var ATTENTION_FILTERS = ["open", "resolved", "dismissed", "all"];
function RetryStep({ api, item, onSettled }) {
  const t = useT();
  const mutation = useMutation();
  return /* @__PURE__ */ jsxs5("div", { "data-retry-step": true, style: { borderTop: LINE }, children: [
    /* @__PURE__ */ jsx5("div", { style: { ...S.cardBody, paddingBottom: 0, color: C.textMuted }, children: t("retry.what", { task: item.kanban_task_id ?? "—" }) }),
    mutation.outcome.phase === "settled" ? /* @__PURE__ */ jsx5(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
      mutation.reset();
      onSettled();
    } }) : /* @__PURE__ */ jsx5(
      ConfirmControl,
      {
        disabled: null,
        busy: mutation.outcome.phase === "running",
        buttonLabel: t("retry.do"),
        onClick: () => {
          void mutation.run(
            () => api.mutate.retryStep({ workflowId: item.workflow_id, nodeId: item.node_id }),
            `${VERB.retryStep} ${item.node_id}`
          );
        },
        children: t("retry.ack", { node: item.node_id ?? "—", task: item.kanban_task_id ?? "—" })
      }
    )
  ] });
}
function QuestionCard({ api, question, onSettled }) {
  const t = useT();
  const mutation = useMutation();
  const [text, setText] = useState6("");
  return /* @__PURE__ */ jsx5("div", { "data-worker-question": question.kanban_task_id, children: /* @__PURE__ */ jsxs5(
    Card,
    {
      title: t("question.title", { step: question.step_title }),
      right: /* @__PURE__ */ jsx5(Badge, { tone: "stale", children: question.kanban_task_id }),
      children: [
        /* @__PURE__ */ jsxs5("div", { style: S.rows, children: [
          /* @__PURE__ */ jsx5(Row, { label: t("row.workflow"), value: question.workflow_title ?? question.workflow_id, alt: true }),
          /* @__PURE__ */ jsx5(Row, { label: t("row.question"), value: question.question ?? t("question.onCard", { task: question.kanban_task_id }), alt: true }),
          /* @__PURE__ */ jsx5(Row, { label: t("row.created"), value: question.asked_at ?? "—", alt: true })
        ] }),
        /* @__PURE__ */ jsx5("div", { style: { borderTop: LINE }, children: mutation.outcome.phase === "settled" ? /* @__PURE__ */ jsx5(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
          mutation.reset();
          onSettled();
        } }) : /* @__PURE__ */ jsxs5(Fragment5, { children: [
          /* @__PURE__ */ jsx5("div", { style: { ...S.cardBody, paddingBottom: 0 }, children: /* @__PURE__ */ jsx5(Field, { label: t("question.answerLabel", { task: question.kanban_task_id }), value: text, onChange: setText, multiline: true }) }),
          /* @__PURE__ */ jsx5(
            ConfirmControl,
            {
              busy: mutation.outcome.phase === "running",
              disabled: text.trim() === "" ? t("attention.replyEmpty") : null,
              buttonLabel: t("attention.replyDo"),
              onClick: () => {
                void mutation.run(
                  () => api.mutate.answerQuestion({ workflowId: question.workflow_id, nodeId: question.node_id, text: text.trim() }),
                  `${VERB.attentionReply} ${question.node_id}`
                );
              },
              children: t("question.ack", { task: question.kanban_task_id, agent: question.assignee ?? "—" })
            }
          )
        ] }) })
      ]
    }
  ) });
}
function AttentionReply({ api, item, onSettled }) {
  const t = useT();
  const mutation = useMutation();
  const [text, setText] = useState6("");
  useEffect3(() => {
    setText("");
    mutation.reset();
  }, [item.id]);
  const busy = mutation.outcome.phase === "running";
  return /* @__PURE__ */ jsxs5("div", { style: { borderTop: LINE }, children: [
    mutation.outcome.phase === "settled" && /* @__PURE__ */ jsx5(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }),
    mutation.outcome.phase !== "settled" && /* @__PURE__ */ jsxs5(Fragment5, { children: [
      /* @__PURE__ */ jsx5("div", { style: { ...S.cardBody, paddingBottom: 0 }, children: /* @__PURE__ */ jsx5(
        Field,
        {
          label: t("attention.replyLabel", { id: item.id, task: item.kanban_task_id ?? "—" }),
          value: text,
          onChange: setText,
          multiline: true
        }
      ) }),
      /* @__PURE__ */ jsx5(
        ConfirmControl,
        {
          busy,
          disabled: text.trim() === "" ? t("attention.replyEmpty") : null,
          buttonLabel: t("attention.replyDo"),
          onClick: () => {
            void mutation.run(
              () => api.mutate.attentionReply({ attentionId: item.id, text: text.trim() }),
              `${VERB.attentionReply} #${item.id}`
            ).then(() => {
              onSettled();
            });
          },
          children: item.task_now?.status === "blocked" && item.task_now?.block_kind === "needs_input" ? t("attention.replyAckContinue", { task: item.kanban_task_id ?? "—", id: item.id }) : t("attention.replyAck", { task: item.kanban_task_id ?? "—", id: item.id })
        }
      )
    ] })
  ] });
}
function AttentionView({ api, workflowId }) {
  const t = useT();
  const [stateFilter, setStateFilter] = useState6("open");
  const [attention, reload] = useResource(
    () => api.attention({ state: stateFilter, limit: 60, ...workflowId === null ? {} : { workflowId } }),
    [stateFilter, workflowId],
    [stateFilter, workflowId]
  );
  const payload = attention.data;
  const totals = payload?.totals ?? null;
  return /* @__PURE__ */ jsxs5(Fragment5, { children: [
    /* @__PURE__ */ jsx5(AdvisorCard, { api, workflowId, onChecked: reload }),
    /* @__PURE__ */ jsxs5(
      Card,
      {
        title: t("attention.title"),
        right: /* @__PURE__ */ jsxs5("span", { style: { display: "inline-flex", gap: "0.3rem" }, children: [
          totals !== null && /* @__PURE__ */ jsx5(Badge, { tone: (totals.open ?? 0) > 0 ? "stale" : "plain", children: t("attention.totals", {
            open: totals.open ?? 0,
            resolved: totals.resolved ?? 0,
            dismissed: totals.dismissed ?? 0
          }) }),
          (totals?.questions ?? 0) > 0 && /* @__PURE__ */ jsx5(Badge, { tone: "stale", children: t("attention.questionsBadge", { count: totals?.questions ?? 0 }) }),
          /* @__PURE__ */ jsx5(Badge, { tone: "plain", children: payload?.read_at ?? t("attention.readUnknown") }),
          /* @__PURE__ */ jsx5(Button4, { variant: "outline", size: "sm", type: "button", onClick: reload, children: t("attention.reread") })
        ] }),
        children: [
          /* @__PURE__ */ jsx5("div", { style: { ...S.cardBody, maxWidth: "100%", overflowX: "auto" }, children: /* @__PURE__ */ jsx5(
            SegmentedControl,
            {
              sizing: "content",
              value: stateFilter,
              onChange: setStateFilter,
              options: ATTENTION_FILTERS.map((f) => ({
                id: f,
                label: `${t(`attention.filter.${f}`)}${f !== "all" && totals !== null ? ` (${totals[f] ?? 0})` : ""}`
              }))
            }
          ) }),
          /* @__PURE__ */ jsx5(ReadState, { read: attention, label: t("readState.attention") }),
          payload?.controls.note && /* @__PURE__ */ jsx5("div", { style: { ...S.empty, borderTop: LINE }, children: payload.controls.note })
        ]
      }
    ),
    (payload?.questions ?? []).map((q) => /* @__PURE__ */ jsx5(QuestionCard, { api, question: q, onSettled: reload }, `question:${q.kanban_task_id}`)),
    (payload?.items ?? []).map((item) => /* @__PURE__ */ jsxs5(
      Card,
      {
        title: `#${item.id} · ${item.cause_class}`,
        right: /* @__PURE__ */ jsx5(Badge, { tone: item.state === "open" ? "stale" : "plain", children: item.state }),
        children: [
          /* @__PURE__ */ jsxs5("div", { style: S.rows, children: [
            /* @__PURE__ */ jsx5(
              Row,
              {
                label: t("row.workflow"),
                value: t("attention.workflowValue", {
                  title: item.workflow_title ?? item.workflow_id ?? "—",
                  board: item.workflow_board ?? "—",
                  status: item.workflow_status ?? "—"
                }),
                alt: true
              }
            ),
            /* @__PURE__ */ jsx5(Row, { label: t("row.nodeTask"), value: `${item.node_id ?? "—"} / ${item.kanban_task_id ?? "—"}`, alt: true }),
            /* @__PURE__ */ jsx5(Row, { label: t("row.problem"), value: item.problem, alt: true }),
            /* @__PURE__ */ jsx5(Row, { label: t("row.observedCause"), value: item.observed_cause || t("value.nothingObserved"), alt: true }),
            /* @__PURE__ */ jsx5(Row, { label: t("row.tried"), value: item.tried.length === 0 ? t("value.nothingRecorded") : item.tried.join(" · "), alt: true }),
            /* @__PURE__ */ jsx5(Row, { label: t("row.options"), value: item.options.length === 0 ? t("value.noneOffered") : item.options.join(" · "), alt: true }),
            /* @__PURE__ */ jsx5(Row, { label: t("row.recommendation"), value: item.recommendation || "—", alt: true }),
            /* @__PURE__ */ jsx5(Row, { label: t("row.waiting"), value: (item.waiting_steps ?? []).length === 0 ? t("value.noStepWaits") : (item.waiting_steps ?? []).map((s) => s.title).join(" · "), alt: true }),
            /* @__PURE__ */ jsx5(Row, { label: t("row.afterAnswer"), value: t(`after.${item.after_answer ?? "decide"}`), alt: true }),
            /* @__PURE__ */ jsx5(Row, { label: t("row.modeContext"), value: item.mode_context || "—", alt: true }),
            /* @__PURE__ */ jsx5(Row, { label: t("row.created"), value: item.created_at, alt: true }),
            item.task_now !== null && /* @__PURE__ */ jsx5(
              Row,
              {
                label: t("row.taskNow"),
                value: t("attention.taskNowValue", {
                  status: cellText(item.task_now.status),
                  session: cellText(item.task_now.session_id)
                }),
                alt: true
              }
            )
          ] }),
          item.state === "open" && item.cause_class === "failed_attempt" && item.workflow_id && item.node_id && item.task_now?.status === "blocked" && /* @__PURE__ */ jsx5(RetryStep, { api, item, onSettled: reload }),
          item.task_missing ? /* @__PURE__ */ jsx5("div", { style: { ...S.empty, borderTop: LINE }, children: t("attention.taskGone", { note: item.routing_note }) }) : !item.replyable ? /* @__PURE__ */ jsx5("div", { style: { ...S.empty, borderTop: LINE }, children: t("attention.noReplyBox", { note: item.routing_note }) }) : item.state !== "open" ? /* @__PURE__ */ jsx5("div", { style: { ...S.empty, borderTop: LINE }, children: t("attention.notOpen", { state: item.state }) }) : /* @__PURE__ */ jsx5(AttentionReply, { api, item, onSettled: reload })
        ]
      },
      item.id
    )),
    payload !== null && payload.items.length === 0 && (payload.questions ?? []).length === 0 && /* @__PURE__ */ jsx5("div", { style: S.empty, children: t(stateFilter === "all" ? "attention.none" : "attention.noneFiltered", {
      filter: stateFilter,
      workflow: workflowId ?? t("attention.anyWorkflow")
    }) }),
    payload !== null && /* @__PURE__ */ jsxs5(Card, { title: t("attention.limits"), children: [
      /* @__PURE__ */ jsx5(Gaps, { gaps: payload.gaps, cap: 12 }),
      payload.gaps.length === 0 && /* @__PURE__ */ jsx5("div", { style: S.empty, children: t("gaps.none") }),
      /* @__PURE__ */ jsx5(Row, { label: t("row.pauseMeans"), value: payload.controls.paused_means ?? PAUSE_SCOPE_FALLBACK, alt: true }),
      /* @__PURE__ */ jsx5(Row, { label: t("row.replyDoor"), value: (payload.items[0]?.reply_door ?? []).join(" · ") || "—", alt: true })
    ] })
  ] });
}
function startAttentionWatch(ctx) {
  const notify = ctx.os?.notify;
  const storage = ctx.storage;
  if (typeof notify !== "function" || !storage) return;
  const api = makeApi(ctx);
  const tr = (key2, vars) => {
    const hostT = ctx.i18n?.t;
    return typeof hostT === "function" ? interpolate(hostT(key2), vars) : translate("en", key2, vars);
  };
  let failures = 0;
  let stopped = false;
  let timer = null;
  let quiet = null;
  const quietWindow = async () => {
    if (quiet && Date.now() - quiet.readAt < scaled(6e5)) return quiet.window;
    try {
      const read = await api.settings({ projectId: null });
      const value = read.settings.find((s) => s.key === "quiet_hours")?.value;
      quiet = { window: typeof value === "string" ? value : "", readAt: Date.now() };
    } catch {
      quiet = { window: "", readAt: Date.now() };
    }
    return quiet.window;
  };
  const scaled = (ms) => {
    const scale = globalThis.__orchestratorTimeScale;
    return typeof scale === "number" && scale > 0 ? ms * scale : ms;
  };
  const tick = async () => {
    try {
      const key2 = markKey(acting().profile);
      const page = await api.attention({ state: "open", limit: 20 });
      const stored = storage.get(key2, null);
      const mark = typeof stored === "number" ? stored : null;
      const decision = decide(page.items, mark);
      const questions = page.questions ?? [];
      const questionMark = `${key2}:questions`;
      const seenRaw = storage.get(questionMark, []);
      const seen = new Set(Array.isArray(seenRaw) ? seenRaw.map(String) : []);
      const questionKeys = questions.map((q) => `${q.kanban_task_id}:${q.asked_at ?? ""}:${q.block_recurrences ?? ""}`);
      const freshQuestions = questions.filter((_q, i) => !seen.has(questionKeys[i]));
      const hush = (decision.fresh.length > 0 || freshQuestions.length > 0) && inQuietHours(await quietWindow(), /* @__PURE__ */ new Date());
      const out = deliver(decision, mark, hush);
      storage.set(key2, out.mark);
      if (!hush) storage.set(questionMark, questionKeys.slice(0, 50));
      const first = out.announce[0];
      const asking = hush ? void 0 : freshQuestions[0];
      if (asking && !first) {
        const what = `${asking.workflow_title ? `${asking.workflow_title}: ` : ""}${asking.step_title}: ${asking.question ?? tr("notify.questionOnCard")}`;
        notify({ title: tr("notify.question"), body: what.length > 160 ? `${what.slice(0, 159)}…` : what, activate: PAGE_PATH });
      } else if (first) {
        const where = first.workflow_title ? `${first.workflow_title}: ` : "";
        const what = `${where}${first.problem}`;
        const count = out.announce.length + (hush ? 0 : freshQuestions.length);
        notify({
          title: count === 1 ? tr("notify.one") : tr("notify.many", { count }),
          body: what.length > 160 ? `${what.slice(0, 159)}…` : what,
          activate: PAGE_PATH
        });
      }
      failures = 0;
    } catch {
      failures += 1;
    }
    if (!stopped) timer = setTimeout(() => {
      void tick();
    }, scaled(nextDelaySeconds(failures) * 1e3));
  };
  timer = setTimeout(() => {
    void tick();
  }, scaled(2e4));
  ctx.onDispose?.(() => {
    stopped = true;
    if (timer !== null) clearTimeout(timer);
  });
}

// src/features/inspector.tsx
import { Button as Button6, Input as Input2, SegmentedControl as SegmentedControl2 } from "@hermes/plugin-sdk";
import { useEffect as useEffect4, useMemo as useMemo3, useState as useState8 } from "react";
import "react/jsx-runtime";

// src/features/step.tsx
import { Button as Button5, host as host4, Textarea as Textarea2 } from "@hermes/plugin-sdk";
import { useState as useState7 } from "react";

// src/stepview.ts
function elapsedSeconds(fromIso, toIso, now = Date.now()) {
  if (!fromIso) return null;
  const from = Date.parse(fromIso);
  const to = toIso ? Date.parse(toIso) : now;
  if (Number.isNaN(from) || Number.isNaN(to) || to < from) return null;
  return Math.round((to - from) / 1e3);
}
function shortDuration(seconds) {
  if (seconds === null) return "—";
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${String(minutes % 60).padStart(2, "0")}m`;
}
function whyLines(why) {
  if (!why || !why.assignee) return [{ key: "why.none" }];
  const out = [];
  if (why.source === "choice") {
    out.push({
      key: why.door === "tool" ? "why.chosenByAgent" : "why.chosenByPerson",
      vars: { who: why.chosen_by ?? "—", rev: why.revision ?? "—" }
    });
  } else {
    out.push({ key: "why.fromPlan" });
  }
  out.push(why.role ? { key: "why.role", vars: { role: why.role } } : { key: "why.noRole" });
  if (why.allowed === false) out.push({ key: "why.notAllowed", vars: { list: why.allowed_list.join(", ") } });
  else if (why.allowed_list.length > 0) out.push({ key: "why.allowed" });
  return out;
}
function clockTime(iso) {
  if (!iso) return "";
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? "" : t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// src/features/step.tsx
import { Fragment as Fragment6, jsx as jsx6, jsxs as jsxs6 } from "react/jsx-runtime";
var HEAD = {
  fontSize: 11,
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  color: C.textMuted,
  marginTop: "0.6rem",
  marginBottom: "0.2rem"
};
function StepSummary({ api, workflowId, node, item, why, stateWord, reload }) {
  const t = useT();
  const run = item?.run ?? null;
  const taskId = item?.kanban_task_id ?? null;
  const { steps, error: trailError, live } = useWorkerTrail(api, run, taskId, null);
  const [instructing, setInstructing] = useState7(false);
  const [text, setText] = useState7("");
  const send2 = useMutation();
  const [openError, setOpenError] = useState7(null);
  const started = run?.started_at ? new Date(run.started_at * 1e3).toISOString() : item?.started_at ?? null;
  const ended = run?.ended_at ? new Date(run.ended_at * 1e3).toISOString() : run?.read_at_epoch && run.status === "running" ? new Date(run.read_at_epoch * 1e3).toISOString() : item?.completed_at ?? null;
  const seconds = elapsedSeconds(started, ended);
  const who = why?.assignee ?? node.assignee ?? null;
  const acceptance = node.acceptance ?? [];
  return /* @__PURE__ */ jsxs6("div", { "data-step-summary": true, style: { ...S.cardBody, borderBottom: LINE }, children: [
    /* @__PURE__ */ jsx6("div", { style: { fontSize: 16, fontWeight: 700 }, children: node.title ?? node.id }),
    /* @__PURE__ */ jsxs6("div", { style: { display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap", marginTop: "0.2rem", fontSize: 13 }, children: [
      /* @__PURE__ */ jsxs6("span", { style: { color: run?.status === "running" ? C.blue : C.textMuted }, children: [
        "● ",
        stateWord
      ] }),
      seconds !== null && /* @__PURE__ */ jsxs6("span", { style: { color: C.textMuted }, children: [
        "· ",
        shortDuration(seconds)
      ] }),
      run && run.attempt > 1 && /* @__PURE__ */ jsx6(Badge, { tone: "stale", children: t("step.attempt", { n: run.attempt }) })
    ] }),
    /* @__PURE__ */ jsx6("div", { style: HEAD, children: t("step.assignment") }),
    /* @__PURE__ */ jsxs6("div", { "data-why-agent": true, style: { fontSize: 13, display: "flex", flexDirection: "column", gap: "0.15rem" }, children: [
      /* @__PURE__ */ jsx6("span", { children: t("step.agent", { agent: who ?? "—" }) }),
      run?.profile && run.profile !== who && /* @__PURE__ */ jsx6("span", { style: { color: C.textMuted }, children: t("step.ranAs", { profile: run.profile }) }),
      /* @__PURE__ */ jsx6("span", { style: { ...HEAD, marginTop: "0.35rem" }, children: t("step.why") }),
      whyLines(why).map((line, i) => /* @__PURE__ */ jsx6("span", { style: { color: line.key === "why.notAllowed" ? C.orange : C.text, whiteSpace: "normal" }, children: t(line.key, line.vars) }, i))
    ] }),
    (node.summary || acceptance.length > 0 || node.expected_result) && /* @__PURE__ */ jsxs6(Fragment6, { children: [
      /* @__PURE__ */ jsx6("div", { style: HEAD, children: t("step.purpose") }),
      node.summary && /* @__PURE__ */ jsx6("div", { style: { fontSize: 13, whiteSpace: "normal" }, children: node.summary }),
      acceptance.length > 0 && /* @__PURE__ */ jsx6("ul", { "data-acceptance": true, style: { margin: "0.25rem 0 0", paddingLeft: "1.1rem", fontSize: 13 }, children: acceptance.map((c, i) => /* @__PURE__ */ jsx6("li", { children: c }, i)) }),
      node.expected_result && /* @__PURE__ */ jsx6("div", { style: { fontSize: 12, color: C.textMuted, marginTop: "0.2rem" }, children: t("step.result", { result: node.expected_result }) })
    ] }),
    /* @__PURE__ */ jsx6("div", { style: HEAD, children: t("step.activity") }),
    /* @__PURE__ */ jsx6("div", { "data-live-activity": true, style: { display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: 13 }, children: live && steps.length > 0 ? [...steps].reverse().slice(0, 5).map((s, i) => /* @__PURE__ */ jsxs6("div", { style: { display: "flex", gap: "0.4rem" }, children: [
      /* @__PURE__ */ jsx6("span", { style: { ...S.mono, color: C.blue, minWidth: "2.8rem" }, children: clockTime(s.at) || "··:··" }),
      /* @__PURE__ */ jsx6("span", { style: { ...S.mono }, children: s.running ? t("step.callNow", { name: s.name }) : s.name })
    ] }, i)) : /* @__PURE__ */ jsx6("span", { style: { color: C.textMuted, whiteSpace: "normal" }, children: live && trailError ? t("worker.trail.unreadable", { error: trailError }) : run ? t("step.noLiveCalls", { status: run.status }) : taskId ? t("step.noRunYet") : t("step.noCard") }) }),
    /* @__PURE__ */ jsxs6("div", { style: { display: "flex", flexDirection: "column", gap: "0.35rem", marginTop: "0.7rem" }, children: [
      /* @__PURE__ */ jsx6(
        Button5,
        {
          variant: "secondary",
          size: "sm",
          type: "button",
          disabled: !run?.session_id,
          title: run?.session_id ? t("worker.openHint", { profile: run.profile ?? "—" }) : t("step.openNoSession"),
          onClick: () => {
            if (!run?.session_id) return;
            setOpenError(null);
            host4.openSession(run.session_id, run.profile ? { profile: run.profile } : {}).catch((error) => setOpenError(error instanceof Error ? error.message : String(error)));
          },
          children: t("step.openLive")
        }
      ),
      openError && /* @__PURE__ */ jsx6("span", { style: { ...S.mono, color: C.textMuted, fontSize: 12 }, children: t("agent.openFailed", { error: openError }) }),
      /* @__PURE__ */ jsx6(
        Button5,
        {
          variant: instructing ? "secondary" : "outline",
          size: "sm",
          type: "button",
          disabled: !taskId,
          title: taskId ? t("step.instructHint") : t("step.instructNoCard"),
          onClick: () => {
            setInstructing(!instructing);
            send2.reset();
          },
          children: t("step.instruct")
        }
      )
    ] }),
    instructing && taskId && /* @__PURE__ */ jsx6("div", { "data-instruct": true, style: { marginTop: "0.5rem" }, children: send2.outcome.phase === "settled" ? /* @__PURE__ */ jsx6(MutationOutcomeView, { outcome: send2.outcome, onDismiss: () => {
      send2.reset();
      setInstructing(false);
      setText("");
    } }) : /* @__PURE__ */ jsxs6(Fragment6, { children: [
      /* @__PURE__ */ jsx6(
        Textarea2,
        {
          value: text,
          rows: 3,
          placeholder: t("step.instructPlaceholder"),
          "aria-label": t("step.instruct"),
          onChange: (e) => setText(e.target.value)
        }
      ),
      /* @__PURE__ */ jsx6(
        ConfirmControl,
        {
          busy: send2.outcome.phase === "running",
          disabled: text.trim() === "" ? t("step.instructEmpty") : null,
          buttonLabel: t("step.instruct"),
          onClick: () => {
            void send2.run(() => api.mutate.handoff({
              workflowId,
              kind: "comment",
              nodeId: node.id,
              taskId,
              body: text.trim(),
              confirmed: true
            }), VERB.handoff).then(() => {
              reload();
            });
          },
          children: t("step.instructAck", { task: taskId, agent: who ?? "—" })
        }
      )
    ] }) })
  ] });
}

// src/features/inspector.tsx
import { Fragment as Fragment7, jsx as jsx7, jsxs as jsxs7 } from "react/jsx-runtime";
function Inspector({ api, workflowId, nodeId, onSelectNode, reloadStatus, events, detail, reloadDetail }) {
  const t = useT();
  const reload = reloadDetail;
  const [agents] = useResource(() => api.agents(), []);
  const d = detail.data;
  const select = (id) => {
    if (id !== null) onSelectNode(id);
  };
  if (d === null) {
    return /* @__PURE__ */ jsxs7(Card, { title: t("inspector.title"), children: [
      workflowId !== null && /* @__PURE__ */ jsx7(ReadState, { read: detail, label: t("readState.inspector") }),
      (workflowId === null || detail.error === null) && /* @__PURE__ */ jsx7("div", { style: S.empty, children: t("inspector.selectWorkflow") })
    ] });
  }
  const nodes = d.head_graph?.nodes ?? [];
  const node = nodes.find((n) => n.id === nodeId) ?? null;
  const projection = d.projection.find((p) => p.node_id === nodeId) ?? null;
  const binding = d.bindings.find((b) => b.node_id === nodeId) ?? null;
  const related = [...events].reverse().filter((e) => e.node_id === nodeId).slice(0, 8);
  return /* @__PURE__ */ jsxs7(
    Card,
    {
      title: t("inspector.title"),
      right: /* @__PURE__ */ jsx7(Badge, { tone: "plain", children: t("inspector.nodes", { count: nodes.length }) }),
      children: [
        /* @__PURE__ */ jsx7("div", { style: S.cardBody, children: /* @__PURE__ */ jsxs7("span", { style: { display: "inline-flex", alignItems: "center", gap: "0.4rem" }, children: [
          t("inspector.node"),
          /* @__PURE__ */ jsx7(
            Pick,
            {
              label: t("inspector.node"),
              value: nodeId ?? "",
              width: "16rem",
              options: [{ value: "", label: t("option.select") }, ...nodes.map((n) => ({ value: n.id, label: n.title ?? n.id }))],
              onChange: (v2) => select(v2 === "" ? null : v2)
            }
          )
        ] }) }),
        node && workflowId !== null && TASK_NODE_TYPES.includes(node.type) && /* @__PURE__ */ jsx7(
          StepSummary,
          {
            api,
            workflowId,
            node,
            item: d.verification?.items.find((v2) => v2.node_id === node.id) ?? null,
            why: d.why_agent?.[node.id] ?? null,
            stateWord: projection?.derived_state ? t(`node.state.${projection.derived_state}`) : t("node.state.not_started"),
            reload
          }
        ),
        node && binding && /* @__PURE__ */ jsx7("div", { style: S.rows, children: /* @__PURE__ */ jsx7(
          WorkerRunRow,
          {
            api,
            run: d.verification?.items.find((v2) => v2.node_id === node.id)?.run ?? null,
            taskId: String(binding.kanban_task_id),
            board: binding.board ? String(binding.board) : null
          }
        ) }),
        node && /* @__PURE__ */ jsxs7("details", { style: { borderBottom: LINE }, children: [
          /* @__PURE__ */ jsx7("summary", { style: { ...S.cardBody, cursor: "pointer", fontSize: 12, color: "inherit", opacity: 0.75 }, children: t("step.details") }),
          /* @__PURE__ */ jsxs7("div", { style: S.rows, children: [
            /* @__PURE__ */ jsx7(Row, { label: t("row.id"), value: node.id, alt: true }),
            /* @__PURE__ */ jsx7(Row, { label: t("row.type"), value: node.type, alt: true }),
            /* @__PURE__ */ jsx7(Row, { label: t("row.assignee"), value: node.assignee ?? "—", alt: true }),
            /* @__PURE__ */ jsx7(Row, { label: t("row.retries"), value: node.max_automatic_retries === void 0 ? t("value.policyDefault") : String(node.max_automatic_retries), alt: true }),
            /* @__PURE__ */ jsx7(Row, { label: t("row.prompt"), value: node.prompt ? `${node.prompt.slice(0, 240)}${node.prompt.length > 240 ? "…" : ""}` : "—", alt: true }),
            /* @__PURE__ */ jsx7(Row, { label: t("row.boundTask"), value: binding ? `${String(binding.kanban_task_id)}${binding.board ? ` @ ${String(binding.board)}` : ""}` : t("value.noBinding"), alt: true }),
            /* @__PURE__ */ jsx7(Row, { label: t("row.derivedState"), value: projection?.derived_state ?? t("value.neverObserved"), alt: true }),
            /* @__PURE__ */ jsx7(Row, { label: t("row.kanbanStatus"), value: projection?.kanban_status ?? "—", alt: true }),
            /* @__PURE__ */ jsx7(Row, { label: t("row.lease"), value: projection?.lease_state ?? "—", alt: true }),
            /* @__PURE__ */ jsx7(Row, { label: t("row.basis"), value: projection?.basis ?? "—", alt: true }),
            /* @__PURE__ */ jsx7(Row, { label: t("row.seenAt"), value: projection?.seen_at ?? "—", alt: true })
          ] })
        ] }),
        node && workflowId !== null && /* @__PURE__ */ jsx7(
          NodeControls,
          {
            api,
            workflowId,
            node,
            binding,
            agents: agents.data,
            revision: d.head_revision,
            edges: d.head_graph?.edges ?? [],
            bindings: d.bindings,
            reloadDetail: reload,
            reloadStatus
          }
        ),
        node && related.length > 0 && /* @__PURE__ */ jsxs7("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
          /* @__PURE__ */ jsx7("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("inspector.relatedEvents") }),
          /* @__PURE__ */ jsx7("ul", { style: S.gaps, children: related.map((e) => /* @__PURE__ */ jsxs7("li", { style: S.mono, children: [
            "#",
            e.id,
            " ",
            e.type
          ] }, e.id)) })
        ] }),
        node === null && /* @__PURE__ */ jsx7("div", { style: S.empty, children: t("inspector.nothingSelected") }),
        /* @__PURE__ */ jsx7("div", { style: { ...S.cardBody, borderTop: LINE }, children: /* @__PURE__ */ jsx7(Button6, { variant: "outline", size: "sm", type: "button", onClick: reload, children: t("inspector.reread") }) })
      ]
    }
  );
}
function PolicyControl({ api, workflow, reloadStatus }) {
  const t = useT();
  const mutation = useMutation();
  const current = workflow?.policy.mode ?? null;
  const [mode, setMode] = useState8(current ?? "manual");
  const [table] = useResource(() => api.policy(), []);
  const settable = table.data?.settable ?? [];
  const stored = workflow?.policy.limits ?? {};
  const [edits, setEdits] = useState8({});
  useEffect4(() => {
    setMode(current ?? "manual");
    setEdits({});
    mutation.reset();
  }, [workflow?.workflow_id, current, JSON.stringify(stored)]);
  if (workflow === null) {
    return /* @__PURE__ */ jsx7(Badge, { tone: "plain", children: t("policy.noWorkflow") });
  }
  const busy = mutation.outcome.phase === "running";
  const changed = {};
  const invalid = [];
  for (const spec of settable) {
    const raw = edits[spec.key];
    if (raw === void 0 || raw.trim() === String(stored[spec.key] ?? spec.default)) continue;
    const value = Number(raw);
    if (!/^\d+$/.test(raw.trim()) || value < spec.min || value > spec.max) invalid.push(spec.key);
    else changed[spec.key] = value;
  }
  const unchanged = current !== null && mode === current && Object.keys(changed).length === 0;
  const limitText = Object.entries(changed).map(([k, v2]) => `${t(`limit.${k}.label`)} ${String(stored[k] ?? "—")} → ${v2}`).join(", ");
  return /* @__PURE__ */ jsxs7("span", { style: { display: "inline-flex", flexDirection: "column", gap: "0.3rem" }, children: [
    /* @__PURE__ */ jsx7(Badge, { tone: "plain", children: t("policy.current", { mode: current ?? "unknown" }) }),
    /* @__PURE__ */ jsx7("span", { style: { display: "inline-flex", gap: "0.3rem", alignItems: "center" }, children: /* @__PURE__ */ jsx7(
      Pick,
      {
        label: t("policy.title"),
        value: mode,
        disabled: busy,
        width: "12rem",
        options: POLICY_MODES.map((m) => ({ value: m, label: t(`policy.mode.${m}`) })),
        onChange: (v2) => {
          setMode(v2);
          mutation.reset();
        }
      }
    ) }),
    settable.length > 0 && /* @__PURE__ */ jsx7("div", { "data-limits": true, style: {
      display: "grid",
      gridTemplateColumns: "minmax(12rem, auto) 6rem",
      gap: "0.3rem 0.6rem",
      alignItems: "center",
      marginTop: "0.3rem",
      maxWidth: 520
    }, children: settable.map((spec) => /* @__PURE__ */ jsxs7("label", { style: { display: "contents" }, children: [
      /* @__PURE__ */ jsx7("span", { style: { fontSize: 13 }, title: t(`limit.${spec.key}.hint`), children: t(`limit.${spec.key}.label`) }),
      /* @__PURE__ */ jsx7(
        Input2,
        {
          type: "number",
          min: spec.min,
          max: spec.max,
          step: 1,
          disabled: busy,
          "aria-label": t(`limit.${spec.key}.label`),
          "data-limit": spec.key,
          "aria-invalid": invalid.includes(spec.key) || void 0,
          value: edits[spec.key] ?? String(stored[spec.key] ?? spec.default),
          onChange: (e) => {
            setEdits({ ...edits, [spec.key]: e.target.value });
            mutation.reset();
          }
        }
      )
    ] }, spec.key)) }),
    mutation.outcome.phase === "settled" && /* @__PURE__ */ jsx7("div", { style: { ...S.card, maxWidth: 620, marginBottom: 0 }, children: /* @__PURE__ */ jsx7(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }) }),
    mutation.outcome.phase !== "settled" && /* @__PURE__ */ jsx7(
      ConfirmControl,
      {
        disabled: invalid.length > 0 ? t("policy.limitInvalid", { limits: invalid.map((k) => t(`limit.${k}.label`)).join(", ") }) : unchanged ? t("policy.noChange") : null,
        busy,
        buttonLabel: t("policy.send", { mode }),
        onClick: () => {
          void mutation.run(
            () => api.mutate.setPolicy({
              workflowId: workflow.workflow_id,
              mode,
              ...Object.keys(changed).length > 0 ? { limits: changed } : {}
            }),
            `${VERB.setPolicy} for ${workflow.workflow_id}`
          ).then(() => {
            reloadStatus();
          });
        },
        children: t("policy.ack", { plugin: PLUGIN_ID, from: current ?? "unknown", to: mode }) + (limitText ? ` ${t("policy.ackLimits", { limits: limitText })}` : "")
      }
    )
  ] });
}
function CompleteControl({ api, workflow, reloadStatus }) {
  const t = useT();
  const mutation = useMutation();
  useEffect4(() => {
    mutation.reset();
  }, [workflow?.workflow_id]);
  if (workflow === null) {
    return /* @__PURE__ */ jsx7(Badge, { tone: "plain", children: t("complete.noWorkflow") });
  }
  const busy = mutation.outcome.phase === "running";
  const alreadyDone = workflow.status === "completed";
  return /* @__PURE__ */ jsxs7("span", { style: { display: "inline-flex", flexDirection: "column", gap: "0.3rem" }, children: [
    /* @__PURE__ */ jsx7(Badge, { tone: workflow.status === "completed" ? "live" : "plain", children: t("complete.status", { status: workflow.status ?? "unknown" }) }),
    mutation.outcome.phase === "settled" ? /* @__PURE__ */ jsx7("div", { style: { ...S.card, maxWidth: 620, marginBottom: 0 }, children: /* @__PURE__ */ jsx7(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }) }) : /* @__PURE__ */ jsx7(
      ConfirmControl,
      {
        disabled: alreadyDone ? t("complete.alreadyDone") : null,
        busy,
        buttonLabel: t("complete.send"),
        onClick: () => {
          void mutation.run(
            () => api.mutate.completeWorkflow({ workflowId: workflow.workflow_id }),
            `${VERB.workflowComplete} ${workflow.workflow_id}`
          ).then(() => {
            reloadStatus();
          });
        },
        children: t("complete.ack", { name: workflow.title ?? workflow.workflow_id })
      }
    )
  ] });
}
function PauseControl({ api, workflow, reloadStatus, pausedMeans, intent, onClose }) {
  const t = useT();
  const expert = useExpert();
  const mutation = useMutation();
  const status = workflow?.status ?? null;
  const isPaused = status === "paused";
  const wantPaused = intent === "pause";
  useEffect4(() => {
    mutation.reset();
  }, [workflow?.workflow_id]);
  if (workflow === null) {
    return /* @__PURE__ */ jsx7(Badge, { tone: "plain", title: t("control.noWorkflow"), children: t("control.pauseNoWorkflow") });
  }
  const busy = mutation.outcome.phase === "running";
  const effect = t(wantPaused ? "pause.effect.pause" : "pause.effect.resume", { name: workflow.title ?? workflow.workflow_id });
  return /* @__PURE__ */ jsxs7("span", { style: { display: "inline-flex", flexDirection: "column", gap: "0.3rem" }, children: [
    expert && /* @__PURE__ */ jsx7(Badge, { tone: isPaused ? "stale" : "plain", children: t("control.statusReread", { status: status ?? "unknown" }) }),
    mutation.outcome.phase === "settled" && /* @__PURE__ */ jsx7("div", { style: { ...S.card, maxWidth: 620, marginBottom: 0 }, children: /* @__PURE__ */ jsx7(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }) }),
    mutation.outcome.phase !== "settled" && /* @__PURE__ */ jsxs7(Fragment7, { children: [
      expert && /* @__PURE__ */ jsx7("p", { style: { ...S.note, margin: 0, fontSize: 12 }, children: pausedMeans }),
      /* @__PURE__ */ jsx7(
        ConfirmControl,
        {
          disabled: wantPaused === isPaused ? t(wantPaused ? "control.alreadyPaused" : "control.alreadyRunning") : null,
          busy,
          openNow: true,
          onCancel: onClose,
          buttonLabel: wantPaused ? t("action.pause") : t("action.resume"),
          onClick: () => {
            void mutation.run(
              () => api.mutate.setPause({ workflowId: workflow.workflow_id, paused: wantPaused, confirmed: true }),
              `${VERB.pause} for ${workflow.workflow_id}`
            ).then(() => {
              reloadStatus();
            });
          },
          children: effect
        }
      )
    ] })
  ] });
}
function createBlocked(t, nodeType, taskId, optionCount, agentsUnloaded) {
  if (!TASK_NODE_TYPES.includes(nodeType)) {
    return t("task.notTaskNode", { type: nodeType });
  }
  if (taskId !== null) {
    return t("task.alreadyBound", { task: taskId });
  }
  if (optionCount === 0) {
    return agentsUnloaded ? t("task.agentsLoading") : t("task.noAgents");
  }
  return null;
}
function NodeControls({ api, workflowId, revision, node, binding, agents, edges, bindings, reloadDetail, reloadStatus }) {
  const t = useT();
  const create = useMutation();
  const handoff = useMutation();
  const assign = useMutation();
  const [assignee, setAssignee] = useState8("");
  const [kind, setKind] = useState8("comment");
  const [body, setBody] = useState8("");
  const [summary, setSummary] = useState8("");
  const [reviewer, setReviewer] = useState8("");
  const [parentId, setParentId] = useState8("");
  const taskId = binding ? String(binding.kanban_task_id) : null;
  const isTaskNode = TASK_NODE_TYPES.includes(node.type);
  const options = useMemo3(() => {
    if (!agents) return [];
    const names = /* @__PURE__ */ new Set();
    for (const p of agents.profiles.agents) if (p.name !== "") names.add(p.name);
    for (const a of agents.observed_assignees) if (a !== "") names.add(a);
    return [...names].sort();
  }, [agents]);
  const parentOptions = useMemo3(() => {
    const boundByNode = new Map(bindings.map((b) => [String(b.node_id), String(b.kanban_task_id)]));
    return edges.filter((e) => e.target === node.id).map((e) => ({ nodeId: e.source, taskId: boundByNode.get(e.source) ?? null }));
  }, [edges, bindings, node.id]);
  const linkableParents = parentOptions.filter((o) => o.taskId !== null);
  useEffect4(() => {
    setAssignee("");
    create.reset();
    assign.reset();
  }, [node.id]);
  useEffect4(() => {
    setBody("");
    setSummary("");
    setReviewer("");
    setParentId("");
    handoff.reset();
  }, [node.id, taskId, kind]);
  const handoffBlocked = !isTaskNode ? t("handoff.controlNode", { type: node.type }) : taskId === null ? t("handoff.noTask") : kind === "comment" && body.trim() === "" ? t("handoff.emptyComment") : kind === "review" && summary.trim() === "" ? t("handoff.noSummary") : kind === "link" && linkableParents.length === 0 ? t("handoff.noParent") : kind === "link" && parentId === "" ? t("handoff.pickParent") : null;
  return /* @__PURE__ */ jsxs7("div", { style: { borderTop: LINE }, children: [
    /* @__PURE__ */ jsxs7("div", { style: { ...S.cardBody, borderBottom: LINE }, children: [
      /* @__PURE__ */ jsx7("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("task.section") }),
      /* @__PURE__ */ jsx7("div", { style: { ...S.empty, padding: "0.35rem 0 0" }, children: t("task.createBlurb", { workflow: workflowId }) }),
      /* @__PURE__ */ jsxs7("label", { style: { display: "grid", gap: "0.15rem", marginTop: "0.4rem" }, children: [
        /* @__PURE__ */ jsx7("span", { style: S.label, children: agents ? t("task.assigneeFromList") : t("task.assigneeLoading") }),
        /* @__PURE__ */ jsx7(
          Pick,
          {
            label: agents ? t("task.assigneeFromList") : t("task.assigneeLoading"),
            value: assignee,
            disabled: options.length === 0,
            placeholder: options.length === 0 ? t("option.noAssignee") : t("option.selectAssignee"),
            options: options.map((name) => ({ value: name, label: name })),
            onChange: setAssignee
          }
        )
      ] })
    ] }),
    create.outcome.phase === "settled" && /* @__PURE__ */ jsx7(MutationOutcomeView, { outcome: create.outcome, onDismiss: create.reset }),
    create.outcome.phase !== "settled" && /* @__PURE__ */ jsx7(
      ConfirmControl,
      {
        busy: create.outcome.phase === "running",
        disabled: createBlocked(t, node.type, taskId, options.length, agents === null) ?? (assignee === "" ? t("task.pickAssignee") : null),
        buttonLabel: t("task.createDo"),
        onClick: () => {
          void create.run(
            () => api.mutate.createTasks({
              workflowId,
              nodeIds: [node.id],
              ...assignee === "" ? {} : { assignees: { [node.id]: assignee } },
              confirmed: true
            }),
            `${VERB.createTasks} for ${node.id}`
          ).then(() => {
            reloadDetail();
            reloadStatus();
          });
        },
        children: t("task.createAck", { node: node.title ?? node.id, assignee })
      }
    ),
    /* @__PURE__ */ jsxs7("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
      /* @__PURE__ */ jsx7("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("assign.title") }),
      assign.outcome.phase === "settled" ? /* @__PURE__ */ jsx7(MutationOutcomeView, { outcome: assign.outcome, onDismiss: assign.reset }) : /* @__PURE__ */ jsx7(
        ConfirmControl,
        {
          busy: assign.outcome.phase === "running",
          disabled: taskId !== null ? t("assign.bound") : options.length === 0 ? t("assign.noOptions") : assignee === "" ? t("assign.pick") : assignee === (node.assignee ?? "") ? t("assign.same") : null,
          buttonLabel: t("assign.send"),
          onClick: () => {
            void assign.run(
              () => api.mutate.assignAgent({ workflowId, nodeId: node.id, assignee, expectedRevision: revision }),
              `${VERB.assignAgent} for ${node.id}`
            ).then(() => {
              reloadDetail();
              reloadStatus();
            });
          },
          children: t("assign.ack", { agent: assignee, node: node.title ?? node.id })
        }
      )
    ] }),
    /* @__PURE__ */ jsxs7("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
      /* @__PURE__ */ jsx7("div", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.65 }, children: t("handoff.section") }),
      /* @__PURE__ */ jsx7("div", { style: { marginTop: "0.35rem", maxWidth: "100%", overflowX: "auto" }, children: /* @__PURE__ */ jsx7(
        SegmentedControl2,
        {
          sizing: "content",
          value: kind,
          onChange: setKind,
          options: HANDOFF_KINDS.map((k) => ({ id: k, label: t(`handoff.kind.${k}`) }))
        }
      ) }),
      /* @__PURE__ */ jsx7("div", { style: { ...S.empty, padding: "0.35rem 0 0" }, children: handoffBlurb(t, kind) }),
      taskId !== null && /* @__PURE__ */ jsx7(Row, { label: t("row.targetTask"), value: taskId }),
      kind === "comment" && /* @__PURE__ */ jsx7(Field, { label: t("handoff.bodyLabel"), value: body, onChange: setBody, multiline: true }),
      kind === "review" && /* @__PURE__ */ jsxs7(Fragment7, { children: [
        /* @__PURE__ */ jsx7(Field, { label: t("handoff.summaryLabel"), value: summary, onChange: setSummary, multiline: true }),
        /* @__PURE__ */ jsxs7("label", { style: { display: "grid", gap: "0.15rem", marginTop: "0.4rem" }, children: [
          /* @__PURE__ */ jsx7("span", { style: S.label, children: t("handoff.reviewerLabel") }),
          /* @__PURE__ */ jsx7(
            Pick,
            {
              label: t("handoff.reviewerLabel"),
              value: reviewer,
              disabled: options.length === 0,
              placeholder: t("option.noReviewer"),
              options: options.length === 0 ? [] : [{ value: "", label: t("option.leaveOwner") }, ...options.map((name) => ({ value: name, label: name }))],
              onChange: setReviewer
            }
          )
        ] })
      ] }),
      kind === "link" && /* @__PURE__ */ jsxs7("label", { style: { display: "grid", gap: "0.15rem", marginTop: "0.4rem" }, children: [
        /* @__PURE__ */ jsx7("span", { style: S.label, children: t("handoff.parentLabel", { revision }) }),
        /* @__PURE__ */ jsx7(
          Pick,
          {
            label: t("handoff.parentLabel", { revision }),
            value: parentId,
            disabled: linkableParents.length === 0,
            placeholder: t("option.noBoundParent"),
            options: linkableParents.length === 0 ? [] : [
              { value: "", label: t("option.selectParent") },
              ...linkableParents.map((o) => ({ value: o.taskId ?? "", label: `${o.taskId} ← ${o.nodeId}` }))
            ],
            onChange: setParentId
          }
        ),
        parentOptions.length > 0 && linkableParents.length === 0 && /* @__PURE__ */ jsx7("span", { style: { ...S.empty, padding: 0 }, children: t("handoff.unboundParents", { nodes: parentOptions.map((o) => o.nodeId).join(", ") }) })
      ] })
    ] }),
    handoff.outcome.phase === "settled" && /* @__PURE__ */ jsx7(MutationOutcomeView, { outcome: handoff.outcome, onDismiss: handoff.reset }),
    handoff.outcome.phase !== "settled" && /* @__PURE__ */ jsx7(
      ConfirmControl,
      {
        busy: handoff.outcome.phase === "running",
        disabled: handoffBlocked,
        buttonLabel: t(`handoff.do.${kind}`),
        onClick: () => {
          void handoff.run(
            () => api.mutate.handoff({
              workflowId,
              kind,
              nodeId: node.id,
              ...kind === "comment" ? { body: body.trim() } : {},
              ...kind === "review" ? { summary: summary.trim(), ...reviewer === "" ? {} : { reviewer } } : {},
              // For `link` the backend resolves BOTH ends on its own (actions.py:943-951): the child
              // is this node's bound task, the parent is the task id read from the revision's edge —
              // never a name typed here.
              ...kind === "link" ? { childTaskId: taskId ?? void 0, parentTaskId: parentId } : {},
              confirmed: true
            }),
            `${VERB.handoff} ${kind} on ${node.id}`
          ).then(() => {
            reloadDetail();
            reloadStatus();
          });
        },
        children: handoffAckSentence(t, kind, taskId, node, reviewer, parentId)
      }
    )
  ] });
}
function handoffBlurb(t, kind) {
  return t(`handoff.blurb.${kind}`);
}
function handoffAckSentence(t, kind, taskId, node, reviewer, parentTaskId) {
  const target = taskId ?? t("handoff.targetFallback", { node: node.id });
  if (kind === "link") return t("handoff.ack.link", { parent: parentTaskId, target });
  if (kind === "review") {
    return reviewer === "" ? t("handoff.ack.review", { target }) : t("handoff.ack.reviewTo", { target, reviewer });
  }
  return t(`handoff.ack.${kind}`, { target });
}

// src/features/plan.tsx
import { Button as Button7 } from "@hermes/plugin-sdk";
import "react/jsx-runtime";

// src/phases.ts
function groupMark(rows) {
  if (rows.length > 0 && rows.every((r) => r.bucket === "done")) return "done";
  if (rows.some((r) => r.bucket === "stuck")) return "stuck";
  if (rows.some((r) => r.bucket === "active")) return "active";
  if (rows.some((r) => r.bucket === "done" || r.bucket === "waiting")) return "waiting";
  return "not_started";
}
function phaseGroups(graph, projection) {
  const phaseOf = new Map((graph?.nodes ?? []).map((n) => [n.id, (n.phase ?? "").trim() || null]));
  const ordered = planRows(graph, projection);
  const flat = ordered.every((row) => phaseOf.get(row.id) === null);
  const order = [];
  const byPhase = /* @__PURE__ */ new Map();
  for (const row of ordered) {
    const phase = flat ? null : phaseOf.get(row.id) ?? null;
    if (!byPhase.has(phase)) {
      byPhase.set(phase, []);
      order.push(phase);
    }
    byPhase.get(phase).push(row);
  }
  const named = order.filter((p) => p !== null);
  const sequence = flat ? [null] : [...named, ...byPhase.has(null) ? [null] : []];
  return sequence.filter((p) => byPhase.has(p)).map((phase, i) => {
    const rows = (byPhase.get(phase) ?? []).map((row, j) => ({
      ...row,
      phase,
      number: flat ? String(j + 1) : `${i + 1}.${j + 1}`
    }));
    return {
      number: i + 1,
      name: phase,
      rows,
      done: rows.filter((r) => r.bucket === "done").length,
      total: rows.length,
      mark: groupMark(rows)
    };
  });
}
var PHASE_MARK = { done: "✓", active: "●", waiting: "◐", stuck: "!", not_started: "○" };

// src/features/plan.tsx
import { jsx as jsx8, jsxs as jsxs8 } from "react/jsx-runtime";
function Metric({ label, value, detail, bar }) {
  return /* @__PURE__ */ jsxs8("div", { style: { ...S.card, marginBottom: 0, padding: "0.55rem 0.75rem", minWidth: 0 }, children: [
    /* @__PURE__ */ jsxs8("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "0.5rem" }, children: [
      /* @__PURE__ */ jsx8("span", { style: { fontSize: 12, color: C.textMuted }, children: label }),
      /* @__PURE__ */ jsx8("span", { style: { fontSize: 20, fontWeight: 600, color: C.text, fontVariantNumeric: "tabular-nums" }, children: value })
    ] }),
    bar !== void 0 && /* @__PURE__ */ jsx8("div", { style: { height: 4, borderRadius: 2, background: C.subtle, margin: "0.35rem 0 0.25rem" }, children: /* @__PURE__ */ jsx8("div", { style: {
      width: `${Math.max(0, Math.min(100, bar ?? 0))}%`,
      height: "100%",
      borderRadius: 2,
      background: C.green
    } }) }),
    /* @__PURE__ */ jsx8("div", { style: { fontSize: 11, color: C.textMuted }, children: detail })
  ] });
}
function MetricCards({ graph, projection, narrow }) {
  const t = useT();
  const m = metrics(graph, projection);
  return /* @__PURE__ */ jsxs8("div", { style: {
    display: "grid",
    gap: "0.6rem",
    margin: "0.75rem 0",
    gridTemplateColumns: narrow ? "repeat(2, minmax(0, 1fr))" : "repeat(4, minmax(0, 1fr))"
  }, children: [
    /* @__PURE__ */ jsx8(
      Metric,
      {
        label: t("metric.progress.label"),
        value: m.percent === null ? "—" : `${m.percent} %`,
        bar: m.percent,
        detail: m.percent === null ? t("metric.progress.none") : t("metric.progress.basis")
      }
    ),
    /* @__PURE__ */ jsx8(
      Metric,
      {
        label: t("metric.tasks.label"),
        value: `${m.done} / ${m.planned}`,
        detail: t("metric.tasks.detail", { active: m.active, waiting: m.waiting, stuck: m.stuck })
      }
    ),
    /* @__PURE__ */ jsx8(Metric, { label: t("metric.workers.label"), value: String(m.active), detail: t("metric.workers.detail") }),
    /* @__PURE__ */ jsx8(Metric, { label: t("metric.eta.label"), value: t("metric.eta.value"), detail: t("metric.eta.detail") })
  ] });
}
var MARK_COLOR = {
  done: C.green,
  active: C.blue,
  waiting: C.textMuted,
  stuck: C.orange,
  not_started: C.textFaint
};
function PlanPanel({ graph, projection, nodeId, onSelectNode, revision }) {
  const t = useT();
  const groups = phaseGroups(graph, projection);
  const m = metrics(graph, projection);
  const share = m.planned ? m.done * 100 / m.planned : 0;
  return /* @__PURE__ */ jsx8(Card, { title: t("panel.plan.title"), right: /* @__PURE__ */ jsx8(Badge, { tone: "plain", children: t("panel.plan.count", { done: m.done, planned: m.planned }) }), children: groups.length === 0 ? /* @__PURE__ */ jsx8("div", { style: S.empty, children: t("panel.plan.empty") }) : /* @__PURE__ */ jsxs8("div", { "data-plan-phases": true, style: { maxHeight: 420, overflowY: "auto", padding: "0.4rem 0.65rem 0.55rem" }, children: [
    /* @__PURE__ */ jsx8("div", { style: { fontSize: 12, color: C.textMuted }, children: t("panel.plan.revision", { rev: revision ?? "—", done: m.done, total: m.planned }) }),
    /* @__PURE__ */ jsx8("div", { style: { height: 6, borderRadius: 3, background: C.subtle, margin: "0.35rem 0 0.5rem" }, "aria-hidden": true, children: /* @__PURE__ */ jsx8("div", { style: { width: `${share}%`, height: "100%", borderRadius: 3, background: C.green } }) }),
    groups.map((group) => /* @__PURE__ */ jsxs8("div", { "data-phase": group.name ?? "", style: { marginBottom: "0.3rem" }, children: [
      group.name !== null && /* @__PURE__ */ jsxs8(
        "div",
        {
          style: {
            display: "flex",
            justifyContent: "space-between",
            gap: "0.5rem",
            alignItems: "baseline",
            color: MARK_COLOR[group.mark],
            fontWeight: 600,
            fontSize: 13,
            padding: "0.15rem 0"
          },
          title: t(`bucket.${group.mark}`),
          children: [
            /* @__PURE__ */ jsxs8("span", { style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: [
              /* @__PURE__ */ jsx8("span", { "aria-hidden": true, style: { marginRight: "0.35rem" }, children: PHASE_MARK[group.mark] }),
              group.number,
              ". ",
              group.name
            ] }),
            /* @__PURE__ */ jsxs8("span", { style: { ...S.mono, fontSize: 11, color: C.textMuted, flexShrink: 0 }, children: [
              group.done,
              "/",
              group.total
            ] })
          ]
        }
      ),
      group.name === null && groups.length > 1 && /* @__PURE__ */ jsx8("div", { style: { color: C.textMuted, fontWeight: 600, fontSize: 13, padding: "0.15rem 0" }, children: t("panel.plan.unphased") }),
      group.rows.map((row) => /* @__PURE__ */ jsxs8(
        "button",
        {
          type: "button",
          onClick: () => onSelectNode(row.id),
          title: t(`bucket.${row.bucket}`),
          style: {
            ...S.pick,
            ...row.id === nodeId ? S.pickOn : void 0,
            display: "flex",
            gap: "0.4rem",
            alignItems: "baseline",
            marginLeft: group.name !== null ? "0.75rem" : void 0,
            width: group.name !== null ? "calc(100% - 0.75rem)" : void 0
          },
          children: [
            /* @__PURE__ */ jsx8("span", { "aria-hidden": true, style: { color: MARK_COLOR[row.bucket], width: "0.9rem", flexShrink: 0 }, children: PHASE_MARK[row.bucket] }),
            /* @__PURE__ */ jsx8("span", { style: { ...S.mono, fontSize: 11, color: C.textMuted, flexShrink: 0 }, children: row.number }),
            /* @__PURE__ */ jsxs8("span", { style: {
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              color: row.bucket === "not_started" ? C.textMuted : C.text
            }, children: [
              row.title,
              row.assignee && /* @__PURE__ */ jsxs8("span", { style: { color: C.textMuted }, children: [
                " · ",
                row.assignee
              ] })
            ] })
          ]
        },
        row.id
      ))
    ] }, group.name ?? "\0none"))
  ] }) });
}
function OrderPanel({ graph, projection, nodeId, onSelectNode }) {
  const t = useT();
  const rows = planRows(graph, projection);
  const byWave = /* @__PURE__ */ new Map();
  for (const row of rows) byWave.set(row.wave, [...byWave.get(row.wave) ?? [], row]);
  return /* @__PURE__ */ jsxs8(Card, { title: t("panel.order.title"), children: [
    /* @__PURE__ */ jsx8("div", { style: { ...S.cardBody, color: C.textMuted, fontSize: 12 }, children: t("panel.order.note") }),
    [...byWave.entries()].map(([wave, items]) => /* @__PURE__ */ jsxs8("div", { style: { padding: "0.35rem 0.65rem", borderTop: LINE }, children: [
      /* @__PURE__ */ jsx8("div", { style: S.subhead, children: t("panel.order.wave", { n: wave }) }),
      /* @__PURE__ */ jsx8("div", { style: { display: "flex", flexWrap: "wrap", gap: "0.3rem", marginTop: "0.25rem" }, children: items.map((row) => /* @__PURE__ */ jsxs8(
        Button7,
        {
          type: "button",
          size: "xs",
          variant: row.id === nodeId ? "secondary" : "outline",
          onClick: () => onSelectNode(row.id),
          title: t(`bucket.${row.bucket}`),
          children: [
            /* @__PURE__ */ jsx8("span", { "aria-hidden": true, style: {
              display: "inline-block",
              width: 7,
              height: 7,
              borderRadius: 4,
              marginRight: 5,
              background: row.bucket === "done" ? C.green : row.bucket === "active" ? C.blue : row.bucket === "stuck" ? C.orange : C.textFaint
            } }),
            row.title
          ]
        },
        row.id
      )) })
    ] }, wave))
  ] });
}

// src/features/progress.tsx
import { Button as Button8 } from "@hermes/plugin-sdk";

// src/listview.ts
var WORK = /* @__PURE__ */ new Set(["task", "review", "recovery"]);
function flowOrder(nodes, edges) {
  const position = new Map(nodes.map((n, i) => [n.id, i]));
  const indegree = new Map(nodes.map((n) => [n.id, 0]));
  const next = /* @__PURE__ */ new Map();
  for (const e of edges) {
    if (!position.has(e.source) || !position.has(e.target)) continue;
    indegree.set(e.target, (indegree.get(e.target) ?? 0) + 1);
    next.set(e.source, [...next.get(e.source) ?? [], e.target]);
  }
  const ready = nodes.filter((n) => indegree.get(n.id) === 0).map((n) => n.id);
  const out = [];
  while (ready.length > 0) {
    ready.sort((a, b) => position.get(a) - position.get(b));
    const id = ready.shift();
    out.push(id);
    for (const target of next.get(id) ?? []) {
      const left = indegree.get(target) - 1;
      indegree.set(target, left);
      if (left === 0) ready.push(target);
    }
  }
  const placed = new Set(out);
  return [...out, ...nodes.filter((n) => !placed.has(n.id)).map((n) => n.id)];
}
function planRows2(graph, projection, bindings) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const state = new Map(projection.map((p) => [p.node_id, p.derived_state]));
  const card = new Map(bindings.map((b) => [b.node_id, b.kanban_task_id]));
  return flowOrder(graph.nodes, graph.edges).map((id) => {
    const node = byId.get(id);
    const control = !WORK.has(node.type);
    const assignee = !control && node.assignee && node.assignee !== "unassigned" ? node.assignee : null;
    return {
      id,
      title: node.title || id,
      type: node.type,
      control,
      assignee,
      state: state.get(id) ?? null,
      card: card.get(id) ?? null
    };
  });
}
function stateCounts(rows) {
  const out = {};
  for (const row of rows) {
    if (row.control) continue;
    const key2 = row.state ?? "not started";
    out[key2] = (out[key2] ?? 0) + 1;
  }
  return out;
}
function boardTimes(items) {
  const out = {};
  for (const item of items) {
    if (!item.started_at) continue;
    const span2 = item.completed_at ? (Date.parse(item.completed_at) - Date.parse(item.started_at)) / 1e3 : NaN;
    out[item.node_id] = {
      started: item.started_at,
      finished: item.completed_at,
      seconds: Number.isFinite(span2) && span2 >= 0 ? Math.round(span2) : null
    };
  }
  return out;
}
function formatDuration(seconds) {
  if (seconds === null || !Number.isFinite(seconds)) return "—";
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

// src/timeline.ts
function timelineBars(rows, now = Date.now()) {
  const order = [];
  const byPhase = /* @__PURE__ */ new Map();
  for (const row of rows) {
    if (!byPhase.has(row.phase)) {
      byPhase.set(row.phase, []);
      order.push(row.phase);
    }
    byPhase.get(row.phase).push(row);
  }
  const starts = rows.map((r) => r.started ? Date.parse(r.started) : NaN).filter((n) => Number.isFinite(n));
  if (starts.length === 0) {
    return { lanes: order.map((name) => ({ name, start: null, end: null, open: false })), spanSeconds: 0, nowAt: null, from: null };
  }
  const t0 = Math.min(...starts);
  const ends = rows.map((r) => r.finished ? Date.parse(r.finished) : r.started ? now : NaN).filter((n) => Number.isFinite(n));
  const t1 = Math.max(now, ...ends);
  const span2 = Math.max(1, t1 - t0);
  const lanes = order.map((name) => {
    const phaseRows = byPhase.get(name) ?? [];
    const started = phaseRows.filter((r) => r.started).map((r) => Date.parse(r.started)).filter(Number.isFinite);
    if (started.length === 0) return { name, start: null, end: null, open: false };
    const finished = phaseRows.filter((r) => r.finished).map((r) => Date.parse(r.finished)).filter(Number.isFinite);
    const open = phaseRows.some((r) => r.started && !r.finished);
    const end = open ? now : Math.max(...finished, Math.min(...started));
    return { name, start: (Math.min(...started) - t0) / span2, end: (end - t0) / span2, open };
  });
  return { lanes, spanSeconds: Math.round(span2 / 1e3), nowAt: (now - t0) / span2, from: new Date(t0).toISOString() };
}
function nextActions(input) {
  const { attention, lifecycle, rows } = input;
  if (lifecycle === "completed" || lifecycle === "abandoned") return [{ key: `next.${lifecycle}` }];
  const out = [];
  const title = (id) => rows.find((r) => r.id === id)?.title ?? id ?? "—";
  for (const q of (input.questions ?? []).slice(0, 2)) {
    out.push({ key: "next.question", vars: { step: q.step_title }, nodeId: q.node_id, openAttention: true });
  }
  for (const item of attention.slice(0, 2)) {
    out.push({
      key: "next.answer",
      vars: { problem: item.problem, step: title(item.node_id) },
      attentionId: item.id,
      ...item.node_id ? { nodeId: item.node_id } : {}
    });
  }
  if (lifecycle === "reviewing") out.push({ key: "next.accept" });
  if (lifecycle === "paused") out.push({ key: "next.paused" });
  const ready = rows.filter((r) => r.ready && !r.state);
  if (ready.length > 0 && lifecycle !== "paused") {
    out.push({
      key: ready.length > 1 ? "next.start" : "next.startOne",
      vars: { step: ready[0].title, more: ready.length - 1, agent: ready[0].assignee ?? "—" },
      nodeId: ready[0].id
    });
  }
  const running = rows.filter((r) => r.state === "running");
  if (running.length > 0) {
    out.push({
      key: running.length > 1 ? "next.running" : "next.runningOne",
      vars: { step: running[0].title, more: running.length - 1, agent: running[0].assignee ?? "—" },
      nodeId: running[0].id
    });
  }
  if (out.length === 0) out.push({ key: "next.nothing" });
  return out;
}
function readySteps(graph, projection) {
  const out = /* @__PURE__ */ new Set();
  if (!graph) return out;
  const state = new Map(projection.map((p) => [p.node_id, p.derived_state ?? null]));
  const kind = new Map(graph.nodes.map((n) => [n.id, n.type]));
  const into = /* @__PURE__ */ new Map();
  for (const e of graph.edges) into.set(e.target, [...into.get(e.target) ?? [], e.source]);
  const work = (id) => ["task", "review", "recovery"].includes(kind.get(id) ?? "");
  const done = (id, seen = /* @__PURE__ */ new Set()) => {
    if (seen.has(id)) return false;
    seen.add(id);
    if (work(id)) return state.get(id) === "done";
    return (into.get(id) ?? []).every((p) => done(p, seen));
  };
  for (const node of graph.nodes) {
    if (!work(node.id) || state.get(node.id)) continue;
    if ((into.get(node.id) ?? []).every((p) => done(p))) out.add(node.id);
  }
  return out;
}

// src/features/progress.tsx
import { jsx as jsx9, jsxs as jsxs9 } from "react/jsx-runtime";
function ProgressCard({ api, workflowId, detail, lifecycle, onSelectNode, onOpenAttention }) {
  const t = useT();
  const [open] = useResource(
    () => workflowId ? api.attention({ state: "open", limit: 5, workflowId }) : Promise.resolve(null),
    [workflowId, detail?.events?.total ?? 0],
    [workflowId]
  );
  const graph = detail?.head_graph ?? null;
  const projection = detail?.projection ?? [];
  const groups = phaseGroups(graph, projection);
  const times = boardTimes(detail?.verification?.items ?? []);
  const timeline = timelineBars(groups.flatMap((g) => g.rows.map((r) => ({
    id: r.id,
    phase: g.name,
    started: times[r.id]?.started ?? null,
    finished: times[r.id]?.finished ?? null
  }))));
  const ready = readySteps(graph, projection);
  const rows = groups.flatMap((g) => g.rows).map((r) => ({
    id: r.id,
    title: r.title,
    state: r.state === "not_started" ? null : r.state,
    assignee: r.assignee ?? null,
    ready: ready.has(r.id)
  }));
  const items = open.data?.items ?? [];
  const actions = nextActions({
    attention: items.map((i) => ({
      id: i.id,
      node_id: i.node_id ?? null,
      cause_class: String(i.cause_class),
      problem: String(i.problem)
    })),
    questions: (open.data?.questions ?? []).map((q) => ({ node_id: q.node_id, step_title: q.step_title })),
    lifecycle,
    rows
  });
  const go = (a) => {
    if (a.attentionId !== void 0 || a.openAttention) onOpenAttention();
    else if (a.nodeId) onSelectNode(a.nodeId);
  };
  return /* @__PURE__ */ jsxs9(Card, { title: t("progress.title"), right: timeline.spanSeconds > 0 ? /* @__PURE__ */ jsx9(Badge, { tone: "plain", children: t("progress.span", { from: new Date(timeline.from).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }) }) : void 0, children: [
    /* @__PURE__ */ jsx9("div", { "data-timeline": true, style: { padding: "0.4rem 0.65rem 0.2rem" }, children: timeline.spanSeconds === 0 ? /* @__PURE__ */ jsx9("div", { style: { color: C.textMuted, fontSize: 12 }, children: t("progress.noTimes") }) : /* @__PURE__ */ jsxs9("div", { style: { position: "relative" }, children: [
      timeline.lanes.map((lane, i) => /* @__PURE__ */ jsxs9(
        "div",
        {
          "data-lane": lane.name ?? "",
          style: { display: "grid", gridTemplateColumns: "5.5rem 1fr", alignItems: "center", gap: "0.4rem", height: 20 },
          children: [
            /* @__PURE__ */ jsx9("span", { style: { fontSize: 12, color: C.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: lane.name ?? t("panel.plan.unphased") }),
            /* @__PURE__ */ jsx9("span", { style: { position: "relative", height: 8 }, children: lane.start !== null && lane.end !== null && /* @__PURE__ */ jsx9("span", { title: lane.open ? t("progress.open") : t("progress.closed"), style: {
              position: "absolute",
              left: `${lane.start * 100}%`,
              width: `${Math.max(1.5, (lane.end - lane.start) * 100)}%`,
              top: 0,
              bottom: 0,
              borderRadius: 3,
              background: lane.open ? C.blue : C.green,
              opacity: lane.open ? 0.85 : 0.7
            } }) })
          ]
        },
        lane.name ?? `lane-${i}`
      )),
      timeline.nowAt !== null && /* @__PURE__ */ jsx9("span", { "aria-hidden": true, title: t("progress.now"), style: {
        position: "absolute",
        top: 0,
        bottom: 0,
        left: `calc(5.9rem + (100% - 5.9rem) * ${timeline.nowAt})`,
        borderLeft: `1px dashed ${C.textMuted}`
      } })
    ] }) }),
    /* @__PURE__ */ jsxs9("div", { "data-next-action": true, style: { ...S.cardBody, paddingTop: "0.3rem" }, children: [
      /* @__PURE__ */ jsx9("div", { style: {
        fontSize: 11,
        fontWeight: 600,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        color: C.textMuted,
        marginBottom: "0.25rem"
      }, children: t("progress.next") }),
      actions.map((a, i) => /* @__PURE__ */ jsxs9("div", { style: {
        display: "flex",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: "0.4rem",
        fontSize: 13,
        marginBottom: "0.2rem"
      }, children: [
        /* @__PURE__ */ jsx9("span", { style: { whiteSpace: "normal", color: a.key === "next.answer" ? C.orange : C.text }, children: t(a.key, a.vars) }),
        (a.attentionId !== void 0 || a.nodeId) && /* @__PURE__ */ jsx9(Button8, { variant: "ghost", size: "xs", type: "button", onClick: () => go(a), children: a.attentionId !== void 0 ? t("progress.toAttention") : t("progress.toStep") })
      ] }, i))
    ] })
  ] });
}

// src/features/acceptance.tsx
import { Button as Button9, SegmentedControl as SegmentedControl3, Textarea as Textarea3 } from "@hermes/plugin-sdk";
import { useEffect as useEffect5, useState as useState9 } from "react";
import { Fragment as Fragment8, jsx as jsx10, jsxs as jsxs10 } from "react/jsx-runtime";
function AcceptanceControl({ api, workflowId, verdict, onRecorded }) {
  const t = useT();
  const [choice, setChoice] = useState9("accepted");
  const [note, setNote] = useState9("");
  const send2 = useMutation();
  useEffect5(() => {
    send2.reset();
    setNote("");
  }, [workflowId]);
  return /* @__PURE__ */ jsxs10("div", { "data-acceptance-control": true, style: { ...S.card, maxWidth: 620, marginBottom: 0, padding: "0.6rem 0.75rem" }, children: [
    /* @__PURE__ */ jsx10("div", { style: { fontWeight: 600, marginBottom: "0.3rem" }, children: t("verdict.title") }),
    /* @__PURE__ */ jsx10("div", { "data-verdict-now": true, style: { fontSize: 13, color: C.textMuted, marginBottom: "0.45rem", whiteSpace: "normal" }, children: verdict === null ? t("verdict.none") : t(verdict.verdict === "accepted" ? "verdict.nowAccepted" : "verdict.nowChanges", {
      who: verdict.decided_by,
      rev: verdict.revision,
      at: verdict.decided_at.slice(0, 16).replace("T", " "),
      note: verdict.note || "—"
    }) }),
    send2.outcome.phase === "settled" ? /* @__PURE__ */ jsx10(MutationOutcomeView, { outcome: send2.outcome, onDismiss: () => {
      send2.reset();
      setNote("");
    } }) : /* @__PURE__ */ jsxs10(Fragment8, { children: [
      /* @__PURE__ */ jsx10(
        SegmentedControl3,
        {
          sizing: "content",
          value: choice,
          onChange: (id) => {
            setChoice(id);
          },
          options: [{ id: "accepted", label: t("verdict.accept") }, { id: "changes_needed", label: t("verdict.changes") }]
        }
      ),
      choice === "changes_needed" && /* @__PURE__ */ jsx10("div", { style: { marginTop: "0.4rem" }, children: /* @__PURE__ */ jsx10(
        Textarea3,
        {
          value: note,
          rows: 3,
          placeholder: t("verdict.notePlaceholder"),
          "aria-label": t("verdict.note"),
          onChange: (e) => setNote(e.target.value)
        }
      ) }),
      /* @__PURE__ */ jsx10("div", { style: { marginTop: "0.4rem" }, children: /* @__PURE__ */ jsx10(
        ConfirmControl,
        {
          busy: send2.outcome.phase === "running",
          disabled: choice === "changes_needed" && note.trim() === "" ? t("verdict.needNote") : null,
          buttonLabel: t("verdict.save"),
          onClick: () => {
            void send2.run(() => api.mutate.recordVerdict({ workflowId, verdict: choice, note: note.trim() }), VERB.recordVerdict).then(() => {
              onRecorded();
            });
          },
          children: t(choice === "accepted" ? "verdict.ackAccept" : "verdict.ackChanges")
        }
      ) })
    ] })
  ] });
}
function ClosingReportView({ api, workflowId, refreshKey }) {
  const t = useT();
  const [read, reload] = useResource(() => api.report(workflowId), [workflowId, refreshKey], [workflowId]);
  const r = read.data;
  if (r === null) return /* @__PURE__ */ jsx10(ReadState, { read, label: t("report.title") });
  return /* @__PURE__ */ jsxs10("div", { "data-closing-report": true, style: { ...S.card, maxWidth: 760, marginBottom: 0, padding: "0.6rem 0.75rem" }, children: [
    /* @__PURE__ */ jsxs10("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "0.5rem" }, children: [
      /* @__PURE__ */ jsx10("span", { style: { fontWeight: 600 }, children: t("report.title") }),
      /* @__PURE__ */ jsx10(Button9, { variant: "ghost", size: "xs", type: "button", onClick: reload, children: t("pane.reload") })
    ] }),
    r.project?.goal && /* @__PURE__ */ jsx10("div", { style: { fontSize: 13, marginTop: "0.25rem" }, children: t("report.goal", { goal: r.project.goal }) }),
    /* @__PURE__ */ jsxs10("div", { style: { display: "flex", flexWrap: "wrap", gap: "0.35rem", margin: "0.4rem 0" }, children: [
      /* @__PURE__ */ jsx10(Badge, { tone: r.done === r.total && r.total > 0 ? "live" : "stale", children: t("report.done", { done: r.done, total: r.total }) }),
      /* @__PURE__ */ jsx10(Badge, { tone: "plain", children: t("report.recoveries", { count: r.recoveries }) }),
      /* @__PURE__ */ jsx10(Badge, { tone: r.open_items > 0 ? "stale" : "plain", children: t("report.open", { count: r.open_items }) }),
      /* @__PURE__ */ jsx10(Badge, { tone: r.verdict?.verdict === "accepted" ? "live" : r.verdict ? "stale" : "plain", children: r.verdict === null ? t("report.noVerdict") : t(r.verdict.verdict === "accepted" ? "report.accepted" : "report.changes") })
    ] }),
    /* @__PURE__ */ jsxs10("table", { style: S.table, children: [
      /* @__PURE__ */ jsx10("thead", { children: /* @__PURE__ */ jsxs10("tr", { children: [
        /* @__PURE__ */ jsx10("th", { style: S.th, children: t("report.step") }),
        /* @__PURE__ */ jsx10("th", { style: S.th, children: t("report.bot") }),
        /* @__PURE__ */ jsx10("th", { style: S.th, children: t("report.state") }),
        /* @__PURE__ */ jsx10("th", { style: S.th, children: t("report.took") }),
        /* @__PURE__ */ jsx10("th", { style: S.th, children: t("report.card") })
      ] }) }),
      /* @__PURE__ */ jsx10("tbody", { children: r.steps.map((s) => /* @__PURE__ */ jsxs10("tr", { children: [
        /* @__PURE__ */ jsxs10("td", { style: S.td, children: [
          s.title,
          s.acceptance.length > 0 && /* @__PURE__ */ jsx10("div", { style: { fontSize: 11, color: C.textMuted }, children: s.acceptance.join(" · ") })
        ] }),
        /* @__PURE__ */ jsx10("td", { style: S.td, children: s.assignee ?? "—" }),
        /* @__PURE__ */ jsx10("td", { style: S.td, children: s.state ? t(`node.state.${s.state}`) : t("node.state.not_started") }),
        /* @__PURE__ */ jsx10("td", { style: S.td, children: s.started_at && s.completed_at ? formatDuration((Date.parse(s.completed_at) - Date.parse(s.started_at)) / 1e3) : "—" }),
        /* @__PURE__ */ jsx10("td", { style: { ...S.td, ...S.mono }, children: s.kanban_task_id ?? "—" })
      ] }, s.node_id)) })
    ] }),
    r.verdict?.note && /* @__PURE__ */ jsx10("div", { style: { fontSize: 13, marginTop: "0.4rem", paddingTop: "0.4rem", borderTop: LINE }, children: t("report.note", { note: r.verdict.note }) }),
    /* @__PURE__ */ jsx10("div", { style: { fontSize: 11, color: C.textMuted, marginTop: "0.4rem" }, children: t("report.basis") })
  ] });
}

// src/features/projects.tsx
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Button as Button10, host as host6, Input as Input3 } from "@hermes/plugin-sdk";
import { useEffect as useEffect6, useRef as useRef4, useState as useState10, useSyncExternalStore as useSyncExternalStore2 } from "react";
import "react/jsx-runtime";

// src/planRun.ts
function message(error) {
  return error instanceof Error ? error.message : String(error);
}
async function runPlanning(projectId, deps) {
  const started = await deps.startPlan(projectId);
  const runId = typeof started.effect?.run_id === "string" ? started.effect.run_id : "";
  const brief = typeof started.effect?.brief === "string" ? started.effect.brief : "";
  if (!started.ok || !runId || !brief) {
    return { ok: false, stage: "start", error: started.reason ?? started.error ?? "the backend returned no brief" };
  }
  let sessionId = "";
  try {
    const created = await deps.hostRequest("session.create", { request_id: runId });
    sessionId = typeof created?.session_id === "string" ? created.session_id : "";
    if (!sessionId) throw new Error("session.create answered without a session_id");
  } catch (error) {
    const detail = `session.create failed: ${message(error)}`;
    await deps.recordPlan({ runId, state: "failed", detail }).catch(() => void 0);
    return { ok: false, stage: "session", runId, error: detail };
  }
  try {
    await deps.hostRequest("prompt.submit", { session_id: sessionId, text: brief, submission_id: runId });
  } catch (error) {
    const detail = `prompt.submit failed: ${message(error)}`;
    await deps.recordPlan({ runId, state: "failed", sessionId, detail }).catch(() => void 0);
    return { ok: false, stage: "submit", runId, sessionId, error: detail };
  }
  const recorded = await deps.recordPlan({ runId, state: "submitted", sessionId }).catch((error) => ({ ok: false, reason: message(error) }));
  if (!recorded.ok) {
    return {
      ok: false,
      stage: "record",
      runId,
      sessionId,
      error: `the brief reached session ${sessionId}, but recording it failed: ${recorded.reason ?? recorded.error ?? ""}`
    };
  }
  return { ok: true, runId, sessionId };
}
function agentState(run, live) {
  if (run === null) return "none";
  if (run.state === "failed" || run.state !== "submitted" && !run.session_id) return "failed";
  const row = live?.find((s) => s.id === run.session_id);
  if (!row) return "closed";
  if (row.status === "waiting") return "waiting";
  if (row.status === "idle") return "idle";
  return "working";
}

// src/transfer.ts
var EXPORT_FORMAT = "hermes-orchestrator.project";
var EXPORT_FORMAT_VERSION = 1;
function exportFileName(name, isoDate) {
  const slug = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "project";
  return `${slug}.${isoDate.slice(0, 10)}.orchestrator.json`;
}
function readExport(text) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not JSON" };
  }
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return { ok: false, reason: "not a JSON object" };
  const d = doc;
  if (d.format !== EXPORT_FORMAT) return { ok: false, reason: `not an orchestrator project export (${String(d.format ?? "no format")})` };
  if (d.format_version !== EXPORT_FORMAT_VERSION) {
    return { ok: false, reason: `format version ${String(d.format_version)}; this pane reads ${EXPORT_FORMAT_VERSION}` };
  }
  const project = d.project;
  const name = typeof project?.name === "string" ? project.name.trim() : "";
  if (!name) return { ok: false, reason: "the export names no project" };
  const plans = Array.isArray(d.workflows) ? d.workflows : null;
  if (plans === null) return { ok: false, reason: "the export has no list of plans" };
  const revisions = plans.reduce((n, p) => n + (Array.isArray(p?.revisions) ? p.revisions.length : 0), 0);
  const notIncluded = Array.isArray(d.not_included) ? d.not_included.map(String) : [];
  const { ok: _ok, ...document2 } = d;
  return { ok: true, document: document2, name, plans: plans.length, revisions, notIncluded };
}

// src/onboarding.ts
function firstSteps(f) {
  const reachable = f.backend === "ok";
  const raw = [
    { key: "backend", kind: "required", ok: reachable },
    { key: "bot", kind: "recommended", ok: f.orchestratorChosen },
    { key: "board", kind: "required", ok: f.boards > 0 },
    { key: "agents", kind: "required", ok: f.agents > 0 },
    { key: "autonomy", kind: "optional", ok: f.autonomySet },
    { key: "project", kind: "required", ok: f.projects > 0 },
    { key: "plan", kind: "required", ok: f.workflows > 0 }
  ];
  let nextGiven = false;
  return raw.map(({ key: key2, kind, ok }) => {
    const state = key2 !== "backend" && !reachable ? "unknown" : ok ? "done" : "open";
    const next = !nextGiven && kind === "required" && state !== "done";
    if (next) nextGiven = true;
    return { key: key2, kind, state, done: state === "done", next };
  });
}

// src/features/projects.tsx
import { Fragment as Fragment9, jsx as jsx11, jsxs as jsxs11 } from "react/jsx-runtime";
function ProjectBar({ api, workflows, refreshKey, onOpenWorkflow, createAsk = 0 }) {
  const t = useT();
  const [read, reload] = useResource(() => api.projects({ includeArchived: true }), [refreshKey]);
  const pulse = useSyncExternalStore2(sessionPulse.subscribe, sessionPulse.snapshot);
  const [live] = useResource(() => fetchActiveSessions(scopedHost), [pulse]);
  const [globals] = useResource(() => api.settings(), []);
  const [autoResult, setAutoResult] = useState10(null);
  const mutation = useMutation();
  const [creating, setCreating] = useState10(createAsk > 0);
  useEffect6(() => {
    if (createAsk > 0) setCreating(true);
  }, [createAsk]);
  const [name, setName] = useState10("");
  const [goal, setGoal] = useState10("");
  const [pending, setPending] = useState10(null);
  const [renameTo, setRenameTo] = useState10("");
  const [linkWorkflow, setLinkWorkflow] = useState10("");
  const [query, setQuery] = useState10("");
  const [importing, setImporting] = useState10(null);
  const [importName, setImportName] = useState10("");
  const fileInput = useRef4(null);
  const [exported, setExported] = useState10(null);
  const open = (kind, p, nameDraft) => {
    mutation.reset();
    setImporting(null);
    if (nameDraft !== void 0) setRenameTo(nameDraft);
    setPending({ kind, id: p.project_id, name: p.name, count: p.workflow_count });
  };
  const exportProject = async (p) => {
    try {
      const doc = await api.projectExport(p.project_id);
      if (!doc.ok) throw new Error(String(doc.error ?? "the backend refused the export"));
      const { ok: _ok, ...content } = doc;
      const file = exportFileName(p.name, (/* @__PURE__ */ new Date()).toISOString());
      const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = file;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 6e4);
      setExported({ id: p.project_id, text: t("project.exported", { file }) });
    } catch (error) {
      setExported({ id: p.project_id, text: t("project.exportFailed", { error: error instanceof Error ? error.message : String(error) }) });
    }
  };
  const allRows = read.data?.projects ?? [];
  const rows = allRows.filter((p) => matchesProject(p, query));
  const busy = mutation.outcome.phase === "running";
  const settled = mutation.outcome.phase === "settled";
  const trimmed = name.trim();
  const autoPlan = goal.trim() !== "" && globals.data?.settings.find((s) => s.key === "auto_plan_on_create")?.value === true;
  const afterWrite = () => {
    setPending(null);
    reload();
  };
  return /* @__PURE__ */ jsxs11(
    Card,
    {
      title: t("project.title"),
      right: /* @__PURE__ */ jsxs11("span", { style: { display: "inline-flex", gap: "0.4rem" }, children: [
        /* @__PURE__ */ jsx11(
          "input",
          {
            ref: fileInput,
            type: "file",
            accept: ".json,application/json",
            style: { display: "none" },
            "aria-label": t("project.importPick"),
            onChange: (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              void file.text().then((text) => {
                const preview = readExport(text);
                setImporting({ file: file.name, preview });
                setImportName(preview.ok ? preview.name : "");
                mutation.reset();
              });
            }
          }
        ),
        /* @__PURE__ */ jsx11(
          Button10,
          {
            variant: "outline",
            size: "sm",
            type: "button",
            title: t("project.importPick"),
            onClick: () => fileInput.current?.click(),
            children: t("project.import")
          }
        ),
        /* @__PURE__ */ jsx11(
          Button10,
          {
            variant: "outline",
            size: "sm",
            type: "button",
            onClick: () => {
              setCreating(!creating);
              setPending(null);
              mutation.reset();
            },
            children: creating ? t("project.close") : t("project.new")
          }
        )
      ] }),
      children: [
        importing !== null && /* @__PURE__ */ jsxs11("div", { "data-import-panel": true, style: S.cardBody, children: [
          !importing.preview.ok ? /* @__PURE__ */ jsx11("div", { style: { color: C.textMuted }, children: t("project.importInvalid", { reason: importing.preview.reason }) }) : settled ? /* @__PURE__ */ jsx11(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
            mutation.reset();
            setImporting(null);
            afterWrite();
          } }) : /* @__PURE__ */ jsxs11(Fragment9, { children: [
            /* @__PURE__ */ jsx11("div", { children: t("project.importPreview", { plans: importing.preview.plans, revisions: importing.preview.revisions, file: importing.file }) }),
            /* @__PURE__ */ jsx11("div", { style: { color: C.textMuted, fontSize: 12, marginTop: "0.2rem" }, children: t("project.importLeavesOut") }),
            /* @__PURE__ */ jsx11(Field, { label: t("project.name"), value: importName, onChange: setImportName }),
            /* @__PURE__ */ jsx11(
              ConfirmControl,
              {
                disabled: importName.trim() === "" ? t("project.nameRequired") : null,
                busy,
                buttonLabel: t("project.importDo"),
                onClick: () => {
                  const preview = importing.preview;
                  if (!preview.ok) return;
                  void mutation.run(
                    () => api.mutate.projectImport({ document: preview.document, name: importName.trim() }),
                    `${VERB.projectImport} ${importing.file}`
                  ).then(() => reload());
                },
                children: importing.preview.ok ? t("project.ack.import", { to: importName.trim(), plans: importing.preview.plans }) : ""
              }
            )
          ] }),
          /* @__PURE__ */ jsx11("div", { style: { marginTop: "0.4rem" }, children: /* @__PURE__ */ jsx11(Button10, { variant: "ghost", size: "sm", type: "button", onClick: () => {
            setImporting(null);
            mutation.reset();
          }, children: t("project.importClose") }) })
        ] }),
        creating && /* @__PURE__ */ jsxs11("div", { style: S.cardBody, children: [
          /* @__PURE__ */ jsx11(Field, { label: t("project.name"), value: name, onChange: setName, placeholder: t("project.namePlaceholder") }),
          /* @__PURE__ */ jsx11(
            Field,
            {
              label: t("project.goal"),
              value: goal,
              onChange: setGoal,
              placeholder: t("project.goalPlaceholder"),
              multiline: true
            }
          ),
          settled ? /* @__PURE__ */ jsxs11(Fragment9, { children: [
            /* @__PURE__ */ jsx11(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
              mutation.reset();
              setAutoResult(null);
              afterWrite();
            } }),
            autoResult === "running" && /* @__PURE__ */ jsx11("div", { style: S.empty, children: t("plan.running") }),
            autoResult !== null && autoResult !== "running" && /* @__PURE__ */ jsx11("div", { style: S.cardBody, children: autoResult.ok ? t("plan.ok", { session: autoResult.sessionId }) : t("plan.failed", { stage: autoResult.stage, error: autoResult.error }) })
          ] }) : /* @__PURE__ */ jsx11(
            ConfirmControl,
            {
              disabled: trimmed === "" ? t("project.nameRequired") : null,
              busy,
              buttonLabel: autoPlan ? t("project.createAndPlanDo") : t("project.createDo"),
              onClick: () => {
                let created = null;
                const planAfter = autoPlan;
                void mutation.run(
                  async () => {
                    created = await api.mutate.projectCreate({ name: trimmed, goal: goal.trim() || void 0 });
                    return created;
                  },
                  `${VERB.projectCreate} ${trimmed}`
                ).then(async () => {
                  afterWrite();
                  const made = created;
                  const projectId = made?.ok ? made.effect?.project_id : void 0;
                  if (!planAfter || typeof projectId !== "string") return;
                  setAutoResult("running");
                  const out = await inScopedSequence((request) => runPlanning(projectId, {
                    startPlan: (id) => api.mutate.projectPlanStart({ projectId: id }),
                    recordPlan: (input) => api.mutate.projectPlanRecord(input),
                    hostRequest: request
                  })).catch((error) => ({
                    ok: false,
                    stage: "start",
                    error: error instanceof Error ? error.message : String(error)
                  }));
                  setAutoResult(out);
                  reload();
                });
              },
              children: autoPlan ? t("project.ack.createAndPlan") : t("project.ack.create")
            }
          )
        ] }),
        allRows.length > 1 && /* @__PURE__ */ jsxs11("div", { style: { ...S.cardBody, display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }, children: [
          /* @__PURE__ */ jsx11("div", { style: { flex: "1 1 16rem", maxWidth: 420 }, children: /* @__PURE__ */ jsx11(
            Input3,
            {
              size: "sm",
              type: "search",
              value: query,
              "aria-label": t("project.search"),
              placeholder: t("project.searchPlaceholder"),
              onChange: (e) => setQuery(e.target.value)
            }
          ) }),
          query.trim() !== "" && /* @__PURE__ */ jsx11("span", { style: { color: C.textMuted, fontSize: 13 }, children: t("project.searchCount", { shown: rows.length, total: allRows.length }) })
        ] }),
        allRows.length === 0 && !creating && /* @__PURE__ */ jsx11("div", { style: S.empty, children: t("project.none") }),
        allRows.length > 0 && rows.length === 0 && /* @__PURE__ */ jsx11("div", { style: S.empty, children: t("project.searchNone", { query: query.trim() }) }),
        rows.map((p) => /* @__PURE__ */ jsxs11("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
          /* @__PURE__ */ jsxs11("div", { style: { display: "flex", gap: "0.5rem", alignItems: "baseline", flexWrap: "wrap" }, children: [
            /* @__PURE__ */ jsx11("strong", { children: p.name }),
            /* @__PURE__ */ jsx11(Badge, { tone: "plain", children: t("project.plans", { count: p.workflow_count }) }),
            /* @__PURE__ */ jsx11(Badge, { tone: p.status === "archived" ? "stale" : "plain", children: p.status }),
            /* @__PURE__ */ jsx11("span", { style: { ...S.mono, opacity: 0.6 }, children: p.project_id }),
            /* @__PURE__ */ jsxs11(DropdownMenu, { children: [
              /* @__PURE__ */ jsx11(DropdownMenuTrigger, { asChild: true, children: /* @__PURE__ */ jsx11(Button10, { variant: "outline", size: "sm", type: "button", "aria-label": t("project.moreFor", { name: p.name }), children: t("project.more") }) }),
              /* @__PURE__ */ jsxs11(DropdownMenuContent, { align: "end", children: [
                /* @__PURE__ */ jsx11(DropdownMenuItem, { title: t("project.exportHint"), onSelect: () => {
                  void exportProject(p);
                }, children: t("project.export") }),
                /* @__PURE__ */ jsx11(DropdownMenuItem, { onSelect: () => open("duplicate", p, t("project.copyName", { name: p.name })), children: t("project.duplicate") }),
                /* @__PURE__ */ jsx11(DropdownMenuItem, { onSelect: () => open("rename", p, p.name), children: t("project.rename") }),
                /* @__PURE__ */ jsx11(DropdownMenuItem, { onSelect: () => {
                  setLinkWorkflow(workflows[0]?.workflow_id ?? "");
                  open("link", p);
                }, children: t("project.link") }),
                p.status === "archived" ? /* @__PURE__ */ jsx11(DropdownMenuItem, { onSelect: () => open("restore", p), children: t("project.restore") }) : /* @__PURE__ */ jsx11(DropdownMenuItem, { onSelect: () => open("archive", p), children: t("project.archive") }),
                /* @__PURE__ */ jsx11(DropdownMenuSeparator, {}),
                /* @__PURE__ */ jsx11(DropdownMenuItem, { variant: "destructive", onSelect: () => open("delete", p), children: t("project.delete") })
              ] })
            ] })
          ] }),
          exported !== null && exported.id === p.project_id && /* @__PURE__ */ jsx11("div", { "data-exported": true, style: { color: C.textMuted, fontSize: 12, marginTop: "0.2rem" }, children: exported.text }),
          p.goal && /* @__PURE__ */ jsx11("div", { style: { opacity: 0.85, marginTop: "0.25rem", whiteSpace: "pre-wrap" }, children: p.goal }),
          /* @__PURE__ */ jsx11(ProjectStatus, { project: p, live: live.data?.ok ? live.data.rows : null, onOpenWorkflow }),
          /* @__PURE__ */ jsx11(PlanControl, { api, project: p, onChanged: reload }),
          pending !== null && pending.id === p.project_id && /* @__PURE__ */ jsx11("div", { style: { marginTop: "0.4rem" }, children: settled ? /* @__PURE__ */ jsx11(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
            mutation.reset();
            afterWrite();
          } }) : /* @__PURE__ */ jsxs11(Fragment9, { children: [
            pending.kind === "link" && (workflows.length === 0 ? /* @__PURE__ */ jsx11("div", { style: S.empty, children: t("project.noWorkflows") }) : /* @__PURE__ */ jsxs11("div", { style: { display: "grid", gap: "0.25rem", marginBottom: "0.4rem" }, children: [
              /* @__PURE__ */ jsx11("span", { style: S.label, children: t("project.pickWorkflow") }),
              /* @__PURE__ */ jsx11(
                Pick,
                {
                  label: t("project.pickWorkflow"),
                  value: linkWorkflow,
                  disabled: busy,
                  width: "min(100%, 24rem)",
                  options: workflows.map((w) => ({ value: w.workflow_id, label: w.title ?? w.key ?? w.workflow_id })),
                  onChange: setLinkWorkflow
                }
              )
            ] })),
            (pending.kind === "rename" || pending.kind === "duplicate") && /* @__PURE__ */ jsx11(Field, { label: t("project.name"), value: renameTo, onChange: setRenameTo }),
            /* @__PURE__ */ jsx11(
              ConfirmControl,
              {
                disabled: pending.kind === "link" && workflows.length === 0 ? t("project.noWorkflows") : pending.kind === "link" && linkWorkflow === "" ? t("project.pickWorkflow") : (pending.kind === "rename" || pending.kind === "duplicate") && renameTo.trim() === "" ? t("project.nameRequired") : pending.kind === "rename" && renameTo.trim() === pending.name ? t("project.renameSame") : null,
                busy,
                openNow: pending.kind === "archive" || pending.kind === "restore" || pending.kind === "delete",
                onCancel: () => setPending(null),
                destructive: pending.kind === "delete",
                title: pending.kind === "archive" || pending.kind === "restore" || pending.kind === "delete" ? t(`project.confirm.${pending.kind}`, { name: pending.name }) : void 0,
                buttonLabel: t(`project.${pending.kind}`),
                onClick: () => {
                  const target = pending;
                  void mutation.run(
                    () => target.kind === "archive" ? api.mutate.projectArchive({ projectId: target.id }) : target.kind === "restore" ? api.mutate.projectRestore({ projectId: target.id }) : target.kind === "rename" ? api.mutate.projectRename({ projectId: target.id, name: renameTo.trim() }) : target.kind === "link" ? api.mutate.projectLink({ projectId: target.id, workflowId: linkWorkflow }) : target.kind === "duplicate" ? api.mutate.projectDuplicate({ projectId: target.id, name: renameTo.trim() }) : api.mutate.projectDelete({ projectId: target.id }),
                    `${target.kind} ${target.id}`
                  ).then(afterWrite);
                },
                children: t(`project.ack.${pending.kind}`, {
                  name: pending.name,
                  project: pending.name,
                  count: pending.count,
                  to: renameTo.trim(),
                  plan: workflows.find((w) => w.workflow_id === linkWorkflow)?.title ?? linkWorkflow
                })
              }
            )
          ] }) })
        ] }, p.project_id))
      ]
    }
  );
}
function ProjectStatus({ project, live, onOpenWorkflow }) {
  const t = useT();
  const [openError, setOpenError] = useState10(null);
  const p = project.progress ?? null;
  const run = project.latest_run ?? null;
  const state = agentState(run, live);
  const session = run?.session_id ?? "—";
  const pct = p?.percent ?? 0;
  return /* @__PURE__ */ jsxs11("div", { style: { marginTop: "0.35rem" }, children: [
    p === null ? /* @__PURE__ */ jsx11("div", { style: { opacity: 0.75 }, children: t("progress.unknown") }) : p.planned === 0 ? /* @__PURE__ */ jsx11("div", { style: { opacity: 0.75 }, children: t("progress.none") }) : /* @__PURE__ */ jsxs11(Fragment9, { children: [
      /* @__PURE__ */ jsx11(
        "div",
        {
          role: "progressbar",
          "aria-label": t("progress.aria", { percent: pct }),
          "aria-valuemin": 0,
          "aria-valuemax": 100,
          "aria-valuenow": pct,
          style: { height: 6, borderRadius: 3, background: C.subtle, overflow: "hidden", maxWidth: 420 },
          children: /* @__PURE__ */ jsx11("div", { style: { width: `${pct}%`, height: "100%", background: p.stuck > 0 ? C.yellow : C.primary } })
        }
      ),
      /* @__PURE__ */ jsx11("div", { style: { opacity: 0.85, marginTop: "0.2rem" }, children: t("progress.line", {
        done: p.done,
        planned: p.planned,
        active: p.active,
        waiting: p.waiting,
        stuck: p.stuck,
        notStarted: p.not_started
      }) })
    ] }),
    state !== "none" && /* @__PURE__ */ jsxs11("div", { style: { display: "flex", gap: "0.5rem", alignItems: "baseline", flexWrap: "wrap", marginTop: "0.25rem" }, children: [
      /* @__PURE__ */ jsx11(Badge, { tone: state === "failed" ? "error" : state === "waiting" ? "stale" : state === "working" ? "live" : "plain", children: state === "failed" ? t("agent.failed", { detail: run?.detail || "—" }) : t(`agent.${state}`, { session }) }),
      run?.session_id && /* @__PURE__ */ jsx11(
        Button10,
        {
          variant: "outline",
          size: "sm",
          type: "button",
          onClick: () => {
            setOpenError(null);
            const where = acting();
            host6.openSession(run.session_id, where.viaGateway ? {} : { profile: where.profile }).catch((error) => setOpenError(error instanceof Error ? error.message : String(error)));
          },
          children: t("agent.open")
        }
      )
    ] }),
    openError && /* @__PURE__ */ jsx11("div", { style: S.empty, children: t("agent.openFailed", { error: openError }) }),
    p !== null && p.workflows.length > 0 && /* @__PURE__ */ jsx11("div", { style: { display: "flex", gap: "0.4rem", flexWrap: "wrap", marginTop: "0.25rem" }, children: p.workflows.map((w) => /* @__PURE__ */ jsx11(Button10, { variant: "outline", size: "sm", type: "button", onClick: () => onOpenWorkflow(w.workflow_id), children: t("project.showPlan", { title: w.title ?? w.workflow_id, done: w.done, planned: w.planned }) }, w.workflow_id)) })
  ] });
}
function PlanControl({ api, project, onChanged }) {
  const t = useT();
  const [armed, setArmed] = useState10(false);
  const [phase, setPhase] = useState10("idle");
  const [result, setResult] = useState10(null);
  const description = (project.goal || project.description || "").trim();
  return /* @__PURE__ */ jsxs11("div", { style: { marginTop: "0.35rem" }, children: [
    !armed && project.status === "active" && /* @__PURE__ */ jsx11(
      Button10,
      {
        variant: "outline",
        size: "sm",
        type: "button",
        disabled: description === "",
        title: description === "" ? t("plan.needsGoal") : void 0,
        onClick: () => {
          setArmed(true);
          setResult(null);
        },
        children: t("plan.button")
      }
    ),
    armed && (result !== null ? /* @__PURE__ */ jsxs11("div", { style: { ...S.card, marginBottom: 0 }, children: [
      /* @__PURE__ */ jsx11("div", { style: S.cardBody, children: result.ok ? t("plan.ok", { session: result.sessionId }) : t("plan.failed", { stage: result.stage, error: result.error }) }),
      /* @__PURE__ */ jsx11("div", { style: S.cardBody, children: /* @__PURE__ */ jsx11(Button10, { variant: "outline", size: "sm", type: "button", onClick: () => {
        setArmed(false);
        setResult(null);
      }, children: t("project.close") }) })
    ] }) : /* @__PURE__ */ jsx11(
      ConfirmControl,
      {
        busy: phase === "running",
        disabled: description === "" ? t("plan.needsGoal") : null,
        openNow: true,
        onCancel: () => setArmed(false),
        buttonLabel: phase === "running" ? t("plan.running") : t("plan.button"),
        onClick: () => {
          setPhase("running");
          void inScopedSequence((request) => runPlanning(project.project_id, {
            startPlan: (projectId) => api.mutate.projectPlanStart({ projectId }),
            recordPlan: (input) => api.mutate.projectPlanRecord(input),
            hostRequest: request
          })).then((out) => setResult(out)).catch((error) => setResult({
            ok: false,
            stage: "start",
            error: error instanceof Error ? error.message : String(error)
          })).finally(() => {
            setPhase("idle");
            onChanged();
          });
        },
        children: t("plan.ack", { name: project.name })
      }
    ))
  ] });
}
function NoPlanCard({ api, withoutProject, refreshKey, onGo }) {
  const t = useT();
  const [projects] = useResource(() => api.projects({ includeArchived: true }), [refreshKey]);
  const count = projects.data?.projects.length ?? null;
  const none = count === 0;
  return /* @__PURE__ */ jsx11(Card, { title: t(none ? "noPlan.noProject.title" : "noPlan.noPlan.title"), children: /* @__PURE__ */ jsxs11("div", { "data-no-plan": none ? "no-project" : count === null ? "reading" : "no-plan", style: S.cardBody, children: [
    /* @__PURE__ */ jsx11("p", { style: { margin: "0 0 0.6rem" }, children: t(none ? "noPlan.noProject.body" : "noPlan.noPlan.body") }),
    /* @__PURE__ */ jsx11(Button10, { variant: "default", size: "sm", type: "button", onClick: () => onGo(none ? "new-project" : "projects"), children: t(none ? "project.new" : "first.plan.go") }),
    withoutProject > 0 && /* @__PURE__ */ jsx11("p", { style: { margin: "0.6rem 0 0", fontSize: 12, color: C.textMuted }, children: t("noPlan.withoutProject", { count: withoutProject }) })
  ] }) });
}
function FirstStepsCard({ api, status, onGo }) {
  const t = useT();
  const chosen = useSyncExternalStore2(orchestratorChoice.subscribe, orchestratorChoice.get);
  const [agents] = useResource(() => api.agents(), []);
  const [settings] = useResource(() => api.settings({ projectId: null }), []);
  const [projects] = useResource(() => api.projects(), []);
  const steps = firstSteps({
    backend: status.data?.ok ? "ok" : "missing",
    orchestratorChosen: chosen !== null,
    boards: agents.data?.boards.length ?? 0,
    agents: agents.data?.agents.length ?? 0,
    autonomySet: (settings.data?.settings.find((s) => s.key === "default_autonomy")?.source ?? "default") !== "default",
    projects: projects.data?.projects.length ?? 0,
    // A plan for a project: one whose project was deleted does not count (it is not shown in the simple view either).
    workflows: (status.data?.workflows ?? []).filter((w) => w.project != null).length
  });
  const done = steps.filter((s) => s.done).length;
  const action = (step) => {
    if (step.done) return null;
    if (step.key === "bot" || step.key === "autonomy") {
      return /* @__PURE__ */ jsx11(Button10, { variant: "outline", size: "xs", type: "button", onClick: () => onGo("settings"), children: t(`first.${step.key}.go`) });
    }
    if (step.key === "project" || step.key === "plan") {
      return /* @__PURE__ */ jsx11(Button10, { variant: "outline", size: "xs", type: "button", onClick: () => onGo(step.key === "project" ? "new-project" : "projects"), children: t(`first.${step.key}.go`) });
    }
    return null;
  };
  return /* @__PURE__ */ jsx11(Card, { title: t("first.title"), right: /* @__PURE__ */ jsx11(Badge, { tone: done === steps.length ? "live" : "plain", children: t("first.count", { done, of: steps.length }) }), children: /* @__PURE__ */ jsxs11("div", { "data-first-steps": true, style: S.cardBody, children: [
    /* @__PURE__ */ jsx11("div", { style: { color: C.textMuted, marginBottom: "0.5rem" }, children: t(done === steps.length ? "first.allDone" : "first.intro") }),
    steps.map((step) => /* @__PURE__ */ jsxs11(
      "div",
      {
        "data-step": step.key,
        "data-state": step.state,
        style: {
          display: "grid",
          gridTemplateColumns: "1.4rem 1fr auto",
          gap: "0.5rem",
          alignItems: "start",
          padding: "0.4rem 0",
          borderTop: LINE
        },
        children: [
          /* @__PURE__ */ jsx11("span", { "aria-hidden": true, style: { color: step.done ? C.green : step.next ? C.primary : C.textMuted, fontWeight: 600 }, children: step.done ? "✓" : step.state === "unknown" ? "?" : step.next ? "→" : "○" }),
          /* @__PURE__ */ jsxs11("div", { children: [
            /* @__PURE__ */ jsxs11("div", { style: { fontWeight: step.next ? 600 : 400 }, children: [
              t(`first.${step.key}.title`),
              step.kind !== "required" && /* @__PURE__ */ jsxs11("span", { style: { color: C.textMuted, fontWeight: 400 }, children: [
                " · ",
                t(`first.kind.${step.kind}`)
              ] })
            ] }),
            /* @__PURE__ */ jsx11("div", { style: { color: C.textMuted, fontSize: 12 }, children: t(`first.${step.key}.${step.done ? "done" : step.state === "unknown" ? "unknown" : "open"}`) })
          ] }),
          action(step)
        ]
      },
      step.key
    ))
  ] }) });
}

// src/features/settings.tsx
import { Button as Button11, host as host7, Input as Input4, ListRow, Switch } from "@hermes/plugin-sdk";
import { useEffect as useEffect7, useState as useState11, useSyncExternalStore as useSyncExternalStore3 } from "react";
import "react/jsx-runtime";

// src/bots.ts
var AGENT_NAME = /^[a-z0-9][a-z0-9_-]{0,63}$/;
function parseRoles(text) {
  const out = [];
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const at = line.indexOf(":");
    if (at < 0) continue;
    const name = line.slice(0, at).trim();
    const role = line.slice(at + 1).trim();
    if (AGENT_NAME.test(name) && role) out.push([name, role]);
  }
  return out;
}
function botRows(bots, allowed, rolesValue) {
  const roles = new Map(parseRoles(rolesValue));
  const every = allowed.length === 0;
  const rows = bots.map((b) => ({
    name: b.name,
    known: true,
    on: every || allowed.includes(b.name),
    role: roles.get(b.name) ?? "",
    description: b.description ?? null
  }));
  const seen = new Set(rows.map((r) => r.name));
  for (const name of [...allowed, ...roles.keys()]) {
    if (seen.has(name)) continue;
    seen.add(name);
    rows.push({ name, known: false, on: every || allowed.includes(name), role: roles.get(name) ?? "", description: null });
  }
  return rows;
}
function allowedAfter(allowed, name, on, known) {
  const chosen = new Set(allowed.length === 0 ? known : allowed);
  if (on) chosen.add(name);
  else chosen.delete(name);
  if (chosen.size === 0) return null;
  const shown = known.filter((n) => chosen.has(n));
  const rest = [...allowed, name].filter((n, i, all) => chosen.has(n) && !known.includes(n) && all.indexOf(n) === i);
  if (rest.length === 0 && shown.length === known.length) return [];
  return [...shown, ...rest];
}
function rolesText(rows) {
  return rows.map((r) => [r.name, r.role.replace(/\s+/g, " ").trim()]).filter(([, role]) => role !== "").map(([name, role]) => `${name}: ${role}`).join("\n");
}
function roleChanges(rows, drafts) {
  return rows.filter((r) => r.name in drafts).map((r) => ({ name: r.name, from: r.role, to: drafts[r.name].replace(/\s+/g, " ").trim() })).filter((c) => c.from !== c.to);
}

// src/features/settings.tsx
import { Fragment as Fragment10, jsx as jsx12, jsxs as jsxs12 } from "react/jsx-runtime";
function DiagnosticsCard({ api }) {
  const t = useT();
  const [read, reload] = useResource(() => api.diagnostics(), []);
  const [saved, setSaved] = useState11(null);
  const [backingUp, setBackingUp] = useState11(false);
  const backup = useMutation();
  const data = read.data;
  const save = () => {
    if (!data) return;
    const file = `orchestrator-diagnostics.${data.generated_at.slice(0, 19).replace(/[:T]/g, "-")}.json`;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = file;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 6e4);
    setSaved(file);
  };
  const problems = data?.recent_problems ?? [];
  const summary = data?.probe_summary ?? null;
  return /* @__PURE__ */ jsx12(Card, { title: t("diag.title"), right: /* @__PURE__ */ jsxs12("span", { style: { display: "inline-flex", gap: "0.4rem" }, children: [
    /* @__PURE__ */ jsx12(Button11, { variant: "ghost", size: "sm", type: "button", onClick: () => {
      setSaved(null);
      reload();
    }, children: t("pane.reload") }),
    /* @__PURE__ */ jsx12(
      Button11,
      {
        variant: "outline",
        size: "sm",
        type: "button",
        disabled: !data,
        title: data ? t("diag.saveHint") : t("diag.loading"),
        onClick: save,
        children: t("diag.save")
      }
    ),
    /* @__PURE__ */ jsx12(
      Button11,
      {
        variant: backingUp ? "secondary" : "outline",
        size: "sm",
        type: "button",
        title: t("backup.hint"),
        onClick: () => {
          setBackingUp(!backingUp);
          backup.reset();
        },
        children: t("backup.button")
      }
    )
  ] }), children: data === null ? /* @__PURE__ */ jsx12(ReadState, { read, label: t("diag.title") }) : /* @__PURE__ */ jsxs12("div", { "data-diagnostics": true, style: S.cardBody, children: [
    /* @__PURE__ */ jsx12("div", { style: { color: C.textMuted }, children: t("diag.what") }),
    /* @__PURE__ */ jsxs12("div", { style: { marginTop: "0.35rem" }, children: [
      t("diag.versions", {
        plugin: String(data.versions.plugin ?? "?"),
        schema: String(data.versions.schema ?? "?"),
        hermes: String(data.versions.hermes ?? "?")
      }),
      " · ",
      t("diag.size", {
        mb: data.data.database_bytes === null ? "?" : (data.data.database_bytes / 1048576).toFixed(1),
        dir: data.data.directory
      }),
      summary && /* @__PURE__ */ jsxs12(Fragment10, { children: [
        " · ",
        t("diag.probes", { ok: summary.ok ?? 0, other: (summary.degraded ?? 0) + (summary.missing ?? 0) + (summary.unknown ?? 0) })
      ] })
    ] }),
    /* @__PURE__ */ jsx12("div", { style: { marginTop: "0.35rem" }, children: (data.data.migration_backups ?? []).length === 0 ? t("diag.noBackups") : t("diag.backups", {
      count: (data.data.migration_backups ?? []).length,
      newest: (data.data.migration_backups ?? [])[(data.data.migration_backups ?? []).length - 1].file
    }) }),
    /* @__PURE__ */ jsx12("div", { style: { marginTop: "0.35rem" }, children: problems.length === 0 ? t("diag.noProblems") : t("diag.problems", { count: problems.length }) }),
    problems.slice(0, 5).map((p) => /* @__PURE__ */ jsxs12("div", { style: { ...S.mono, fontSize: 11, color: C.textMuted, marginTop: "0.15rem" }, children: [
      p.at.slice(0, 19).replace("T", " "),
      " · ",
      p.type,
      " · ",
      p.reason
    ] }, p.event)),
    saved && /* @__PURE__ */ jsx12("div", { style: { color: C.textMuted, fontSize: 12, marginTop: "0.35rem" }, children: t("diag.saved", { file: saved }) }),
    backingUp && /* @__PURE__ */ jsx12("div", { "data-backup": true, style: { marginTop: "0.5rem", paddingTop: "0.5rem", borderTop: LINE }, children: backup.outcome.phase === "settled" ? /* @__PURE__ */ jsx12(MutationOutcomeView, { outcome: backup.outcome, onDismiss: () => {
      backup.reset();
      setBackingUp(false);
    } }) : /* @__PURE__ */ jsx12(
      ConfirmControl,
      {
        disabled: null,
        busy: backup.outcome.phase === "running",
        openNow: true,
        onCancel: () => setBackingUp(false),
        buttonLabel: t("backup.button"),
        onClick: () => {
          void backup.run(() => api.mutate.backupNow(), VERB.backupNow).then(() => reload());
        },
        children: t("backup.ack", { dir: data.data.directory })
      }
    ) }),
    /* @__PURE__ */ jsx12("div", { style: { color: C.textMuted, fontSize: 12, marginTop: "0.35rem" }, children: t("diag.note") })
  ] }) });
}
function SettingsPane({ api }) {
  const t = useT();
  const expert = useExpert();
  const [scope, setScope] = useState11(null);
  const [projects] = useResource(() => api.projects(), []);
  const [read, reload] = useResource(() => api.settings({ projectId: scope }), [scope], [scope]);
  const mutation = useMutation();
  const [target, setTarget] = useState11(null);
  const [asking, setAsking] = useState11(null);
  const [editing, setEditing] = useState11(null);
  const [draft, setDraft] = useState11("");
  const [agentsRead] = useResource(() => api.agents(), []);
  const hermesBots = (agentsRead.data?.agents ?? []).filter((a) => a.known_profile !== false);
  const [roleDrafts, setRoleDrafts] = useState11({});
  useEffect7(() => {
    setEditing(null);
    setAsking(null);
    setTarget(null);
    setRoleDrafts({});
    mutation.reset();
  }, [scope]);
  const outcome = mutation.outcome;
  const stored = outcome.phase === "settled" && outcome.transportError === null && outcome.result?.ok === true;
  useEffect7(() => {
    if (stored && target !== null && editing === target) setEditing(null);
    if (stored && target === "agent_roles") setRoleDrafts({});
  }, [stored, target]);
  const projectRows = projects.data?.projects ?? [];
  const scopeName = scope === null ? t("settings.scope.global") : t("settings.scope.project", { name: projectRows.find((p) => p.project_id === scope)?.name ?? scope });
  const show = (row, v2) => Array.isArray(v2) ? v2.length === 0 ? t("settings.agents.all") : v2.join(", ") : row.kind === "bool" ? v2 ? t("settings.on") : t("settings.off") : row.kind === "choice" ? t(`settings.choice.${String(v2)}`) : String(v2) === "" ? t("settings.empty") : String(v2);
  const sourceLabel = (s) => t(`settings.source.${s}`);
  const ownSource = scope === null ? "global" : "project";
  const busy = outcome.phase === "running";
  const rows = read.data?.settings ?? [];
  const fallbackOf = (row) => scope === null ? show(row, row.default) : t("settings.source.global");
  const save = (row, change) => {
    setTarget(row.key);
    void mutation.run(
      () => api.mutate.setSetting("reset" in change ? { key: row.key, projectId: scope, reset: true } : { key: row.key, projectId: scope, value: change.value }),
      `${VERB.settingsSet} ${row.key}`
    ).then(() => {
      reload();
    });
  };
  const ask = (next) => {
    mutation.reset();
    setTarget(null);
    setAsking(next);
  };
  const outcomeFor = (keys) => {
    if (target === null || !keys.includes(target) || outcome.phase === "idle") return null;
    if (stored && !expert) return /* @__PURE__ */ jsx12("div", { role: "status", style: { marginTop: "0.35rem", fontSize: 12, color: C.textMuted }, children: t("settings.saved") });
    if (outcome.phase !== "settled") return null;
    return /* @__PURE__ */ jsx12("div", { style: { marginTop: "0.4rem" }, children: /* @__PURE__ */ jsx12(MutationOutcomeView, { outcome, onDismiss: () => {
      mutation.reset();
      setTarget(null);
    } }) });
  };
  const botsSection = (allowedRow2, rolesRow2) => {
    const allowed = Array.isArray(allowedRow2.value) ? allowedRow2.value : [];
    const known = hermesBots.map((b) => b.name);
    const table = botRows(hermesBots, allowed, String(rolesRow2.value ?? ""));
    const isDefault = new Set(hermesBots.filter((b) => b.is_default === true).map((b) => b.name));
    const changes = roleChanges(table, roleDrafts);
    const nextRoles = rolesText(table.map((r) => ({ name: r.name, role: r.name in roleDrafts ? roleDrafts[r.name] : r.role })));
    const tooLong = nextRoles.length > rolesRow2.max_len;
    const askSwitch = (name, on) => {
      const next = allowedAfter(allowed, name, on, known);
      if (next === null) return;
      ask({
        key: "allowed_agents",
        value: next,
        title: t(on ? "settings.bots.ask.on" : "settings.bots.ask.off", { name }),
        ack: t(on ? "settings.bots.ack.on" : "settings.bots.ack.off", { name, scope: scopeName })
      });
    };
    const askRoles = () => {
      const list = changes.map((c) => c.to === "" ? t("settings.bots.change.clear", { name: c.name }) : t("settings.bots.change.set", { name: c.name, role: c.to })).join("; ");
      ask({
        key: "agent_roles",
        value: nextRoles,
        title: t("settings.bots.ask.roles"),
        ack: t("settings.bots.ack.roles", { scope: scopeName, changes: list })
      });
    };
    const sources = [allowedRow2, rolesRow2].filter((r) => expert || r.source !== "default");
    return /* @__PURE__ */ jsx12("div", { "data-setting-row": "bots", style: { padding: "0 0.65rem", borderTop: LINE }, children: /* @__PURE__ */ jsx12(
      ListRow,
      {
        wide: true,
        title: t("settings.bots.title"),
        description: t("settings.bots.summary"),
        below: /* @__PURE__ */ jsxs12("div", { style: { marginTop: "0.6rem" }, children: [
          table.length === 0 && agentsRead.data !== null && /* @__PURE__ */ jsx12("div", { style: { color: C.textMuted, fontSize: 12 }, children: t("settings.agents.noneRead") }),
          /* @__PURE__ */ jsx12("div", { role: "list", "aria-label": t("settings.bots.title"), style: { display: "grid", gap: "0.15rem" }, children: table.map((row) => {
            const last = row.on && allowedAfter(allowed, row.name, false, known) === null;
            const value = row.name in roleDrafts ? roleDrafts[row.name] : row.role;
            return /* @__PURE__ */ jsxs12(
              "div",
              {
                role: "listitem",
                "data-bot": row.name,
                style: {
                  display: "grid",
                  gridTemplateColumns: "auto minmax(7rem, 14rem) minmax(10rem, 1fr)",
                  gap: "0.75rem",
                  alignItems: "center",
                  padding: "0.3rem 0",
                  opacity: row.on ? 1 : 0.65
                },
                children: [
                  /* @__PURE__ */ jsx12("span", { title: last ? t("settings.bots.lastOn") : void 0, style: { display: "inline-flex" }, children: /* @__PURE__ */ jsx12(
                    Switch,
                    {
                      "aria-label": t("settings.agents.one", { name: row.name }),
                      checked: row.on,
                      disabled: busy || known.length === 0 || last,
                      onCheckedChange: (on) => askSwitch(row.name, on)
                    }
                  ) }),
                  /* @__PURE__ */ jsxs12("div", { style: { minWidth: 0 }, children: [
                    /* @__PURE__ */ jsxs12("div", { style: { fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: [
                      row.name,
                      isDefault.has(row.name) && /* @__PURE__ */ jsxs12("span", { style: { color: C.textMuted, fontWeight: 400 }, children: [
                        " ",
                        t("settings.bots.isDefault")
                      ] })
                    ] }),
                    row.description && /* @__PURE__ */ jsx12("div", { title: row.description, style: {
                      color: C.textMuted,
                      fontSize: 11,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap"
                    }, children: row.description }),
                    !row.known && /* @__PURE__ */ jsx12("div", { style: { color: C.textMuted, fontSize: 11 }, children: t("settings.agents.unknown") })
                  ] }),
                  /* @__PURE__ */ jsx12(
                    Input4,
                    {
                      size: "sm",
                      "aria-label": t("settings.bots.roleLabel", { name: row.name }),
                      placeholder: t("settings.bots.rolePlaceholder"),
                      value,
                      disabled: busy,
                      onChange: (e) => {
                        const v2 = e.currentTarget.value;
                        setRoleDrafts((d) => ({ ...d, [row.name]: v2 }));
                      }
                    }
                  )
                ]
              },
              row.name
            );
          }) }),
          (changes.length > 0 || tooLong) && /* @__PURE__ */ jsxs12("div", { "data-confirm-control": true, style: { display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap", marginTop: "0.5rem" }, children: [
            /* @__PURE__ */ jsx12(
              Button11,
              {
                variant: "default",
                size: "sm",
                type: "button",
                "aria-haspopup": "dialog",
                disabled: busy || tooLong || changes.length === 0,
                onClick: askRoles,
                children: busy && target === "agent_roles" ? t("confirm.sending") : t("settings.send")
              }
            ),
            /* @__PURE__ */ jsx12(Button11, { variant: "ghost", size: "sm", type: "button", disabled: busy, onClick: () => setRoleDrafts({}), children: t("confirm.cancel") }),
            tooLong && /* @__PURE__ */ jsx12("span", { style: { color: C.textMuted, fontSize: 12 }, children: t("settings.tooLong", { max: rolesRow2.max_len }) })
          ] }),
          sources.map((r) => /* @__PURE__ */ jsxs12("div", { style: {
            marginTop: "0.35rem",
            fontSize: 12,
            color: C.textMuted,
            display: "flex",
            gap: "0.5rem",
            alignItems: "baseline",
            flexWrap: "wrap"
          }, children: [
            /* @__PURE__ */ jsx12("span", { children: t("settings.bots.source", { label: t(`settings.key.${r.key}.label`), source: sourceLabel(r.source) }) }),
            r.source === ownSource && /* @__PURE__ */ jsx12(Button11, { variant: "text", size: "inline", type: "button", disabled: busy, onClick: () => ask({ key: r.key, reset: true }), children: t("settings.reset", { fallback: fallbackOf(r) }) })
          ] }, r.key)),
          outcomeFor(["allowed_agents", "agent_roles"])
        ] })
      }
    ) }, "bots");
  };
  const allowedRow = rows.find((r) => r.key === "allowed_agents");
  const rolesRow = rows.find((r) => r.key === "agent_roles");
  const askedRow = asking === null ? void 0 : rows.find((r) => r.key === asking.key);
  const askedLabel = askedRow ? t(`settings.key.${askedRow.key}.label`) : "";
  return /* @__PURE__ */ jsxs12(Card, { title: t("settings.title"), right: expert ? /* @__PURE__ */ jsx12(Badge, { tone: "plain", children: scopeName }) : void 0, children: [
    /* @__PURE__ */ jsx12("div", { "data-settings": true, style: S.cardBody, children: t("settings.intro") }),
    /* @__PURE__ */ jsx12("div", { style: { padding: "0 0.65rem", borderTop: LINE }, children: /* @__PURE__ */ jsx12(
      ListRow,
      {
        title: t("settings.scope.label"),
        action: /* @__PURE__ */ jsx12(
          Pick,
          {
            label: t("settings.scope.label"),
            value: scope ?? "",
            disabled: busy,
            options: [
              { value: "", label: t("settings.scope.global") },
              ...projectRows.map((p) => ({ value: p.project_id, label: t("settings.scope.project", { name: p.name }) }))
            ],
            onChange: (v2) => setScope(v2 === "" ? null : v2)
          }
        )
      }
    ) }),
    read.data === null && /* @__PURE__ */ jsx12(ReadState, { read, label: t("settings.title") }),
    rows.map((row) => {
      if (row.key === "allowed_agents" && rolesRow) return botsSection(row, rolesRow);
      if (row.key === "agent_roles" && allowedRow) return null;
      const label = t(`settings.key.${row.key}.label`);
      const typed = row.kind !== "choice" && row.kind !== "bool";
      const open = editing === row.key;
      const tooLong = (row.kind === "text" || row.kind === "roles") && typeof draft === "string" && draft.length > row.max_len;
      const blocked = !open ? null : tooLong ? t("settings.tooLong", { max: row.max_len }) : sameSetting(draft, row.value) ? t("settings.unchanged") : null;
      const mine = target === row.key && outcome.phase !== "idle";
      const control = row.kind === "choice" ? /* @__PURE__ */ jsx12(
        Pick,
        {
          label,
          value: String(row.value),
          disabled: busy,
          options: row.choices.map((c) => ({ value: c, label: t(`settings.choice.${c}`) })),
          onChange: (v2) => ask({ key: row.key, value: v2 })
        }
      ) : row.kind === "bool" ? /* @__PURE__ */ jsx12(
        Switch,
        {
          "aria-label": label,
          checked: row.value === true,
          disabled: busy,
          onCheckedChange: (on) => ask({ key: row.key, value: on })
        }
      ) : open ? void 0 : /* @__PURE__ */ jsx12(
        Button11,
        {
          variant: "outline",
          size: "sm",
          type: "button",
          disabled: busy,
          onClick: () => {
            mutation.reset();
            setTarget(null);
            setDraft(Array.isArray(row.value) ? [...row.value] : row.value);
            setEditing(row.key);
          },
          children: t("settings.change")
        }
      );
      return /* @__PURE__ */ jsx12("div", { "data-setting-row": row.key, style: { padding: "0 0.65rem", borderTop: LINE }, children: /* @__PURE__ */ jsx12(
        ListRow,
        {
          title: /* @__PURE__ */ jsxs12("span", { style: { display: "inline-flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }, children: [
            label,
            (expert || row.source !== "default") && /* @__PURE__ */ jsx12(Badge, { tone: row.source === "default" ? "plain" : "accent", children: sourceLabel(row.source) })
          ] }),
          description: t(`settings.key.${row.key}.summary`),
          action: control,
          below: /* @__PURE__ */ jsxs12(Fragment10, { children: [
            typed && !open && /* @__PURE__ */ jsx12("div", { style: {
              marginTop: "0.35rem",
              fontSize: 12,
              color: C.textSecondary,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              display: "-webkit-box",
              WebkitLineClamp: 3,
              WebkitBoxOrient: "vertical",
              overflow: "hidden"
            }, children: t("settings.now", { value: show(row, row.value) }) }),
            open && /* @__PURE__ */ jsxs12("div", { style: { marginTop: "0.45rem", display: "grid", gap: "0.35rem" }, children: [
              row.kind === "hours" && /* @__PURE__ */ jsx12(Field, { label, value: String(draft), onChange: (v2) => {
                setDraft(v2.trim());
              }, placeholder: "22:00-07:00" }),
              (row.kind === "text" || row.kind === "roles") && /* @__PURE__ */ jsx12(Field, { label, value: String(draft), onChange: (v2) => {
                setDraft(v2);
              }, multiline: true }),
              /* @__PURE__ */ jsxs12("div", { "data-confirm-control": true, style: { display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }, children: [
                /* @__PURE__ */ jsx12(
                  Button11,
                  {
                    variant: "default",
                    size: "sm",
                    type: "button",
                    "aria-haspopup": "dialog",
                    disabled: busy || blocked !== null,
                    onClick: () => ask({ key: row.key, value: draft }),
                    children: busy && mine ? t("confirm.sending") : t("settings.send")
                  }
                ),
                /* @__PURE__ */ jsx12(
                  Button11,
                  {
                    variant: "ghost",
                    size: "sm",
                    type: "button",
                    disabled: busy,
                    onClick: () => {
                      setEditing(null);
                      if (mine) mutation.reset();
                    },
                    children: t("confirm.cancel")
                  }
                ),
                blocked !== null && /* @__PURE__ */ jsx12("span", { style: { color: C.textMuted, fontSize: 12 }, children: blocked })
              ] })
            ] }),
            row.source === ownSource && !open && /* @__PURE__ */ jsx12("div", { style: { marginTop: "0.35rem" }, children: /* @__PURE__ */ jsx12(
              Button11,
              {
                variant: "text",
                size: "inline",
                type: "button",
                disabled: busy,
                onClick: () => ask({ key: row.key, reset: true }),
                children: t("settings.reset", { fallback: fallbackOf(row) })
              }
            ) }),
            outcomeFor([row.key])
          ] })
        }
      ) }, row.key);
    }),
    /* @__PURE__ */ jsx12(
      ConfirmWindow,
      {
        open: asking !== null && askedRow !== void 0,
        onClose: () => setAsking(null),
        onConfirm: () => {
          if (asking !== null && askedRow !== void 0) save(askedRow, asking);
        },
        confirmLabel: asking !== null && "reset" in asking ? t("settings.resetDo") : t("settings.send"),
        title: asking !== null && "reset" in asking ? t("settings.ask.resetTitle", { label: askedLabel }) : asking?.title ?? t("settings.ask.title", { label: askedLabel }),
        children: asking === null || askedRow === void 0 ? "" : "reset" in asking ? t("settings.ack.reset", { label: askedLabel, scope: scopeName, fallback: fallbackOf(askedRow) }) : asking.ack ?? t("settings.ack.set", { label: askedLabel, scope: scopeName, from: show(askedRow, askedRow.value), to: show(askedRow, asking.value) })
      }
    ),
    read.data && /* @__PURE__ */ jsx12(Gaps, { gaps: read.data.honesty.gaps })
  ] });
}
function setupLines(profile) {
  const name = profile.trim() || "default";
  return `./install.sh --profile ${name}
hermes --profile ${name} plugins enable ${LOCAL_PLUGIN_ID}`;
}
function NotSetUpHere({ profile, chosen, onChoose }) {
  const t = useT();
  return /* @__PURE__ */ jsxs12("div", { role: "status", style: { ...S.card, marginTop: "0.75rem" }, children: [
    /* @__PURE__ */ jsx12("div", { style: S.cardHead, children: chosen ? t("notHere.chosenTitle", { profile }) : t("notHere.title", { profile }) }),
    /* @__PURE__ */ jsxs12("div", { style: S.cardBody, children: [
      /* @__PURE__ */ jsx12("p", { style: { margin: "0 0 0.6rem" }, children: chosen ? t("notHere.chosenBody", { profile }) : t("notHere.body", { profile }) }),
      /* @__PURE__ */ jsx12("p", { style: { margin: "0 0 0.3rem" }, children: t("notHere.install", { profile }) }),
      /* @__PURE__ */ jsx12("pre", { style: { ...S.mono, margin: "0 0 0.6rem", whiteSpace: "pre-wrap" }, children: setupLines(profile) }),
      /* @__PURE__ */ jsx12("p", { style: { margin: "0 0 0.4rem" }, children: chosen ? t("notHere.chooseOther") : t("notHere.choose") }),
      /* @__PURE__ */ jsx12(Button11, { variant: "outline", size: "sm", type: "button", onClick: onChoose, children: t("choice.open") })
    ] })
  ] });
}
function OrchestratorChoiceCard() {
  const t = useT();
  const chosen = useSyncExternalStore3(orchestratorChoice.subscribe, orchestratorChoice.get);
  const [rows, setRows] = useState11(null);
  const [failure, setFailure] = useState11(null);
  const [round, setRound] = useState11(0);
  useEffect7(() => {
    let live = true;
    setFailure(null);
    const profileRoutes = host7.profileRoutes;
    const requestProfile = host7.requestProfile;
    if (typeof profileRoutes !== "function" || typeof requestProfile !== "function") {
      setFailure(t("choice.noRoutes"));
      return void 0;
    }
    void (async () => {
      const routes = await profileRoutes();
      const names = choosableProfiles(routes);
      if (!live) return;
      setRows(names.map((profile) => ({ profile, probe: null })));
      await Promise.all(names.map(async (profile) => {
        const norm = profile.toLowerCase();
        const route = routes.find((r) => (r.profile.trim() || "default").toLowerCase() === norm && r.mode === "local") ?? routes.find((r) => (r.profile.trim() || "default").toLowerCase() === norm);
        let probe;
        try {
          probe = probeFromAnswer(await requestProfile(route ?? profile, RPC.read, { path: "/health" }, 6e3));
        } catch (error) {
          probe = probeFromError(error);
        }
        if (live) setRows((current) => current?.map((row) => row.profile === profile ? { ...row, probe } : row) ?? null);
      }));
    })().catch((error) => {
      if (live) setFailure(error instanceof Error ? error.message : String(error));
    });
    return () => {
      live = false;
    };
  }, [round]);
  const lists = choiceLists(rows ?? [], chosen);
  const expert = useExpert() || pluginStorage()?.get(VIEW_KEY, "simple") === "expert";
  const [asking, setAsking] = useState11(null);
  const [settingUp, setSettingUp] = useState11(null);
  const noneReady = rows !== null && lists.checking === 0 && lists.ready.length === 0;
  const setupOpen = settingUp !== null || noneReady;
  const setupFor = lists.setup.find((r) => r.profile === settingUp) ?? (noneReady ? lists.setup[0] : void 0);
  const use = (profile) => {
    orchestratorChoice.set(profile);
    requestStartFlow(pluginStorage(), profile);
    host7.navigate?.(PAGE_PATH);
  };
  const options = [
    ...lists.ready.map((r) => ({
      value: r.profile,
      label: r.profile,
      hint: r.probe === null ? t("choice.checking") : r.probe.state === "ready" ? t("choice.ready", { version: r.probe.version }) : r.probe.state === "missing" ? t("choice.missing") : t("choice.error")
    })),
    // Back to following the chat in focus is the expert's way out: the orchestrator is meant to be one bot.
    ...expert && chosen !== null ? [{ value: "", label: t("choice.clear") }] : []
  ];
  return /* @__PURE__ */ jsxs12(
    Card,
    {
      title: t("choice.title"),
      right: /* @__PURE__ */ jsx12(Button11, { variant: "ghost", size: "xs", type: "button", onClick: () => setRound((r) => r + 1), children: t("choice.recheck") }),
      children: [
        /* @__PURE__ */ jsx12("div", { style: S.cardBody, children: /* @__PURE__ */ jsx12("p", { style: { margin: 0 }, children: t("choice.intro") }) }),
        failure !== null && /* @__PURE__ */ jsx12("div", { style: S.empty, children: failure }),
        /* @__PURE__ */ jsx12("div", { "data-orchestrator-choice": true, style: { padding: "0 0.65rem", borderTop: LINE }, children: /* @__PURE__ */ jsx12(
          ListRow,
          {
            title: t("choice.row"),
            description: chosen ? t("choice.currentIs", { profile: chosen }) : t("choice.none"),
            action: /* @__PURE__ */ jsx12(
              Pick,
              {
                label: t("choice.title"),
                value: chosen ?? "",
                placeholder: t("choice.placeholder"),
                disabled: failure !== null || options.length === 0,
                options,
                onChange: (v2) => {
                  if (v2 === "") {
                    orchestratorChoice.set(null);
                    return;
                  }
                  if (chosen === null) use(v2);
                  else setAsking(v2);
                }
              }
            ),
            below: /* @__PURE__ */ jsxs12(Fragment10, { children: [
              lists.checking > 0 && failure === null && /* @__PURE__ */ jsx12("div", { style: { marginTop: "0.35rem", fontSize: 12, color: C.textMuted }, children: t("choice.checking") }),
              noneReady && /* @__PURE__ */ jsx12("div", { style: { marginTop: "0.35rem", fontSize: 12, color: C.textMuted }, children: t("choice.noneReady") }),
              lists.setup.length > 0 && !noneReady && /* @__PURE__ */ jsx12("div", { style: { marginTop: "0.35rem" }, children: /* @__PURE__ */ jsx12(
                Button11,
                {
                  variant: "text",
                  size: "inline",
                  type: "button",
                  "aria-expanded": setupOpen,
                  onClick: () => setSettingUp(setupOpen ? null : lists.setup[0].profile),
                  children: t("choice.setupOther")
                }
              ) }),
              setupOpen && setupFor && /* @__PURE__ */ jsxs12("div", { "data-choice-setup": true, style: { marginTop: "0.5rem", display: "grid", gap: "0.35rem" }, children: [
                /* @__PURE__ */ jsx12(
                  Pick,
                  {
                    label: t("choice.setupPick"),
                    value: setupFor.profile,
                    width: "min(100%, 18rem)",
                    options: lists.setup.map((r) => ({
                      value: r.profile,
                      label: r.profile,
                      hint: r.probe?.state === "missing" ? t("choice.missing") : t("choice.error")
                    })),
                    onChange: setSettingUp
                  }
                ),
                setupFor.probe?.state === "error" && /* @__PURE__ */ jsx12("div", { style: { color: C.textMuted, fontSize: 12 }, children: setupFor.probe.detail }),
                /* @__PURE__ */ jsx12("div", { style: { color: C.textMuted, fontSize: 12 }, children: t("choice.installIn", { profile: setupFor.profile }) }),
                /* @__PURE__ */ jsx12("pre", { style: { ...S.mono, margin: 0, whiteSpace: "pre-wrap", fontSize: 12 }, children: setupLines(setupFor.profile) })
              ] })
            ] })
          }
        ) }),
        /* @__PURE__ */ jsx12(
          ConfirmWindow,
          {
            open: asking !== null,
            onClose: () => setAsking(null),
            onConfirm: () => {
              if (asking !== null) use(asking);
            },
            confirmLabel: t("choice.use"),
            title: t("choice.ask.title", { profile: asking ?? "" }),
            children: t("choice.ask.body", { from: chosen ?? "", to: asking ?? "" })
          }
        )
      ]
    }
  );
}

// src/features/workflow.tsx
import { Button as Button12, SegmentedControl as SegmentedControl4 } from "@hermes/plugin-sdk";
import { useContext as useContext2, useEffect as useEffect8, useMemo as useMemo4, useRef as useRef5, useState as useState12 } from "react";
import "react/jsx-runtime";

// src/replay.ts
function stateFor(event, current) {
  switch (event.type) {
    case "orchestrator.task.created": {
      const status = event.payload?.status;
      return typeof status === "string" && status ? status : "ready";
    }
    case "orchestrator.task.create_failed":
      return "failed";
    case "kanban.task.claimed":
    case "kanban.worker.spawned":
    case "board.attempt.began":
      return "running";
    case "board.attempt.ended": {
      const outcome = event.payload?.outcome;
      if (outcome === "completed") return "done";
      if (outcome === "blocked") return "blocked";
      return current === "done" ? null : "waiting";
    }
    case "kanban.task.blocked":
      return "blocked";
    case "kanban.task.completed":
      return "done";
    case "kanban.task.updated": {
      const status = event.payload?.status;
      return typeof status === "string" && status ? status : null;
    }
    case "kanban.worker.exited":
    case "kanban.worker.stale_claim":
      return current === "done" ? null : "waiting";
    default:
      return null;
  }
}
function nodeOf(event, cardToNode) {
  if (event.node_id) return event.node_id;
  return event.kanban_task_id ? cardToNode[event.kanban_task_id] ?? null : null;
}
function replayStates(events, cardToNode, upTo) {
  const states = {};
  for (const event of [...events].sort((a, b) => a.id - b.id)) {
    if (event.id > upTo) break;
    const node = nodeOf(event, cardToNode);
    if (!node) continue;
    const next = stateFor(event, states[node]);
    if (next) states[node] = next;
  }
  return states;
}
function replayFrames(events, cardToNode) {
  const frames = [];
  const states = {};
  for (const event of [...events].sort((a, b) => a.id - b.id)) {
    const node = nodeOf(event, cardToNode);
    if (!node) continue;
    const next = stateFor(event, states[node]);
    if (!next || next === states[node]) continue;
    states[node] = next;
    frames.push({ ...event, node, state: next });
  }
  return frames;
}
function withBoardRuns(events, runs) {
  const board = [];
  for (const run of runs) {
    if (run.started_at) {
      board.push({
        id: 0,
        ts: run.started_at,
        type: "board.attempt.began",
        node_id: run.node_id,
        kanban_task_id: run.kanban_task_id,
        payload: { attempt: run.attempt }
      });
    }
    if (run.ended_at) {
      board.push({
        id: 0,
        ts: run.ended_at,
        type: "board.attempt.ended",
        node_id: run.node_id,
        kanban_task_id: run.kanban_task_id,
        payload: { attempt: run.attempt, outcome: run.outcome }
      });
    }
  }
  const time = (e) => {
    const t = Date.parse(e.ts);
    return Number.isFinite(t) ? t : Number.POSITIVE_INFINITY;
  };
  const kind = (e) => {
    switch (e.type) {
      case "kanban.task.claimed":
      case "kanban.worker.spawned":
      case "board.attempt.began":
        return "began";
      case "kanban.task.completed":
        return "completed";
      case "kanban.task.blocked":
        return "blocked";
      case "kanban.worker.exited":
      case "kanban.worker.stale_claim":
        return "ended";
      case "board.attempt.ended": {
        const outcome = e.payload?.outcome;
        return outcome === "completed" || outcome === "blocked" ? String(outcome) : "ended";
      }
      default:
        return null;
    }
  };
  const seen = events.filter((e) => e.kanban_task_id && kind(e));
  const known = (b) => seen.some((e) => e.kanban_task_id === b.kanban_task_id && kind(e) === kind(b) && Math.abs(time(e) - time(b)) <= 2e3);
  const all = [
    ...[...events].sort((a, b) => a.id - b.id).map((e, i) => ({ e, rank: 0, i })),
    ...board.filter((b) => !known(b)).map((e, i) => ({ e, rank: 1, i }))
  ];
  all.sort((a, b) => time(a.e) - time(b.e) || a.rank - b.rank || a.i - b.i);
  return all.map(({ e }, i) => ({ ...e, id: i + 1 }));
}

// src/features/workflow.tsx
import { Fragment as Fragment11, jsx as jsx13, jsxs as jsxs13 } from "react/jsx-runtime";
var GRAPH_TEMPLATE = `{
  "nodes": [
    {"id": "n1", "type": "task", "title": "Do the thing"},
    {"id": "end", "type": "terminal", "title": "Done"}
  ],
  "edges": [{"source": "n1", "target": "end"}]
}`;
function DeleteTemplate({ name, busy, onDelete, onCancel }) {
  const t = useT();
  return /* @__PURE__ */ jsx13(
    ConfirmControl,
    {
      disabled: null,
      busy,
      destructive: true,
      openNow: true,
      onCancel,
      title: t("template.confirmDelete", { name }),
      buttonLabel: t("confirm.delete"),
      onClick: onDelete,
      children: t("template.ack.delete", { name })
    }
  );
}
function SaveTemplateControl({ api, workflow }) {
  const t = useT();
  const mutation = useMutation();
  const [name, setName] = useState12(workflow?.title || workflow?.key || "");
  const [description, setDescription] = useState12("");
  if (!workflow) return /* @__PURE__ */ jsx13("div", { style: S.empty, children: t("action.needsWorkflow") });
  if (mutation.outcome.phase === "settled") return /* @__PURE__ */ jsx13(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
    mutation.reset();
  } });
  return /* @__PURE__ */ jsxs13(Fragment11, { children: [
    /* @__PURE__ */ jsx13("div", { style: { color: C.textMuted, marginBottom: "0.3rem" }, children: t("template.saveWhat") }),
    /* @__PURE__ */ jsx13(Field, { label: t("template.name"), value: name, onChange: (v2) => {
      setName(v2);
    } }),
    /* @__PURE__ */ jsx13(Field, { label: t("template.description"), value: description, onChange: setDescription }),
    /* @__PURE__ */ jsx13(
      ConfirmControl,
      {
        busy: mutation.outcome.phase === "running",
        disabled: name.trim() === "" ? t("template.nameRequired") : null,
        buttonLabel: t("template.saveDo"),
        onClick: () => {
          void mutation.run(() => api.mutate.templateSave({ workflowId: workflow.workflow_id, name, description }), `${VERB.templateSave} ${name.trim()}`);
        },
        children: t("template.ack.save", { name: name.trim() })
      }
    )
  ] });
}
function CreateWorkflowForm({ api, onReload, onClose }) {
  const t = useT();
  const mutation = useMutation();
  const [key2, setKey] = useState12("");
  const [title, setTitle] = useState12("");
  const [text, setText] = useState12(GRAPH_TEMPLATE);
  const [error, setError] = useState12(null);
  const [templates, reloadTemplates] = useResource(() => api.templates(), []);
  const [picked, setPicked] = useState12("");
  const [ownKey, setOwnKey] = useState12(false);
  const [ownTitle, setOwnTitle] = useState12(false);
  const [deleting, setDeleting] = useState12(false);
  const removal = useMutation();
  const chosen = (templates.data?.templates ?? []).find((tpl) => tpl.id === picked) ?? null;
  const busy = mutation.outcome.phase === "running";
  const settled = mutation.outcome.phase === "settled";
  const trimmedKey = key2.trim();
  return /* @__PURE__ */ jsxs13("div", { style: S.cardBody, children: [
    /* @__PURE__ */ jsxs13("label", { style: { display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.4rem" }, children: [
      /* @__PURE__ */ jsx13("span", { children: t("template.pick") }),
      /* @__PURE__ */ jsx13(
        Pick,
        {
          label: t("template.pick"),
          value: picked,
          width: "min(100%, 22rem)",
          options: [
            { value: "", label: t("template.none") },
            ...(templates.data?.templates ?? []).map((tpl) => ({ value: tpl.id, label: tpl.builtin ? t("template.builtin", { name: tpl.name }) : tpl.name }))
          ],
          onChange: (v2) => {
            const tpl = (templates.data?.templates ?? []).find((x) => x.id === v2) ?? null;
            setPicked(v2);
            setDeleting(false);
            removal.reset();
            if (tpl) {
              setText(JSON.stringify(tpl.graph, null, 2));
              if (!ownTitle) setTitle(tpl.name);
              if (!ownKey) setKey(tpl.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""));
            }
          }
        }
      ),
      chosen && !chosen.builtin && /* @__PURE__ */ jsx13(Button12, { variant: "ghost", size: "xs", type: "button", onClick: () => {
        setDeleting(!deleting);
        removal.reset();
      }, children: t("template.delete") })
    ] }),
    chosen && /* @__PURE__ */ jsx13("div", { style: { color: C.textMuted, fontSize: 12, marginBottom: "0.3rem" }, children: chosen.description || t("template.noDescription") }),
    deleting && chosen && !chosen.builtin && (removal.outcome.phase === "settled" ? /* @__PURE__ */ jsx13(MutationOutcomeView, { outcome: removal.outcome, onDismiss: () => {
      removal.reset();
      setDeleting(false);
      setPicked("");
      reloadTemplates();
    } }) : /* @__PURE__ */ jsx13(
      DeleteTemplate,
      {
        name: chosen.name,
        busy: removal.outcome.phase === "running",
        onCancel: () => setDeleting(false),
        onDelete: () => {
          void removal.run(() => api.mutate.templateDelete({ templateId: chosen.id }), `${VERB.templateDelete} ${chosen.id}`);
        }
      }
    )),
    /* @__PURE__ */ jsx13(Field, { label: t("create.key"), value: key2, onChange: (v2) => {
      setKey(v2);
      setOwnKey(true);
    }, placeholder: "release-notes-bot" }),
    /* @__PURE__ */ jsx13(Field, { label: t("create.title"), value: title, onChange: (v2) => {
      setTitle(v2);
      setOwnTitle(true);
    }, placeholder: t("define.titlePlaceholder") }),
    /* @__PURE__ */ jsx13(Field, { label: t("create.graph"), value: text, onChange: setText, multiline: true }),
    error !== null && /* @__PURE__ */ jsx13("div", { style: S.empty, children: t("create.invalid", { error }) }),
    settled ? /* @__PURE__ */ jsxs13(Fragment11, { children: [
      /* @__PURE__ */ jsx13(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: mutation.reset }),
      /* @__PURE__ */ jsx13(Button12, { variant: "outline", size: "sm", type: "button", onClick: onClose, children: t("create.close") })
    ] }) : /* @__PURE__ */ jsx13(
      ConfirmControl,
      {
        disabled: trimmedKey === "" ? t("create.noKey") : null,
        busy,
        buttonLabel: t("create.send"),
        onClick: () => {
          const parsed = parseGraphText(text);
          if (!parsed.ok) {
            setError(parsed.error);
            return;
          }
          setError(null);
          void mutation.run(
            () => api.mutate.defineWorkflow({
              key: trimmedKey,
              title: title.trim() || void 0,
              graph: parsed.graph
            }),
            `${VERB.defineWorkflow} ${trimmedKey}`
          ).then(() => {
            onReload();
          });
        },
        children: t("create.ack")
      }
    )
  ] });
}
var DRY_BLOCKERS = ["paused", "no_board", "policy", "nothing_to_create", "cards_at_once"];
var DRY_RISKS = ["unassigned", "unknown_assignee", "paused", "no_board", "agent_may_start", "no_spend_cap"];
var DRY_BOTTLENECKS = ["join", "gate", "parallel_cap", "one_assignee"];
var DRY_SEVERITY_TONE = { error: "error", warning: "stale", info: "plain" };
function DryRunCard({ api, workflowId }) {
  const t = useT();
  const [state, setState] = useState12({ phase: "idle" });
  const asked = useRef5(workflowId);
  useEffect8(() => {
    asked.current = workflowId;
    setState({ phase: "idle" });
  }, [workflowId]);
  if (workflowId === null) return null;
  const go = () => {
    const id = workflowId;
    setState({ phase: "loading" });
    api.dryRun(id).then(
      (data2) => {
        if (asked.current !== id) return;
        setState(data2.ok ? { phase: "done", data: data2 } : { phase: "failed", error: data2.error ?? "—" });
      },
      (error) => {
        if (asked.current !== id) return;
        setState({ phase: "failed", error: error instanceof Error ? error.message : String(error) });
      }
    );
  };
  const data = state.phase === "done" ? state.data : null;
  const title = (id) => data?.tasks.find((r) => r.node_id === id)?.title || id;
  const names = (ids) => ids.map(title).join(", ");
  const blocker = (code) => DRY_BLOCKERS.includes(code) ? t(`dry.blocker.${code}`) : t("dry.blocker.validator", { code });
  return /* @__PURE__ */ jsxs13(
    Card,
    {
      title: t("dry.title"),
      right: data ? /* @__PURE__ */ jsx13(Badge, { tone: data.start.possible ? "live" : "stale", children: data.start.possible ? t("dry.possible") : t("dry.blocked") }) : void 0,
      children: [
        data === null && /* @__PURE__ */ jsx13("div", { style: S.cardBody, children: t("dry.intro") }),
        state.phase === "failed" && /* @__PURE__ */ jsx13("div", { style: S.empty, children: t("dry.failed", { error: state.error }) }),
        data && /* @__PURE__ */ jsxs13(Fragment11, { children: [
          !data.start.possible && /* @__PURE__ */ jsx13("ul", { style: { ...S.gaps, ...S.cardBody, paddingLeft: "1.8rem" }, children: data.start.blocked_by.map((code) => /* @__PURE__ */ jsx13("li", { children: blocker(code) }, code)) }),
          /* @__PURE__ */ jsx13("div", { style: S.cardBody, children: t("dry.summary", {
            create: data.resources.would_create,
            skipped: data.resources.skipped_unassigned,
            steps: data.resources.sequential_steps,
            parallel: data.resources.max_parallel,
            attempts: data.resources.worst_case_attempts
          }) }),
          data.resources.held_by_limit > 0 && /* @__PURE__ */ jsx13("div", { style: S.cardBody, "data-dry-held": true, children: t("dry.held", {
            count: data.resources.held_by_limit,
            cap: data.resources.cards_at_once ?? "—",
            nodes: names(data.tasks.filter((r) => r.held_by_limit).map((r) => r.node_id))
          }) }),
          /* @__PURE__ */ jsxs13("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx13("div", { style: S.subhead, children: t("dry.wavesHead") }),
            /* @__PURE__ */ jsx13("ol", { style: { margin: "0.25rem 0 0", paddingLeft: "1.2rem" }, children: data.waves.map((w) => /* @__PURE__ */ jsxs13("li", { children: [
              names(w.node_ids),
              w.width > w.runs_at_once && /* @__PURE__ */ jsx13("span", { style: { color: C.textMuted }, children: t("dry.waveCapped", { width: w.width, atOnce: w.runs_at_once }) })
            ] }, w.wave)) }),
            data.critical_path.length > 1 && /* @__PURE__ */ jsx13("div", { style: { marginTop: "0.3rem", color: C.textSecondary }, children: t("dry.criticalPath", { path: data.critical_path.map(title).join(" → ") }) })
          ] }),
          /* @__PURE__ */ jsxs13("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx13("div", { style: S.subhead, children: t("dry.agentsHead") }),
            data.agents.length === 0 ? /* @__PURE__ */ jsx13("div", { style: { color: C.textMuted }, children: t("dry.noAgents") }) : /* @__PURE__ */ jsxs13("table", { style: { ...S.table, marginTop: "0.25rem" }, children: [
              /* @__PURE__ */ jsx13("thead", { children: /* @__PURE__ */ jsxs13("tr", { children: [
                /* @__PURE__ */ jsx13("th", { style: S.th, children: t("col.agent") }),
                /* @__PURE__ */ jsx13("th", { style: S.th, children: t("dry.col.tasks") }),
                /* @__PURE__ */ jsx13("th", { style: S.th, children: t("col.model") }),
                /* @__PURE__ */ jsx13("th", { style: S.th, children: t("dry.col.provider") }),
                /* @__PURE__ */ jsx13("th", { style: S.th, children: t("dry.col.known") })
              ] }) }),
              /* @__PURE__ */ jsx13("tbody", { children: data.agents.map((a) => /* @__PURE__ */ jsxs13("tr", { children: [
                /* @__PURE__ */ jsx13("td", { style: S.td, children: a.name }),
                /* @__PURE__ */ jsx13("td", { style: S.td, children: names(a.node_ids) }),
                /* @__PURE__ */ jsx13("td", { style: { ...S.td, ...S.mono }, children: a.model ?? "—" }),
                /* @__PURE__ */ jsx13("td", { style: S.td, children: a.provider ?? "—" }),
                /* @__PURE__ */ jsx13("td", { style: S.td, children: a.known === null ? t("value.unknown") : a.known ? t("value.yes") : t("value.no") })
              ] }, a.name)) })
            ] })
          ] }),
          /* @__PURE__ */ jsxs13("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx13("div", { style: S.subhead, children: t("dry.permissionsHead") }),
            /* @__PURE__ */ jsx13("div", { children: data.permissions.you.click_suffices ? t("dry.you.click", { mode: data.permissions.mode }) : t("dry.you.owed", { owed: data.permissions.you.still_owed_after_click.join(", ") || data.permissions.you.reason }) }),
            /* @__PURE__ */ jsx13("div", { children: data.permissions.agent.may_start_on_its_own ? t("dry.agent.may", { mode: data.permissions.mode }) : t("dry.agent.mayNot", { mode: data.permissions.mode }) })
          ] }),
          /* @__PURE__ */ jsxs13("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx13("div", { style: S.subhead, children: t("dry.bottlenecksHead") }),
            data.bottlenecks.length === 0 ? /* @__PURE__ */ jsx13("div", { style: { color: C.textMuted }, children: t("dry.noBottlenecks") }) : /* @__PURE__ */ jsx13("ul", { style: { margin: "0.25rem 0 0", paddingLeft: "1.2rem" }, children: data.bottlenecks.map((b, i) => /* @__PURE__ */ jsx13("li", { children: DRY_BOTTLENECKS.includes(b.kind) ? t(`dry.bottleneck.${b.kind}`, { nodes: names(b.node_ids), count: b.count ?? 0, of: b.of ?? 0, name: b.name ?? "—" }) : b.detail }, i)) })
          ] }),
          /* @__PURE__ */ jsxs13("div", { style: { ...S.cardBody, borderTop: LINE }, children: [
            /* @__PURE__ */ jsx13("div", { style: S.subhead, children: t("dry.risksHead") }),
            data.risks.length === 0 ? /* @__PURE__ */ jsx13("div", { style: { color: C.textMuted }, children: t("dry.noRisks") }) : /* @__PURE__ */ jsx13("ul", { style: { listStyle: "none", margin: "0.25rem 0 0", padding: 0, display: "grid", gap: "0.3rem" }, children: data.risks.map((r, i) => /* @__PURE__ */ jsxs13("li", { style: { display: "flex", gap: "0.45rem", alignItems: "baseline" }, children: [
              /* @__PURE__ */ jsx13(Badge, { tone: DRY_SEVERITY_TONE[r.severity], children: t(`dry.severity.${r.severity}`) }),
              /* @__PURE__ */ jsx13("span", { children: DRY_RISKS.includes(r.code) ? t(`dry.risk.${r.code}`, { nodes: names(r.node_ids), mode: data.permissions.mode }) : `${r.code}: ${r.message}` })
            ] }, i)) })
          ] }),
          /* @__PURE__ */ jsxs13("div", { style: { ...S.cardBody, borderTop: LINE, color: C.textMuted }, children: [
            t("dry.spend"),
            data.resources.declared_budget_usd !== null && /* @__PURE__ */ jsxs13(Fragment11, { children: [
              " ",
              t("dry.budget", { usd: data.resources.declared_budget_usd })
            ] })
          ] }),
          /* @__PURE__ */ jsx13(Gaps, { gaps: data.honesty.gaps })
        ] }),
        /* @__PURE__ */ jsxs13("div", { style: { ...S.cardBody, borderTop: LINE, display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }, children: [
          /* @__PURE__ */ jsx13(Button12, { variant: "outline", size: "sm", type: "button", disabled: state.phase === "loading", onClick: go, children: state.phase === "loading" ? t("dry.loading") : data ? t("dry.rerun") : t("dry.run") }),
          /* @__PURE__ */ jsx13("span", { style: { color: C.textMuted, fontSize: 12 }, children: t("dry.noWrites") })
        ] })
      ]
    }
  );
}
function PlanList({ rows, times, selectedId, onSelectNode, fill }) {
  const t = useT();
  const counts = stateCounts(rows);
  const cell = { padding: "0.35rem 0.5rem", borderTop: LINE, textAlign: "left", verticalAlign: "top" };
  return /* @__PURE__ */ jsxs13("div", { "data-plan-list": true, style: fill ? { flex: "1 1 auto", minHeight: 0, overflow: "auto" } : { overflowX: "auto" }, children: [
    /* @__PURE__ */ jsx13("div", { style: { color: C.textMuted, fontSize: 12, marginBottom: "0.4rem" }, title: t("view.timesBasis"), children: Object.entries(counts).map(([state, n]) => t("view.count", { n, state: state === "not started" ? t("view.notStarted") : state })).join(" · ") || t("view.noWork") }),
    /* @__PURE__ */ jsxs13("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: 13 }, children: [
      /* @__PURE__ */ jsx13("thead", { children: /* @__PURE__ */ jsxs13("tr", { style: { color: C.textMuted, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.04em" }, children: [
        /* @__PURE__ */ jsx13("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.step") }),
        /* @__PURE__ */ jsx13("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.kind") }),
        /* @__PURE__ */ jsx13("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.bot") }),
        /* @__PURE__ */ jsx13("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.state") }),
        /* @__PURE__ */ jsx13("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.card") }),
        /* @__PURE__ */ jsx13("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.started") }),
        /* @__PURE__ */ jsx13("th", { style: { ...cell, borderTop: "none" }, children: t("view.col.duration") })
      ] }) }),
      /* @__PURE__ */ jsx13("tbody", { children: rows.map((row) => /* @__PURE__ */ jsxs13(
        "tr",
        {
          "data-row": row.id,
          "aria-selected": row.id === selectedId,
          tabIndex: 0,
          onClick: () => onSelectNode(row.id),
          onKeyDown: (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectNode(row.id);
            }
          },
          style: { cursor: "pointer", background: row.id === selectedId ? C.subtle : void 0, color: row.control ? C.textMuted : void 0 },
          children: [
            /* @__PURE__ */ jsxs13("td", { style: cell, children: [
              /* @__PURE__ */ jsx13("span", { style: { fontWeight: row.control ? 400 : 600 }, children: row.title }),
              /* @__PURE__ */ jsxs13("span", { style: { ...S.mono, fontSize: 11, color: C.textMuted }, children: [
                " · ",
                row.id
              ] })
            ] }),
            /* @__PURE__ */ jsx13("td", { style: { ...cell, ...S.mono, fontSize: 12 }, children: row.type }),
            /* @__PURE__ */ jsx13("td", { style: cell, children: row.control ? "—" : row.assignee ?? t("view.unassigned") }),
            /* @__PURE__ */ jsx13("td", { style: cell, children: row.control ? "—" : /* @__PURE__ */ jsxs13("span", { style: { display: "inline-flex", alignItems: "center", gap: "0.35rem" }, children: [
              /* @__PURE__ */ jsx13("span", { "aria-hidden": true, style: { width: 8, height: 8, borderRadius: 4, background: stateColor(row.state), display: "inline-block" } }),
              row.state ?? t("view.notStarted")
            ] }) }),
            /* @__PURE__ */ jsx13("td", { style: { ...cell, ...S.mono, fontSize: 12 }, children: row.card ?? "—" }),
            /* @__PURE__ */ jsx13("td", { style: { ...cell, fontSize: 12 }, title: times?.[row.id]?.started ?? void 0, children: times?.[row.id]?.started ? new Date(times[row.id].started).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—" }),
            /* @__PURE__ */ jsx13("td", { style: { ...cell, fontSize: 12 }, children: times?.[row.id]?.finished ? formatDuration(times[row.id].seconds) : times?.[row.id] && row.state === "running" ? t("view.stillRunning") : "—" })
          ]
        },
        row.id
      )) })
    ] })
  ] });
}
async function readPlanLog(api, workflowId) {
  const out = [];
  let after = 0;
  for (; ; ) {
    const page = await api.events({ workflowId, after, limit: 500 });
    out.push(...page.events.map((e) => ({
      id: e.id,
      ts: e.ts,
      type: e.type,
      node_id: e.node_id,
      kanban_task_id: e.kanban_task_id,
      payload: e.payload
    })));
    if (!page.has_more || page.events.length === 0 || out.length >= REPLAY_MAX) return out;
    after = page.next_cursor;
  }
}
function RevisionsPanel({ api, workflowId, head, onClose }) {
  const t = useT();
  const [read] = useResource(() => api.revisions(workflowId), [workflowId, head], [workflowId]);
  const rows = read.data?.revisions ?? [];
  const names = (list) => list.map((n) => n.title || n.id).join(", ");
  return /* @__PURE__ */ jsxs13("div", { "data-revisions": true, style: { ...S.cardBody, borderBottom: LINE, maxHeight: 280, overflowY: "auto", flex: "0 0 auto" }, children: [
    /* @__PURE__ */ jsxs13("div", { style: { display: "flex", alignItems: "baseline", gap: "0.5rem", marginBottom: "0.3rem" }, children: [
      /* @__PURE__ */ jsx13("strong", { style: { flex: 1 }, children: t("revisions.title", { total: read.data?.total ?? "…" }) }),
      /* @__PURE__ */ jsx13(Button12, { variant: "ghost", size: "xs", type: "button", onClick: onClose, children: t("project.importClose") })
    ] }),
    read.data === null && /* @__PURE__ */ jsx13(ReadState, { read, label: t("revisions.title", { total: "…" }) }),
    rows.map((r) => {
      const c = r.change;
      const parts2 = [
        c.added.length > 0 ? t("revisions.added", { count: c.added.length, names: names(c.added) }) : "",
        c.removed.length > 0 ? t("revisions.removed", { count: c.removed.length, names: names(c.removed) }) : "",
        ...c.changed.map((n) => t("revisions.changed", { name: n.title || n.id, fields: n.fields.join(", ") })),
        c.edges_added + c.edges_removed > 0 ? t("revisions.edges", { added: c.edges_added, removed: c.edges_removed }) : ""
      ].filter(Boolean);
      return /* @__PURE__ */ jsxs13("div", { "data-revision": r.revision, style: { padding: "0.35rem 0", borderTop: LINE }, children: [
        /* @__PURE__ */ jsxs13("div", { style: { display: "flex", gap: "0.5rem", alignItems: "baseline", flexWrap: "wrap" }, children: [
          /* @__PURE__ */ jsx13(Badge, { tone: r.revision === head ? "accent" : "plain", children: t("revisions.rev", { n: r.revision }) }),
          /* @__PURE__ */ jsxs13("span", { style: { ...S.mono, fontSize: 11, color: C.textMuted }, children: [
            r.created_at.slice(0, 16).replace("T", " "),
            " · ",
            r.created_by,
            " · ",
            r.nodes,
            " ",
            t("revisions.nodes")
          ] })
        ] }),
        r.reason && /* @__PURE__ */ jsx13("div", { style: { marginTop: "0.15rem", whiteSpace: "pre-wrap" }, children: r.reason }),
        /* @__PURE__ */ jsx13("div", { style: { color: C.textMuted, fontSize: 12, marginTop: "0.1rem" }, children: r.revision === rows[rows.length - 1]?.revision && rows.length === (read.data?.total ?? 0) ? t("revisions.first") : parts2.length > 0 ? parts2.join(" · ") : t("revisions.same") }),
        r.impact.length > 0 && /* @__PURE__ */ jsx13("div", { style: { color: C.yellow, fontSize: 12, marginTop: "0.1rem" }, children: t("revisions.impact", { list: r.impact.map((i) => `${i.node_id} → ${i.task_id}`).join(", ") }) })
      ] }, r.revision);
    })
  ] });
}
function CanvasCard({
  api,
  status,
  workflowId,
  detail,
  reloadDetail,
  report,
  reloadReport,
  nodeId,
  onSelectNode,
  direction = "down",
  onDirection
}) {
  const t = useT();
  const expert = useExpert();
  const lifecycle = status.data?.workflows.find((w) => w.workflow_id === workflowId)?.lifecycle ?? null;
  const canvasRoot = workflowId ? {
    title: acting().profile || t("canvas.root.unknown"),
    subtitle: t("canvas.root.subtitle", { state: lifecycle ? t(`lifecycle.${lifecycle.state}`) : "—" }),
    tone: lifecycle?.state === "running" ? "live" : lifecycle?.state === "failed" ? "error" : lifecycle?.state === "blocked" || lifecycle?.state === "waiting" ? "stale" : "plain",
    live: lifecycle?.state === "running"
  } : null;
  const workflows = status.data?.workflows ?? [];
  const current = workflows.find((w) => w.workflow_id === workflowId) ?? null;
  const runningSteps = useRunningSteps(api, detail.data?.verification?.items ?? [], detail.data?.board ?? null);
  const now = status.data?.kanban_now;
  const read = boardCounts(
    (current?.bindings ?? []).map((b) => b.kanban_task_id),
    now?.tasks,
    (now?.gaps.length ?? 0) > 0
  );
  const board = boardBadge(read, now !== void 0, t);
  const [zoom, setZoom] = useState12("fit");
  const [drawnScale, setDrawnScale] = useState12(1);
  const hasGraph = (detail.data?.head_graph?.nodes.length ?? 0) > 0;
  const inSlot = useContext2(FillSlot);
  const fsRef = useRef5(null);
  const [full, setFull] = useState12(false);
  const [fsError, setFsError] = useState12(null);
  useEffect8(() => {
    const changed = () => setFull(document.fullscreenElement !== null && document.fullscreenElement === fsRef.current);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  const canFullscreen = typeof document !== "undefined" && document.fullscreenEnabled === true;
  const fillMode = inSlot || full;
  const [showRevisions, setShowRevisions] = useState12(false);
  const headRevision = current?.head?.revision ?? 0;
  const [view, setView] = useState12("graph");
  const [replaying, setReplaying] = useState12(false);
  const [replayLog, setReplayLog] = useState12(null);
  const [step, setStep] = useState12(0);
  const [playing, setPlaying] = useState12(false);
  const cardToNode = useMemo4(
    () => Object.fromEntries((detail.data?.bindings ?? []).map((b) => [b.kanban_task_id, b.node_id])),
    [detail.data?.bindings]
  );
  const frames = useMemo4(() => replayLog ? replayFrames(replayLog.events, cardToNode) : [], [replayLog, cardToNode]);
  const times = useMemo4(() => boardTimes(detail.data?.verification?.items ?? []), [detail.data?.verification?.items]);
  useEffect8(() => {
    if (!replaying || workflowId === null) return void 0;
    let alive = true;
    setReplayLog(null);
    Promise.all([
      readPlanLog(api, workflowId),
      api.runs(workflowId).then(
        (r) => ({ runs: r.runs, gap: r.gaps[0] ?? null }),
        (error) => ({ runs: [], gap: error instanceof Error ? error.message : String(error) })
      )
    ]).then(([events, board2]) => {
      if (!alive) return;
      setReplayLog({ events: withBoardRuns(events, board2.runs), error: null, boardGap: board2.gap });
      setStep(Number.MAX_SAFE_INTEGER);
    }).catch((error) => {
      if (alive) setReplayLog({ events: [], error: error instanceof Error ? error.message : String(error), boardGap: null });
    });
    return () => {
      alive = false;
    };
  }, [replaying, workflowId, api]);
  const at = frames.length === 0 ? -1 : Math.min(step, frames.length - 1);
  const atFirst = at <= 0;
  const atLast = at >= frames.length - 1;
  useEffect8(() => {
    if (!playing) return void 0;
    if (atLast) {
      setPlaying(false);
      return void 0;
    }
    const timer = setTimeout(() => setStep(at + 1), 800);
    return () => clearTimeout(timer);
  }, [playing, at, atLast]);
  const replayProjection = replaying && replayLog && at >= 0 ? Object.entries(replayStates(replayLog.events, cardToNode, frames[at].id)).map(([node_id, derived_state]) => ({ node_id, derived_state })) : null;
  return /* @__PURE__ */ jsx13("div", { ref: fsRef, style: full ? { height: "100%", background: C.window, padding: "0.75rem", boxSizing: "border-box", display: "flex", flexDirection: "column" } : inSlot ? { height: "100%", minHeight: 0, display: "flex", flexDirection: "column" } : void 0, children: /* @__PURE__ */ jsx13(FillSlot.Provider, { value: fillMode, children: /* @__PURE__ */ jsxs13(
    Card,
    {
      flexBody: fillMode,
      title: t("graph.graph"),
      right: /* @__PURE__ */ jsxs13("span", { style: { display: "inline-flex", alignItems: "center", gap: "0.3rem", flexWrap: "wrap" }, children: [
        hasGraph && /* @__PURE__ */ jsxs13("span", { role: "group", "aria-label": t("view.group"), style: { display: "inline-flex", alignItems: "center", gap: "0.15rem" }, children: [
          /* @__PURE__ */ jsx13(
            Button12,
            {
              variant: view === "graph" ? "outline" : "ghost",
              size: "xs",
              type: "button",
              "aria-pressed": view === "graph",
              onClick: () => setView("graph"),
              children: t("view.graph")
            }
          ),
          /* @__PURE__ */ jsx13(
            Button12,
            {
              variant: view === "list" ? "outline" : "ghost",
              size: "xs",
              type: "button",
              "aria-pressed": view === "list",
              onClick: () => setView("list"),
              children: t("view.list")
            }
          )
        ] }),
        hasGraph && view === "graph" && onDirection && /* @__PURE__ */ jsx13(
          Button12,
          {
            variant: "ghost",
            size: "xs",
            type: "button",
            "aria-label": t(direction === "down" ? "direction.toRight" : "direction.toDown"),
            title: t(direction === "down" ? "direction.toRight" : "direction.toDown"),
            onClick: () => onDirection(direction === "down" ? "right" : "down"),
            children: t("direction.label", { arrow: direction === "down" ? "↓" : "→" })
          }
        ),
        hasGraph && view === "graph" && /* @__PURE__ */ jsxs13("span", { role: "group", "aria-label": t("zoom.group"), style: { display: "inline-flex", alignItems: "center", gap: "0.15rem" }, children: [
          /* @__PURE__ */ jsx13(
            Button12,
            {
              variant: "ghost",
              size: "xs",
              type: "button",
              "aria-label": t("zoom.out"),
              title: t("zoom.out"),
              onClick: () => setZoom(zoomStep(drawnScale, -1)),
              children: "−"
            }
          ),
          /* @__PURE__ */ jsxs13(
            Button12,
            {
              variant: zoom === "fit" ? "outline" : "ghost",
              size: "xs",
              type: "button",
              title: t("zoom.fitHint"),
              "aria-pressed": zoom === "fit",
              onClick: () => setZoom("fit"),
              children: [
                t("zoom.fit"),
                " · ",
                Math.round(drawnScale * 100),
                " %"
              ]
            }
          ),
          /* @__PURE__ */ jsx13(
            Button12,
            {
              variant: "ghost",
              size: "xs",
              type: "button",
              "aria-label": t("zoom.in"),
              title: t("zoom.in"),
              onClick: () => setZoom(zoomStep(drawnScale, 1)),
              children: "+"
            }
          ),
          /* @__PURE__ */ jsx13(
            Button12,
            {
              variant: full ? "outline" : "ghost",
              size: "xs",
              type: "button",
              disabled: !canFullscreen,
              "aria-pressed": full,
              title: canFullscreen ? t(full ? "zoom.fullscreenExitHint" : "zoom.fullscreenHint") : t("zoom.fullscreenUnavailable"),
              onClick: () => {
                setFsError(null);
                const done = full ? document.exitFullscreen() : fsRef.current?.requestFullscreen();
                void done?.catch((error) => setFsError(error instanceof Error ? error.message : String(error)));
              },
              children: t(full ? "zoom.fullscreenExit" : "zoom.fullscreen")
            }
          ),
          /* @__PURE__ */ jsx13(
            Button12,
            {
              variant: replaying ? "outline" : "ghost",
              size: "xs",
              type: "button",
              "aria-pressed": replaying,
              title: t("replay.hint"),
              onClick: () => {
                setPlaying(false);
                setReplaying(!replaying);
              },
              children: t(replaying ? "replay.stop" : "replay.start")
            }
          )
        ] }),
        /* @__PURE__ */ jsx13(Badge, { tone: board.tone, children: board.text }),
        " ",
        workflowId !== null && headRevision > 0 ? /* @__PURE__ */ jsx13(
          Button12,
          {
            variant: showRevisions ? "outline" : "ghost",
            size: "xs",
            type: "button",
            "aria-expanded": showRevisions,
            title: t("revisions.hint"),
            onClick: () => setShowRevisions(!showRevisions),
            children: t("revisions.button", { n: headRevision })
          }
        ) : /* @__PURE__ */ jsxs13(Badge, { tone: "plain", children: [
          "rev ",
          headRevision
        ] })
      ] }),
      children: [
        fsError && /* @__PURE__ */ jsx13("div", { style: S.empty, children: t("zoom.fullscreenFailed", { error: fsError }) }),
        replaying && /* @__PURE__ */ jsx13("div", { "data-replay": true, style: { ...S.cardBody, borderBottom: LINE, flex: "0 0 auto" }, children: replayLog === null ? /* @__PURE__ */ jsx13("div", { style: S.empty, children: t("replay.loading") }) : replayLog.error ? /* @__PURE__ */ jsx13("div", { style: S.empty, children: t("replay.failed", { error: replayLog.error }) }) : frames.length === 0 ? /* @__PURE__ */ jsx13("div", { style: S.empty, children: t("replay.empty") }) : /* @__PURE__ */ jsxs13(Fragment11, { children: [
          /* @__PURE__ */ jsxs13("div", { style: { display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }, children: [
            /* @__PURE__ */ jsx13(
              Button12,
              {
                variant: "ghost",
                size: "xs",
                type: "button",
                "aria-label": t("replay.back"),
                disabled: atFirst,
                onClick: () => {
                  setPlaying(false);
                  setStep(Math.max(0, at - 1));
                },
                children: "◀"
              }
            ),
            /* @__PURE__ */ jsx13(
              Button12,
              {
                variant: "outline",
                size: "xs",
                type: "button",
                onClick: () => {
                  if (!playing && atLast) setStep(0);
                  setPlaying(!playing);
                },
                children: t(playing ? "replay.pause" : "replay.play")
              }
            ),
            /* @__PURE__ */ jsx13(
              Button12,
              {
                variant: "ghost",
                size: "xs",
                type: "button",
                "aria-label": t("replay.forward"),
                disabled: atLast,
                onClick: () => {
                  setPlaying(false);
                  setStep(Math.min(frames.length - 1, at + 1));
                },
                children: "▶"
              }
            ),
            /* @__PURE__ */ jsx13(
              "input",
              {
                type: "range",
                className: "desktop-input-chrome",
                "aria-label": t("replay.scrubber"),
                min: 0,
                max: frames.length - 1,
                value: at,
                style: { flex: "1 1 12rem", minWidth: 120 },
                onChange: (e) => {
                  setPlaying(false);
                  setStep(Number(e.target.value));
                }
              }
            )
          ] }),
          /* @__PURE__ */ jsx13("div", { "data-replay-step": true, style: { ...S.mono, fontSize: 12, marginTop: "0.3rem" }, children: t("replay.step", {
            n: at + 1,
            of: frames.length,
            time: localTime(frames[at].ts),
            type: frames[at].type,
            node: frames[at].node,
            state: frames[at].state
          }) }),
          /* @__PURE__ */ jsx13("div", { style: { color: C.textMuted, fontSize: 12, marginTop: "0.15rem" }, children: t("replay.note") }),
          replayLog.boardGap && /* @__PURE__ */ jsx13("div", { style: { color: C.yellow, fontSize: 12, marginTop: "0.15rem" }, children: t("replay.boardGap", { gap: replayLog.boardGap }) })
        ] }) }),
        showRevisions && workflowId !== null && /* @__PURE__ */ jsx13(RevisionsPanel, { api, workflowId, head: headRevision, onClose: () => setShowRevisions(false) }),
        /* @__PURE__ */ jsx13("div", { style: fillMode ? { ...S.cardBody, padding: "1rem", flex: "1 1 auto", minHeight: 240, display: "flex", flexDirection: "column" } : { ...S.cardBody, overflowX: "auto", padding: "1rem" }, children: view === "list" && hasGraph ? /* @__PURE__ */ jsx13(PlanList, { rows: planRows2(
          detail.data.head_graph,
          replayProjection ?? (detail.data?.projection ?? []),
          detail.data?.bindings ?? []
        ), times: replaying ? null : times, selectedId: nodeId, onSelectNode, fill: fillMode }) : /* @__PURE__ */ jsx13(
          GraphCanvas,
          {
            fill: fillMode,
            direction,
            root: replayProjection ? null : canvasRoot,
            graph: toCanvasGraph(detail.data?.head_graph ?? null),
            projection: replayProjection ?? toCanvasProjection(detail.data?.projection ?? []),
            activity: replayProjection ? {} : nodeActivity(detail.data?.verification?.items ?? [], t, runningSteps),
            zoom,
            onScale: setDrawnScale,
            selectedId: nodeId,
            onSelectNode,
            t,
            emptyReason: workflowId === null ? t("graph.noWorkflow") : detail.error ? t("graph.notReadable", { error: detail.error }) : t("graph.noNodes")
          }
        ) }),
        expert && detail.data && /* @__PURE__ */ jsx13("div", { style: { ...S.cardBody, borderTop: LINE, color: C.textMuted, fontSize: 12 }, children: t("canvas.meta", {
          board: detail.data.board ?? t("value.notBound"),
          bindings: detail.data.bindings.length,
          hash: (detail.data.head_content_hash ?? "—").slice(0, 12)
        }) }),
        report.data && (report.data.errors?.length ?? 0) + (report.data.warnings?.length ?? 0) > 0 && /* @__PURE__ */ jsxs13("div", { style: S.cardBody, children: [
          /* @__PURE__ */ jsx13("div", { style: S.subhead, children: t("graph.validationHead") }),
          /* @__PURE__ */ jsx13(Findings, { findings: [...report.data.errors ?? [], ...report.data.warnings ?? []] })
        ] }),
        workflowId !== null && /* @__PURE__ */ jsx13(ReadState, { read: detail, label: t("readState.workflowDetail") }),
        /* @__PURE__ */ jsx13(Gaps, { gaps: detail.data?.projection.length === 0 ? [t("graph.gapNoProjection")] : [] }),
        expert && /* @__PURE__ */ jsx13("div", { style: { ...S.cardBody, borderTop: LINE }, children: /* @__PURE__ */ jsx13(
          Button12,
          {
            variant: "outline",
            size: "sm",
            type: "button",
            disabled: workflowId === null,
            title: workflowId === null ? t("action.needsWorkflow") : void 0,
            onClick: () => {
              reloadDetail();
              reloadReport();
            },
            children: t("graph.rereadRevision")
          }
        ) })
      ]
    }
  ) }) });
}
function ActivityCard({ log, nodeId }) {
  const t = useT();
  const [onlySelected, setOnlySelected] = useState12(false);
  const shown = [...log.events].filter((e) => !onlySelected || nodeId === null || e.node_id === nodeId).reverse();
  return /* @__PURE__ */ jsxs13(
    Card,
    {
      title: t("panel.activity"),
      right: /* @__PURE__ */ jsxs13("span", { style: { display: "inline-flex", gap: "0.35rem", alignItems: "center" }, children: [
        /* @__PURE__ */ jsx13(Badge, { tone: log.tone, children: log.detail }),
        /* @__PURE__ */ jsx13(
          Button12,
          {
            type: "button",
            variant: "ghost",
            size: "xs",
            onClick: () => log.setPaused(!log.paused),
            title: log.paused ? t("log.resumeHint") : t("log.pauseHint"),
            children: log.paused ? t("log.resume") : t("log.pause")
          }
        )
      ] }),
      children: [
        /* @__PURE__ */ jsx13("div", { style: { ...S.cardBody, paddingBottom: 0 }, children: /* @__PURE__ */ jsx13(
          SegmentedControl4,
          {
            options: [{ id: "all", label: t("activity.all") }, { id: "node", label: t("activity.selected") }],
            value: onlySelected ? "node" : "all",
            onChange: (id) => setOnlySelected(id === "node"),
            sizing: "content"
          }
        ) }),
        shown.length === 0 ? /* @__PURE__ */ jsx13("div", { style: S.empty, children: t("log.empty", { cursor: log.cursor }) }) : /* @__PURE__ */ jsx13("div", { style: { maxHeight: 360, overflowY: "auto" }, children: shown.map((e) => /* @__PURE__ */ jsxs13("div", { style: { padding: "0.35rem 0.65rem", borderTop: LINE }, children: [
          /* @__PURE__ */ jsxs13("div", { style: { display: "flex", justifyContent: "space-between", gap: "0.5rem" }, children: [
            /* @__PURE__ */ jsx13("span", { style: { ...S.mono, fontSize: 12 }, children: e.type }),
            /* @__PURE__ */ jsxs13("span", { style: { ...S.mono, fontSize: 11, color: C.textMuted }, children: [
              "#",
              e.id
            ] })
          ] }),
          /* @__PURE__ */ jsxs13("div", { style: { fontSize: 12, color: C.textMuted }, children: [
            [e.node_id, e.kanban_task_id].filter(Boolean).join(" · ") || "—",
            " · ",
            e.source,
            " ·",
            " ",
            /* @__PURE__ */ jsx13("span", { style: S.mono, children: e.ts.replace("T", " ").replace("+00:00", "Z") })
          ] })
        ] }, e.id)) }),
        /* @__PURE__ */ jsx13("div", { style: { ...S.cardBody, borderTop: LINE, color: C.textMuted, fontSize: 12 }, children: t("log.window", { shown: log.events.length, window: LOG_WINDOW }) })
      ]
    }
  );
}

// src/app/studio.tsx
import { Fragment as Fragment12, jsx as jsx14, jsxs as jsxs14 } from "react/jsx-runtime";
var TABS = ["graph", "projects", "board", "agents", "sessions", "attention", "settings"];
var SIMPLE_TABS = ["graph", "projects", "agents", "attention", "settings"];
function OrchestratorPage({ ctx }) {
  useValue2(host8.state.focusedSessionOwner ?? host8.state.profile);
  useValue2(host8.state.profile);
  useSyncExternalStore4(orchestratorChoice.subscribe, orchestratorChoice.get);
  const where = acting();
  return /* @__PURE__ */ jsx14(
    OrchestratorForProfile,
    {
      ctx,
      profile: where.profile,
      chosen: where.chosen
    },
    `${where.chosen ? "chosen" : "focus"}::${where.connectionId ?? ""}::${where.profile}`
  );
}
function ColumnSplitter({ side, width, onWidth, onDone, onReset, label }) {
  const [active, setActive] = useState13(false);
  const [near, setNear] = useState13(false);
  const sign = side === "left" ? 1 : -1;
  return /* @__PURE__ */ jsx14(
    "div",
    {
      role: "separator",
      "aria-orientation": "vertical",
      "aria-label": label,
      "aria-valuenow": Math.round(width()),
      tabIndex: 0,
      title: label,
      "data-splitter": side,
      onPointerDown: (event) => {
        event.preventDefault();
        const startX = event.clientX;
        const startWidth = width();
        const target = event.currentTarget;
        target.setPointerCapture(event.pointerId);
        setActive(true);
        const move = (e) => onWidth(startWidth + sign * (e.clientX - startX));
        const up = () => {
          target.removeEventListener("pointermove", move);
          target.removeEventListener("pointerup", up);
          target.removeEventListener("pointercancel", up);
          setActive(false);
          onDone();
        };
        target.addEventListener("pointermove", move);
        target.addEventListener("pointerup", up);
        target.addEventListener("pointercancel", up);
      },
      onDoubleClick: onReset,
      onPointerEnter: () => setNear(true),
      onPointerLeave: () => setNear(false),
      onFocus: () => setNear(true),
      onBlur: () => setNear(false),
      onKeyDown: (event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          onWidth(width() + sign * (event.key === "ArrowRight" ? 16 : -16));
          onDone();
        } else if (event.key === "Enter") {
          event.preventDefault();
          onReset();
        }
      },
      style: {
        position: "absolute",
        top: 0,
        bottom: 0,
        width: 10,
        zIndex: 2,
        cursor: "col-resize",
        touchAction: "none",
        [side === "left" ? "right" : "left"]: -12,
        display: "flex",
        justifyContent: "center",
        outline: "none"
      },
      children: /* @__PURE__ */ jsx14("div", { style: {
        width: 2,
        height: "100%",
        borderRadius: 1,
        background: active ? C.primary : near ? C.strokeStrong : "transparent",
        transition: "background 120ms"
      } })
    }
  );
}
function EmergencyPanel({ api, counts, onDone, onClose }) {
  const t = useT();
  const mutation = useMutation();
  const busy = mutation.outcome.phase === "running";
  const run = (paused) => {
    void mutation.run(() => api.mutate.pauseAll({ paused }), `${VERB.pauseAll} ${paused}`).then(onDone);
  };
  return /* @__PURE__ */ jsxs14("div", { "data-emergency-panel": true, style: { ...S.card, marginTop: "0.75rem" }, children: [
    /* @__PURE__ */ jsx14("div", { style: S.cardHead, children: t("emergency.title") }),
    /* @__PURE__ */ jsx14("div", { style: S.cardBody, children: mutation.outcome.phase === "settled" ? /* @__PURE__ */ jsx14(MutationOutcomeView, { outcome: mutation.outcome, onDismiss: () => {
      mutation.reset();
      onClose();
    } }) : /* @__PURE__ */ jsxs14(Fragment12, { children: [
      /* @__PURE__ */ jsx14("p", { style: { margin: "0 0 0.4rem" }, children: t("emergency.scope") }),
      counts.open > 0 && /* @__PURE__ */ jsx14(
        ConfirmControl,
        {
          disabled: null,
          busy,
          destructive: true,
          openNow: true,
          onCancel: onClose,
          buttonLabel: t("emergency.do.stop"),
          onClick: () => run(true),
          children: t("emergency.ack.stop", { count: counts.open })
        }
      ),
      counts.held_by_stop > 0 && /* @__PURE__ */ jsx14("div", { style: { marginTop: counts.open > 0 ? "0.6rem" : 0 }, children: /* @__PURE__ */ jsx14(
        ConfirmControl,
        {
          disabled: null,
          busy,
          openNow: counts.open === 0,
          onCancel: onClose,
          buttonLabel: t("emergency.do.resume"),
          onClick: () => run(false),
          children: t("emergency.ack.resume", { count: counts.held_by_stop })
        }
      ) }),
      /* @__PURE__ */ jsx14("div", { style: { marginTop: "0.4rem" }, children: /* @__PURE__ */ jsx14(Button13, { variant: "ghost", size: "sm", type: "button", onClick: onClose, children: t("project.importClose") }) })
    ] }) })
  ] });
}
var LIFECYCLE_TONE = {
  running: "live",
  completed: "live",
  reviewing: "stale",
  waiting: "stale",
  blocked: "stale",
  paused: "stale",
  failed: "error",
  abandoned: "plain",
  draft: "plain",
  validated: "plain"
};
var STUDIO_GRID = {
  three: {
    gridTemplateColumns: "minmax(280px, 340px) minmax(420px, 1fr) minmax(260px, 330px)",
    gridTemplateAreas: '"left canvas right"'
  },
  "canvas-first": { gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gridTemplateAreas: '"canvas canvas" "left right"' },
  stacked: { gridTemplateColumns: "minmax(0, 1fr)", gridTemplateAreas: '"canvas" "left" "right"' }
};
function OrchestratorForProfile({ ctx, profile, chosen }) {
  const api = useMemo5(() => makeApi(ctx), [ctx]);
  const t = useT();
  const viewport = useValue2(host8.state.viewport);
  const [status, reloadStatus] = useResource(() => api.status(), []);
  const [health, reloadHealth] = useResource(() => api.health(), []);
  const [workflowId, setWorkflowId] = useState13(null);
  const [emergencyOpen, setEmergencyOpen] = useState13(false);
  const [emergencyKey, setEmergencyKey] = useState13(0);
  const [node, setNode] = useState13(null);
  const [tab, setTab] = useState13("graph");
  const [beat, setBeat] = useState13(0);
  const [pageRef, pageWidth] = useElementWidth();
  const [roomRef, room] = useRoomBelow(560, 36);
  const [openAction, setOpenAction] = useState13(null);
  const [view, setView] = useState13(() => ctx.storage?.get(VIEW_KEY, "simple") === "expert" ? "expert" : "simple");
  const expert = view === "expert";
  const chooseView = (next) => {
    setView(next);
    ctx.storage?.set(VIEW_KEY, next);
    if (next === "simple") {
      setTab((now) => SIMPLE_TABS.includes(now) ? now : "graph");
      setOpenAction((now) => now === "dry" || now === "new" || now === "template" ? null : now);
    }
  };
  const log = useEventLog(api, workflowId);
  const seenCursor = useRef6(log.cursor);
  useEffect9(() => {
    if (log.cursor === seenCursor.current) return;
    seenCursor.current = log.cursor;
    reloadStatus();
  }, [log.cursor, reloadStatus]);
  const [direction, setDirection] = useState13(() => ctx.storage?.get(DIRECTION_KEY, "down") === "right" ? "right" : "down");
  const turn = (next) => {
    setDirection(next);
    ctx.storage?.set(DIRECTION_KEY, next);
  };
  const [createAsk, setCreateAsk] = useState13(0);
  const goNewProject = () => {
    setTab("projects");
    setCreateAsk((n) => n + 1);
  };
  useEffect9(() => {
    if (takeStartFlow(ctx.storage, profile)) goNewProject();
  }, [profile, chosen]);
  const allWorkflows = status.data?.workflows ?? [];
  const { shown: workflows, withoutProject } = shownWorkflows(allWorkflows, expert);
  const effectiveId = (workflowId !== null && workflows.some((w) => w.workflow_id === workflowId) ? workflowId : null) ?? workflows[0]?.workflow_id ?? null;
  const effectiveNode = node !== null && node.workflowId === effectiveId ? node.id : null;
  const selectNode = (id) => {
    if (effectiveId !== null) setNode({ workflowId: effectiveId, id });
  };
  const serving = health.data?.plugin_version ?? null;
  const mismatch = serving !== null && serving !== LOCAL_PLUGIN_VERSION;
  const skew = versionSkew(LOCAL_PLUGIN_VERSION, serving);
  const selectedWorkflow = workflows.find((w) => w.workflow_id === effectiveId) ?? null;
  const waitingOnYou = (selectedWorkflow?.attention?.open ?? 0) + (selectedWorkflow?.attention?.questions ?? 0);
  const [pauseScopeRead] = useResource(() => api.attention({ state: "open", limit: 1 }), []);
  const pausedMeans = pauseScopeRead.data?.controls.paused_means ?? PAUSE_SCOPE_FALLBACK;
  const [detail, reloadDetail] = useResource(
    () => effectiveId ? api.detail(effectiveId) : Promise.reject(new Error("no workflow selected")),
    [effectiveId, log.cursor, beat],
    [effectiveId]
  );
  const [report, reloadReport] = useResource(
    () => effectiveId ? api.validate(effectiveId) : Promise.resolve({ ok: true }),
    [effectiveId, log.cursor],
    [effectiveId]
  );
  const cardsOut = (selectedWorkflow?.bindings.length ?? 0) > 0 && selectedWorkflow?.progress?.all_done !== true;
  useEffect9(() => {
    if (!cardsOut || tab !== "graph") return void 0;
    const timer = setInterval(() => {
      setBeat((b) => b + 1);
      reloadStatus();
    }, BOARD_POLL_MS);
    return () => clearInterval(timer);
  }, [cardsOut, tab, reloadStatus]);
  const notHere = isNotInstalledHere(health.error);
  const openChoice = () => {
    window.location.hash = pluginSettingsHref(PLUGIN_ID);
  };
  const profileBadge = chosen ? /* @__PURE__ */ jsx14("span", { title: t("scope.orchestratorHint"), children: /* @__PURE__ */ jsx14(Badge, { tone: "plain", children: t("scope.orchestrator", { profile }) }) }) : /* @__PURE__ */ jsxs14("span", { style: { display: "inline-flex", alignItems: "center", gap: "0.3rem" }, children: [
    /* @__PURE__ */ jsx14("span", { title: t("scope.profileHint"), children: /* @__PURE__ */ jsx14(Badge, { tone: "stale", children: t("scope.follows", { profile }) }) }),
    /* @__PURE__ */ jsx14(Button13, { variant: "ghost", size: "sm", type: "button", onClick: openChoice, children: t("choice.open") })
  ] });
  const gridEl = useRef6(null);
  const leftEl = useRef6(null);
  const rightEl = useRef6(null);
  const [sides, setSides] = useState13(() => readSides(ctx.storage?.get(SIDES_KEY, null)));
  const sidesNow = useRef6(sides);
  sidesNow.current = sides;
  const resize = (change) => {
    const base = sidesNow.current ?? {
      left: leftEl.current?.getBoundingClientRect().width ?? 320,
      right: rightEl.current?.getBoundingClientRect().width ?? 300
    };
    const next = clampSides(gridEl.current?.getBoundingClientRect().width ?? 0, { ...base, ...change });
    sidesNow.current = next;
    setSides(next);
  };
  const keepSides = () => {
    if (sidesNow.current) ctx.storage?.set(SIDES_KEY, sidesNow.current);
  };
  const resetSides = () => {
    sidesNow.current = null;
    setSides(null);
    ctx.storage?.remove(SIDES_KEY);
  };
  if (notHere) {
    return /* @__PURE__ */ jsxs14("div", { style: S.page, children: [
      /* @__PURE__ */ jsxs14("div", { style: S.head, children: [
        /* @__PURE__ */ jsx14("span", { style: S.title, children: t("pane.title") }),
        /* @__PURE__ */ jsxs14("span", { style: S.version, children: [
          LOCAL_PLUGIN_ID,
          " · pane v",
          LOCAL_PLUGIN_VERSION
        ] }),
        profileBadge,
        /* @__PURE__ */ jsx14(Badge, { tone: "error", children: t("badge.backend.notHere") }),
        /* @__PURE__ */ jsx14(Button13, { variant: "outline", size: "sm", type: "button", onClick: () => {
          reloadStatus();
          reloadHealth();
        }, children: t("pane.reload") })
      ] }),
      /* @__PURE__ */ jsx14(NotSetUpHere, { profile, chosen, onChoose: openChoice })
    ] });
  }
  const graph = detail.data?.head_graph ?? null;
  const projection = detail.data?.projection ?? [];
  const columns = studioColumns(pageWidth > 0 ? pageWidth : 1600);
  const title = selectedWorkflow ? selectedWorkflow.title ?? selectedWorkflow.key ?? selectedWorkflow.workflow_id : t("pane.title");
  const toggle = (action) => setOpenAction((now) => now === action ? null : action);
  const paused = selectedWorkflow?.status === "paused";
  const finished = selectedWorkflow?.status === "completed" || selectedWorkflow?.status === "abandoned";
  const emergency = status.data?.emergency ?? null;
  const readyToComplete = !!selectedWorkflow && (selectedWorkflow.bindings.length ?? 0) > 0 && selectedWorkflow.progress?.all_done === true && !["completed", "abandoned", "draft"].includes(String(selectedWorkflow.status ?? ""));
  const pauseAction = paused ? "resume" : "pause";
  const noWorkflow = selectedWorkflow === null;
  return /* @__PURE__ */ jsx14(ExpertView.Provider, { value: expert, children: /* @__PURE__ */ jsxs14("div", { ref: pageRef, style: S.page, children: [
    /* @__PURE__ */ jsxs14("div", { style: {
      ...S.head,
      justifyContent: "space-between",
      paddingRight: "calc(var(--titlebar-tools-right, 0.75rem) + var(--titlebar-tools-width, 0px) + 0.75rem)"
    }, children: [
      /* @__PURE__ */ jsxs14("span", { style: { display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: 12, color: C.textMuted }, children: [
        t("studio.root"),
        " ",
        /* @__PURE__ */ jsx14("span", { "aria-hidden": true, children: "›" }),
        workflows.length === 0 ? /* @__PURE__ */ jsx14("span", { children: t("studio.noWorkflows") }) : /* @__PURE__ */ jsx14(
          Pick,
          {
            label: t("studio.pickWorkflow"),
            value: effectiveId ?? "",
            placeholder: t("option.select"),
            width: "clamp(12rem, 30vw, 22rem)",
            options: workflows.map((w) => {
              const plan = w.title ?? w.key ?? w.workflow_id;
              return {
                value: w.workflow_id,
                // The project first, as the head reads ("Project · plan"); the state in the open list only.
                label: w.project && w.project.name.trim() !== plan.trim() ? `${w.project.name} · ${plan}` : plan,
                hint: t(`lifecycle.${w.lifecycle?.state ?? w.status ?? "draft"}`)
              };
            }),
            onChange: (v2) => {
              setWorkflowId(v2);
              setNode(null);
              setOpenAction(null);
            }
          }
        )
      ] }),
      /* @__PURE__ */ jsxs14("span", { style: { display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: "0.4rem" }, children: [
        expert && /* @__PURE__ */ jsxs14("span", { style: S.version, children: [
          "pane v",
          LOCAL_PLUGIN_VERSION,
          " · api v",
          serving ?? "unknown"
        ] }),
        profileBadge,
        /* @__PURE__ */ jsx14(
          "span",
          {
            "data-backend-state": health.error ? "unreachable" : mismatch ? "mismatch" : health.data ? "ok" : "unknown",
            style: { display: "inline-flex" },
            children: (expert || health.error || mismatch) && /* @__PURE__ */ jsx14(Badge, { tone: mismatch ? "stale" : health.error ? "error" : "live", children: health.error ? t("badge.backend.unreachable") : mismatch ? t("badge.backend.mismatch") : t("badge.backend.ok") })
          }
        ),
        expert && /* @__PURE__ */ jsx14(Badge, { tone: log.tone, children: log.detail }),
        emergency && (emergency.open > 0 || emergency.held_by_stop > 0) && /* @__PURE__ */ jsx14(
          Button13,
          {
            variant: emergencyOpen ? "secondary" : "outline",
            size: "sm",
            type: "button",
            title: t("emergency.hint"),
            onClick: () => {
              setEmergencyOpen(true);
              setEmergencyKey((k) => k + 1);
            },
            children: emergency.open > 0 ? t("emergency.button") : t("emergency.resumeButton")
          }
        ),
        /* @__PURE__ */ jsx14(Button13, { "data-head-reload": true, variant: "ghost", size: "sm", type: "button", onClick: () => {
          reloadStatus();
          reloadHealth();
          reloadDetail();
        }, children: t("pane.reload") }),
        /* @__PURE__ */ jsx14("span", { role: "group", "aria-label": t("view.label"), title: t("view.hint"), "data-view-toggle": view, children: /* @__PURE__ */ jsx14(
          SegmentedControl5,
          {
            sizing: "content",
            value: view,
            onChange: chooseView,
            options: [{ id: "simple", label: t("view.simple") }, { id: "expert", label: t("view.expert") }]
          }
        ) })
      ] })
    ] }),
    emergencyOpen && emergency && /* @__PURE__ */ jsx14(EmergencyPanel, { api, counts: emergency, onDone: () => reloadStatus(), onClose: () => setEmergencyOpen(false) }, emergencyKey),
    /* @__PURE__ */ jsxs14("div", { style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-end",
      gap: "1rem",
      flexWrap: "wrap",
      marginTop: "0.75rem"
    }, children: [
      /* @__PURE__ */ jsxs14("div", { style: { minWidth: 0 }, children: [
        /* @__PURE__ */ jsx14("div", { "data-head-crumb": true, style: { fontSize: 11, letterSpacing: "0.06em", textTransform: "uppercase", color: C.textMuted }, children: selectedWorkflow?.project ? `${selectedWorkflow.project.name} / ${t("studio.root")}` : t("studio.root") }),
        /* @__PURE__ */ jsx14("div", { "data-head-title": true, style: { fontSize: 22, fontWeight: 600, lineHeight: 1.25, color: C.text }, children: selectedWorkflow?.project && selectedWorkflow.project.name.trim() !== title.trim() ? `${selectedWorkflow.project.name} · ${title}` : title }),
        /* @__PURE__ */ jsxs14("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.35rem", marginTop: "0.35rem" }, children: [
          selectedWorkflow && /* @__PURE__ */ jsxs14(Fragment12, { children: [
            /* @__PURE__ */ jsx14("span", { "data-head-lifecycle": true, title: selectedWorkflow.lifecycle?.reason ?? void 0, children: /* @__PURE__ */ jsx14(Badge, { tone: LIFECYCLE_TONE[selectedWorkflow.lifecycle?.state ?? selectedWorkflow.status ?? ""] ?? "plain", children: t(`lifecycle.${selectedWorkflow.lifecycle?.state ?? selectedWorkflow.status ?? "draft"}`) }) }),
            /* @__PURE__ */ jsx14(Badge, { tone: selectedWorkflow.policy.mode === "manual" ? "plain" : "live", children: t("head.mode", { mode: t(`policy.mode.short.${selectedWorkflow.policy.mode}`) }) }),
            waitingOnYou > 0 && /* @__PURE__ */ jsx14(
              Button13,
              {
                "data-head-attention": true,
                variant: "outline",
                size: "xs",
                type: "button",
                onClick: () => setTab("attention"),
                title: t("head.attentionHint"),
                children: waitingOnYou === 1 ? t("head.attentionOne") : t("head.attention", { count: waitingOnYou })
              }
            ),
            expert && /* @__PURE__ */ jsxs14(Fragment12, { children: [
              /* @__PURE__ */ jsx14(Badge, { tone: "plain", children: t("studio.rev", { rev: selectedWorkflow.head?.revision ?? 0 }) }),
              /* @__PURE__ */ jsx14(Badge, { tone: "plain", children: selectedWorkflow.board ? t("studio.board", { board: selectedWorkflow.board }) : t("studio.noBoard") }),
              /* @__PURE__ */ jsxs14(Badge, { tone: "plain", children: [
                "v",
                LOCAL_PLUGIN_VERSION
              ] })
            ] })
          ] }),
          !selectedWorkflow && expert && /* @__PURE__ */ jsx14("span", { style: { color: C.textMuted, fontSize: 12 }, children: t("studio.none") })
        ] })
      ] }),
      (expert || !noWorkflow) && /* @__PURE__ */ jsxs14("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.4rem" }, children: [
        expert && /* @__PURE__ */ jsxs14(Fragment12, { children: [
          /* @__PURE__ */ jsx14(
            Button13,
            {
              type: "button",
              size: "sm",
              variant: openAction === "dry" ? "secondary" : "outline",
              disabled: noWorkflow,
              title: noWorkflow ? t("action.needsWorkflow") : void 0,
              onClick: () => toggle("dry"),
              children: t("action.dryRun")
            }
          ),
          /* @__PURE__ */ jsx14(
            Button13,
            {
              type: "button",
              size: "sm",
              variant: openAction === "new" ? "secondary" : "outline",
              onClick: () => toggle("new"),
              children: t("action.newWorkflow")
            }
          )
        ] }),
        /* @__PURE__ */ jsx14(
          Button13,
          {
            type: "button",
            size: "sm",
            variant: openAction === "policy" ? "secondary" : "outline",
            disabled: noWorkflow,
            title: noWorkflow ? t("action.needsWorkflow") : void 0,
            onClick: () => toggle("policy"),
            children: t("action.policy")
          }
        ),
        expert && /* @__PURE__ */ jsx14(
          Button13,
          {
            type: "button",
            size: "sm",
            variant: openAction === "template" ? "secondary" : "outline",
            disabled: noWorkflow,
            title: noWorkflow ? t("action.needsWorkflow") : t("template.saveHint"),
            onClick: () => toggle("template"),
            children: t("action.template")
          }
        ),
        /* @__PURE__ */ jsx14(
          Button13,
          {
            type: "button",
            size: "sm",
            variant: openAction === "complete" ? "secondary" : readyToComplete ? "default" : "outline",
            disabled: noWorkflow,
            title: noWorkflow ? t("action.needsWorkflow") : void 0,
            "data-ready-to-complete": readyToComplete ? "yes" : void 0,
            onClick: () => toggle("complete"),
            children: t("action.complete")
          }
        ),
        /* @__PURE__ */ jsx14(
          Button13,
          {
            type: "button",
            size: "sm",
            variant: openAction === pauseAction ? "secondary" : readyToComplete || finished ? "outline" : "default",
            disabled: noWorkflow || finished,
            title: noWorkflow ? t("action.needsWorkflow") : finished ? t("action.pauseFinished", { status: selectedWorkflow?.status ?? "" }) : void 0,
            onClick: () => toggle(pauseAction),
            children: paused ? t("action.resume") : t("action.pause")
          }
        )
      ] })
    ] }),
    readyToComplete && openAction !== "complete" && /* @__PURE__ */ jsx14("div", { "data-ready-note": true, style: { marginTop: "0.6rem", fontSize: 13, color: C.textMuted }, children: t("studio.readyToComplete") }),
    openAction === "dry" && /* @__PURE__ */ jsx14("div", { style: { marginTop: "0.75rem" }, children: /* @__PURE__ */ jsx14(DryRunCard, { api, workflowId: effectiveId }) }),
    openAction === "new" && /* @__PURE__ */ jsx14("div", { style: { ...S.card, marginTop: "0.75rem" }, children: /* @__PURE__ */ jsx14(CreateWorkflowForm, { api, onReload: reloadStatus, onClose: () => setOpenAction(null) }) }),
    (openAction === "pause" || openAction === "resume" || openAction === "policy" || openAction === "complete" || openAction === "template") && /* @__PURE__ */ jsx14("div", { style: { marginTop: "0.75rem" }, children: /* @__PURE__ */ jsx14(
      Card,
      {
        title: openAction === "pause" ? t("action.pause") : openAction === "resume" ? t("action.resume") : openAction === "policy" ? t("action.policy") : openAction === "template" ? t("action.template") : t("action.complete"),
        right: /* @__PURE__ */ jsx14(Button13, { type: "button", variant: "ghost", size: "xs", onClick: () => setOpenAction(null), children: t("project.close") }),
        children: /* @__PURE__ */ jsxs14("div", { style: S.cardBody, children: [
          (openAction === "pause" || openAction === "resume") && /* @__PURE__ */ jsx14(
            PauseControl,
            {
              api,
              workflow: selectedWorkflow,
              reloadStatus,
              pausedMeans,
              intent: openAction,
              onClose: () => setOpenAction(null)
            },
            openAction
          ),
          openAction === "policy" && /* @__PURE__ */ jsx14(PolicyControl, { api, workflow: selectedWorkflow, reloadStatus }),
          openAction === "complete" && selectedWorkflow && // The end of a plan: the person's verdict on the result first, then completing it, then the closing
          // report built from records (1.0.0 R9).
          /* @__PURE__ */ jsxs14("div", { style: { display: "flex", flexDirection: "column", gap: "0.6rem" }, children: [
            /* @__PURE__ */ jsx14(
              AcceptanceControl,
              {
                api,
                workflowId: selectedWorkflow.workflow_id,
                verdict: detail.data?.verdict ?? null,
                onRecorded: () => {
                  reloadDetail();
                  reloadStatus();
                }
              }
            ),
            /* @__PURE__ */ jsx14(CompleteControl, { api, workflow: selectedWorkflow, reloadStatus }),
            /* @__PURE__ */ jsx14(
              ClosingReportView,
              {
                api,
                workflowId: selectedWorkflow.workflow_id,
                refreshKey: `${selectedWorkflow.status}|${detail.data?.verdict?.id ?? 0}|${log.cursor}`
              }
            )
          ] }),
          openAction === "template" && /* @__PURE__ */ jsx14(SaveTemplateControl, { api, workflow: selectedWorkflow }, selectedWorkflow?.workflow_id ?? "none")
        ] })
      }
    ) }),
    skew !== null && /* @__PURE__ */ jsx14("div", { role: "status", style: { ...S.card, marginTop: "0.6rem" }, children: /* @__PURE__ */ jsx14("div", { style: S.cardBody, children: skew.behind === "backend" ? t("skew.backendBehind", { pane: skew.pane, backend: skew.backend }) : t("skew.paneBehind", { pane: skew.pane, backend: skew.backend }) }) }),
    !noWorkflow && /* @__PURE__ */ jsx14(MetricCards, { graph, projection, narrow: columns !== "three" }),
    /* @__PURE__ */ jsx14(Tabs, { value: tab, onValueChange: (next) => setTab(next), style: { margin: "0 0 0.75rem" }, children: /* @__PURE__ */ jsx14(TabsList, { "aria-label": t("pane.title"), style: { flexWrap: "wrap", height: "auto", justifyContent: "flex-start" }, children: (expert ? TABS : SIMPLE_TABS).map((t2) => /* @__PURE__ */ jsx14(TabsTrigger, { value: t2, children: t2 === "graph" ? t("tab.graph") : t2 === "projects" ? t("tab.projects") : t2 === "board" ? t("tab.board") : t2 === "agents" ? t("tab.agents") : t2 === "attention" ? t("tab.attention", { count: (status.data?.attention_totals.open ?? 0) + (status.data?.attention_totals.questions ?? 0) }) : t2 === "settings" ? t("tab.settings") : t("tab.sessions") }, t2)) }) }),
    status.error !== null && /* @__PURE__ */ jsxs14("div", { style: S.empty, children: [
      t("status.readFailed", { error: status.error }),
      status.gaps.length > 0 && ` · ${status.gaps.join(" · ")}`
    ] }),
    tab === "graph" && noWorkflow && // Nothing to draw: one column that says why and leads to the step that fills it, then the first steps.
    /* @__PURE__ */ jsxs14("div", { "data-no-workflow": true, style: { maxWidth: 900, display: "grid", gap: "0.9rem" }, children: [
      /* @__PURE__ */ jsx14(
        NoPlanCard,
        {
          api,
          withoutProject: expert ? 0 : withoutProject,
          refreshKey: log.cursor,
          onGo: (next) => next === "new-project" ? goNewProject() : setTab("projects")
        }
      ),
      /* @__PURE__ */ jsx14(FirstStepsCard, { api, status, onGo: (next) => next === "new-project" ? goNewProject() : setTab(next) })
    ] }),
    tab === "graph" && !noWorkflow && columns === "three" && // The Workflow Studio on a wide page: three columns that fill the window, each panel scrolling on its own.
    // Every panel is fed by the same selection, so picking a node anywhere moves all of them to it.
    /* @__PURE__ */ jsxs14("div", { ref: (el) => {
      roomRef(el);
      gridEl.current = el;
    }, style: {
      display: "grid",
      gap: "0.9rem",
      height: room || void 0,
      ...STUDIO_GRID.three,
      ...sides ? { gridTemplateColumns: `${sides.left}px minmax(${SIDE_BOUNDS.canvasMin}px, 1fr) ${sides.right}px` } : {}
    }, children: [
      /* @__PURE__ */ jsxs14("div", { ref: leftEl, style: { gridArea: "left", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", gap: "0.9rem", position: "relative" }, children: [
        /* @__PURE__ */ jsx14(
          ColumnSplitter,
          {
            side: "left",
            label: t("studio.resizeLeft"),
            width: () => leftEl.current?.getBoundingClientRect().width ?? 320,
            onWidth: (px) => resize({ left: px }),
            onDone: keepSides,
            onReset: resetSides
          }
        ),
        /* @__PURE__ */ jsx14(Slot, { grow: 3, children: /* @__PURE__ */ jsx14(
          Inspector,
          {
            api,
            workflowId: effectiveId,
            nodeId: effectiveNode,
            onSelectNode: selectNode,
            reloadStatus,
            events: log.events,
            detail,
            reloadDetail
          }
        ) }),
        expert && /* @__PURE__ */ jsx14(Slot, { grow: 2, children: /* @__PURE__ */ jsx14(ActivityCard, { log, nodeId: effectiveNode }) })
      ] }),
      /* @__PURE__ */ jsx14("div", { style: { gridArea: "canvas", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }, children: /* @__PURE__ */ jsx14(Slot, { grow: 1, children: /* @__PURE__ */ jsx14(
        CanvasCard,
        {
          api,
          status,
          workflowId: effectiveId,
          detail,
          reloadDetail,
          direction,
          onDirection: turn,
          report,
          reloadReport,
          nodeId: effectiveNode,
          onSelectNode: selectNode
        }
      ) }) }),
      /* @__PURE__ */ jsxs14("div", { ref: rightEl, style: { gridArea: "right", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", gap: "0.9rem", position: "relative" }, children: [
        /* @__PURE__ */ jsx14(
          ColumnSplitter,
          {
            side: "right",
            label: t("studio.resizeRight"),
            width: () => rightEl.current?.getBoundingClientRect().width ?? 300,
            onWidth: (px) => resize({ right: px }),
            onDone: keepSides,
            onReset: resetSides
          }
        ),
        /* @__PURE__ */ jsx14(Slot, { grow: 3, children: /* @__PURE__ */ jsx14(
          PlanPanel,
          {
            graph,
            projection,
            nodeId: effectiveNode,
            onSelectNode: selectNode,
            revision: selectedWorkflow?.head?.revision ?? null
          }
        ) }),
        /* @__PURE__ */ jsx14(Slot, { grow: 2, children: /* @__PURE__ */ jsx14(
          ProgressCard,
          {
            api,
            workflowId: effectiveId,
            detail: detail.data,
            lifecycle: selectedWorkflow?.lifecycle?.state ?? null,
            onSelectNode: selectNode,
            onOpenAttention: () => setTab("attention")
          }
        ) }),
        expert && /* @__PURE__ */ jsx14(Slot, { grow: 2, children: /* @__PURE__ */ jsx14(OrderPanel, { graph, projection, nodeId: effectiveNode, onSelectNode: selectNode }) })
      ] })
    ] }),
    tab === "graph" && !noWorkflow && columns !== "three" && // Narrower: the canvas first, the side panels under it, every panel at its natural height.
    /* @__PURE__ */ jsxs14("div", { style: { display: "grid", gap: "0.9rem", alignItems: "start", ...STUDIO_GRID[columns] }, children: [
      /* @__PURE__ */ jsx14("div", { style: { gridArea: "canvas", minWidth: 0 }, children: /* @__PURE__ */ jsx14(
        CanvasCard,
        {
          api,
          status,
          workflowId: effectiveId,
          detail,
          reloadDetail,
          direction,
          onDirection: turn,
          report,
          reloadReport,
          nodeId: effectiveNode,
          onSelectNode: selectNode
        }
      ) }),
      /* @__PURE__ */ jsxs14("div", { style: { gridArea: "left", minWidth: 0 }, children: [
        /* @__PURE__ */ jsx14(
          Inspector,
          {
            api,
            workflowId: effectiveId,
            nodeId: effectiveNode,
            onSelectNode: selectNode,
            reloadStatus,
            events: log.events,
            detail,
            reloadDetail
          }
        ),
        expert && /* @__PURE__ */ jsx14(ActivityCard, { log, nodeId: effectiveNode })
      ] }),
      /* @__PURE__ */ jsxs14("div", { style: { gridArea: "right", minWidth: 0 }, children: [
        /* @__PURE__ */ jsx14(
          PlanPanel,
          {
            graph,
            projection,
            nodeId: effectiveNode,
            onSelectNode: selectNode,
            revision: selectedWorkflow?.head?.revision ?? null
          }
        ),
        /* @__PURE__ */ jsx14(
          ProgressCard,
          {
            api,
            workflowId: effectiveId,
            detail: detail.data,
            lifecycle: selectedWorkflow?.lifecycle?.state ?? null,
            onSelectNode: selectNode,
            onOpenAttention: () => setTab("attention")
          }
        ),
        expert && /* @__PURE__ */ jsx14(OrderPanel, { graph, projection, nodeId: effectiveNode, onSelectNode: selectNode })
      ] })
    ] }),
    tab !== "graph" && // One column, capped so a line stays readable on a wide screen. The host-state panel used to fill a right
    // column on every tab (its viewport size included) — information for a diagnosis, now in Settings.
    /* @__PURE__ */ jsx14("div", { style: { maxWidth: 1400, minWidth: 0 }, children: /* @__PURE__ */ jsxs14("div", { children: [
      tab === "projects" && /* @__PURE__ */ jsxs14(Fragment12, { children: [
        /* @__PURE__ */ jsx14(
          ProjectBar,
          {
            api,
            workflows: allWorkflows,
            refreshKey: log.cursor,
            createAsk,
            onOpenWorkflow: (id) => {
              setWorkflowId(id);
              setNode(null);
              setTab("graph");
            }
          }
        ),
        /* @__PURE__ */ jsx14("p", { style: { ...S.note, maxWidth: 900, marginTop: "0.75rem", color: C.textMuted }, children: t("pane.intro") })
      ] }),
      tab === "board" && /* @__PURE__ */ jsx14(BoardPane, { api, reloadStatus }),
      tab === "agents" && /* @__PURE__ */ jsx14(AgentsPane, { api }),
      tab === "sessions" && /* @__PURE__ */ jsxs14(Fragment12, { children: [
        /* @__PURE__ */ jsx14(HostSessionsCards, {}),
        /* @__PURE__ */ jsx14(SessionPane, { api, workflowId: effectiveId })
      ] }),
      tab === "attention" && /* @__PURE__ */ jsx14(AttentionView, { api, workflowId: effectiveId }),
      tab === "settings" && /* @__PURE__ */ jsxs14(Fragment12, { children: [
        /* @__PURE__ */ jsx14(OrchestratorChoiceCard, {}),
        /* @__PURE__ */ jsx14(SettingsPane, { api }),
        /* @__PURE__ */ jsx14(DiagnosticsCard, { api }),
        expert && /* @__PURE__ */ jsx14(HostStateCard, { viewport })
      ] })
    ] }) })
  ] }) });
}

// src/index.tsx
import { jsx as jsx15 } from "react/jsx-runtime";
var plugin = {
  id: LOCAL_PLUGIN_ID,
  name: "Orchestrator",
  description: "Visual multi-agent orchestration layer above the Hermes Kanban board.",
  register(ctx) {
    if (ctx.i18n && typeof ctx.i18n.register === "function") {
      ctx.i18n.register(pluginLocaleBundles());
    }
    bindChoiceStorage(ctx.storage);
    if (typeof ctx.registerSettingsPage === "function") {
      ctx.registerSettingsPage({
        id: "orchestrator",
        title: "Orchestrator",
        icon: "organization",
        order: 10,
        render: () => /* @__PURE__ */ jsx15("div", { style: { padding: "0.25rem 0" }, children: /* @__PURE__ */ jsx15(OrchestratorChoiceCard, {}) })
      });
    }
    ctx.registerMany([
      {
        id: "page",
        area: ROUTES_AREA,
        title: "Orchestrator",
        data: { path: PAGE_PATH },
        render: () => /* @__PURE__ */ jsx15(OrchestratorPage, { ctx })
      },
      {
        id: "nav",
        area: SIDEBAR_NAV_AREA,
        order: 71,
        // `organization` is a codicon name the host's own UI renders, so the glyph exists in the
        // shipped icon font; we ship no icon and refuse to guess an unverified glyph name.
        data: { codicon: "organization", label: "Orchestrator", path: PAGE_PATH }
      }
    ]);
    ctx.onEvent(SESSIONS_CHANGED, () => sessionPulse.notify());
    startAttentionWatch(ctx);
  }
};
var index_default = plugin;
export {
  index_default as default
};
