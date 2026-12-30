import { useState } from 'react'
import { createProduct } from '../api/client'
import { useFeedback } from '../components/Feedback'
import { Button, List, Row, Sheet, useMoney } from '../components/ui'
import { parseMoney, plural } from '../lib/format'
import { nextProductCode } from '../lib/sales'
import { refresh } from '../lib/store'
import type { Product } from '../types'

const HEADER = new Set(['nome', 'categoria', 'marca', 'preço', 'preco', 'custo', 'estoque'])

export type NewProduct = Omit<Product, 'id'>

function parseCsv(text: string, products: Product[]): NewProduct[] {
  let lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  if (lines[0]?.split(';').every(f => HEADER.has(f.trim().toLowerCase()))) lines = lines.slice(1)
  const first = parseInt(nextProductCode(products), 10)
  return lines.map((line, i) => {
    const [name = '', category = '', brand = '', price = '', cost = '', stock = ''] = line.split(';').map(f => f.trim())
    return {
      name, category: category || 'Outros', brand, price: parseMoney(price), cost_price: parseMoney(cost),
      stock_quantity: Math.max(parseInt(stock, 10) || 0, 0), code: String(first + i).padStart(3, '0'),
    }
  })
}

export async function readProductsFile(file: File, products: Product[]): Promise<NewProduct[]> {
  const bytes = await file.arrayBuffer()
  let text: string
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { text = new TextDecoder('windows-1252').decode(bytes) }
  return parseCsv(text, products)
}

export function ImportSheet({ rows, onClose }: { rows: NewProduct[]; onClose: () => void }) {
  const { toast } = useFeedback()
  const money = useMoney()
  const [progress, setProgress] = useState<number | null>(null)
  const valid = rows.filter(r => r.name && r.price > 0)
  const skipped = rows.length - valid.length

  const save = async () => {
    let failures = 0
    for (const [i, row] of valid.entries()) {
      setProgress(i)
      await createProduct(row).catch(() => { failures++ })
    }
    await refresh('products')
    toast(failures ? `${failures} de ${valid.length} produtos não foram importados` : `${plural(valid.length, 'produto importado', 'produtos importados')}`, failures > 0)
    onClose()
  }

  return (
    <Sheet title="Importar produtos" onClose={progress === null ? onClose : () => undefined}
      footer={<Button className="flex-1" disabled={valid.length === 0} busy={progress !== null} onClick={save}>{progress !== null ? `${progress + 1} de ${valid.length}` : `Importar ${plural(valid.length, 'produto', 'produtos')}`}</Button>}>
      <p className="text-[13px] text-subtle">Cada linha do arquivo deve ter: nome; categoria; marca; preço; custo; estoque.</p>
      {skipped > 0 && <p className="rounded-2xl bg-warn/10 px-4 py-3 text-sm text-warn">{plural(skipped, 'linha sem nome ou preço será ignorada', 'linhas sem nome ou preço serão ignoradas')}.</p>}
      <List>{valid.slice(0, 50).map(r => <Row key={r.code} title={r.name} detail={[r.brand, r.category, `${r.stock_quantity} em estoque`].filter(Boolean).join(' · ')} value={money(r.price)} />)}</List>
      {valid.length > 50 && <p className="text-center text-[13px] text-subtle">e mais {valid.length - 50}</p>}
    </Sheet>
  )
}
