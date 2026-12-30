import { useCallback, useEffect, useSyncExternalStore } from 'react'
import {
  getAllPayments, getBrandCatalogs, getCapitalContributions, getClients, getExpenses, getOrders, getProducts, getQuotes,
} from '../api/client'

const loaders = {
  quotes: getQuotes,
  clients: getClients,
  products: getProducts,
  payments: getAllPayments,
  expenses: getExpenses,
  contributions: getCapitalContributions,
  orders: getOrders,
  catalogs: getBrandCatalogs,
}

export type Collection = keyof typeof loaders
type Rows<K extends Collection> = Awaited<ReturnType<(typeof loaders)[K]>>
type Entry = { rows: unknown[]; loadedAt: number; error: boolean }

const FRESH_MS = 15_000
const EMPTY: Entry = { rows: [], loadedAt: 0, error: false }

const entries = new Map<Collection, Entry>()
const pending = new Map<Collection, Promise<void>>()
const listeners = new Set<() => void>()
let session = 0

const notify = () => listeners.forEach(l => l())
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

function load(key: Collection): Promise<void> {
  const startedIn = session
  const task: Promise<void> = (loaders[key] as () => Promise<unknown[]>)()
    .then(rows => {
      if (startedIn === session && pending.get(key) === task) entries.set(key, { rows: rows ?? [], loadedAt: Date.now(), error: false })
    })
    .catch(() => {
      if (startedIn === session && pending.get(key) === task) entries.set(key, { ...(entries.get(key) ?? EMPTY), error: true })
    })
    .finally(() => {
      if (pending.get(key) === task) pending.delete(key)
      notify()
    })
  pending.set(key, task)
  return task
}

/** Busca de novo no servidor, mesmo que os dados ainda estejam recentes. */
export async function refresh(...keys: Collection[]): Promise<void> {
  await Promise.all(keys.map(load))
}

/** Ao voltar para o app, atualiza o que já estava carregado e ficou antigo. */
export function refreshStale() {
  entries.forEach((entry, key) => {
    if (Date.now() - entry.loadedAt > FRESH_MS && !pending.has(key)) void load(key)
  })
}

export function clearData() {
  session++
  entries.clear()
  pending.clear()
  notify()
}

export function useCollection<K extends Collection>(key: K) {
  const entry = useSyncExternalStore(subscribe, useCallback(() => entries.get(key) ?? EMPTY, [key]))
  useEffect(() => {
    const age = Date.now() - (entries.get(key)?.loadedAt ?? 0)
    if (age > FRESH_MS && !pending.has(key)) void load(key)
  }, [key])
  return {
    rows: entry.rows as unknown as Rows<K>,
    loading: entry.loadedAt === 0 && !entry.error,
    failed: entry.loadedAt === 0 && entry.error,
  }
}
