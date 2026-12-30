import { useNavigate, useParams } from 'react-router-dom'
import { ReceiptText } from 'lucide-react'
import { Empty, LoadError, Loading, Page } from '../../components/ui'
import { SaleDetail, SaleMenu, saleTitle } from '../../features/SaleDetail'
import { useSaleActions } from '../../features/useSaleActions'
import { refresh, useCollection } from '../../lib/store'

export function SalePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const actions = useSaleActions()
  const { rows, loading, failed } = useCollection('quotes')
  const quote = rows.find(q => q.id === id)

  if (!quote) {
    return (
      <Page title="Venda" back="/dashboard/vendas" narrow>
        {failed ? <LoadError onRetry={() => refresh('quotes')} /> : loading ? <Loading />
          : <Empty icon={ReceiptText} title="Venda não encontrada" text="Ela pode ter sido excluída." />}
      </Page>
    )
  }

  return (
    <Page title={saleTitle(quote)} back="/dashboard/vendas" desktopWidth="lg:max-w-6xl"
      actions={<SaleMenu quote={quote} actions={actions} onRemoved={() => navigate('/dashboard/vendas', { replace: true })} />}>
      <SaleDetail quote={quote} actions={actions} />
    </Page>
  )
}
