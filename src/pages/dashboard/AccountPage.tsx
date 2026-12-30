import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CreditCard, LogOut } from 'lucide-react'
import { changeMyPassword, deleteMyAccount, updateMyName } from '../../api/client'
import { useFeedback } from '../../components/Feedback'
import { Badge, Button, Card, Field, IconBadge, List, Page, Row, Section, Sheet, Switch } from '../../components/ui'
import { UserAvatar } from '../../components/UserAvatar'
import { useAuth } from '../../contexts/AuthContext'
import { useSettings } from '../../contexts/SettingsContext'
import { date, errorText, plural } from '../../lib/format'
import { trialDaysLeft } from '../../utils/subscription'

const PLANS: Record<string, string> = { trial: 'Teste grátis', base: 'Plano Base', basic: 'Plano Base', professional: 'Plano Profissional' }

export const Preferences = () => {
  const { theme, toggleTheme, hideValues, toggleHideValues } = useSettings()
  return (
    <Card className="divide-y divide-line px-4">
      <Switch label="Tema escuro" checked={theme === 'dark'} onChange={toggleTheme} />
      <Switch label="Ocultar valores" detail="Esconde o dinheiro nas telas" checked={hideValues} onChange={toggleHideValues} />
    </Card>
  )
}

export function AccountPage() {
  const { user, logout, refreshUser } = useAuth()
  const { toast } = useFeedback()
  const navigate = useNavigate()
  const [name, setName] = useState(user?.name ?? '')
  const [savingName, setSavingName] = useState(false)
  const [open, setOpen] = useState<'password' | 'delete' | null>(null)
  if (!user) return null

  const saveName = async () => {
    setSavingName(true)
    try {
      await updateMyName(name.trim())
      await refreshUser()
      toast('Nome atualizado')
    } catch (e) {
      toast(errorText(e, 'Não foi possível salvar'), true)
    } finally {
      setSavingName(false)
    }
  }

  const isTrial = user.plan === 'trial' && !user.subscription_active
  const planDetail = user.role === 'admin' ? 'Acesso de administrador'
    : isTrial ? `${plural(trialDaysLeft(user), 'dia restante', 'dias restantes')}${user.trial_ends_at ? `, até ${date(user.trial_ends_at)}` : ''}` : user.subscription_active ? 'Assinatura ativa' : 'Sem assinatura ativa'

  return (
    <Page title="Minha conta" back="/dashboard/mais" narrow>
      <Card className="space-y-4 p-5">
        <div className="flex items-center gap-4">
          <UserAvatar name={user.name} email={user.email} size={60} />
          <div className="min-w-0">
            <p className="truncate text-lg font-medium">{user.name}</p>
            <p className="truncate text-sm text-subtle">{user.email}</p>
            <a href="https://gravatar.com" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-accent">Trocar foto no Gravatar</a>
          </div>
        </div>
        <Field label="Nome" value={name} onValue={setName} autoComplete="name" />
        {name.trim() !== user.name && <Button className="w-full" busy={savingName} disabled={!name.trim()} onClick={saveName}>Salvar nome</Button>}
      </Card>
      <Section title="Preferências"><Preferences /></Section>
      <Section title="Plano">
        <List>
          <Row left={<IconBadge icon={CreditCard} />} title={PLANS[user.plan ?? ''] ?? 'Assinatura'} detail={planDetail} below={isTrial ? <Badge tone="warn">Assinar</Badge> : undefined}
            chevron={isTrial} onClick={isTrial ? () => navigate('/dashboard/cobranca') : undefined} />
        </List>
      </Section>
      <Section title="Segurança">
        <List>
          <Row title="Trocar senha" chevron onClick={() => setOpen('password')} />
          <Row title={<span className="text-danger">Excluir minha conta</span>} chevron onClick={() => setOpen('delete')} />
        </List>
      </Section>
      <Button variant="secondary" icon={LogOut} className="w-full" onClick={logout}>Sair</Button>
      {open === 'password' && <PasswordSheet onClose={() => setOpen(null)} />}
      {open === 'delete' && <DeleteSheet email={user.email} onClose={() => setOpen(null)} />}
    </Page>
  )
}

function PasswordSheet({ onClose }: { onClose: () => void }) {
  const { keepSession } = useAuth()
  const { toast } = useFeedback()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [saving, setSaving] = useState(false)
  const save = async () => {
    setSaving(true)
    try {
      keepSession((await changeMyPassword(current, next)).token)
      toast('Senha trocada')
      onClose()
    } catch (e) {
      toast(errorText(e, 'Não foi possível trocar a senha'), true)
      setSaving(false)
    }
  }
  return (
    <Sheet title="Trocar senha" onClose={onClose} footer={<Button className="flex-1" busy={saving} disabled={!current || next.length < 6 || next !== repeat} onClick={save}>Trocar senha</Button>}>
      <Field label="Senha atual" type="password" autoComplete="current-password" value={current} onValue={setCurrent} autoFocus />
      <Field label="Nova senha" type="password" autoComplete="new-password" hint="Pelo menos 6 caracteres" value={next} onValue={setNext} />
      <Field label="Repita a nova senha" type="password" autoComplete="new-password" hint={repeat && repeat !== next ? 'As senhas estão diferentes' : undefined} value={repeat} onValue={setRepeat} />
    </Sheet>
  )
}

function DeleteSheet({ email, onClose }: { email: string; onClose: () => void }) {
  const { toast } = useFeedback()
  const { logout } = useAuth()
  const [typed, setTyped] = useState('')
  const [deleting, setDeleting] = useState(false)
  const remove = async () => {
    setDeleting(true)
    try {
      await deleteMyAccount()
      logout()
    } catch (e) {
      toast(errorText(e, 'Não foi possível excluir a conta'), true)
      setDeleting(false)
    }
  }
  return (
    <Sheet title="Excluir minha conta" onClose={onClose} footer={
      <Button variant="danger" className="flex-1" busy={deleting} disabled={typed.trim().toLowerCase() !== email.toLowerCase()} onClick={remove}>Excluir para sempre</Button>
    }>
      <p className="text-[15px] leading-relaxed text-muted">Produtos, clientes, vendas e catálogos serão apagados para sempre. Para confirmar, digite {email}.</p>
      <Field label="Seu e-mail" type="email" autoCapitalize="none" autoComplete="off" value={typed} onValue={setTyped} />
    </Sheet>
  )
}
