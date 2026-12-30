import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { PlanPicker, type PlanId } from '../../components/PlanPicker'
import { FakeCardForm } from '../../components/FakeCardForm'
import { hasAccess, trialDaysLeft } from '../../utils/subscription'

const PLAN_LABELS: Record<'base' | 'professional', { label: string; price: string }> = {
  base:         { label: 'Plano Base',         price: 'R$ 29/mês' },
  professional: { label: 'Plano Profissional', price: 'R$ 99/mês' },
}

export function CobrancaPage() {
  const { user, refreshUser, logout } = useAuth()
  const navigate = useNavigate()
  const canGoBack = hasAccess(user)
  const [plan, setPlan]     = useState<PlanId | null>(null)
  const [done, setDone]     = useState(false)
  const daysLeft = trialDaysLeft(user)
  const wasTrial = user?.plan === 'trial'

  if (done) {
    return (
      <div className="min-h-full bg-bg flex items-center justify-center p-6">
        <div className="max-w-sm w-full text-center">
          <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-5">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-accent" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h2 className="text-lg font-medium text-ink mb-2">Assinatura ativada!</h2>
          <p className="text-sm text-subtle mb-6">Seu acesso já está liberado. Bom trabalho!</p>
          <button
            onClick={() => window.location.href = '/dashboard'}
            className="bg-accent hover:opacity-90 text-onaccent font-medium py-3 px-6 rounded-full text-[15px] transition"
          >
            Ir para o painel
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-full bg-bg flex items-center justify-center p-6">
      <div className="max-w-sm w-full">
        <div className="text-center mb-7">
          <div className="w-12 h-12 rounded-full bg-warn/10 flex items-center justify-center mx-auto mb-5">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-warn" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h1 className="text-[28px] leading-tight font-medium tracking-[-0.04em] text-ink mb-1">
            {wasTrial && daysLeft === 0 ? 'Seu período de teste acabou' : canGoBack ? 'Escolha seu plano' : 'Assine um plano para continuar'}
          </h1>
          <p className="text-sm text-subtle leading-relaxed">
            {canGoBack ? 'Assine agora e continue usando depois do teste.' : 'Escolha um plano para liberar de novo o seu acesso.'}
          </p>
        </div>

        {!plan || plan === 'trial' ? (
          <div className="bg-surface border border-white/60 dark:border-line shadow-card rounded-3xl p-6 sm:p-7">
            <PlanPicker value={plan} onChange={setPlan} includeTrial={false} />
            <button
              onClick={canGoBack ? () => navigate(-1) : logout}
              className="w-full text-center text-subtle hover:text-ink text-sm transition-colors pt-4"
            >
              {canGoBack ? 'Voltar' : 'Sair e entrar com outra conta'}
            </button>
          </div>
        ) : (
          <FakeCardForm
            email={user!.email}
            plan={plan}
            planLabel={PLAN_LABELS[plan].label}
            planPrice={PLAN_LABELS[plan].price}
            onSuccess={async () => { await refreshUser(); setDone(true) }}
            onBack={() => setPlan(null)}
          />
        )}
      </div>
    </div>
  )
}
