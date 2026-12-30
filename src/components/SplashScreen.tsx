import { LogoMark } from './Logo'

interface SplashScreenProps {
  fadingOut: boolean
}

export function SplashScreen({ fadingOut }: SplashScreenProps) {
  return (
    <div
      className={`fixed inset-0 z-[100] bg-bg flex items-center justify-center transition-opacity duration-300 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="relative flex flex-col items-center gap-4">
        <LogoMark className="size-20 rounded-[22px] animate-[splash-pulse_1.1s_ease-in-out_infinite]" />
        <span className="text-ink font-medium text-lg tracking-wide">RinoSeller</span>
      </div>
      <style>{`
        @keyframes splash-pulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.08); opacity: 0.75; }
        }
      `}</style>
    </div>
  )
}
