export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const date = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')

export function dayKey(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d) : d
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

export const monthKey = (d: Date | string) => dayKey(d).slice(0, 7)

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number)
  const label = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

// Vencimentos antigos foram gravados como meia-noite UTC, que no Brasil cairia no dia anterior.
export const dueDayKey = (iso: string) => (/T00:00:00(\.0+)?(Z|\+00:00)$/.test(iso) ? iso.slice(0, 10) : dayKey(iso))

export const dayLabel = (key: string) => key.split('-').reverse().join('/')

export const dayToIso = (key: string) => new Date(`${key}T12:00:00`).toISOString()

export function addDays(d: Date | string, days: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + days)
  return x
}

export function parseMoney(raw: string): number {
  const s = raw.trim()
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s)
  return Number.isFinite(n) ? n : 0
}

export const moneyInput = (v: number | undefined) => (v ? v.toFixed(2).replace('.', ',') : '')

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export const digits = (s: string) => s.replace(/\D/g, '')

export function maskPhone(raw: string): string {
  const d = digits(raw).slice(0, 11)
  if (d.length <= 2) return d ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  const cut = d.length <= 10 ? 6 : 7
  return `(${d.slice(0, 2)}) ${d.slice(2, cut)}-${d.slice(cut)}`
}

export function maskCpfCnpj(raw: string): string {
  const d = digits(raw).slice(0, 14)
  if (d.length <= 11) {
    return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2')
  }
  const base = `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}`
  return d.length > 12 ? `${base}-${d.slice(12)}` : base
}

export const whatsappUrl = (phone: string, text?: string) =>
  `https://wa.me/55${digits(phone)}${text ? `?text=${encodeURIComponent(text)}` : ''}`

export const errorText = (e: unknown, fallback: string) => {
  const text = e instanceof Error && e.message ? e.message.split(': dados inválidos')[0] : fallback
  return text.charAt(0).toUpperCase() + text.slice(1)
}
