import { cx } from './ui'

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx('flex items-center gap-2.5', className)}>
      <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-onaccent">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg>
      </span>
      <span className="text-xl font-medium tracking-[-0.04em]">Rino<b className="font-bold">Seller</b></span>
    </span>
  )
}
