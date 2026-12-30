import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ChartColumn, Check, ChevronDown, MessageCircle, Package, ReceiptText, Truck, Users, Wallet, X } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Badge, Card, cx, IconBadge, List, Row } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'

const FEATURES = [
  {
    icon: Users,
    title: 'Gestão de Clientes',
    desc: 'Cadastro completo com histórico de compras, dívidas em aberto, limite de crédito e recebimentos registrados.',
  },
  {
    icon: ReceiptText,
    title: 'Pedidos & Orçamentos',
    desc: 'Crie orçamentos, converta em pedidos, acompanhe status e compartilhe PDFs direto pelo WhatsApp.',
  },
  {
    icon: Package,
    title: 'Controle de Estoque',
    desc: 'Monitore produtos, categorias e kits. Alertas automáticos para itens com estoque baixo ou zerado.',
  },
  {
    icon: Wallet,
    title: 'Financeiro Completo',
    desc: 'Faturamento, despesas, aportes, retiradas e capital disponível. Relatórios por período exportáveis em PDF.',
  },
  {
    icon: ChartColumn,
    title: 'Visão Geral',
    desc: 'O que precisa ser feito hoje, o faturamento e os rankings em uma tela, no celular.',
  },
  {
    icon: MessageCircle,
    title: 'Integração WhatsApp',
    desc: 'Envie PDFs de pedidos e orçamentos diretamente pelo WhatsApp com uma mensagem personalizada.',
  },
]

const STEPS = [
  { n: '01', title: 'Crie sua conta', desc: 'Cadastro em menos de 2 minutos. Sem cartão de crédito.' },
  { n: '02', title: 'Configure seus produtos', desc: 'Importe ou cadastre seus produtos com preços e estoque.' },
  { n: '03', title: 'Comece a vender', desc: 'Emita pedidos, controle dívidas e gere relatórios profissionais.' },
]

const PLANS = [
  {
    name: 'Base',
    price: 'R$ 29',
    period: 'por mês',
    desc: 'Para quem está começando.',
    highlight: false,
    items: [
      { label: 'Até 50 clientes',        enabled: true  },
      { label: 'Até 100 pedidos/mês',    enabled: true  },
      { label: 'Controle de estoque',    enabled: true  },
      { label: 'Relatórios em PDF',      enabled: false },
      { label: 'Integração WhatsApp',    enabled: false },
      { label: 'Suporte',    enabled: false },
    ],
    cta: 'Assinar Base',
    to: '/register',
  },
  {
    name: 'Profissional',
    price: 'R$ 99',
    period: 'por mês',
    desc: 'Para vendedores em crescimento.',
    highlight: true,
    trialNote: '3 dias grátis para testar, sem cartão',
    items: [
      { label: 'Clientes ilimitados',      enabled: true },
      { label: 'Pedidos ilimitados',       enabled: true },
      { label: 'Todas as funcionalidades', enabled: true },
      { label: 'Relatórios em PDF',        enabled: true },
      { label: 'Integração WhatsApp',      enabled: true },
      { label: 'Suporte',      enabled: true },
    ],
    cta: 'Assinar agora',
    to: '/register',
  },
  {
    name: 'IA',
    price: 'R$ 149',
    period: 'por mês',
    desc: 'Automatize suas vendas com inteligência artificial.',
    highlight: false,
    soon: true,
    items: [
      { label: 'Tudo do Profissional',          enabled: true },
      { label: 'Chatbot para WhatsApp',         enabled: true },
      { label: 'Integração com Instagram',      enabled: true },
      { label: 'Catálogo automático via chat',  enabled: true },
      { label: 'Respostas com IA',              enabled: true },
      { label: 'Relatórios com insights de IA', enabled: true },
    ],
    cta: 'Em breve',
    to: '#',
  },
]

const FAQS = [
  {
    q: 'Preciso de cartão de crédito para começar?',
    a: 'Não. Você pode testar o RinoSeller gratuitamente por 3 dias, sem informar cartão. Os dados de pagamento só são pedidos quando você decide assinar um plano.',
  },
  {
    q: 'Posso mudar de plano depois?',
    a: 'Sim, a qualquer momento. Se fizer upgrade, a diferença é cobrada proporcionalmente. Se fizer downgrade, o novo valor passa a valer no próximo ciclo.',
  },
  {
    q: 'Meus dados ficam seguros?',
    a: 'Todos os dados são armazenados com criptografia e backups automáticos. Você tem controle total e pode exportar ou excluir suas informações quando quiser.',
  },
  {
    q: 'O sistema funciona no celular?',
    a: 'Sim. O RinoSeller é totalmente responsivo e funciona bem em qualquer dispositivo — celular, tablet ou computador, direto pelo navegador.',
  },
  {
    q: 'Como funciona o envio de PDFs pelo WhatsApp?',
    a: 'Ao finalizar um pedido ou orçamento, você clica em "Enviar no WhatsApp". O sistema gera o PDF automaticamente e abre o WhatsApp com a mensagem e o arquivo prontos para enviar.',
  },
  {
    q: 'Tenho suporte se tiver dúvidas?',
    a: 'Sim. No plano Básico o suporte é por e-mail. No Profissional o atendimento é prioritário, com resposta mais rápida.',
  },
]

const PRIMARY = 'inline-flex h-12 items-center justify-center rounded-full bg-accent px-6 text-[15px] font-medium text-onaccent transition hover:opacity-90'
const SECONDARY = 'inline-flex h-12 items-center justify-center rounded-full border border-line bg-surface px-6 text-[15px] font-medium transition hover:bg-ink/5'

const Title = ({ children }: { children: string }) => (
  <h2 className="mb-8 text-3xl font-medium tracking-[-0.045em] sm:text-4xl">{children}</h2>
)

export function LandingPage() {
  const { isAuthenticated } = useAuth()
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  return (
    <div className="min-h-dvh pt-[env(safe-area-inset-top)]">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
        <Logo />
        <div className="flex items-center gap-1">
          <Link to="/login" className="flex h-11 items-center rounded-full px-4 text-[15px] font-medium text-muted hover:bg-ink/5">Entrar</Link>
          <Link to="/register" className="hidden h-11 items-center rounded-full bg-accent px-5 text-[15px] font-medium text-onaccent hover:opacity-90 sm:flex">Criar conta</Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-24 px-5 pb-20 pt-10 sm:pt-16">
        <section className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <h1 className="text-[48px] font-medium leading-[1.02] tracking-[-0.055em] sm:text-[68px]">Venda mais.<br />Controle tudo.</h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">
              Pedidos, clientes, estoque e finanças em um único lugar. Rápido, simples e feito para vendedores de verdade.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className={PRIMARY}>Começar agora</Link>
              <Link to="/login" className={SECONDARY}>Já tenho conta</Link>
            </div>
          </div>
          <div aria-hidden className="pointer-events-none mx-auto w-full max-w-sm space-y-3">
            <Card className="p-5">
              <p className="text-sm text-subtle">Faturamento do mês</p>
              <p className="mt-1 text-[38px] font-medium leading-none tracking-[-0.045em]">R$ 18.420,00</p>
              <p className="mt-2 text-sm text-subtle"><span className="font-medium text-success">12% a mais</span> que no mês passado</p>
            </Card>
            <List>
              <Row left={<IconBadge icon={Truck} tone="accent" />} title="Entregar 3 vendas" detail="Ana, Cláudia, Renata" chevron />
              <Row left={<IconBadge icon={ReceiptText} tone="info" />} title="Faturar 2 vendas" detail="Marina, Paula" chevron />
              <Row left={<IconBadge icon={Package} />} title="4 produtos acabando" detail="Shampoo, Máscara" chevron />
            </List>
          </div>
        </section>

        <section id="funcionalidades">
          <Title>Tudo que você precisa, em um só lugar.</Title>
          <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(f => (
              <div key={f.title}>
                <f.icon className="size-6 text-accent" />
                <h3 className="mt-3 text-[17px] font-medium tracking-[-0.02em]">{f.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="como-funciona">
          <Title>Como funciona</Title>
          <ol className="grid gap-8 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.n} className="border-t-2 border-accent pt-4">
                <p className="text-sm text-subtle">Passo {i + 1}</p>
                <h3 className="mt-1 text-[17px] font-medium tracking-[-0.02em]">{s.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{s.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="planos">
          <Title>Simples e transparente.</Title>
          <div className="grid items-stretch gap-4 md:grid-cols-3">
            {PLANS.map(p => (
              <Card key={p.name} className={cx('flex flex-col p-6', p.highlight && '!border-2 !border-accent')}>
                <div className="flex h-7 items-center justify-between">
                  <p className="text-[17px] font-medium">{p.name}</p>
                  {p.highlight && <Badge tone="accent">Mais popular</Badge>}
                  {p.soon && <Badge>Em breve</Badge>}
                </div>
                <p className="mt-3 text-[38px] font-medium leading-none tracking-[-0.045em]">{p.price} <span className="text-sm tracking-normal text-subtle">{p.period}</span></p>
                <p className="mt-3 text-[15px] text-muted">{p.desc}</p>
                {p.trialNote && <p className="mt-1 text-sm font-medium text-accent">{p.trialNote}</p>}
                <ul className="mb-6 mt-5 flex-1 space-y-2.5">
                  {p.items.map(({ label, enabled }) => (
                    <li key={label} className={cx('flex items-center gap-2.5 text-[15px]', enabled ? 'text-muted' : 'text-subtle line-through opacity-70')}>
                      {enabled ? <Check className="size-4 shrink-0 text-accent" /> : <X className="size-4 shrink-0" />}{label}
                    </li>
                  ))}
                </ul>
                {!p.soon && <Link to={p.to} className={p.highlight ? PRIMARY : SECONDARY}>{p.cta}</Link>}
              </Card>
            ))}
          </div>
          <p className="mt-4 text-sm text-subtle">Sem surpresas. Cancele quando quiser.</p>
        </section>

        <section className="max-w-2xl">
          <Title>Dúvidas? A gente responde.</Title>
          <Card className="divide-y divide-line">
            {FAQS.map((item, i) => (
              <div key={item.q}>
                <button type="button" aria-expanded={openFaq === i} onClick={() => setOpenFaq(openFaq === i ? null : i)} className="flex min-h-[60px] w-full items-center justify-between gap-4 px-5 py-3 text-left">
                  <span className="text-[15px] font-medium">{item.q}</span>
                  <ChevronDown className={cx('size-5 shrink-0 text-subtle transition-transform', openFaq === i && 'rotate-180')} />
                </button>
                {openFaq === i && <p className="px-5 pb-5 text-[15px] leading-relaxed text-muted">{item.a}</p>}
              </div>
            ))}
          </Card>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-col justify-between gap-4 px-5 py-8 text-sm text-subtle sm:flex-row">
          <div className="space-y-2">
            <p>© {new Date().getFullYear()} RinoSeller. Todos os direitos reservados.</p>
            <p className="flex gap-5">
              <Link to="/termos" className="hover:text-ink">Termos de uso</Link>
              <Link to="/privacidade" className="hover:text-ink">Política de privacidade</Link>
            </p>
          </div>
          <p>LGPD, suporte e dúvidas em geral<br /><a href="mailto:contato@rinoseller.com" className="hover:text-ink">contato@rinoseller.com</a></p>
        </div>
      </footer>
    </div>
  )
}
