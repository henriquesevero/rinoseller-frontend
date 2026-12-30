import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { LogoMark } from './Logo'
import { isAppMode } from '../lib/appMode'

export function AuthTop() {
  if (!isAppMode()) {
    return (
      <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-xs text-subtle transition-colors hover:text-ink">
        <ArrowLeft className="size-3.5" />Voltar para o início
      </Link>
    )
  }
  return (
    <div className="mb-7 flex flex-col items-center gap-3">
      <LogoMark className="size-[76px] rounded-[20px]" />
      <span className="text-xl font-medium tracking-[-0.04em]">Rino<b className="font-bold">Seller</b></span>
    </div>
  )
}
