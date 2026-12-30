import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { SplashScreen } from '../components/SplashScreen'
import { AuthErrorBanner } from '../components/AuthErrorBanner'
import { PasswordInput } from '../components/PasswordInput'

const HIGHLIGHTS = [
  {
    title: 'Pedidos e orçamentos em segundos',
    desc: 'Crie, envie e acompanhe pedidos direto pelo celular, com PDF no WhatsApp.',
  },
  {
    title: 'Controle total do seu financeiro',
    desc: 'Veja faturamento, dívidas em aberto e capital disponível em tempo real.',
  },
  {
    title: 'Estoque sempre atualizado',
    desc: 'Alertas automáticos para produtos zerados ou com estoque baixo.',
  },
]

export function LoginPage() {
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [email,      setEmail]      = useState('')
  const [password,   setPassword]   = useState('')
  const [error,      setError]      = useState('')
  const [errorCode,  setErrorCode]  = useState<string | undefined>(undefined)
  const [loading,    setLoading]    = useState(false)
  const [showSplash, setShowSplash] = useState(false)
  const [fadingOut,  setFadingOut]  = useState(false)

  if (isAuthenticated && !showSplash) return <Navigate to="/dashboard" replace />

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setErrorCode(undefined)
    const result = await login(email.trim(), password)
    if (result.ok) {
      setShowSplash(true)
      setTimeout(() => setFadingOut(true), 900)
      setTimeout(() => navigate('/dashboard', { replace: true }), 1200)
    } else {
      setError(result.error ?? 'Usuário ou senha incorretos.')
      setErrorCode(result.code)
      setLoading(false)
    }
  }

  if (showSplash) return <SplashScreen fadingOut={fadingOut} />

  return (
    <div className="min-h-dvh flex">

      {/* ── Lado esquerdo ── */}
      <div className="hidden lg:flex flex-col justify-between w-[480px] flex-shrink-0 bg-[#28AEA4] px-14 py-12 relative overflow-hidden">
        <div className="absolute bottom-[-80px] right-[-80px] w-[300px] h-[300px] bg-white rounded-full blur-[120px] opacity-[0.08] pointer-events-none" />

        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 relative z-10">
          <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="white">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
          </div>
          <span className="text-xl font-medium tracking-[-0.04em] text-white">RinoSeller</span>
        </Link>

        {/* Conteúdo */}
        <div className="relative z-10">
          <h2 className="text-3xl font-medium tracking-[-0.04em] text-white leading-snug mb-10">
            Gerencie suas vendas com<br />
            <span className="text-white/80">mais inteligência.</span>
          </h2>

          <ul className="space-y-6">
            {HIGHLIGHTS.map(h => (
              <li key={h.title} className="flex gap-4 items-start">
                <div className="w-2 h-2 rounded-full bg-white flex-shrink-0 mt-1.5" />
                <div>
                  <p className="text-[15px] font-medium text-white mb-0.5">{h.title}</p>
                  <p className="text-sm text-white/90 leading-relaxed">{h.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div />
      </div>

      {/* ── Lado direito — formulário ── */}
      <div className="flex-1 bg-bg flex items-center justify-center p-6">
        <div className="w-full max-w-[360px]">

          <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-subtle hover:text-ink transition-colors mb-6">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
            </svg>
            Voltar para o início
          </Link>

          <div className="text-center mb-8">
            <h1 className="text-[28px] leading-tight font-medium tracking-[-0.04em] text-ink mb-1">Entrar na conta</h1>
            <p className="text-sm text-subtle">Bem-vindo de volta</p>
          </div>

          <div className="bg-surface border border-white/60 dark:border-line shadow-card rounded-3xl p-6 sm:p-7">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-muted mb-1.5">
                  E-mail
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  autoComplete="email"
                  className="w-full h-12 bg-alt border border-line focus:border-accent text-ink rounded-xl px-3.5 text-[15px] outline-none"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-muted mb-1.5">
                  Senha
                </label>
                <PasswordInput
                  value={password}
                  onChange={setPassword}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>

              {error && <AuthErrorBanner code={errorCode} message={error} email={email.trim()} />}

              <button
                type="submit"
                disabled={loading || !email || !password}
                className="w-full bg-accent hover:opacity-90 disabled:opacity-40 text-onaccent font-medium py-3 rounded-full transition text-[15px] text-center mt-2"
              >
                {loading ? 'Verificando...' : 'Entrar'}
              </button>
            </form>
          </div>

          <div className="mt-5 flex flex-col items-center gap-3">
            <Link to="/esqueci-senha" className="text-subtle hover:text-ink text-sm transition-colors">
              Esqueci minha senha
            </Link>
            <div className="flex items-center gap-3 w-full">
              <div className="flex-1 h-px bg-line" />
              <span className="text-subtle text-xs">ou</span>
              <div className="flex-1 h-px bg-line" />
            </div>
            <Link to="/register" className="text-accent hover:text-accent text-sm font-medium transition-colors">
              Criar conta
            </Link>
          </div>

        </div>
      </div>

    </div>
  )
}
