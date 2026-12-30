import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { errorText } from '../lib/format'
import { Button, Sheet } from './ui'

interface ConfirmOptions { title: string; message: string; label: string; danger?: boolean }
interface FeedbackCtx {
  confirm: (o: ConfirmOptions) => Promise<boolean>
  toast: (text: string, error?: boolean) => void
  /** Executa a ação mostrando andamento, sucesso e erro. Devolve se deu certo. */
  run: (action: () => Promise<unknown>, texts: { busy: string; done?: string; fail: string }) => Promise<boolean>
}

const Ctx = createContext<FeedbackCtx | null>(null)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [question, setQuestion] = useState<ConfirmOptions | null>(null)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [busy, setBusy] = useState('')
  const answer = useRef<(ok: boolean) => void>()
  const timer = useRef<number>()

  const confirm = useCallback((o: ConfirmOptions) => new Promise<boolean>(resolve => { answer.current = resolve; setQuestion(o) }), [])
  const reply = (ok: boolean) => { setQuestion(null); answer.current?.(ok) }

  const toast = useCallback((text: string, error = false) => {
    window.clearTimeout(timer.current)
    setMessage({ text, error })
    timer.current = window.setTimeout(() => setMessage(null), error ? 6000 : 2800)
  }, [])

  const run = useCallback<FeedbackCtx['run']>(async (action, texts) => {
    setBusy(texts.busy)
    try {
      await action()
      if (texts.done) toast(texts.done)
      return true
    } catch (e) {
      toast(errorText(e, texts.fail), true)
      return false
    } finally {
      setBusy('')
    }
  }, [toast])

  return (
    <Ctx.Provider value={{ confirm, toast, run }}>
      {children}
      {question && (
        <Sheet title={question.title} onClose={() => reply(false)} footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => reply(false)}>Voltar</Button>
            <Button variant={question.danger ? 'danger' : 'primary'} className="flex-1" onClick={() => reply(true)}>{question.label}</Button>
          </>
        }>
          <p className="text-[15px] leading-relaxed text-muted">{question.message}</p>
        </Sheet>
      )}
      {createPortal(
        <>
          {busy && (
            <div role="status" className="fixed inset-0 z-[70] flex items-center justify-center bg-black/30">
              <div className="flex items-center gap-3 rounded-full bg-surface px-5 py-3.5 text-[15px] font-medium shadow-lg">
                <span className="size-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
                {busy}
              </div>
            </div>
          )}
          <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-[80] flex justify-center">
            {message && (
              <div className="animate-fade flex max-w-md items-center gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-medium text-ink shadow-lg">
                {message.error ? <CircleAlert className="size-[18px] shrink-0 text-danger" /> : <CircleCheck className="size-[18px] shrink-0 text-accent" />}
                {message.text}
              </div>
            )}
          </div>
        </>,
        document.body,
      )}
    </Ctx.Provider>
  )
}

export function useFeedback() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useFeedback deve estar dentro de FeedbackProvider')
  return ctx
}
