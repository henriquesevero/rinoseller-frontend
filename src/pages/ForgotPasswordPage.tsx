import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PasswordInput } from '../components/PasswordInput'
import { AuthLayout } from '../components/AuthLayout'

type Step = 'email' | 'code' | 'password' | 'done'

const STEPS = [
  { n: '1', title: 'Informe seu e-mail', desc: 'Vamos enviar um código de verificação para o e-mail cadastrado na sua conta.' },
  { n: '2', title: 'Confirme o código', desc: 'Cole ou digite o código de 6 dígitos recebido no seu e-mail.' },
  { n: '3', title: 'Crie uma nova senha', desc: 'Defina uma nova senha e volte a acessar sua conta normalmente.' },
]

const TITLES: Record<Step, { title: string; subtitle: string }> = {
  email:    { title: 'Recuperar senha',     subtitle: 'Informe o e-mail cadastrado na sua conta.' },
  code:     { title: 'Verifique seu e-mail', subtitle: 'Digite o código de 6 dígitos que enviamos.' },
  password: { title: 'Nova senha',          subtitle: 'Escolha uma nova senha para sua conta.' },
  done:     { title: 'Tudo certo!',         subtitle: 'Sua senha foi redefinida com sucesso.' },
}

export function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [step,     setStep]     = useState<Step>('email')
  const [email,    setEmail]    = useState('')
  const [code,     setCode]     = useState('')
  const [password, setPassword] = useState('')
  const [confirm,  setConfirm]  = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')

  const handleSendCode = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const res  = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Erro ao processar.'); return }
      setStep('code')
    } catch {
      setError('Sem conexão com o servidor.')
    } finally {
      setLoading(false)
    }
  }

  const handleCodeChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 6)
    setCode(digits)
    if (digits.length === 6) setStep('password')
  }

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (password !== confirm) { setError('As senhas não coincidem.'); return }
    if (password.length < 6)  { setError('A senha deve ter ao menos 6 caracteres.'); return }

    setLoading(true)
    try {
      const res  = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: code, password }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Código inválido ou expirado.'); return }
      setStep('done')
      setTimeout(() => navigate('/login', { replace: true }), 2500)
    } catch {
      setError('Sem conexão com o servidor.')
    } finally {
      setLoading(false)
    }
  }

  const { title, subtitle } = TITLES[step]

  return (
    <AuthLayout
      title={title}
      subtitle={subtitle}
      leftContent={
        <>
          <p className="text-sm text-white/75 mb-4">Recuperação de senha</p>
          <h2 className="text-3xl font-medium tracking-[-0.04em] text-white leading-snug mb-10">
            Recupere o acesso<br />à sua conta em poucos passos.
          </h2>
          <div className="space-y-8">
            {STEPS.map((s, i) => (
              <div key={s.n} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div className="w-8 h-8 rounded-full bg-white/20 border border-white/40 flex items-center justify-center flex-shrink-0">
                    <span className="text-xs font-medium text-white">{s.n}</span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className="w-px flex-1 mt-2 bg-gradient-to-b from-white/30 to-transparent min-h-[28px]" />
                  )}
                </div>
                <div className="pb-2">
                  <p className="text-[15px] font-medium text-white mb-1">{s.title}</p>
                  <p className="text-sm text-white/75 leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      }
      footer={
        step !== 'done' && (
          <Link to="/login" className="text-subtle hover:text-ink text-sm transition-colors">
            ← Voltar para o login
          </Link>
        )
      }
    >
      {step === 'email' && (
        <form onSubmit={handleSendCode} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-muted mb-1.5">
              E-mail cadastrado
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

          {error && (
            <div className="bg-danger/10 rounded-xl px-4 py-2.5 text-center">
              <p className="text-danger text-sm">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !email}
            className="w-full bg-accent hover:opacity-90 disabled:opacity-40 text-onaccent font-medium py-3 rounded-full transition text-[15px] text-center mt-2"
          >
            {loading ? 'Enviando...' : 'Enviar código'}
          </button>
        </form>
      )}

      {step === 'code' && (
        <div className="space-y-4">
          <p className="text-subtle text-sm text-center leading-relaxed">
            Cole ou digite o código de 6 dígitos enviado para <span className="text-ink">{email}</span>.
          </p>

          <input
            type="text"
            value={code}
            onChange={e => handleCodeChange(e.target.value)}
            placeholder="000000"
            maxLength={6}
            autoFocus
            className="w-full h-12 bg-alt border border-line focus:border-accent text-ink rounded-xl px-3.5 text-[15px] outline-none tracking-[0.3em] text-center font-mono"
          />

          {error && (
            <div className="bg-danger/10 rounded-xl px-4 py-2.5 text-center">
              <p className="text-danger text-sm">{error}</p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setStep('password')}
            disabled={code.length !== 6}
            className="w-full bg-accent hover:opacity-90 disabled:opacity-40 text-onaccent font-medium py-3 rounded-full transition text-[15px] text-center mt-2"
          >
            Continuar
          </button>

          <button
            type="button"
            onClick={() => { setStep('email'); setCode(''); setError('') }}
            className="block w-full text-center text-subtle hover:text-ink text-sm transition-colors"
          >
            ← Usar outro e-mail
          </button>
        </div>
      )}

      {step === 'password' && (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-muted mb-1.5">
              Nova senha
            </label>
            <PasswordInput
              value={password}
              onChange={setPassword}
              placeholder="mínimo 6 caracteres"
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-muted mb-1.5">
              Confirmar nova senha
            </label>
            <PasswordInput
              value={confirm}
              onChange={setConfirm}
              placeholder="repita a senha"
              autoComplete="new-password"
            />
          </div>

          {error && (
            <div className="bg-danger/10 rounded-xl px-4 py-2.5 text-center">
              <p className="text-danger text-sm">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !password || !confirm}
            className="w-full bg-accent hover:opacity-90 disabled:opacity-40 text-onaccent font-medium py-3 rounded-full transition text-[15px] text-center mt-2"
          >
            {loading ? 'Salvando...' : 'Salvar nova senha'}
          </button>

          <button
            type="button"
            onClick={() => { setStep('code'); setError('') }}
            className="block w-full text-center text-subtle hover:text-ink text-sm transition-colors"
          >
            ← Voltar
          </button>
        </form>
      )}

      {step === 'done' && (
        <div className="text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-success/10 flex items-center justify-center mx-auto">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-success" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <p className="text-ink font-semibold">Senha redefinida!</p>
          <p className="text-subtle text-sm">Redirecionando para o login...</p>
        </div>
      )}
    </AuthLayout>
  )
}
