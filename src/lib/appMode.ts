import { useSyncExternalStore } from 'react'

interface InstallPrompt extends Event { prompt(): Promise<unknown> }

export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** No celular, ou já instalado, o RinoSeller se comporta só como aplicativo: sem página de apresentação. */
export const isAppMode = () => isInstalled() || window.matchMedia('(max-width: 1023px) and (pointer: coarse)').matches

export const isApple = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

let offered: InstallPrompt | null = null
const listeners = new Set<() => void>()
const offer = (value: InstallPrompt | null) => { offered = value; listeners.forEach(l => l()) }

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer(e as InstallPrompt) })
window.addEventListener('appinstalled', () => offer(null))

export const useInstallPrompt = () => useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => offered)
export const promptUsed = () => offer(null)
