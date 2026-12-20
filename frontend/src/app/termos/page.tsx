'use client';
import Link from 'next/link';
import { BrandMark } from '../components/BrandMark';
import { PreviewNavigator } from '../components/PreviewNavigator';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useLanguage, type Language } from '../Contexts/LanguageContext';

const email = 'founder@filtraai.com';

type Copy = {
  title: string;
  date: string;
  intro: string;
  accept: string;
  cancel: string;
  support: string;
  home: string;
  privacy: string;
  deletion: string;
  login: string;
  sections: [string, string][];
};

const copy: Record<Language, Copy> = {
  pt: {
    title: 'Termos de Uso e Contrato de Assinatura SaaS',
    date: 'FILTRA.AI — Versão 10 de dezembro de 2026',
    intro:
      'Contrato de prestação de serviços SaaS de gestão de reputação online, avaliações e feedback de clientes. Planos: Inicial, Pro, Ultra, Corporativo e Enterprise. Meios de pagamento: PayPal e Mercado Pago.',
    accept:
      'O aceite vinculante ocorre no checkout ou no cadastro do trial, com caixa não pré-marcada.',
    cancel:
      'Cancelamento: pelo painel ou suporte. O acesso permanece até o fim do período já pago, observadas as regras legais de reembolso e o direito de arrependimento quando aplicável.',
    support: 'Suporte',
    home: 'Voltar ao início',
    privacy: 'Política de Privacidade',
    deletion: 'Exclusão de dados',
    login: 'Login',
    sections: [
      [
        '1. Serviço',
        'A Filtra.AI oferece ferramentas para coletar, organizar e analisar feedback e avaliações, identificar temas, gerar relatórios e auxiliar a empresa cliente no atendimento e na gestão da reputação online. Funcionalidades, limites e canais disponíveis podem variar conforme o plano contratado e as integrações ativadas pela empresa cliente.',
      ],
      [
        '2. Conta e responsabilidade pelo uso',
        'A empresa cliente é responsável pelas informações fornecidas, pelas pessoas autorizadas a acessar sua conta, pela configuração das integrações e pelo conteúdo que envia, aprova ou publica por meio da plataforma. O uso deve respeitar a legislação aplicável e os direitos de terceiros.',
      ],
      [
        '3. WhatsApp e Meta',
        'Quando a empresa cliente conecta o WhatsApp Business, ela autoriza a Filtra.AI a operar a integração em seu nome dentro das permissões concedidas. A empresa cliente deve ter base legal e, quando exigido, consentimento para contatar seus clientes; deve respeitar as políticas da Meta e do WhatsApp, as regras de mensagens e de modelos aplicáveis e não deve enviar spam, conteúdo enganoso ou comunicações sem autorização. A disponibilidade, os limites e a cobrança de mensagens pela Meta podem variar conforme as regras e tarifas da própria Meta.',
      ],
      [
        '4. Inteligência artificial',
        'Algumas funcionalidades utilizam inteligência artificial, incluindo a Groq como provedora, para analisar feedback, identificar temas e gerar ou auxiliar respostas. Conteúdo gerado ou auxiliado por IA pode conter erros e deve ser revisado pela empresa cliente antes do envio ou da publicação, quando a funcionalidade permitir essa revisão. A Filtra.AI não garante que uma resposta sugerida seja adequada a todos os casos.',
      ],
      [
        '5. Avaliações e reputação',
        'A empresa cliente não deve usar a plataforma para manipular avaliações, induzir avaliações falsas ou enganosas, condicionar benefícios a avaliações positivas ou descumprir regras das plataformas de avaliação. A Filtra.AI não garante nota, posição, volume de avaliações ou resultado comercial específico.',
      ],
      [
        '6. Dados pessoais',
        'O tratamento de dados pessoais é descrito na Política de Privacidade. Em regra, a empresa cliente atua como Controladora dos dados de seus clientes e a Filtra.AI como Operadora, dentro das instruções e limites contratuais. Instruções para exclusão de dados estão na página de Exclusão de dados.',
      ],
      [
        '7. Serviços de terceiros',
        'A plataforma pode depender de serviços de terceiros, como Meta/WhatsApp, provedores de inteligência artificial, hospedagem, pagamentos e e-mail. Indisponibilidade, limites ou alterações desses serviços podem afetar funcionalidades integradas.',
      ],
      [
        '8. Alterações',
        'Estes Termos podem ser atualizados por mudanças no produto, nas integrações, nos fornecedores ou na legislação. A versão vigente e sua data serão publicadas nesta página.',
      ],
    ],
  },
  en: {
    title: 'SaaS Terms of Use and Subscription Agreement',
    date: 'FILTRA.AI — Version December 10, 2026',
    intro:
      'SaaS service agreement for online reputation, review and customer-feedback management. Plans: Initial, Pro, Ultra, Corporate and King. Payment methods: PayPal and Mercado Pago.',
    accept:
      'Binding acceptance occurs at checkout or trial registration, with an unchecked acceptance box.',
    cancel:
      'Cancellation: through the dashboard or support. Access remains until the end of the paid period, subject to applicable refund and withdrawal rights.',
    support: 'Support',
    home: 'Back to home',
    privacy: 'Privacy Policy',
    deletion: 'Data deletion',
    login: 'Sign in',
    sections: [
      [
        '1. Service',
        'Filtra.AI provides tools to collect, organize and analyze feedback and reviews, identify themes, generate reports and assist customer businesses with support and online-reputation management. Features, limits and channels may vary by plan and enabled integrations.',
      ],
      [
        '2. Account and responsible use',
        'The customer business is responsible for information provided, people authorized to access its account, integration settings and content it sends, approves or publishes through the platform. Use must comply with applicable law and third-party rights.',
      ],
      [
        '3. WhatsApp and Meta',
        'When a customer business connects WhatsApp Business, it authorizes Filtra.AI to operate the integration on its behalf within the permissions granted. The customer business must have a legal basis and, where required, consent to contact its customers; must comply with Meta and WhatsApp policies and applicable messaging and template rules; and must not send spam, misleading content or unauthorized communications. Meta message availability, limits and charges may vary under Meta’s own rules and rates.',
      ],
      [
        '4. Artificial intelligence',
        'Some features use artificial intelligence, including Groq as a provider, to analyze feedback, identify themes and generate or assist replies. AI-generated or AI-assisted content may contain errors and should be reviewed by the customer business before sending or publication where the feature allows such review.',
      ],
      [
        '5. Reviews and reputation',
        'The customer business must not use the platform to manipulate reviews, induce false or misleading reviews, condition benefits on positive reviews, or violate review-platform rules. Filtra.AI does not guarantee ratings, rankings, review volume or specific commercial results.',
      ],
      [
        '6. Personal data',
        'Personal-data processing is described in the Privacy Policy. Generally, the customer business acts as Controller of its customers’ data and Filtra.AI as Processor, within contractual instructions and limits. Data-deletion instructions are available on the Data deletion page.',
      ],
      [
        '7. Third-party services',
        'The platform may depend on third-party services such as Meta/WhatsApp, AI providers, hosting, payments and email. Outages, limits or changes to those services may affect integrated features.',
      ],
      [
        '8. Changes',
        'These Terms may be updated to reflect changes in the product, integrations, providers or law. The current version and date will be published on this page.',
      ],
    ],
  },
  es: {
    title: 'Términos de Uso y Contrato de Suscripción SaaS',
    date: 'FILTRA.AI — Versión 10 de diciembre de 2026',
    intro:
      'Contrato de servicios SaaS de gestión de reputación online, reseñas y comentarios de clientes. Planes: Inicial, Pro, Ultra, Corporativo y Enterprise. Pagos: PayPal y Mercado Pago.',
    accept:
      'La aceptación vinculante ocurre en el checkout o registro de prueba, con una casilla no marcada previamente.',
    cancel:
      'Cancelación: desde el panel o soporte. El acceso permanece hasta el final del período pagado, sujeto a las reglas legales aplicables.',
    support: 'Soporte',
    home: 'Volver al inicio',
    privacy: 'Política de Privacidad',
    deletion: 'Eliminación de datos',
    login: 'Iniciar sesión',
    sections: [
      [
        'WhatsApp, Meta e inteligencia artificial',
        'Cuando la empresa cliente conecta WhatsApp Business, autoriza a Filtra.AI a operar la integración en su nombre dentro de los permisos concedidos. La empresa cliente debe contar con base legal y, cuando sea necesario, consentimiento para contactar a sus clientes, respetar las políticas de Meta y WhatsApp y no enviar spam ni comunicaciones no autorizadas. Algunas funciones utilizan inteligencia artificial, incluida Groq como proveedor, para analizar comentarios y generar o ayudar a redactar respuestas, que deben revisarse antes de su envío cuando la funcionalidad lo permita.',
      ],
    ],
  },
  zh: {
    title: 'SaaS 使用条款与订阅协议',
    date: 'FILTRA.AI — 版本：2026年12月10日',
    intro:
      '在线声誉、评价与客户反馈管理 SaaS 服务协议。方案：Inicial、Pro、Ultra、Corporativo 和 Enterprise。支付方式：PayPal 和 Mercado Pago。',
    accept: '具有约束力的同意在结账或试用注册时完成，确认框默认不勾选。',
    cancel:
      '取消：可通过面板或客服完成。访问权限持续到已付款周期结束，并遵守适用的退款和撤销权规则。',
    support: '客服',
    home: '返回首页',
    privacy: '隐私政策',
    deletion: '数据删除',
    login: '登录',
    sections: [
      [
        'WhatsApp、Meta 与人工智能',
        '当客户企业连接 WhatsApp Business 时，即授权 Filtra.AI 在所授予权限范围内代表其运行该集成。客户企业必须确保联系客户具有法律依据并在需要时取得同意，遵守 Meta 和 WhatsApp 政策，且不得发送垃圾信息或未经授权的通信。部分功能使用包括 Groq 在内的人工智能服务商分析反馈并生成或辅助回复；在功能允许审核时，应在发送前审核相关内容。',
      ],
    ],
  },
};

export default function TermosPage() {
  const { language } = useLanguage();
  const c = copy[language];
  return (
    <div className="min-h-screen bg-black font-sans text-zinc-100">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 pb-4 pt-6">
        <BrandMark size="md" subtitle="Reputation" href="/preview" />
        <LanguageSwitcher />
      </header>
      <PreviewNavigator />
      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-16">
        <h1 className="text-2xl font-bold tracking-tight">{c.title}</h1>
        <p className="text-sm text-zinc-400">{c.date}</p>
        <p className="text-sm leading-relaxed text-zinc-300">{c.intro}</p>
        {c.sections.map(([heading, text]) => (
          <section key={heading} className="space-y-3">
            <h2 className="text-base font-semibold text-zinc-100">{heading}</h2>
            <p className="text-sm leading-relaxed text-zinc-300">{text}</p>
          </section>
        ))}
        <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 text-sm leading-relaxed text-zinc-300">
          <p>{c.accept}</p>
          <p>{c.cancel}</p>
          <p>
            <strong className="text-zinc-100">{c.support}:</strong>{' '}
            <a href={`mailto:${email}`} className="text-indigo-400 underline">
              {email}
            </a>
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link href="/preview" className="text-indigo-400 underline">
            {c.home}
          </Link>
          <Link href="/privacidade" className="text-zinc-400 underline">
            {c.privacy}
          </Link>
          <Link href="/exclusao-de-dados" className="text-zinc-400 underline">
            {c.deletion}
          </Link>
          <Link href="/login" className="text-zinc-400 underline">
            {c.login}
          </Link>
        </div>
      </main>
    </div>
  );
}
