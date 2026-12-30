import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PasswordInput } from '../components/PasswordInput'
import { AuthLayout } from '../components/AuthLayout'

const STEPS = [
  { n: '1', title: 'Você pediu uma nova senha', desc: 'Recebemos sua solicitação e enviamos este link para o seu e-mail.' },
  { n: '2', title: 'Crie uma nova senha', desc: 'Escolha uma senha forte com pelo menos 6 caracteres.' },
  { n: '3', title: 'Acesse sua conta', desc: 'Use a nova senha para entrar normalmente no RinoSeller.' },
]

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [params]  = useSearchParams()
  const [code,     setCode]     = useState(params.get('code') ?? '')
  const [password, setPassword] = useState('')
  const [confirm,  setConfirm]  = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')
  const [done,     setDone]     = useState(false)

  const handleSubmit = async (e: FormEvent) => {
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
      setDone(true)
      setTimeout(() => navigate('/login', { replace: true }), 2500)
    } catch {
      setError('Sem conexão com o servidor.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title={done ? 'Tudo certo!' : 'Nova senha'}
      subtitle={done ? 'Sua senha foi redefinida com sucesso.' : 'Defina a nova senha da sua conta.'}
      leftContent={
        <>
          <p className="text-sm text-white/75 mb-4">Recuperação de senha</p>
          <h2 className="text-3xl font-medium tracking-[-0.04em] text-white leading-snug mb-10">
            Quase lá.<br />Defina sua nova senha.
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
        !done && (
          <Link to="/esqueci-senha" className="text-subtle hover:text-ink text-sm transition-colors">
            ← Voltar
          </Link>
        )
      }
    >
      {done ? (
        <div className="text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-success/10 flex items-center justify-center mx-auto">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-success" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <p className="text-ink font-semibold">Senha redefinida!</p>
          <p className="text-subtle text-sm">Redirecionando para o login...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-muted mb-1.5">
              Código de verificação
            </label>
            <input
              type="text"
              value={code}
              onChange={e => setCode(e.target.value)}
              placeholder="000000"
              maxLength={6}
              className="w-full h-12 bg-alt border border-line focus:border-accent text-ink rounded-xl px-3.5 text-[15px] outline-none tracking-[0.3em] text-center font-mono"
            />
          </div>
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
            disabled={loading || !code || !password || !confirm}
            className="w-full bg-accent hover:opacity-90 disabled:opacity-40 text-onaccent font-medium py-3 rounded-full transition text-[15px] text-center mt-2"
          >
            {loading ? 'Salvando...' : 'Salvar nova senha'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
