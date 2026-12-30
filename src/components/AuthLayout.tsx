import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from './Logo'
import { AuthTop } from './AuthTop'

interface AuthLayoutProps {
  leftContent: ReactNode
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}

export function AuthLayout({ leftContent, title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-dvh flex">

      {/* ── Lado esquerdo ── */}
      <div className="hidden lg:flex flex-col justify-between w-[480px] flex-shrink-0 bg-[#28AEA4] px-14 py-12 relative overflow-hidden">
        <div className="absolute bottom-[-80px] right-[-80px] w-[300px] h-[300px] bg-white rounded-full blur-[120px] opacity-[0.08] pointer-events-none" />

        <Link to="/" className="relative z-10"><Logo onTeal /></Link>

        <div className="relative z-10">{leftContent}</div>

        <p className="text-xs text-white/40 relative z-10">
          © {new Date().getFullYear()} RinoSeller
        </p>
      </div>

      {/* ── Lado direito — formulário ── */}
      <div className="flex-1 bg-bg flex items-center justify-center p-6 [padding-top:max(1.5rem,env(safe-area-inset-top))]">
        <div className="w-full max-w-sm">
          <AuthTop />

          <div className="mb-8">
            <h1 className="text-[28px] leading-tight font-medium tracking-[-0.04em] text-ink mb-1">{title}</h1>
            <p className="text-sm text-subtle">{subtitle}</p>
          </div>

          <div className="bg-surface border border-white/60 dark:border-line shadow-card rounded-3xl p-6 sm:p-7">
            {children}
          </div>

          {footer && <div className="mt-5 text-center">{footer}</div>}
        </div>
      </div>

    </div>
  )
}
