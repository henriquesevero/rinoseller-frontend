import { useState } from 'react'
import { BookOpen, ExternalLink, FileText, Link2, ListChecks, Plus, Send, Tags, Trash2, TriangleAlert } from 'lucide-react'
import { addBrandCatalog, deleteBrandCatalog, sendDocumentEmail } from '../../api/client'
import { useFeedback } from '../../components/Feedback'
import { Button, Card, cx, Empty, Field, IconBadge, Initial, List, LoadError, Loading, MoreMenu, Page, Row, SearchField, Section, Sheet } from '../../components/ui'
import { brandOf, NO_BRAND, PriceTableSheet, tableName, type PriceTable } from '../../features/PriceTableSheet'
import { SendSheet } from '../../features/SendSheet'
import { errorText, maskCpfCnpj, plural } from '../../lib/format'
import { byName } from '../../lib/sales'
import { refresh, useCollection } from '../../lib/store'
import type { BrandCatalog, Client, Product } from '../../types'
import { downloadComodatoPDF } from '../../utils/comodatoDocument'
import { canShareFiles, downloadPriceTablePDF, sendPriceTableEmailToMany, sharePriceTable } from '../../utils/priceTableDocument'
import { searchByText } from '../../utils/search'

interface BrandKit { name: string; products: Product[]; catalogs: BrandCatalog[] }

const catalogUrl = (c: BrandCatalog) => `${window.location.origin}/c/${c.id}`
const keyOf = (name: string) => name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Junta tabela e catálogo da mesma marca, mesmo que o nome tenha acento ou maiúscula diferente. */
function kitsOf(products: Product[], catalogs: BrandCatalog[]): BrandKit[] {
  const kits = new Map<string, BrandKit>()
  const kit = (name: string) => {
    const key = keyOf(name)
    if (!kits.has(key)) kits.set(key, { name: name.trim(), products: [], catalogs: [] })
    return kits.get(key)!
  }
  products.forEach(p => kit(brandOf(p)).products.push(p))
  catalogs.forEach(c => kit(c.brand_name).catalogs.push(c))
  return byName([...kits.values()]).sort((a, b) => Number(a.name === NO_BRAND) - Number(b.name === NO_BRAND))
}

export function MaterialsPage() {
  const { confirm, run, toast } = useFeedback()
  const products = useCollection('products')
  const catalogs = useCollection('catalogs')
  const [search, setSearch] = useState('')
  const [table, setTable] = useState<string[] | null>(null)
  const [adding, setAdding] = useState<string | null>(null)
  const [sendingTable, setSendingTable] = useState<PriceTable | null>(null)
  const [sendingCatalog, setSendingCatalog] = useState<BrandCatalog | null>(null)
  const [comodato, setComodato] = useState(false)

  if (products.failed || catalogs.failed) return <Page title="Materiais"><LoadError onRetry={() => refresh('products', 'catalogs')} /></Page>
  if (products.loading || catalogs.loading) return <Page title="Materiais"><Loading /></Page>

  const sellable = products.rows.filter(p => !p.is_kit || p.kit_items?.length)
  const kits = kitsOf(sellable, catalogs.rows)
  const brands = [...new Set(sellable.map(brandOf))].sort((a, b) => Number(a === NO_BRAND) - Number(b === NO_BRAND) || a.localeCompare(b, 'pt-BR'))
  const shown = searchByText(kits, search, k => k.name)
  const brandsIn = (k: BrandKit) => [...new Set(k.products.map(brandOf))]

  const remove = async (c: BrandCatalog) => {
    const ok = await confirm({ title: 'Excluir catálogo?', message: `O link do catálogo ${c.brand_name} para de funcionar para quem já recebeu. O arquivo no Drive continua lá.`, label: 'Excluir', danger: true })
    if (ok) await run(async () => { await deleteBrandCatalog(c.id); await refresh('catalogs') }, { busy: 'Excluindo…', done: 'Catálogo excluído', fail: 'Não foi possível excluir' })
  }
  const copy = (c: BrandCatalog) => navigator.clipboard.writeText(catalogUrl(c)).then(() => toast('Link copiado'), () => toast('Não foi possível copiar', true))

  return (
    <Page title="Materiais" desktopWidth="lg:max-w-6xl" actions={<Button icon={Plus} onClick={() => setAdding('')}>Catálogo</Button>}>
      {kits.length === 0 ? (
        <Empty icon={BookOpen} title="Nenhum material ainda" text="As tabelas de preço são montadas sozinhas com os seus produtos. Os catálogos você adiciona pelo link do Google Drive." action={<Button icon={Plus} onClick={() => setAdding('')}>Adicionar catálogo</Button>} />
      ) : (
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            {sellable.length > 0 && <List><Row left={<IconBadge icon={ListChecks} tone="accent" />} title="Montar tabela de preços" detail={`Escolha entre ${plural(sellable.length, 'produto', 'produtos')} de todas as marcas`} chevron onClick={() => setTable(brands)} /></List>}
            <List><Row left={<IconBadge icon={FileText} />} title="Termo de comodato" detail="Empréstimo do expositor Mirra" chevron onClick={() => setComodato(true)} /></List>
          </div>

          <Section title="Por marca">
            {kits.length > 6 && <div className="lg:max-w-md"><SearchField value={search} onChange={setSearch} placeholder="Buscar marca" /></div>}
            {shown.length === 0 && <Empty icon={BookOpen} title="Nenhuma marca encontrada" />}
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {shown.map(k => (
                <Card key={keyOf(k.name)} className="flex flex-col">
                  <div className="flex items-center gap-4 p-4">
                    <div className="h-24 w-[4.5rem] shrink-0 overflow-hidden rounded-xl bg-accent/10">
                      <Cover url={k.catalogs[0]?.drive_url} name={k.name} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="line-clamp-2 text-[17px] font-medium leading-snug tracking-[-0.02em]" title={k.name}>{k.name}</h3>
                      <p className="mt-0.5 text-[13px] text-subtle">{k.products.length ? plural(k.products.length, 'produto', 'produtos') : 'Sem produtos cadastrados'}</p>
                    </div>
                  </div>
                  <div className="flex-1 divide-y divide-line border-t border-line">
                    {k.products.length > 0 && (
                      <Material icon={Tags} label="Tabela de preços" hint="Ver e enviar" onOpen={() => setTable(brandsIn(k))} onSend={() => setSendingTable({ name: tableName([k.name]), products: byName(k.products) })} />
                    )}
                    {k.catalogs.map(c => (
                      <Material key={c.id} icon={BookOpen} label="Catálogo" hint="Abrir no Drive" onOpen={() => window.open(c.drive_url, '_blank', 'noopener')} onSend={() => setSendingCatalog(c)} menu={
                        <MoreMenu title={`Catálogo ${c.brand_name}`} items={[
                          { label: 'Abrir', icon: ExternalLink, onClick: () => { window.open(c.drive_url, '_blank', 'noopener') } },
                          { label: 'Copiar link', icon: Link2, onClick: () => void copy(c) },
                          { label: 'Excluir', icon: Trash2, danger: true, onClick: () => void remove(c) },
                        ]} />
                      } />
                    ))}
                    {k.catalogs.length === 0 && k.name !== NO_BRAND && (
                      <button type="button" onClick={() => setAdding(k.name)} className="flex h-14 w-full items-center gap-3 px-4 text-left text-sm font-medium text-accent hover:bg-ink/5"><Plus className="size-[18px]" />Adicionar catálogo</button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </Section>
        </>
      )}

      {table && !sendingTable && <PriceTableSheet products={sellable} brands={brands} initialBrands={table} onSend={setSendingTable} onClose={() => setTable(null)} />}
      {sendingTable && (
        <SendSheet attachment title={`Enviar tabela: ${sendingTable.name}`} onClose={() => { setSendingTable(null); setTable(null) }}
          message={c => `Olá, ${c.name}! Segue a tabela de preços de ${sendingTable.name}.`}
          prepare={() => downloadPriceTablePDF(sendingTable.products, sendingTable.name)}
          onShare={canShareFiles() ? () => sharePriceTable(sendingTable.products, sendingTable.name) : undefined}
          onEmail={async to => (await sendPriceTableEmailToMany(sendingTable.products, sendingTable.name, to)).failed.map(f => f.client.name)} />
      )}
      {sendingCatalog && (
        <SendSheet title={`Enviar catálogo: ${sendingCatalog.brand_name}`} onClose={() => setSendingCatalog(null)}
          message={c => `Olá, ${c.name}! Segue o catálogo da ${sendingCatalog.brand_name}:\n${catalogUrl(sendingCatalog)}`}
          onEmail={async to => {
            const failures: string[] = []
            for (const c of to) {
              await sendDocumentEmail(c.id, { subject: `Catálogo ${sendingCatalog.brand_name}`, message: `Segue o catálogo da ${sendingCatalog.brand_name}:\n\n${catalogUrl(sendingCatalog)}` }).catch(() => failures.push(c.name))
            }
            return failures
          }} />
      )}
      {adding !== null && <CatalogForm initialBrand={adding} brands={brands.filter(b => b !== NO_BRAND)} onClose={() => setAdding(null)} />}
      {comodato && <ComodatoSheet onClose={() => setComodato(false)} />}
    </Page>
  )
}

function Material({ icon: Icon, label, hint, onOpen, onSend, menu }: { icon: typeof Tags; label: string; hint: string; onOpen: () => void; onSend: () => void; menu?: React.ReactNode }) {
  return (
    <div className={cx('flex min-h-14 items-center', menu ? 'pr-1' : 'pr-3')}>
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 self-stretch py-2 pl-4 pr-2 text-left hover:bg-ink/5">
        <Icon className="size-[18px] shrink-0 text-subtle" />
        <span className="min-w-0"><span className="block truncate text-[15px] font-medium">{label}</span><span className="block text-xs text-subtle">{hint}</span></span>
      </button>
      <Button small icon={Send} onClick={onSend} aria-label={`Enviar: ${label}`}>Enviar</Button>
      {menu}
    </div>
  )
}

function Cover({ url = '', name }: { url?: string; name: string }) {
  const [failed, setFailed] = useState(false)
  const id = url.match(/[?&]id=([^&]+)/)?.[1] ?? url.match(/\/d\/([^/]+)/)?.[1]
  return id && !failed
    ? <img src={`https://drive.google.com/thumbnail?id=${id}&sz=w500`} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="size-full object-cover" />
    : <span className="flex size-full items-center justify-center text-[28px] font-medium text-accent">{name.charAt(0).toUpperCase()}</span>
}

function CatalogForm({ initialBrand, brands, onClose }: { initialBrand: string; brands: string[]; onClose: () => void }) {
  const { toast } = useFeedback()
  const [brand, setBrand] = useState(initialBrand)
  const [url, setUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const valid = !!brand.trim() && /^https?:\/\/\S+$/.test(url.trim())
  const save = async () => {
    setSaving(true)
    try {
      await addBrandCatalog({ brand_name: brand.trim(), drive_url: url.trim() })
      await refresh('catalogs')
      toast('Catálogo adicionado')
      onClose()
    } catch (e) {
      toast(errorText(e, 'Não foi possível adicionar'), true)
      setSaving(false)
    }
  }
  return (
    <Sheet title="Adicionar catálogo" onClose={onClose} footer={<Button className="flex-1" disabled={!valid} busy={saving} onClick={save}>Adicionar</Button>}>
      <Field label="Marca" list="catalog-brands" value={brand} onValue={setBrand} autoFocus={!initialBrand} autoComplete="off" />
      <datalist id="catalog-brands">{brands.map(b => <option key={b} value={b} />)}</datalist>
      <Field label="Link do Google Drive" type="url" inputMode="url" placeholder="https://drive.google.com/…" value={url} onValue={setUrl} autoFocus={!!initialBrand}
        hint={'No Drive, deixe o arquivo como "Qualquer pessoa com o link".'} />
    </Sheet>
  )
}

function ComodatoSheet({ onClose }: { onClose: () => void }) {
  const { run } = useFeedback()
  const { rows: clients } = useCollection('clients')
  const [search, setSearch] = useState('')
  const missing = (c: Client) => [!c.cpf_cnpj && 'CPF ou CNPJ', !c.address && 'endereço'].filter(Boolean).join(' e ')
  const generate = async (c: Client) => {
    if (await run(() => downloadComodatoPDF(c), { busy: 'Gerando PDF…', done: 'Termo gerado', fail: 'Não foi possível gerar o termo' })) onClose()
  }
  return (
    <Sheet title="Termo de comodato" onClose={onClose}>
      <p className="text-[15px] text-muted">Escolha o cliente que vai receber o expositor. O termo sai em PDF com os dados dele.</p>
      <SearchField value={search} onChange={setSearch} placeholder="Buscar cliente" />
      <List>
        {searchByText(byName(clients), search, c => c.name).slice(0, 60).map(c => (
          <Row key={c.id} left={<Initial name={c.name} />} title={c.name} onClick={() => void generate(c)}
            detail={missing(c) ? <span className="inline-flex items-center gap-1 text-warn"><TriangleAlert className="size-3.5" />Falta {missing(c)}</span> : maskCpfCnpj(c.cpf_cnpj)} />
        ))}
      </List>
    </Sheet>
  )
}
