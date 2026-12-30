import { useState } from 'react'
import { Check, ExternalLink, Mail, MessageCircle, Share2 } from 'lucide-react'
import { useFeedback } from '../components/Feedback'
import { Button, Card, cx, Initial, List, Row, SearchField, Sheet } from '../components/ui'
import { errorText, maskPhone, plural, whatsappUrl } from '../lib/format'
import { byName } from '../lib/sales'
import { useCollection } from '../lib/store'
import type { Client } from '../types'
import { searchByText } from '../utils/search'

const Mark = ({ on }: { on: boolean }) => (
  <span className={cx('flex size-6 items-center justify-center rounded-full border-2', on ? 'border-accent bg-accent text-onaccent' : 'border-line')}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
)

/** `prepare` roda antes de abrir as conversas (ex.: baixar o PDF). `onEmail` devolve o nome de quem falhou. */
export function SendSheet({ title, message, prepare, attachment, onShare, onEmail, onClose }: {
  title: string; message: (c: Client) => string; prepare?: () => Promise<void>; attachment?: boolean
  onShare?: () => Promise<void>; onEmail: (to: Client[]) => Promise<string[]>; onClose: () => void
}) {
  const { confirm, toast, run } = useFeedback()
  const { rows: clients } = useCollection('clients')
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [sending, setSending] = useState<'' | 'whatsapp' | 'email'>('')
  const [queue, setQueue] = useState<Client[] | null>(null)
  const [opened, setOpened] = useState<string[]>([])
  const chosen = clients.filter(c => picked.includes(c.id))
  const withPhone = chosen.filter(c => c.phone)
  const withEmail = chosen.filter(c => c.email)
  const list = searchByText(byName(clients.filter(c => c.phone || c.email)), search, c => c.name)
  const allPicked = list.length > 0 && list.every(c => picked.includes(c.id))

  const whatsapp = async () => {
    setSending('whatsapp')
    try {
      await prepare?.()
      setQueue(withPhone)
    } catch (e) {
      toast(errorText(e, 'Não foi possível preparar o envio'), true)
    }
    setSending('')
  }
  const email = async () => {
    const names = withEmail.length > 5 ? plural(withEmail.length, 'cliente', 'clientes') : withEmail.map(c => c.name).join(', ')
    if (!await confirm({ title: 'Enviar por e-mail?', message: `Vai para ${names}.`, label: 'Enviar' })) return
    setSending('email')
    try {
      const failed = await onEmail(withEmail)
      toast(failed.length ? `Não foi enviado para: ${failed.join(', ')}` : `Enviado para ${plural(withEmail.length, 'cliente', 'clientes')}`, failed.length > 0)
      if (!failed.length) return onClose()
    } catch (e) {
      toast(errorText(e, 'Não foi possível enviar'), true)
    }
    setSending('')
  }

  if (queue) {
    const next = queue.find(c => !opened.includes(c.id))
    return (
      <Sheet title="Abrir conversas" onClose={onClose} footer={<Button className="flex-1" variant={next ? 'secondary' : 'primary'} onClick={onClose}>Concluir</Button>}>
        <p className="text-[15px] text-muted">{attachment ? 'O PDF já foi baixado. Abra cada conversa, anexe o arquivo e envie.' : 'A mensagem já vai pronta com o link. É só abrir cada conversa e enviar.'}</p>
        <Card>
          <div className="divide-y divide-line">
            {queue.map(c => {
              const done = opened.includes(c.id)
              return (
                <a key={c.id} href={whatsappUrl(c.phone, message(c))} target="_blank" rel="noopener" onClick={() => setOpened(o => (done ? o : [...o, c.id]))}
                  className={cx('flex min-h-[60px] items-center gap-3 px-4 py-2 hover:bg-ink/5', done && 'opacity-55')}>
                  <Initial name={c.name} tone={c === next ? 'accent' : 'neutral'} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{c.name}</span><span className="block text-[13px] text-subtle">{maskPhone(c.phone)}</span></span>
                  {done ? <Mark on /> : <span className="flex items-center gap-1.5 text-sm font-medium text-accent">Abrir<ExternalLink className="size-4" /></span>}
                </a>
              )
            })}
          </div>
        </Card>
      </Sheet>
    )
  }

  return (
    <Sheet title={title} onClose={onClose} footer={
      <>
        <Button className="flex-1" icon={MessageCircle} busy={sending === 'whatsapp'} disabled={!withPhone.length || !!sending} onClick={whatsapp}>WhatsApp{withPhone.length > 1 && ` (${withPhone.length})`}</Button>
        <Button className="flex-1" variant="secondary" icon={Mail} busy={sending === 'email'} disabled={!withEmail.length || !!sending} onClick={email}>E-mail{withEmail.length > 1 && ` (${withEmail.length})`}</Button>
      </>
    }>
      {onShare && <Button variant="secondary" icon={Share2} className="w-full" onClick={() => void run(onShare, { busy: 'Preparando…', fail: 'Não foi possível compartilhar' })}>Compartilhar pelo aparelho</Button>}
      <SearchField value={search} onChange={setSearch} placeholder="Buscar cliente" />
      {list.length === 0 ? <p className="py-6 text-center text-sm text-subtle">Nenhum cliente com telefone ou e-mail.</p> : (
        <>
          <div className="!mt-2 flex items-center justify-between px-1 text-[13px] text-subtle">
            <span>{picked.length ? plural(picked.length, 'escolhido', 'escolhidos') : 'Escolha para quem enviar'}</span>
            <button type="button" className="h-9 font-medium text-accent" onClick={() => setPicked(p => (allPicked ? p.filter(id => !list.some(c => c.id === id)) : [...new Set([...p, ...list.map(c => c.id)])]))}>{allPicked ? 'Limpar' : 'Escolher todos'}</button>
          </div>
          <List>
            {list.slice(0, 60).map(c => {
              const on = picked.includes(c.id)
              return (
                <Row key={c.id} left={<Initial name={c.name} tone={on ? 'accent' : 'neutral'} />} title={c.name} detail={[maskPhone(c.phone), c.email].filter(Boolean).join(' · ')}
                  below={<Mark on={on} />} onClick={() => setPicked(p => (on ? p.filter(id => id !== c.id) : [...p, c.id]))} />
              )
            })}
          </List>
          {list.length > 60 && <p className="text-center text-[13px] text-subtle">Use a busca para achar os outros {list.length - 60}.</p>}
        </>
      )}
    </Sheet>
  )
}
