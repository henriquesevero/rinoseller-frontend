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
        <div className="w-16 h-16 rounded-2xl bg-accent/15 border border-accent/40 flex items-center justify-center animate-[splash-pulse_1.1s_ease-in-out_infinite]">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" className="text-accent">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
          </svg>
        </div>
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
