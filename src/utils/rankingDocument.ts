import { printHtml } from './printHtml'
import { brl } from '../lib/format'

export interface ClientRankRow { id: string; name: string; revenue: number; orderCount: number; debt: number }

const escape = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)

export function printClientRanking(title: string, rows: ClientRankRow[]) {
  const rowsHtml = rows.map((r, i) => `
    <tr>
      <td class="muted">${i + 1}º</td>
      <td>${escape(r.name)}</td>
      <td class="r num">${brl(r.revenue)}</td>
      <td class="c muted">${r.orderCount}</td>
      <td class="r num ${r.debt > 0 ? 'debt' : 'muted'}">${r.debt > 0 ? brl(r.debt) : '—'}</td>
    </tr>`).join('')

  const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${title} — Mirra Cosméticos</title>
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body { font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif; font-size:11px; color:#0f172a; background:#fff; }
.page { padding:36px 44px; }
.top-bar { height:3px; background:#28AEA4; margin:-36px -44px 32px; }
.header { display:flex; justify-content:space-between; align-items:flex-start; padding-bottom:18px; border-bottom:1px solid #e2e8f0; margin-bottom:22px; }
.brand { font-size:17px; font-weight:800; color:#0f172a; }
.brand-sub { font-size:9px; letter-spacing:.18em; color:#28AEA4; margin-top:3px; text-transform:uppercase; font-weight:600; }
.doc-date { font-size:10px; color:#64748b; text-align:right; }
table { width:100%; border-collapse:collapse; }
thead th { background:#f8fafc; color:#64748b; font-size:9px; font-weight:700; text-transform:uppercase; letter-spacing:.1em; padding:8px 12px; border-top:1px solid #e2e8f0; border-bottom:1px solid #28AEA4; }
th.r,td.r { text-align:right; }
th.c,td.c { text-align:center; }
tbody td { padding:8px 12px; border-bottom:1px solid #f1f5f9; }
tbody tr:nth-child(even) td { background:#f8fafc; }
tbody tr:last-child td { border-bottom:none; }
.muted { color:#94a3b8; }
.num { font-variant-numeric:tabular-nums; }
.debt { color:#dc2626; font-weight:700; }
.footer { margin-top:32px; padding-top:10px; border-top:1px solid #e2e8f0; font-size:9px; color:#94a3b8; display:flex; justify-content:space-between; }
.accent { color:#28AEA4; font-weight:700; }
@media print { body { padding:0; } @page { margin:10mm; size:A4; } }
</style></head>
<body>
  <div class="page">
    <div class="top-bar"></div>
    <div class="header">
      <div>
        <div class="brand">MIRRA COSMÉTICOS</div>
        <div class="brand-sub">${title}</div>
      </div>
      <div class="doc-date">Gerado em ${new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}</div>
    </div>
    <table>
      <thead><tr><th>#</th><th>Cliente</th><th class="r">Total comprado</th><th class="c">Pedidos</th><th class="r">Dívida</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="footer">
      <span>Mirra Cosméticos</span>
      <span class="accent">RinoSeller</span>
    </div>
  </div>
</body></html>`

  printHtml(html)
}
