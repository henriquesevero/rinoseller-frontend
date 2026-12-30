import { useEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, House, LayoutGrid, Package, ReceiptText, Settings, UserCog, Users, Wallet, type LucideIcon } from 'lucide-react'
import { Logo } from '../components/Logo'
import { UserAvatar } from '../components/UserAvatar'
import { cx } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { refreshStale } from '../lib/store'
import { hasAccess, trialDaysLeft } from '../utils/subscription'

interface NavEntry { to: string; label: string; icon: LucideIcon; end?: boolean }

const MAIN: NavEntry[] = [
  { to: '/dashboard', label: 'Início', icon: House, end: true },
  { to: '/dashboard/vendas', label: 'Vendas', icon: ReceiptText },
  { to: '/dashboard/clientes', label: 'Clientes', icon: Users },
  { to: '/dashboard/produtos', label: 'Produtos', icon: Package },
]
export const EXTRA: NavEntry[] = [
  { to: '/dashboard/financeiro', label: 'Financeiro', icon: Wallet },
  { to: '/dashboard/materiais', label: 'Materiais', icon: BookOpen },
]
export const ADMIN_ENTRY: NavEntry = { to: '/dashboard/usuarios', label: 'Usuários', icon: UserCog }
const MORE: NavEntry = { to: '/dashboard/mais', label: 'Mais', icon: LayoutGrid }

export function DashboardLayout() {
  const { user, refreshUser } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const isBilling = pathname === '/dashboard/cobranca'
  const isSaleForm = /\/vendas\/(nova|[^/]+\/editar)$/.test(pathname)
  const blocked = !isBilling && !hasAccess(user)

  useEffect(() => {
    void refreshUser().then(fresh => {
      if (fresh && !hasAccess(fresh) && !isBilling) navigate('/dashboard/cobranca', { replace: true })
    })
    window.scrollTo(0, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState !== 'visible') return
      void refreshUser()
      refreshStale()
    }
    document.addEventListener('visibilitychange', onReturn)
    return () => document.removeEventListener('visibilitychange', onReturn)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const days = trialDaysLeft(user)
  const inMain = MAIN.some(n => (n.end ? pathname === n.to : pathname.startsWith(n.to)))

  return (
    <div className="min-h-dvh lg:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-line px-3 py-5 lg:flex">
        <Logo className="mb-7 px-2" />
        <nav className="flex flex-col gap-1">
          {[...MAIN, ...EXTRA, ...(user?.role === 'admin' ? [ADMIN_ENTRY] : [])].map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('flex h-10 items-center gap-3 rounded-full px-3.5 text-[15px] font-medium transition-colors',
              isActive ? 'bg-accent text-onaccent' : 'text-muted hover:bg-ink/5')}>
              <Icon className="size-[18px]" />{label}
            </NavLink>
          ))}
        </nav>
        <div className="flex-1" />
        {user?.plan === 'trial' && !user.subscription_active && (
          <button type="button" onClick={() => navigate('/dashboard/cobranca')} className="mb-2 rounded-full bg-warn/10 px-3.5 py-2 text-left text-sm font-medium text-warn">
            Teste: {days} {days === 1 ? 'dia restante' : 'dias restantes'}
          </button>
        )}
        <NavLink to="/dashboard/conta" className="flex items-center gap-2.5 rounded-2xl p-2 hover:bg-ink/5">
          <UserAvatar name={user?.name} email={user?.email} size={34} />
          <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{user?.name.trim().split(/\s+/)[0] ?? 'Conta'}</span>
          <Settings className="size-4 text-subtle" />
        </NavLink>
      </aside>

      <main className={cx('pt-[env(safe-area-inset-top)] lg:pb-0', !isSaleForm && 'pb-[calc(3.5rem+max(6px,env(safe-area-inset-bottom)*0.5))]')}>
        {blocked ? null : <Outlet />}
      </main>

      {!isSaleForm && !isBilling && (
        <nav aria-label="Menu principal" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-bg pb-[max(6px,calc(env(safe-area-inset-bottom)*0.5))] lg:hidden">
          {[...MAIN, MORE].map(({ to, label, icon: Icon, end }) => {
            const active = to === MORE.to ? !inMain : end ? pathname === to : pathname.startsWith(to)
            return (
              <NavLink key={to} to={to} aria-current={active ? 'page' : undefined} className="flex flex-1 flex-col items-center gap-[3px] pb-1 pt-1.5">
                <span className={cx('flex h-7 w-[46px] items-center justify-center rounded-full', active ? 'bg-accent text-onaccent' : 'text-subtle')}><Icon className="size-[18px]" /></span>
                <span className={cx('text-[11px] leading-[14px]', active ? 'font-semibold text-ink' : 'font-medium text-subtle')}>{label}</span>
              </NavLink>
            )
          })}
        </nav>
      )}
    </div>
  )
}
