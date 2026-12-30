export function printHtml(html: string) {
  const w = window.open('', '_blank', 'width=900,height=700')
  if (!w) throw new Error('O navegador bloqueou a janela. Permita janelas deste site e tente de novo')
  w.opener = null
  w.document.write(html)
  w.document.close()
  w.onafterprint = () => w.close()
  w.focus()
  setTimeout(() => { if (!w.closed) w.print() }, 400)
}
