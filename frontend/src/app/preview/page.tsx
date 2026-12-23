'use client';

import { ArrowRight, BarChart3, Bot, Check, MessageSquare, ShieldCheck, Sparkles, Star, Zap } from 'lucide-react';
import IndiceLinks from '../components/IndiceLinks';
import { BrandMark } from '../components/BrandMark';
import { PreviewNavigator } from '../components/PreviewNavigator';
import { PlanCards } from '../components/PlanCards';
import Link from 'next/link';
import { useEffect } from 'react';
import { useLanguage, type Language } from '../Contexts/LanguageContext';

type Copy = {
  badge: string;
  heroTitle: string;
  heroAccent: string;
  heroText: string;
  start: string;
  howCta: string;
  noCard: string;
  quick: string;
  cancel: string;
  reputation: string;
  feedbacks: string;
  positives: string;
  alerts: string;
  patterns: string;
  weekly: string;
  strip: [string, string][];
  howEyebrow: string;
  howTitle: string;
  howText: string;
  steps: [string, string, string][];
  featuresEyebrow: string;
  featuresTitle: string;
  featuresText: string;
  features: [string, string][];
  dotEyebrow: string;
  dotTitle: string;
  dotText: string;
  dotPoints: [string, string][];
  dotGuardrail: string;
  dotRole: string;
  dotStatus: string;
  dotCta: string;
  plansEyebrow: string;
  plansTitle: string;
  plansText: string;
  finalTitle: string;
  finalText: string;
  footer: string;
  mock: Record<string, any>;
  panelEyebrow: string;
  panelTitle: string;
  panelText: string;
  panelRating: string;
  panelReviews: string;
  panelPositive: string;
  panelAttention: string;
  panelAi: string;
  panelReport: string;
  privacy: string;
  terms: string;
};

const copy: Record<Language, Copy> = {
  pt: {
    badge: 'WhatsApp oficial + avaliações do Google',
    heroTitle: 'Cliente atendido.',
    heroAccent: 'Problema resolvido.',
    heroText: 'O Filtra Dot é um assistente de inteligência artificial no WhatsApp oficial da sua empresa. Ele responde, resolve o que pode e chama sua equipe quando necessário. Se o cliente ficar insatisfeito ou der uma nota baixa, o Dot ajuda a resolver a questão pelo WhatsApp, sem ocultar avaliações negativas.',
    start: 'Testar grátis por 7 dias',
    howCta: 'Ver como funciona',
    noCard: 'Sem cartão',
    quick: 'Configuração rápida',
    cancel: 'Cancele quando quiser',
    reputation: 'Sua reputação',
    feedbacks: 'Avaliações',
    positives: 'Positivas',
    alerts: 'Alertas',
    patterns: 'IA encontrou 3 padrões',
    weekly: 'Resumo semanal pronto para o gestor',
    strip: [['Você escolhe a autonomia', 'Da sugestão à resolução automática, conforme o tipo de pendência.'], ['Cliente insatisfeito recebe atenção', 'Uma nota baixa não fica sem resposta: o Dot ajuda a resolver a questão pelo WhatsApp e chama sua equipe quando necessário.'], ['Registro e pausa imediata', 'Cada decisão fica registrada e você pode pausar o Dot a qualquer momento.']],
    howEyebrow: 'Como funciona',
    howTitle: 'Como funciona em três passos',
    howText: 'Sem complicação: o cliente fala com a sua empresa, o Dot ajuda a resolver e você acompanha tudo em um painel simples.',
    steps: [['01', 'O cliente chama', 'Pelo WhatsApp, por um código QR ou por um link. Ele conta o que precisa ou como foi atendido.'], ['02', 'O Dot resolve', 'Ele responde rapidamente e resolve o que estiver de acordo com as regras que você definiu. Se não puder, chama alguém da sua equipe.'], ['03', 'Você acompanha', 'No painel, você vê conversas, pendências, avaliações e o que precisa da sua atenção.']],
    featuresEyebrow: 'Recursos',
    featuresTitle: 'O que você ganha',
    featuresText: 'Atendimento rápido no WhatsApp, menos clientes esperando e uma reputação cuidada todos os dias.',
    features: [['Pendências resolvidas no WhatsApp', 'O Dot pode apenas observar, sugerir, responder ou resolver sozinho. Você define o limite de autonomia para cada tipo de pendência.'], ['Dot em todos os planos; recursos avançados a partir do Ultra', 'Todos os planos incluem a resolução de pendências pelo WhatsApp. A partir do Ultra, o Dot também conversa, monitora, resume o dia e executa tarefas com sua permissão.'], ['Convite para avaliar no Google, sem filtros', 'Todos os clientes recebem o mesmo convite para avaliar no Google, independentemente da nota. Se alguém ficar insatisfeito ou der uma nota baixa, o Dot também ajuda a resolver a questão pelo WhatsApp. Sem ocultar avaliações negativas nem pressionar por notas altas.'], ['Controle e custo previsível', 'Senha de confirmação, registro de cada decisão, pausa imediata e mensagens incluídas no plano, sem conta surpresa.']],
    dotEyebrow: 'Conheça o Filtra Dot',
    dotTitle: 'Você decide até onde o Dot vai.',
    dotText: 'Você define o que o Dot pode fazer em cada tipo de pendência, com limites e senha para alterar as permissões. Comece deixando o Dot apenas observar e aumente sua autonomia quando se sentir seguro. A partir do Ultra, ele também conversa, monitora, resume o dia e executa tarefas.',
    dotPoints: [['Observar e sugerir · nível 0–1', 'Lê, classifica e prepara a resposta. Uma pessoa da equipe aprova antes do envio.'], ['Responder e resolver · nível 2–3', 'Conversa seguindo as suas regras e resolve até o limite que você definiu.'], ['Autônomo · nível 4', 'Resolve do início ao fim e chama sua equipe quando a situação foge das regras definidas.']],
    dotGuardrail: 'Você mantém o controle: as permissões definem o que o Dot pode fazer, ações importantes podem exigir a sua aprovação e tudo fica registrado.',
    dotRole: 'Assistente de inteligência artificial · Reputação e atendimento',
    dotStatus: 'Acesso controlado',
    dotCta: 'Conhecer os planos',
    plansEyebrow: 'Planos',
    plansTitle: 'Preço fechado, sem conta surpresa.',
    plansText: 'A resolução de pendências pelo WhatsApp está incluída em todos os planos, com uma quantidade mensal de mensagens. Se esse limite acabar, o Dot chama uma pessoa da sua equipe. Mensagens iniciadas pela empresa para quem deixou o número, mas não escreveu nas últimas 24 horas, são opcionais, exigem consentimento e podem ser desativadas.',
    finalTitle: 'Teste grátis por 7 dias, sem cartão',
    finalText: 'Veja o Dot atendendo seus clientes no WhatsApp e resolvendo pendências. Se não fizer sentido para a sua empresa, é só cancelar.',
    footer: 'Filtra.AI',
    mock:{official:'WhatsApp oficial',level:'Dot · nível 3 · reagendamento',m1:'Oi, preciso remarcar minha consulta de amanhã, surgiu um imprevisto.',d1:'Claro, Mariana. Tenho disponibilidade na quinta, às 9h, ou na sexta, às 14h30. Qual horário você prefere?',m2:'Quinta 9h, perfeito.',d2:'Sua consulta foi remarcada para quinta-feira, às 9h. Enviarei um lembrete na véspera.',google:'Acompanhe sua nota e suas avaliações no painel, com link direto e código QR para cada canal.',nav:['Visão geral','Avaliações','Relatório inteligente','Alertas','Configurações'],trial:'TESTE GRATUITO · ATIVO',levels:'Níveis do Dot',channel:'Endereço por canal',password:'Senha',record:'Registro e pausa imediata',evolution:'Evolução · 14 dias',themes:['Atendimento','Tempo de espera','Equipe'],channels:'Canais e endereço de avaliação centralizados',recent:'Avaliações recentes',queue:'Fila, conversa e registro no mesmo painel',index:'Índice de empresas',reports:'✓ Relatórios'},
    panelEyebrow: 'Painel do cliente', panelTitle: 'Um painel que ajuda o gestor a decidir, não apenas a olhar números.', panelText: 'Em um só lugar: conversas, pendências, avaliações, relatórios, alertas, código QR e o seu plano.', panelRating: 'Nota média', panelReviews: 'Avaliações', panelPositive: 'Positivas', panelAttention: 'Atenção', panelAi: 'IA encontrou 3 temas', panelReport: 'Relatório inteligente atualizado', privacy: 'Política de Privacidade', terms: 'Termos de Uso',
  },
  en: {
    badge: 'Official WhatsApp + Google Reviews',
    heroTitle: 'Customers helped.',
    heroAccent: 'Problems solved.',
    heroText: 'Filtra Dot is an AI assistant on your official WhatsApp. It replies, fixes what it can, and calls your team when needed. If a customer is unhappy or leaves a low rating, Dot helps fix it on WhatsApp, without hiding any review.',
    start: 'Start 7-day free trial',
    howCta: 'See how it works',
    noCard: 'No credit card',
    quick: 'Fast setup',
    cancel: 'Cancel anytime',
    reputation: 'Overall reputation',
    feedbacks: 'Feedback',
    positives: 'Positive',
    alerts: 'Alerts',
    patterns: 'AI found 3 patterns',
    weekly: 'Weekly summary ready for the manager',
    strip: [['Levels 0–4', 'Autonomy chosen by your company, per category.'], ['Unhappy customers get a reply', 'A low rating never goes unanswered: Dot helps fix it on WhatsApp and calls your team when needed.'], ['Audit log and emergency stop', 'Every decision logged, pause in one click.']],
    howEyebrow: 'How it works',
    howTitle: 'How it works, in 3 steps.',
    howText: 'Simple: the customer talks to your business, Dot helps solve it, and you follow everything in one clear dashboard.',
    steps: [['01', 'Customer reaches out', 'On WhatsApp, by QR code, or through a link. They say what they need or how their visit went.'], ['02', 'Dot solves it', 'It replies right away and handles what your rules allow. If it cannot, it brings in someone from your team.'], ['03', 'You stay in control', 'See conversations, open issues, reviews, and what needs your attention, all in one place.']],
    featuresEyebrow: 'Features',
    featuresTitle: 'What you get.',
    featuresText: 'Fast WhatsApp service, fewer customers left waiting, and a reputation looked after every day.',
    features: [['WhatsApp issues · levels 0–4', 'Observe, suggest, reply, resolve or act autonomously, per category with caps you set.'], ['Filtra Dot dashboard on Ultra, Corporativo and Enterprise', 'Chat, monitoring, daily summary, cases, decisions, follow-ups and missions with tools and permissions.'], ['Google reviews, same for everyone', 'Every customer gets the same invitation to review on Google, whatever the rating. If they are unhappy or leave a low rating, Dot also helps fix it on WhatsApp. No hiding low ratings, no pushing for high ones.'], ['Control and predictable cost', 'Confirmation password, audit, emergency stop and messages included in the plan.']],
    dotEyebrow: 'Meet Filtra Dot',
    dotTitle: 'You decide how far Dot goes.',
    dotText: 'Filtra Dot is the platform’s AI agent. It helps interpret signals, organize priorities, and carry out authorized tasks so your team can move from analysis to action.',
    dotPoints: [['Understands the situation', 'Connects feedback and signals to surface patterns, risks, and opportunities.'], ['Plans the next step', 'Turns findings into clear recommendations and prioritized tasks.'], ['Acts within defined limits', 'Can perform actions allowed by company rules and connected systems.']],
    dotGuardrail: 'You stay in control: permissions define what Dot can do; critical actions may require approval, and activity should be auditable.',
    dotRole: 'AI agent · Reputation operations',
    dotStatus: 'Permission-aware',
    dotCta: 'Explore plans',
    plansEyebrow: 'Plans',
    plansTitle: 'Fixed price, no surprise bill.',
    plansText: 'WhatsApp issue resolution on every plan, with messages and proactive messages included in the quota. Over quota, Dot escalates to a human.',
    finalTitle: 'Try it free for 7 days.',
    finalText: 'Watch Dot help your customers on WhatsApp and solve everyday issues. No credit card, cancel anytime.',
    footer: 'Filtra.AI',
    mock:{official:'Official WhatsApp',level:'Dot · level 3 · rescheduling',m1:'Hi, I need to reschedule tomorrow’s appointment, something came up.',d1:'Of course, Mariana. I have Thursday 9am or Friday 2:30pm. Which do you prefer?',m2:'Thursday 9am, perfect.',d2:'Rescheduled for Thursday, 9am. I will send a reminder the day before.',google:'Real rating and count in the dashboard, direct address and QR code per channel.',nav:['Overview','Reviews','Smart report','Alerts','Settings'],trial:'FREE TRIAL · ACTIVE',levels:'Dot levels',channel:'Address per channel',password:'Password',record:'Record and emergency stop',evolution:'Trend · 14 days',themes:['Service','Wait time','Team'],channels:'Channels and review address in one place',recent:'Recent reviews',queue:'Queue, conversation and audit in the same dashboard',index:'Business index',reports:'✓ Reports'},
    panelEyebrow: 'Customer dashboard', panelTitle: 'A dashboard that helps managers decide, not just look at numbers.', panelText: 'The current dashboard already brings together metrics, reviews, AI, reports, alerts, QR Code, WhatsApp, and plan management. The visual evolution can make those actions clearer and faster.', panelRating: 'Average rating', panelReviews: 'Reviews', panelPositive: 'Positive', panelAttention: 'Attention', panelAi: 'AI found 3 themes', panelReport: 'Intelligent report updated', privacy: 'Privacy Policy', terms: 'Terms of Use',
  },
  es: {
    badge: 'WhatsApp oficial + Google Reviews',
    heroTitle: 'Cliente atendido.',
    heroAccent: 'Problema resuelto.',
    heroText: 'Filtra Dot es un asistente de IA en el WhatsApp oficial de tu empresa. Responde, resuelve lo que puede y llama a tu equipo cuando hace falta. Si el cliente queda insatisfecho o deja una nota baja, Dot ayuda a resolverlo por WhatsApp, sin esconder la evaluación de nadie.',
    start: 'Comenzar prueba gratis de 7 días',
    howCta: 'Ver cómo funciona',
    noCard: 'Sin tarjeta',
    quick: 'Configuración rápida',
    cancel: 'Cancela cuando quieras',
    reputation: 'Reputación general',
    feedbacks: 'Comentarios',
    positives: 'Positivos',
    alerts: 'Alertas',
    patterns: 'La IA encontró 3 patrones',
    weekly: 'Resumen semanal listo para el gestor',
    strip: [['Niveles 0–4', 'Autonomía elegida por tu empresa, por categoría.'], ['El cliente insatisfecho recibe respuesta', 'Una nota baja no queda sin respuesta: Dot ayuda a resolverlo por WhatsApp y llama a tu equipo cuando hace falta.'], ['Registro y parada de emergencia', 'Cada decisión registrada, pausa en un clic.']],
    howEyebrow: 'Cómo funciona',
    howTitle: 'Cómo funciona, en 3 pasos.',
    howText: 'Sin vueltas: el cliente habla con tu empresa, Dot ayuda a resolver y tú sigues todo en un panel claro.',
    steps: [['01', 'El cliente escribe', 'Por WhatsApp, código QR o enlace. Cuenta qué necesita o cómo fue su experiencia.'], ['02', 'Dot lo resuelve', 'Responde al instante y resuelve lo que tus reglas permiten. Si no puede, llama a una persona de tu equipo.'], ['03', 'Tú controlas', 'Ves conversaciones, pendientes, reseñas y lo que necesita tu atención, en un solo lugar.']],
    featuresEyebrow: 'Recursos',
    featuresTitle: 'Lo que ganas.',
    featuresText: 'Atención rápida en WhatsApp, menos clientes esperando y una reputación cuidada todos los días.',
    features: [['Pendientes en WhatsApp · niveles 0–4', 'Observar, sugerir, responder, resolver o actuar con autonomía, por categoría y con topes tuyos.'], ['Filtra Dot en el panel en Ultra, Corporativo y Enterprise', 'Conversación, monitoreo, resumen del día, casos, decisiones, seguimientos y misiones con herramientas y permisos.'], ['Reseñas en Google, igual para todos', 'Cada cliente recibe la misma invitación a evaluar en Google, sea cual sea la nota. Si queda insatisfecho o deja una nota baja, Dot también ayuda a resolverlo por WhatsApp. Sin esconder notas bajas ni forzar notas altas.'], ['Control y costo previsible', 'Contraseña de confirmación, auditoría, parada de emergencia y mensajes incluidos en el plan.']],
    dotEyebrow: 'Conoce Filtra Dot',
    dotTitle: 'Tú decides hasta dónde va Dot.',
    dotText: 'Filtra Dot es el agente de IA de la plataforma. Ayuda a interpretar señales, organizar prioridades y realizar tareas autorizadas para que el equipo pase del análisis a la acción.',
    dotPoints: [['Entiende el contexto', 'Relaciona comentarios y señales para destacar patrones, riesgos y oportunidades.'], ['Organiza el siguiente paso', 'Convierte los hallazgos en recomendaciones claras y tareas prioritarias.'], ['Actúa con límites definidos', 'Puede ejecutar acciones permitidas por las reglas y las integraciones de la empresa.']],
    dotGuardrail: 'El control sigue siendo tuyo: los permisos definen lo que Dot puede hacer; las acciones críticas pueden requerir aprobación y la actividad debe poder auditarse.',
    dotRole: 'Agente de IA · Operaciones de reputación',
    dotStatus: 'Acceso controlado',
    dotCta: 'Ver planes',
    plansEyebrow: 'Planes',
    plansTitle: 'Precio cerrado, sin sorpresa.',
    plansText: 'Resolución de pendientes en WhatsApp en todos los planes, con mensajes y proactivos incluidos en la cuota. Si se acaba la cuota, Dot pasa el caso a una persona y nunca deja al cliente sin respuesta.',
    finalTitle: 'Pruébalo gratis 7 días.',
    finalText: 'Mira a Dot atendiendo a tus clientes en WhatsApp y resolviendo pendientes. Sin tarjeta, cancela cuando quieras.',
    footer: 'Filtra.AI',
    mock:{official:'WhatsApp oficial',level:'Dot · nivel 3 · reprogramación',m1:'Hola, necesito cambiar mi cita de mañana, surgió un imprevisto.',d1:'Claro, Mariana. Tengo jueves 9h o viernes 14:30. ¿Cuál prefieres?',m2:'Jueves 9h, perfecto.',d2:'Cambiado para el jueves, 9h. Te envío un recordatorio el día anterior.',google:'Nota y conteo reales en el panel, dirección directa y código QR por canal.',nav:['Visión general','Evaluaciones','Informe inteligente','Alertas','Configuración'],trial:'PRUEBA GRATUITA · ACTIVA',levels:'Niveles del Dot',channel:'Dirección por canal',password:'Contraseña',record:'Registro y parada de emergencia',evolution:'Evolución · 14 días',themes:['Atención','Tiempo de espera','Equipo'],channels:'Canales y dirección de evaluación centralizados',recent:'Evaluaciones recientes',queue:'Fila, conversación y auditoría en el mismo panel',index:'Índice de empresas',reports:'✓ Informes'},
    panelEyebrow: 'Panel del cliente', panelTitle: 'Un panel que ayuda al gestor a decidir, no solo a mirar números.', panelText: 'El panel actual ya reúne métricas, reseñas, IA, informes, alertas, código QR, WhatsApp y gestión del plan. La evolución visual puede hacer estas acciones más claras y rápidas.', panelRating: 'Calificación media', panelReviews: 'Reseñas', panelPositive: 'Positivas', panelAttention: 'Atención', panelAi: 'La IA encontró 3 temas', panelReport: 'Informe inteligente actualizado', privacy: 'Política de Privacidad', terms: 'Términos de Uso',
  },
  zh: {
    badge: '官方 WhatsApp + Google 评价',
    heroTitle: '客户有人接待。',
    heroAccent: '问题有人解决。',
    heroText: 'Filtra Dot 是您官方 WhatsApp 上的 AI 助手。它会回复客户、解决能处理的问题，需要时请您的团队接手。如果客户不满意或给出低分，Dot 会在 WhatsApp 上帮忙解决，不隐藏任何人的评价。',
    start: '免费试用 7 天',
    howCta: '了解工作方式',
    noCard: '无需信用卡',
    quick: '快速配置',
    cancel: '随时取消',
    reputation: '整体声誉',
    feedbacks: '反馈',
    positives: '正面反馈',
    alerts: '提醒',
    patterns: 'AI 发现 3 个模式',
    weekly: '每周摘要已准备好',
    strip: [['0–4 级', '由企业按类别选择自主程度。'], ['不满意的客户有人跟进', '低分不会没人理：Dot 会在 WhatsApp 上帮忙解决，需要时请您的团队接手。'], ['审计与紧急停止', '每个决定都有记录，一键暂停。']],
    howEyebrow: '工作方式',
    howTitle: '三步就能用。',
    howText: '很简单：客户联系您的企业，Dot 帮忙解决问题，您在一个清楚的面板里查看全部情况。',
    steps: [['01', '客户联系您', '通过 WhatsApp、二维码或链接，说明需求或体验如何。'], ['02', 'Dot 解决问题', '它立即回复，并处理您规则允许的事项。处理不了时，请您的团队接手。'], ['03', '您随时掌控', '对话、待办、评价和需要您注意的事项，都在一个地方。']],
    featuresEyebrow: '功能',
    featuresTitle: '您能得到什么。',
    featuresText: 'WhatsApp 回复更快，客户少等待，声誉每天都有人维护。',
    features: [['WhatsApp 问题处理 · 0–4 级', '按类别观察、建议、回复、解决或自主处理，上限由企业设定。'], ['Ultra、Corporativo 与 Enterprise 含面板中的 Filtra Dot', '聊天、监测、简报、案例、决策、跟进与带工具和权限的任务。'], ['Google 评价，人人相同', '无论评分高低，每位客户都会收到同样的 Google 评价邀请。如果客户不满意或给出低分，Dot 也会在 WhatsApp 上帮忙解决。不隐藏低分，也不强求高分。'], ['可控且成本可预测', '确认密码、审计、紧急停止，以及套餐内包含的消息。']],
    dotEyebrow: '认识 Filtra Dot',
    dotTitle: '由您决定 Dot 的自主程度。',
    dotText: 'Filtra Dot 是平台的 AI 智能代理，可帮助解读信号、安排优先事项，并执行获得授权的任务，让团队从分析走向行动。',
    dotPoints: [['理解业务情况', '结合客户反馈与相关信号，发现模式、风险和机会。'], ['规划下一步', '将分析结果整理为清晰建议和优先任务。'], ['在明确边界内执行', '可执行企业规则与已连接系统允许的操作。']],
    dotGuardrail: '控制权始终在您手中：权限决定 Dot 可以执行什么；关键操作可能需要审批，所有活动应可供审计。',
    dotRole: 'AI 智能代理 · 声誉运营',
    dotStatus: '权限控制',
    dotCta: '查看方案',
    plansEyebrow: '方案',
    plansTitle: '固定价格，无意外账单。',
    plansText: '所有方案都包含 WhatsApp 问题处理，消息与主动消息计入配额。配额用完时，Dot 会转交真人，绝不让客户没人回复。',
    finalTitle: '免费试用 7 天。',
    finalText: '看看 Dot 如何在 WhatsApp 上接待客户并解决问题。无需信用卡，随时可取消。',
    footer: 'Filtra.AI',
    mock:{official:'官方 WhatsApp',level:'Dot · 3 级 · 改期',m1:'您好，我需要改明天的预约，临时有事。',d1:'好的，Mariana。周四上午9点或周五下午2:30，您选哪个？',m2:'周四上午9点，很好。',d2:'已改到周四上午9点。前一天我会提醒您。',google:'面板显示真实评分与数量、直接地址和各渠道二维码。',nav:['总览','评价','智能报告','提醒','设置'],trial:'免费试用 · 已激活',levels:'Dot 级别',channel:'各渠道地址',password:'密码',record:'记录与紧急停止',evolution:'趋势 · 14 天',themes:['服务','等待时间','团队'],channels:'渠道与评价地址集中管理',recent:'最近评价',queue:'队列、对话与审计在同一面板',index:'企业索引',reports:'✓ 报告'},
    panelEyebrow: '客户面板', panelTitle: '帮助管理者做决定，而不只是查看数字。', panelText: '当前面板已经整合指标、评价、AI、报告、提醒、二维码、WhatsApp 和方案管理。视觉升级可以让这些操作更清晰、更快速。', panelRating: '平均评分', panelReviews: '评价', panelPositive: '正面', panelAttention: '需关注', panelAi: 'AI 发现 3 个主题', panelReport: '智能报告已更新', privacy: '隐私政策', terms: '使用条款',
  },
};

function DashboardMockup({ c }: { c: Copy }) {
  return (
    <div className="relative">
      <div className="rounded-[20px] border border-[#23233a] bg-[#0e0e16] p-5 shadow-2xl shadow-black/50">
        <div className="flex items-center gap-3 border-b border-white/8 pb-4">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-indigo-950 text-sm font-bold text-indigo-300">M</div>
          <div><div className="text-sm font-semibold text-white">Mariana · {c.mock.official}</div><div className="text-xs text-indigo-400">{c.mock.level}</div></div>
          <span className="ml-auto text-[10px] uppercase tracking-[0.2em] text-zinc-600">Filtra.AI</span>
        </div>
        <div className="space-y-3 py-4 text-sm leading-6">
          <div className="max-w-[82%] rounded-2xl rounded-bl-md bg-[#171724] px-4 py-3 text-zinc-200">{c.mock.m1}</div>
          <div className="ml-auto max-w-[82%] rounded-2xl rounded-br-md bg-[#4338ca] px-4 py-3 text-white">{c.mock.d1}</div>
          <div className="max-w-[82%] rounded-2xl rounded-bl-md bg-[#171724] px-4 py-3 text-zinc-200">{c.mock.m2}</div>
          <div className="ml-auto max-w-[82%] rounded-2xl rounded-br-md bg-[#4338ca] px-4 py-3 text-white">{c.mock.d2}</div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-white/8 pt-4 text-[11px] text-zinc-400">
          <span className="rounded-full border border-indigo-400/30 px-2.5 py-1 text-indigo-300">{c.strip[0][0]}</span>
          <span className="rounded-full border border-white/10 px-2.5 py-1">{c.strip[1][0]}</span>
          <span className="rounded-full border border-white/10 px-2.5 py-1">{c.strip[2][0]}</span>
        </div>
      </div>
      <div className="mt-4 rounded-2xl bg-white p-4 text-zinc-900 shadow-2xl shadow-black/50 sm:absolute sm:-bottom-8 sm:-left-10 sm:mt-0 sm:w-64">
        <div className="text-sm font-bold"><span className="text-[#4285f4]">G</span> Google Reviews</div>
        <div className="mt-1 tracking-[2px] text-amber-500">★★★★★</div>
        <p className="mt-1 text-[13px] leading-5 text-zinc-600">{c.mock.google}</p>
      </div>
    </div>
  );
}


function ClientPanelMockup({ c }: { c: Copy }) {
  return (
    <div className="rounded-[30px] border border-white/10 bg-zinc-950 p-3 shadow-2xl shadow-indigo-950/30">
      <div className="grid overflow-hidden rounded-[22px] border border-white/10 bg-[#08080b] md:grid-cols-[180px_1fr]">
        <aside className="hidden border-r border-white/10 bg-black/30 p-4 md:block">
          <div className="mb-8 text-xs font-semibold text-white">Filtra.AI</div>
          <div className="space-y-2 text-xs">
            {(c.mock.nav as string[]).map((item, i) => (
              <div key={item} className={`rounded-lg px-3 py-2 ${i === 0 ? 'bg-indigo-500/15 text-indigo-200' : 'text-zinc-500'}`}>{item}</div>
            ))}
          </div>
        </aside>
        <div className="p-4 sm:p-6">
          <div className="flex flex-col gap-3 border-b border-white/10 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div><div className="text-[10px] font-semibold uppercase tracking-[.2em] text-indigo-400">{c.panelEyebrow}</div><div className="mt-1 text-xl font-semibold text-white">Hotel Aurora</div></div>
            <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/5 px-3 py-2 text-xs text-emerald-300">{c.mock.trial}</div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            {[['0–4', c.mock.levels], ['Google', c.panelRating], ['QR', c.mock.channel], [c.mock.password, c.mock.record]].map(([v,l]) => (
              <div key={l} className="rounded-2xl border border-white/10 bg-white/2.5 p-3"><div className="text-xl font-semibold text-white">{v}</div><div className="mt-1 text-[10px] text-zinc-500">{l}</div></div>
            ))}
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
            <div className="rounded-2xl border border-white/10 bg-white/2.5 p-4">
              <div className="flex items-center justify-between"><span className="text-xs text-zinc-500">{c.mock.evolution}</span><span className="text-xs text-indigo-300">WhatsApp + Google</span></div>
              <div className="mt-5 h-32 rounded-xl bg-linear-to-b from-indigo-500/15 to-transparent p-2">
                <svg viewBox="0 0 500 120" className="h-full w-full"><path d="M0 95 C60 85 90 90 135 70 S220 82 265 55 S350 60 405 32 S455 40 500 12" fill="none" stroke="currentColor" strokeWidth="4" className="text-indigo-400" /></svg>
              </div>
            </div>
            <div className="rounded-2xl border border-indigo-400/15 bg-indigo-500/6 p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-white"><Bot size={16} className="text-indigo-300" /> {c.panelAi}</div>
              <div className="mt-4 space-y-3">{(c.mock.themes as string[]).map((x,i)=><div key={x}><div className="flex justify-between text-[11px] text-zinc-400"><span>{x}</span><span>{[82,64,91][i]}%</span></div><div className="mt-1 h-1 rounded-full bg-white/10"><div className="h-1 rounded-full bg-indigo-400" style={{width: [82,64,91][i] + '%'}} /></div></div>)}</div>
              <div className="mt-4 rounded-lg bg-emerald-400/5 p-2 text-[11px] text-emerald-300">✓ {c.panelReport}</div>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/2.5 p-4"><div className="text-xs text-zinc-500">QR Code · WhatsApp · Google</div><div className="mt-2 text-sm text-zinc-200">{c.mock.channels}</div></div>
            <div className="rounded-2xl border border-white/10 bg-white/2.5 p-4"><div className="text-xs text-zinc-500">{c.mock.recent}</div><div className="mt-2 text-sm text-zinc-200">{c.mock.queue}</div></div>
          </div>
        </div>
      </div>
    </div>
  );
}

const icons = [Sparkles, MessageSquare, BarChart3, ShieldCheck];

const TRIAL_HREF = '/preview/teste';

export default function LandingPreview() {
  const { language } = useLanguage();
  const c = copy[language];

  // Remove qualquer link legado do Índice no rodapé, inclusive URLs absolutas
  // e links inseridos posteriormente por HTML/cache antigo.
  useEffect(() => {
    const removeLegacyIndexLink = () => {
      document.querySelectorAll('footer a[href]').forEach((node) => {
        const anchor = node as HTMLAnchorElement;
        const href = anchor.getAttribute('href') || '';
        let isIndexLink = /(?:^|\/)indice\/?(?:[?#].*)?$/i.test(href);

        try {
          const url = new URL(anchor.href, window.location.origin);
          isIndexLink ||= url.pathname.replace(/\/$/, '').toLowerCase() === '/indice';
        } catch {
          // A checagem do href relativo acima continua válida.
        }

        isIndexLink ||= /índice\s+filtra\.ai/i.test(anchor.textContent || '');
        if (isIndexLink) anchor.remove();
      });
    };

    removeLegacyIndexLink();
    const observer = new MutationObserver(removeLegacyIndexLink);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  const seo = {
    pt: { eyebrow:'SEO & reputação', title:'Entenda e melhore a reputação da sua empresa.', text:'Conteúdos e ferramentas para transformar opiniões, avaliações e reputação online em ações de crescimento.', more:'Saiba mais →', segment:'Soluções por segmento', guides:'Guias para aprofundar', links:[['/filtra-ai','Filtra.AI','Conheça a plataforma e como ela organiza reputação e avaliações com IA.'],['/avaliacoes-google','Reputação no Google','Entenda como fortalecer a presença e a confiança da empresa no Google.'],['/como-melhorar-avaliacoes-google','Como melhorar as avaliações no Google','Guia prático para criar uma rotina de avaliações.'],['/monitoramento-reputacao-online','Monitoramento de reputação online','Acompanhe sinais, avaliações e temas que merecem atenção.'],['/gestao-de-feedback','Gestão de avaliações','Transforme opiniões de clientes em prioridades de melhoria.'],['/ia','Filtra.AI para IA','Leve análise de reputação, avaliações para ChatGPT, Claude e Grok.'],['/pendencias-whatsapp-clientes','Pendências de clientes no WhatsApp','Conversa esquecida vira cliente perdido: pendência com dono, prazo e escalação.'],['/restaurantes/recuperar-cliente-insatisfeito','Recuperar cliente insatisfeito','Resolva a pendência no WhatsApp oficial sem esconder a avaliação.'],['/analise-de-avaliacoes-com-ia','Análise de avaliações com IA','Encontre temas, sentimentos e pontos de atenção em escala.'],['/gestao-de-reputacao-online','Gestão de reputação online','Acompanhe avaliações, respostas, tendências e evolução.'],['/como-pedir-avaliacao-google-sem-review-gating','Pedir avaliação sem filtrar clientes','Convite neutro e igual para todos, por código QR ou endereço direto, sem selecionar quem avalia.'],['/blog/panorama-estabelecimentos-ativos-brasil-2026','Estudo: estabelecimentos ativos no Brasil','Dados citáveis do Índice Filtra.AI por segmento e estado, com CSV.'],['/auditoria-gratuita','Auditoria gratuita','Faça um diagnóstico inicial da reputação da sua empresa.'],['/calculadora-nota-google','Calculadora de nota do Google','Estime quantas avaliações seriam necessárias para alcançar uma nota desejada.'],['/gerador-qr-code-avaliacao-google','Gerador de QR Code de avaliação','Crie grátis, sem cadastro, o QR Code que leva o cliente à avaliação no Google.'],['/comparativo-software-gestao-reputacao','Comparativo de software de reputação','Compare Filtra.AI e alternativas reais por preço público, WhatsApp e trial.'],['/restaurantes/atendimento-whatsapp','WhatsApp para restaurantes','Atendimento e pendências de clientes sem travar o salão.'],['/clinicas/confirmacao-consulta-whatsapp','Confirmação de consulta no WhatsApp','Confirme e remarque consultas sem sobrecarregar a recepção.'],['/saloes/pedir-avaliacao-google','Avaliação no Google para salões','Convite neutro por QR Code, igual para todas as clientes.'],['/atendimento-whatsapp-fora-do-horario','Atendimento fora do horário','Cliente sem resposta no WhatsApp fora do horário comercial.']],segments:[['/hoteis','Hotéis','Avaliações de hóspedes e reputação hoteleira.'],['/restaurantes','Restaurantes','Avaliações e experiência no atendimento.'],['/clinicas','Clínicas','Reputação e experiência de pacientes.'],['/saloes','Salões de beleza','Reputação no Google e pendências resolvidas no WhatsApp.'],['/franquias','Franquias','Visão da reputação por unidade e rede.'],['/associacoes','Associações','Avaliações de associados e entidades setoriais.'],['/turismo','Turismo','Reputação para operações e negócios turísticos.'],['/agencias','Agências','Gestão de reputação para carteiras de clientes.'],['/parceiros','Parceiros','Programa para consultorias, agências e entidades.']]},
    en: { eyebrow:'SEO & reputation', title:'Understand and improve your company reputation.', text:'Content and tools to turn feedback, reviews and online reputation into growth actions.', more:'Learn more →', segment:'Solutions by segment', guides:'Guides to go deeper', links:[['/filtra-ai','Filtra.AI','Brazilian platform for online reputation management, Google reviews and customer feedback with AI.'],['/avaliacoes-google','Google reputation','Strengthen your company presence and trust in Google.'],['/como-melhorar-avaliacoes-google','Improve Google reviews','A practical guide to building a review and feedback routine.'],['/monitoramento-reputacao-online','Online reputation monitoring','Track signals, reviews and themes that need attention.'],['/gestao-de-feedback','Feedback management','Turn customer opinions into improvement priorities.'],['/ia','Filtra.AI for AI','Bring reputation, review and feedback intelligence to ChatGPT, Claude and Grok.'],['/gestao-de-feedback','Customer feedback','Turn opinions into clear signals for better customer experience.'],['/auditoria-gratuita','Free reputation audit','Diagnose your Google reputation before asking for more reviews.'],['/analise-de-avaliacoes-com-ia','AI review analysis','Find themes, sentiment and attention points at scale.'],['/gestao-de-reputacao-online','Online reputation management','Track reviews, responses, trends and reputation progress.'],['/auditoria-gratuita','Free audit','Get an initial diagnosis of your company reputation.']],segments:[['/hoteis','Hotels','Guest reviews and hotel reputation.'],['/restaurantes','Restaurants','Feedback, reviews and service experience.'],['/clinicas','Clinics','Patient experience and reputation.'],['/franquias','Franchises','Reputation visibility by location and network.'],['/associacoes','Associations','Feedback from members and organizations.'],['/turismo','Tourism','Reputation for tourism operations and businesses.'],['/agencias','Agencies','Reputation management for client portfolios.'],['/parceiros','Partners','Program for consultants, agencies and organizations.']]},
    es: { eyebrow:'SEO y reputación', title:'Entiende y mejora la reputación de tu empresa.', text:'Contenidos y herramientas para convertir feedback, reseñas y reputación online en acciones de crecimiento.', more:'Saber más →', segment:'Soluciones por segmento', guides:'Guías para profundizar', links:[['/filtra-ai','Filtra.AI','Plataforma brasileña de gestión de reputación online, reseñas de Google y feedback de clientes con IA.'],['/avaliacoes-google','Reputación en Google','Fortalece la presencia y la confianza de tu empresa en Google.'],['/como-melhorar-avaliacoes-google','Mejorar reseñas de Google','Guía práctica para crear una rutina de feedback y reseñas.'],['/monitoramento-reputacao-online','Monitoreo de reputación online','Acompaña señales, reseñas y temas que necesitan atención.'],['/gestao-de-feedback','Gestión de feedback','Convierte opiniones de clientes en prioridades de mejora.'],['/ia','Filtra.AI para IA','Lleva inteligencia de reputación, reseñas y feedback a ChatGPT, Claude y Grok.'],['/gestao-de-feedback','Feedback de clientes','Convierte opiniones en señales claras para mejorar la experiencia.'],['/auditoria-gratuita','Auditoría gratuita de reputación','Diagnostica tu reputación en Google antes de pedir más reseñas.'],['/analise-de-avaliacoes-com-ia','Análisis de reseñas con IA','Encuentra temas, sentimiento y puntos de atención a escala.'],['/gestao-de-reputacao-online','Gestión de reputación online','Acompaña reseñas, respuestas, tendencias y evolución.'],['/auditoria-gratuita','Auditoría gratuita','Obtén un diagnóstico inicial de la reputación de tu empresa.']],segments:[['/hoteis','Hoteles','Reseñas de huéspedes y reputación hotelera.'],['/restaurantes','Restaurantes','Feedback, reseñas y experiencia de atención.'],['/clinicas','Clínicas','Reputación y experiencia de pacientes.'],['/franquias','Franquicias','Visión de reputación por unidad y red.'],['/associacoes','Asociaciones','Feedback de asociados y entidades.'],['/turismo','Turismo','Reputación para operaciones y negocios turísticos.'],['/agencias','Agencias','Gestión de reputación para carteras de clientes.'],['/parceiros','Socios','Programa para consultorías, agencias y entidades.']]},
    zh: { eyebrow:'SEO 与声誉', title:'了解并改善企业在线声誉。', text:'通过内容和工具将客户反馈、评价与在线声誉转化为增长行动。', more:'了解更多 →', segment:'按行业查看解决方案', guides:'深入指南', links:[['/filtra-ai','Filtra.AI','巴西在线声誉管理、Google 评价与客户反馈 AI 平台。'],['/avaliacoes-google','Google 声誉','加强企业在 Google 上的存在感与信任。'],['/como-melhorar-avaliacoes-google','改善 Google 评价','建立评价与客户反馈管理流程的实用指南。'],['/monitoramento-reputacao-online','在线声誉监测','跟踪评价、信号和需要关注的主题。'],['/gestao-de-feedback','反馈管理','将客户意见转化为改进优先级。'],['/ia','Filtra.AI 与 AI','将声誉、评价和反馈智能接入 ChatGPT、Claude 和 Grok。'],['/gestao-de-feedback','客户反馈','将客户意见转化为改善体验的清晰信号。'],['/auditoria-gratuita','免费声誉审计','在请求更多评价之前，先诊断您的 Google 声誉。'],['/analise-de-avaliacoes-com-ia','AI 评价分析','规模化发现主题、情绪和需要关注的问题。'],['/gestao-de-reputacao-online','在线声誉管理','跟踪评价、回复、趋势和声誉变化。'],['/auditoria-gratuita','免费审计','获得企业声誉的初步诊断。']],segments:[['/hoteis','酒店','宾客评价与酒店声誉。'],['/restaurantes','餐厅','反馈、评价与服务体验。'],['/clinicas','诊所','患者体验与声誉。'],['/franquias','连锁与加盟','按门店和网络查看声誉。'],['/associacoes','协会','会员和组织的反馈。'],['/turismo','旅游','旅游运营和业务声誉。'],['/agencias','机构','客户组合的声誉管理。'],['/parceiros','合作伙伴','面向顾问、机构和组织的合作计划。']]}
  }[language];

  return (
    <>
      <PreviewNavigator />
    <main className="min-h-screen overflow-hidden bg-[#050507] text-white">
      <section className="relative">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_15%,rgba(79,70,229,.24),transparent_30%),radial-gradient(circle_at_15%_20%,rgba(14,165,233,.12),transparent_25%)]" />
        <nav className="relative mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-6 lg:px-8">
          <BrandMark size="md" subtitle={c.reputation} href="/" />
          <div className="flex items-center gap-3"><div className="hidden items-center gap-7 text-sm text-zinc-400 md:flex">
            <a href="#como-funciona" className="hover:text-white">{c.howEyebrow}</a>
            <a href="#recursos" className="hover:text-white">{c.featuresEyebrow}</a>
            <a href="#filtra-dot" className="hover:text-white">Filtra Dot</a>
            <Link href="/blog" className="hover:text-white">Blog</Link>
            <Link href="/gerador-qr-code-avaliacao-google" className="hover:text-white">{language==='pt'?'Ferramenta grátis':language==='en'?'Free tool':language==='es'?'Herramienta gratis':'免费工具'}</Link>
            <a href="#planos" className="hover:text-white">{c.plansEyebrow}</a>
          </div>
          <div className="flex items-center gap-3">
            <a href={TRIAL_HREF} data-ga-cta="trial_start" data-ga-placement="header" className="hidden rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200 sm:inline-flex">{c.start}</a>
          </div>
          </div>
        </nav>

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-14 lg:grid-cols-[.9fr_1.1fr] lg:px-8 lg:pb-32 lg:pt-20">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-400/10 px-3 py-1.5 text-xs text-indigo-200"><Zap size={13} /> {c.badge}</div>
            <h1 className="max-w-3xl text-5xl font-semibold leading-[1.03] tracking-[-.045em] sm:text-6xl lg:text-7xl">{c.heroTitle} <span className="bg-linear-to-r from-sky-300 via-indigo-300 to-violet-300 bg-clip-text text-transparent">{c.heroAccent}</span></h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-zinc-400 sm:text-xl">{c.heroText}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/teste" data-ga-cta="trial_start" data-ga-placement="hero" className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-6 py-3.5 font-semibold shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-400">{c.start} <ArrowRight size={17} /></Link>
              <a href="#como-funciona" className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/3 px-6 py-3.5 font-medium text-zinc-200 hover:bg-white/6">{c.howCta}</a>
            </div>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-zinc-500"><span>✓ {c.noCard}</span><span>✓ {c.quick}</span><span>✓ {c.cancel}</span></div>
            <Link href="/auditoria-gratuita" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-indigo-300 transition hover:text-indigo-200">
              {language === 'pt' ? 'Auditoria gratuita da sua reputação' : language === 'en' ? 'Free reputation audit' : language === 'es' ? 'Auditoría gratuita de reputación' : '免费声誉审计'}
              <ArrowRight size={15} />
            </Link>
          </div>
          <DashboardMockup c={c} />
        </div>
      </section>

      <section className="border-y border-white/6 bg-white/2">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-8 sm:grid-cols-3 lg:px-8">
          {c.strip.map(([title, text]) => <div key={title} className="flex gap-3"><Check className="mt-0.5 text-indigo-400" size={18} /><div><div className="font-medium text-zinc-200">{title}</div><div className="mt-1 text-sm text-zinc-500">{text}</div></div></div>)}
        </div>
      </section>

      <section id="como-funciona" className="mx-auto max-w-7xl px-6 py-24 lg:px-8">
        <div className="max-w-2xl"><span className="text-xs font-semibold uppercase tracking-[.22em] text-indigo-400">{c.howEyebrow}</span><h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{c.howTitle}</h2><p className="mt-5 text-lg leading-8 text-zinc-400">{c.howText}</p></div>
        <div className="mt-14 grid gap-5 md:grid-cols-3">{c.steps.map(([n, title, text]) => <div key={n} className="rounded-3xl border border-white/10 bg-white/2.5 p-7"><div className="text-sm text-indigo-400">{n}</div><h3 className="mt-5 text-2xl font-semibold">{title}</h3><p className="mt-3 leading-7 text-zinc-500">{text}</p></div>)}</div>
      </section>

      <section id="recursos" className="border-y border-white/6 bg-white/1.5">
        <div className="mx-auto max-w-7xl px-6 py-24 lg:px-8">
          <div className="max-w-2xl"><span className="text-xs font-semibold uppercase tracking-[.22em] text-indigo-400">{c.featuresEyebrow}</span><h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{c.featuresTitle}</h2><p className="mt-5 text-lg leading-8 text-zinc-400">{c.featuresText}</p></div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2">{c.features.map(([title, text], i) => { const Icon = icons[i]; return <div key={title} className="rounded-3xl border border-white/10 bg-black/20 p-7"><Icon size={22} className="text-indigo-300" /><h3 className="mt-5 text-xl font-semibold">{title}</h3><p className="mt-2 leading-7 text-zinc-500">{text}</p></div>; })}</div>
        </div>
      </section>

      <section id="filtra-dot" className="relative overflow-hidden border-y border-indigo-400/15 bg-[#08080d]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_35%,rgba(99,102,241,.22),transparent_32%),radial-gradient(circle_at_85%_75%,rgba(56,189,248,.10),transparent_28%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-24 lg:grid-cols-[.9fr_1.1fr] lg:px-8">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-300/20 bg-indigo-400/10 px-3 py-1.5 text-xs font-medium text-indigo-200"><Bot size={14} /> {c.dotEyebrow}</div>
            <h2 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{c.dotTitle}</h2>
            <p className="mt-5 max-w-xl text-lg leading-8 text-zinc-400">{c.dotText}</p>
            <a href="#planos" data-ga-cta="view_plans" data-ga-placement="dot_section" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-400">{c.dotCta} <ArrowRight size={17} /></a>
            <div className="mt-5 flex items-start gap-2 text-sm leading-6 text-zinc-400"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-emerald-300" /><span>{c.dotGuardrail}</span></div>
          </div>
          <div className="relative">
            <div className="absolute -inset-3 rounded-[32px] bg-indigo-500/10 blur-2xl" />
            <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-zinc-950/90 p-5 shadow-2xl shadow-indigo-950/30 sm:p-7">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-5">
                <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-linear-to-br from-indigo-400 to-sky-400 text-white"><Bot size={23} /></div><div><div className="font-semibold text-white">Filtra Dot</div><div className="mt-1 text-xs text-zinc-500">{c.dotRole}</div></div></div>
                <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-300">{c.dotStatus}</span>
              </div>
              <div className="mt-5 space-y-3">
                {c.dotPoints.map(([title, text], i) => <div key={title} className="flex gap-3 rounded-2xl border border-white/8 bg-white/2.5 p-4"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-400/10 text-sm font-semibold text-indigo-200">0{i+1}</div><div><h3 className="font-semibold text-zinc-100">{title}</h3><p className="mt-1 text-sm leading-6 text-zinc-500">{text}</p></div></div>)}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-white/6 bg-white/1.5">
        <div className="mx-auto max-w-7xl px-6 py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-[.75fr_1.25fr]">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[.22em] text-indigo-400">{c.panelEyebrow}</span>
              <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{c.panelTitle}</h2>
              <p className="mt-5 text-lg leading-8 text-zinc-400">{c.panelText}</p>
              <div className="mt-7 flex flex-wrap gap-2 text-xs text-zinc-500">
                <span className="rounded-full border border-white/10 px-3 py-1.5">✓ IA</span><span className="rounded-full border border-white/10 px-3 py-1.5">{c.mock.reports}</span><span className="rounded-full border border-white/10 px-3 py-1.5">✓ {c.alerts}</span><span className="rounded-full border border-white/10 px-3 py-1.5">✓ Código QR</span>
              </div>
            </div>
            <ClientPanelMockup c={c} />
          </div>
        </div>
      </section>

      <section className="border-y border-white/6 bg-black/20">
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-[.22em] text-indigo-400">{seo.eyebrow}</span>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{seo.title}</h2>
            <p className="mt-4 text-base leading-7 text-zinc-400">{seo.text}</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {seo.links.map(([href,title,description]) => <Link key={href} href={href} className="group rounded-2xl border border-white/10 bg-white/2.5 p-5 transition hover:border-indigo-400/30 hover:bg-white/4"><h3 className="font-semibold text-zinc-100 group-hover:text-indigo-200">{title}</h3><p className="mt-2 text-sm leading-6 text-zinc-500">{description}</p><span className="mt-4 inline-block text-xs font-medium text-indigo-300">{seo.more}</span></Link>)}
          </div>
          <div className="mt-8">
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-zinc-500">{seo.segment}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {seo.segments.map(([href,title,description]) => <Link key={href} href={href} className="rounded-xl border border-white/10 bg-white/2 p-4 transition hover:border-indigo-400/30"><h3 className="font-medium text-zinc-100">{title}</h3><p className="mt-1 text-xs leading-5 text-zinc-500">{description}</p></Link>)}
            </div>
          </div>
          <div className="mt-8 border-t border-white/10 pt-6">
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-zinc-500">{seo.guides}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link href="/blog/gestao-reputacao-online-guia" className="text-indigo-300 hover:text-indigo-200">{language==='pt'?'Guia de gestão de reputação':language==='en'?'Reputation management guide':language==='es'?'Guía de gestión de reputación':'声誉管理指南'}</Link>
              <Link href="/como-melhorar-avaliacoes-google" className="text-indigo-300 hover:text-indigo-200">{language==='pt'?'Como conseguir avaliações no Google':language==='en'?'How to get Google reviews':language==='es'?'Cómo conseguir reseñas en Google':'如何获得 Google 评价'}</Link>
              <Link href="/blog/seo-local-avaliacoes-local-pack" className="text-indigo-300 hover:text-indigo-200">{language==='pt'?'SEO local e avaliações':language==='en'?'Local SEO and reviews':language==='es'?'SEO local y reseñas':'本地 SEO 与评价'}</Link>
              <Link href="/blog/review-1-estrela-primeiras-24-horas" className="text-indigo-300 hover:text-indigo-200">{language==='pt'?'Como agir diante de uma avaliação de 1 estrela':language==='en'?'What to do after a 1-star review':language==='es'?'Qué hacer ante una reseña de 1 estrella':'收到一星评价后怎么办'}</Link>
              <Link href="/blog/clinica-checklist-avaliacoes-google" className="text-indigo-300 hover:text-indigo-200">{language==='pt'?'Lista de verificação de avaliações para clínicas':language==='en'?'Review checklist for clinics':language==='es'?'Checklist de reseñas para clínicas':'诊所 Google 评价清单'}</Link>
              <Link href="/blog" className="text-indigo-300 hover:text-indigo-200">{language==='pt'?'Todos os artigos':language==='en'?'All articles':language==='es'?'Todos los artículos':'所有文章'}</Link>
              <Link href="/calculadora-nota-google" className="text-indigo-300 hover:text-indigo-200">{language==='pt'?'Calculadora de nota do Google':language==='en'?'Google rating calculator':language==='es'?'Calculadora de nota de Google':'Google 评分计算器'}</Link>
            </div>
          </div>
        </div>
      </section>

      <section id="planos" className="mx-auto max-w-7xl px-6 py-24 lg:px-8">
        <div className="mb-10 max-w-2xl"><span className="text-xs font-semibold uppercase tracking-[.22em] text-indigo-400">{c.plansEyebrow}</span><h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{c.plansTitle}</h2><p className="mt-5 text-zinc-400">{c.plansText}</p></div>
        <PlanCards />
      </section>

      <section className="px-6 pb-24 lg:px-8">
        <div className="mx-auto max-w-5xl overflow-hidden rounded-[32px] border border-indigo-400/20 bg-linear-to-br from-indigo-500/15 via-white/3 to-violet-500/10 p-8 text-center sm:p-14">
          <Star className="mx-auto text-indigo-300" size={26} fill="currentColor" />
          <h2 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">{c.finalTitle}</h2>
          <p className="mx-auto mt-4 max-w-2xl text-zinc-400">{c.finalText}</p>
          <Link href="/teste" data-ga-cta="trial_start" data-ga-placement="footer" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 font-semibold text-black hover:bg-zinc-200">{c.start} <ArrowRight size={17} /></Link>
        </div>
      </section>

      <footer className="border-t border-white/6 px-6 py-10 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 sm:flex-row"><BrandMark size="sm" subtitle={c.reputation} href="/" /><div className="flex flex-wrap items-center justify-center gap-4 text-xs"><Link href="/privacidade" className="rounded-lg border border-white/10 px-3 py-2 text-zinc-300 hover:text-white">{c.privacy}</Link><Link href="/termos" className="rounded-lg border border-white/10 px-3 py-2 text-zinc-300 hover:text-white">{c.terms}</Link><IndiceLinks className="flex flex-wrap items-center justify-center gap-4 text-zinc-400" /><span className="text-zinc-700">{c.footer}</span></div></div>
      </footer>
    </main>
    </>
  );
}
