import type { Client, ClientPayment, Order, Product, Quote } from '../types'
import { addDays, dayKey } from './format'

export type Stage = 'approve' | 'invoice' | 'deliver' | 'done' | 'cancelled'

export const GRADUAL = 'Personalizado'

/** Mesmo código que sai no PDF e no WhatsApp. */
export const saleCode = (sale: { id: string }) => `#${sale.id.slice(-6).toUpperCase()}`

export const isGradual = (q: Quote) => q.payment_type === GRADUAL

export function stageOf(q: Quote): Stage {
  switch (q.status) {
    case 'Aguardando Aprovação': return 'approve'
    case 'Aprovado': return 'invoice'
    case 'Faturado':
    case 'Faturado Gradual': return 'deliver'
    case 'Cancelado': return 'cancelled'
    default: return 'done'
  }
}

export const isOpen = (q: Quote) => !['done', 'cancelled'].includes(stageOf(q))

/** Venda efetivada: já foi faturada, à vista ou na conta do cliente. */
export const isSold = (q: Quote) => ['deliver', 'done'].includes(stageOf(q))

export const documentKind = (q: Quote): 'orcamento' | 'pedido' =>
  ['approve', 'cancelled'].includes(stageOf(q)) ? 'orcamento' : 'pedido'

export const paymentLabel = (q: Quote) => {
  if (isGradual(q)) return 'Gradual, na conta do cliente'
  if (q.payment_type === 'Cartão de Crédito') return q.installments > 1 ? `Crédito em ${q.installments}x` : 'Crédito à vista'
  return q.payment_type || 'Não informado'
}

export interface RevenueEvent { date: string; amount: number }

/** Venda gradual não entra aqui: ela conta quando o cliente paga, pelos pagamentos registrados. */
export function revenueEvents(quotes: Quote[], payments: ClientPayment[], orders: Order[]): RevenueEvent[] {
  return [
    ...quotes.filter(q => isSold(q) && !isGradual(q)).map(q => ({ date: q.invoiced_at ?? q.created_at, amount: q.total })),
    ...payments.filter(p => p.count_as_revenue).map(p => ({ date: p.created_at, amount: p.amount })),
    ...orders.map(o => ({ date: o.created_at, amount: o.total })),
  ]
}

export const sum = (values: number[]) => values.reduce((s, v) => s + v, 0)

export function availableStock(p: Product, products: Product[]): number {
  if (!p.is_kit) return p.stock_quantity
  if (!p.kit_items?.length) return 0
  return Math.min(...p.kit_items.map(ki => Math.floor((products.find(x => x.id === ki.product_id)?.stock_quantity ?? 0) / ki.quantity)))
}

export const LOW_STOCK = 3
export const isLowStock = (p: Product, products: Product[]) =>
  !(p.is_kit && !p.kit_items?.length) && availableStock(p, products) <= LOW_STOCK

/** Próxima data combinada de pagamento, a partir do último pagamento ou do cadastro. */
export function nextPaymentDay(client: Client, payments: ClientPayment[]): string | null {
  if (client.payment_cycle_days <= 0) return null
  const last = payments.filter(p => p.client_id === client.id).map(p => p.created_at).sort((a, b) => Date.parse(b) - Date.parse(a))[0]
  return dayKey(addDays(last ?? client.created_at, client.payment_cycle_days))
}

export const STAGES: Record<Stage, { label: string; tone: 'warn' | 'info' | 'accent' | 'success' | 'neutral'; next?: string }> = {
  approve: { label: 'A aprovar', tone: 'warn', next: 'Aprovar orçamento' },
  invoice: { label: 'A faturar', tone: 'info', next: 'Faturar venda' },
  deliver: { label: 'A entregar', tone: 'accent', next: 'Marcar como entregue' },
  done: { label: 'Concluída', tone: 'success' },
  cancelled: { label: 'Cancelada', tone: 'neutral' },
}

export const byNewest = <T extends { created_at: string }>(rows: T[]) =>
  [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))

export const byName = <T extends { name: string }>(rows: T[]) => [...rows].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

export interface Shortage { product: Product; required: number }

/** Produtos sem estoque suficiente para vender esta quantidade, olhando os componentes quando for kit. */
export function shortagesFor(product: Product, quantity: number, products: Product[]): Shortage[] {
  if (!product.is_kit) return quantity > product.stock_quantity ? [{ product, required: quantity }] : []
  return (product.kit_items ?? []).flatMap(ki => {
    const component = products.find(p => p.id === ki.product_id)
    const required = ki.quantity * quantity
    return component && component.stock_quantity < required ? [{ product: component, required }] : []
  })
}

export const nextProductCode = (products: Product[]) =>
  String(products.reduce((max, p) => Math.max(max, parseInt(p.code ?? '0', 10) || 0), 0) + 1).padStart(3, '0')

/** Unidades vendidas de cada produto nos últimos 30 dias; vender um kit conta também os componentes. */
export function soldRecently(quotes: Quote[], products: Product[]): Map<string, number> {
  const since = addDays(new Date(), -30).getTime()
  const kits = new Map(products.filter(p => p.is_kit).map(p => [p.id, p.kit_items ?? []]))
  const sold = new Map<string, number>()
  const add = (id: string, quantity: number) => sold.set(id, (sold.get(id) ?? 0) + quantity)
  quotes.filter(q => isSold(q) && Date.parse(q.invoiced_at ?? q.created_at) >= since).forEach(q => q.items.forEach(i => {
    add(i.product_id, i.quantity)
    kits.get(i.product_id)?.forEach(k => add(k.product_id, k.quantity * i.quantity))
  }))
  return sold
}
