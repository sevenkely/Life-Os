export type Entry = {
  id: string
  kind: string
  title: string
  body: string
  pillar: number
  date: string
  time: string
  days: string[]
  interval: number
  due: string
}

export type State = {
  version: 1
  entries: Entry[]
  start: number
  theme: string
  wake: string
  sleep: string
}

const kinds = new Set(['task', 'routine', 'habit', 'journal', 'card', 'goal', 'thought', 'focus', 'review'])
const zone = 'Indian/Antananarivo'
const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
const clock = /^([01]\d|2[0-3]):[0-5]\d$/

export function today(at: Date = new Date()): string {
  return dateFormat.format(at)
}

export function empty(): State {
  return { version: 1, entries: [], start: 0, theme: 'dark', wake: '04:30', sleep: '21:15' }
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function date(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(value + 'T00:00:00Z')
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function validEntry(x: unknown): x is Entry {
  return record(x) &&
    typeof x.id === 'string' && x.id.length > 0 && x.id.length <= 160 &&
    typeof x.kind === 'string' && kinds.has(x.kind) &&
    typeof x.title === 'string' && x.title.trim().length > 0 &&
    typeof x.body === 'string' && typeof x.pillar === 'number' &&
    Number.isInteger(x.pillar) && x.pillar >= 0 && x.pillar < 5 &&
    date(x.date) && typeof x.time === 'string' && (x.time === '' || clock.test(x.time)) &&
    Array.isArray(x.days) && x.days.every(date) && new Set(x.days).size === x.days.length &&
    typeof x.interval === 'number' && Number.isSafeInteger(x.interval) && x.interval >= 0 &&
    (x.due === '' || date(x.due))
}

export function validate(x: unknown): x is State {
  return record(x) && x.version === 1 &&
    typeof x.theme === 'string' && ['light', 'dark'].includes(x.theme) &&
    typeof x.wake === 'string' && clock.test(x.wake) &&
    typeof x.sleep === 'string' && clock.test(x.sleep) &&
    typeof x.start === 'number' && Number.isSafeInteger(x.start) && x.start >= 0 &&
    Array.isArray(x.entries) && x.entries.every(validEntry) &&
    new Set(x.entries.map(entry => entry.id)).size === x.entries.length
}

export function nextReview(entry: Entry, remembered: boolean, day = today()): Entry {
  if (entry.kind !== 'card' || !date(day)) throw new Error('Révision invalide.')
  const interval = remembered ? Math.min(365, Math.max(2, entry.interval * 2)) : 1
  const target = new Date(day + 'T12:00:00Z')
  target.setUTCDate(target.getUTCDate() + interval)
  const days = entry.days.includes(day) ? entry.days : [...entry.days, day]
  return { ...entry, days, interval, due: target.toISOString().slice(0, 10) }
}

let connection: Promise<IDBDatabase> | undefined
const revisions = new Map<string, number>()
function keys(userId?: string) {
  return userId ? [`state:${userId}`, `revision:${userId}`] : ['state', 'revision']
}
function database(): Promise<IDBDatabase> {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('life-os', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('application')
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => { db.close(); connection = undefined }
        resolve(db)
      }
    }).catch(error => { connection = undefined; throw error })
  }
  return connection
}

export async function load(userId?: string): Promise<State> {
  const db = await database()
  const [stateKey, revisionKey] = keys(userId)
  return new Promise((resolve, reject) => {
    const tx = db.transaction('application', 'readonly')
    const request = tx.objectStore('application').get(stateKey)
    const counter = tx.objectStore('application').get(revisionKey)
    tx.onabort = () => reject(tx.error || new Error('Lecture interrompue.'))
    tx.oncomplete = () => {
      const value: unknown = request.result
      revisions.set(stateKey, counter.result ?? 0)
      if (value === undefined) resolve(empty())
      else if (validate(value)) resolve(value)
      else reject(new Error('Les données locales sont incompatibles avec cette version.'))
    }
  })
}

export async function save(state: State, userId?: string): Promise<void> {
  if (!validate(state)) throw new Error('Données invalides. La sauvegarde précédente est conservée.')
  const db = await database()
  const [stateKey, revisionKey] = keys(userId)
  return new Promise((resolve, reject) => {
    const tx = db.transaction('application', 'readwrite')
    const store = tx.objectStore('application')
    const counter = store.get(revisionKey)
    let conflict = false
    let next = 0
    counter.onsuccess = () => {
      if ((counter.result ?? 0) !== (revisions.get(stateKey) ?? 0)) {
        conflict = true
        tx.abort()
        return
      }
      next = (revisions.get(stateKey) ?? 0) + 1
      store.put(state, stateKey)
      store.put(next, revisionKey)
    }
    tx.oncomplete = () => { revisions.set(stateKey, next); resolve() }
    tx.onabort = () => reject(conflict
      ? new Error('Un autre onglet a enregistré des changements. Recharge Life OS pour les retrouver.')
      : tx.error || new Error('Sauvegarde interrompue.'))
  })
}
