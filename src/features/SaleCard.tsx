import { MessageCircle } from 'lucide-react'
import { Badge, Button, Card, cx, IconButton, useMoney } from '../components/ui'
import { plural, shortDate } from '../lib/format'
import { isGradual, paymentLabel, saleCode, STAGES, stageOf, sum } from '../lib/sales'
import type { Quote } from '../types'
import type { useSaleActions } from './useSaleActions'

const VISIBLE_ITEMS = 3

export function SaleCard({ quote, actions, onOpen }: { quote: Quote; actions: ReturnType<typeof useSaleActions>; onOpen: () => void }) {
  const money = useMoney()
  const stage = stageOf(quote)
  const info = STAGES[stage]
  const hidden = quote.items.length > VISIBLE_ITEMS + 1 ? quote.items.length - VISIBLE_ITEMS : 0
  return (
    <Card className={cx('flex flex-col', stage === 'cancelled' && 'opacity-60')}>
      <button type="button" onClick={onOpen} aria-label={`Abrir venda de ${quote.client_name}`} className="px-5 pb-3 pt-4 text-left hover:bg-ink/5">
        <span className="flex items-start justify-between gap-3">
          <span className="line-clamp-2 min-w-0 text-[17px] font-medium leading-snug tracking-[-0.02em]">{quote.client_name}</span>
          <span className="shrink-0"><Badge tone={info.tone}>{info.label}</Badge></span>
        </span>
        <span className="mt-1 block text-[13px] text-subtle">
          {shortDate(quote.created_at)} · Pedido {saleCode(quote)} · {plural(sum(quote.items.map(i => i.quantity)), 'item', 'itens')}
          {quote.payment_type && !isGradual(quote) && ` · ${paymentLabel(quote)}`}
        </span>
      </button>
      <div className="flex-1 border-t border-line px-5 py-3">
        <ul className="space-y-1.5 text-sm">
          {(hidden ? quote.items.slice(0, VISIBLE_ITEMS) : quote.items).map((i, n) => (
            <li key={`${i.product_id}-${n}`} className="flex gap-3">
              <span className="min-w-0 flex-1 truncate text-muted" title={i.product_name}><span className="tabular-nums text-subtle">{i.quantity}×</span> {i.product_name}</span>
              <span className="shrink-0 tabular-nums">{money(i.subtotal)}</span>
            </li>
          ))}
        </ul>
        {hidden > 0 && (
          <button type="button" aria-haspopup="dialog" onClick={onOpen} className="-mb-2 flex min-h-11 items-center text-sm font-medium text-accent hover:underline">
            Mostrar mais {plural(hidden, 'item', 'itens')}
          </button>
        )}
      </div>
      <div className="border-t border-line px-5 pb-4 pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-subtle">Total</span>
          <span className="text-xl font-medium tracking-[-0.03em] tabular-nums">{money(quote.total)}</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          {info.next
            ? <Button small className="h-10 flex-1" onClick={() => void actions.advance(quote)}>{info.next}</Button>
            : <Button small variant="secondary" className="h-10 flex-1" onClick={onOpen}>Ver detalhes</Button>}
          <IconButton icon={MessageCircle} label={`Enviar no WhatsApp para ${quote.client_name}`} className="!size-10 border border-line" onClick={() => void actions.whatsapp(quote)} />
        </div>
      </div>
    </Card>
  )
}
