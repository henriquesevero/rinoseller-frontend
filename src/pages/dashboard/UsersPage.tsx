import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { createUser, getUsers, updateUser } from '../../api/client'
import { useFeedback } from '../../components/Feedback'
import { Badge, Button, Field, Initial, List, LoadError, Loading, Options, Page, Row, Sheet, Switch } from '../../components/ui'
import { useAuth, type AuthUser } from '../../contexts/AuthContext'
import { errorText } from '../../lib/format'

export function UsersPage() {
  const { user: me } = useAuth()
  const [users, setUsers] = useState<AuthUser[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState<AuthUser | 'new' | null>(null)
  const isAdmin = me?.role === 'admin'
  const load = useCallback(async () => {
    setFailed(false)
    await getUsers().then(setUsers).catch(() => setFailed(true))
  }, [])
  useEffect(() => { if (isAdmin) void load() }, [isAdmin, load])
  if (!isAdmin) return <Navigate to="/dashboard" replace />

  return (
    <Page title="Usuários" back="/dashboard/mais" narrow actions={<Button icon={UserPlus} onClick={() => setOpen('new')}>Novo</Button>}>
      {failed ? <LoadError onRetry={load} /> : !users ? <Loading /> : (
        <List>
          {users.map(u => (
            <Row key={u.id} left={<Initial name={u.name} />} title={u.name} detail={u.email} dim={!u.active} chevron onClick={() => setOpen(u)}
              below={!u.active ? <Badge>Desativado</Badge> : u.role === 'admin' ? <Badge tone="accent">Admin</Badge> : undefined} />
          ))}
        </List>
      )}
      {open && <UserForm user={open === 'new' ? undefined : open} isMe={open !== 'new' && open.id === me.id} onClose={() => setOpen(null)} onSaved={load} />}
    </Page>
  )
}

function UserForm({ user, isMe, onClose, onSaved }: { user?: AuthUser; isMe: boolean; onClose: () => void; onSaved: () => Promise<void> }) {
  const { toast } = useFeedback()
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'seller' | 'admin'>('seller')
  const [active, setActive] = useState(user?.active ?? true)
  const [saving, setSaving] = useState(false)
  const save = async () => {
    setSaving(true)
    try {
      if (user) await updateUser(user.id, { name: name.trim(), email: email.trim(), active })
      else await createUser({ name: name.trim(), email: email.trim(), password, role })
      await onSaved()
      toast(user ? 'Usuário atualizado' : 'Usuário criado')
      onClose()
    } catch (e) {
      toast(errorText(e, 'Não foi possível salvar'), true)
      setSaving(false)
    }
  }
  return (
    <Sheet title={user ? 'Editar usuário' : 'Novo usuário'} onClose={onClose}
      footer={<Button className="flex-1" busy={saving} disabled={!name.trim() || !email.trim() || (!user && password.length < 6)} onClick={save}>{user ? 'Salvar' : 'Criar usuário'}</Button>}>
      <Field label="Nome" value={name} onValue={setName} autoFocus={!user} />
      <Field label="E-mail" type="email" autoCapitalize="none" value={email} onValue={setEmail} />
      {!user && <Field label="Senha" type="password" autoComplete="new-password" hint="Pelo menos 6 caracteres" value={password} onValue={setPassword} />}
      {!user && <Options label="Acesso" value={role} onChange={setRole} options={[{ value: 'seller', label: 'Vendedor' }, { value: 'admin', label: 'Administrador' }]} />}
      {user && !isMe && <Switch label="Acesso liberado" detail="Desligue para impedir a entrada" checked={active} onChange={setActive} />}
    </Sheet>
  )
}
