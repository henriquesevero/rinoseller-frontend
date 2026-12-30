import { useNavigate } from 'react-router-dom'
import { LogOut, Smartphone } from 'lucide-react'
import { InstallApp } from '../../components/InstallApp'
import { Button, IconBadge, List, Page, Row } from '../../components/ui'
import { UserAvatar } from '../../components/UserAvatar'
import { useAuth } from '../../contexts/AuthContext'
import { ADMIN_ENTRY, EXTRA } from '../DashboardLayout'
import { Preferences } from './AccountPage'

const DETAILS: Record<string, string> = {
  Financeiro: 'Faturamento, contas e caixa',
  Materiais: 'Tabelas de preço, catálogos e termos',
  'Usuários': 'Quem pode entrar no sistema',
}

export function MorePage() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  return (
    <Page title="Mais" narrow>
      <List>
        {[...EXTRA, ...(user?.role === 'admin' ? [ADMIN_ENTRY] : [])].map(e => (
          <Row key={e.to} left={<IconBadge icon={e.icon} tone="accent" />} title={e.label} detail={DETAILS[e.label]} chevron onClick={() => navigate(e.to)} />
        ))}
      </List>
      <List>
        <Row left={<UserAvatar name={user?.name} email={user?.email} size={40} />} title={user?.name ?? 'Minha conta'} detail="Minha conta, plano e senha" chevron onClick={() => navigate('/dashboard/conta')} />
      </List>
      <InstallApp>{install => <List><Row left={<IconBadge icon={Smartphone} tone="accent" />} title="Instalar o app" detail="Abre em tela cheia, direto pelo ícone" chevron onClick={install} /></List>}</InstallApp>
      <Preferences />
      <Button variant="secondary" icon={LogOut} className="w-full" onClick={logout}>Sair</Button>
    </Page>
  )
}
