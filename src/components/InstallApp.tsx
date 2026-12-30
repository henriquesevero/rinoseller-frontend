import { useState, type ReactNode } from 'react'
import { Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react'
import { isAppMode, isApple, isInstalled, promptUsed, useInstallPrompt } from '../lib/appMode'
import { Sheet } from './ui'

const STEPS: { icon: typeof Share; text: ReactNode }[] = isApple ? [
  { icon: Share, text: <>No Safari, toque em <b className="font-medium">Compartilhar</b>.</> },
  { icon: SquarePlus, text: <>Escolha <b className="font-medium">Adicionar à Tela de Início</b>.</> },
  { icon: Download, text: <>Toque em <b className="font-medium">Adicionar</b> e abra o RinoSeller pelo novo ícone.</> },
] : [
  { icon: EllipsisVertical, text: <>Toque no <b className="font-medium">menu</b> do navegador.</> },
  { icon: SquarePlus, text: <>Escolha <b className="font-medium">Instalar app</b> ou <b className="font-medium">Adicionar à tela inicial</b>.</> },
  { icon: Download, text: <>Confirme e abra o RinoSeller pelo novo ícone.</> },
]

export function InstallApp({ children }: { children: (install: () => void) => ReactNode }) {
  const prompt = useInstallPrompt()
  const [open, setOpen] = useState(false)
  if (!isAppMode() || isInstalled()) return null
  const install = () => {
    if (!prompt) return setOpen(true)
    void prompt.prompt()
    promptUsed()
  }
  return (
    <>
      {children(install)}
      {open && (
        <Sheet title="Instalar o app" onClose={() => setOpen(false)}>
          <ol className="space-y-4">
            {STEPS.map(({ icon: Icon, text }, i) => (
              <li key={i} className="flex items-center gap-3.5 text-[15px]">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent"><Icon className="size-5" /></span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-subtle">Ele abre em tela cheia. Entre uma vez pelo ícone e continue conectado.</p>
        </Sheet>
      )}
    </>
  )
}
