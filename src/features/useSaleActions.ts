import { approveQuote, cancelQuote, deleteQuote, deliverQuote, invoiceQuote } from '../api/client'
import { useFeedback } from '../components/Feedback'
import { brl } from '../lib/format'
import { documentKind, isGradual, isSold, stageOf } from '../lib/sales'
import { refresh, useCollection } from '../lib/store'
import type { Quote } from '../types'
import { downloadQuotePDF, sendQuoteByEmail, shareQuoteOnWhatsApp } from '../utils/quoteDocument'

const reload = () => refresh('quotes', 'clients', 'products')

export function useSaleActions() {
  const { confirm, run } = useFeedback()
  const { rows: clients } = useCollection('clients')
  const clientOf = (q: Quote) => clients.find(c => c.id === q.client_id)

  const invoice = async (q: Quote) => {
    const client = clientOf(q)
    const debt = client?.debt ?? 0
    const ok = await confirm(
      isGradual(q)
        ? {
            title: 'Lançar na conta do cliente?',
            message: `${brl(q.total)} viram dívida de ${q.client_name}${debt > 0 ? `, que já deve ${brl(debt)}` : ''}. O faturamento conta conforme os pagamentos forem registrados.`,
            label: 'Faturar',
          }
        : debt > 0
          ? {
              title: 'Cliente com dívida',
              message: `${q.client_name} ainda deve ${brl(debt)}. Quer faturar esta venda de ${brl(q.total)} mesmo assim?`,
              label: 'Faturar mesmo assim',
            }
          : { title: 'Pagamento recebido?', message: `Confirme que ${brl(q.total)} foram recebidos. Depois é só entregar.`, label: 'Faturar' },
    )
    return ok && run(async () => { await invoiceQuote(q.id); await reload() }, { busy: 'Faturando…', done: 'Venda faturada', fail: 'Não foi possível faturar' })
  }

  const deliver = async (q: Quote) => {
    const ok = await confirm({ title: 'Confirmar entrega?', message: 'Os produtos saem do estoque. Isso não pode ser desfeito.', label: 'Confirmar entrega' })
    return ok && run(async () => { await deliverQuote(q.id); await reload() }, { busy: 'Registrando entrega…', done: 'Venda entregue', fail: 'Não foi possível registrar a entrega' })
  }

  return {
    clientOf,
    advance: async (q: Quote): Promise<boolean> => {
      switch (stageOf(q)) {
        case 'approve':
          return run(async () => { await approveQuote(q.id); await reload() }, { busy: 'Aprovando…', done: 'Orçamento aprovado', fail: 'Não foi possível aprovar' })
        case 'invoice': return invoice(q)
        case 'deliver': return deliver(q)
        default: return false
      }
    },
    cancel: async (q: Quote) => {
      const ok = await confirm({ title: 'Cancelar orçamento?', message: `O orçamento de ${q.client_name} fica guardado como cancelado.`, label: 'Cancelar orçamento', danger: true })
      return ok && run(async () => { await cancelQuote(q.id); await reload() }, { busy: 'Cancelando…', done: 'Orçamento cancelado', fail: 'Não foi possível cancelar' })
    },
    remove: async (q: Quote) => {
      const extra = isSold(q) ? ' A dívida lançada e o estoque baixado não voltam atrás.' : ''
      const ok = await confirm({ title: 'Excluir venda?', message: `A venda de ${q.client_name} some do histórico e dos totais.${extra} Isso não pode ser desfeito.`, label: 'Excluir', danger: true })
      return ok && run(async () => { await deleteQuote(q.id); await reload() }, { busy: 'Excluindo…', done: 'Venda excluída', fail: 'Não foi possível excluir' })
    },
    pdf: (q: Quote) => run(() => downloadQuotePDF(q, clients, documentKind(q)), { busy: 'Gerando PDF…', fail: 'Não foi possível gerar o PDF' }),
    whatsapp: (q: Quote) => run(() => shareQuoteOnWhatsApp(q, clients, documentKind(q)), { busy: 'Preparando envio…', fail: 'Não foi possível abrir o WhatsApp' }),
    email: async (q: Quote) => {
      const to = clientOf(q)?.email
      if (!to) return false
      const ok = await confirm({ title: 'Enviar por e-mail?', message: `O PDF vai para ${to}.`, label: 'Enviar' })
      return ok && run(() => sendQuoteByEmail(q, clients, documentKind(q)), { busy: 'Enviando…', done: 'E-mail enviado', fail: 'Não foi possível enviar o e-mail' })
    },
  }
}
